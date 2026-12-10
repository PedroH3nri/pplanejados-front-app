// Espaço do cômodo para o gerador: paredes em esquadro, obstáculos vistos de cima e trechos livres.
// Cada parede tem o próprio sistema: s anda ao longo dela (do canto esquerdo, olhando de dentro) e
// d entra no cômodo. Os móveis são montados nesse sistema e levados para o mundo por levarAoMundo.
import { dimsEl } from '../edicao.js'
import { dentro, LETRAS, paredes, trechosLivres } from '../planta.js'

const PASSO_SONDA = 50
const ALCANCE_SONDA = 4000

/** Giro do móvel (0, 90, 180, 270) para ficar de costas na parede e de frente para dentro. */
function giroDaParede(dentroX, dentroZ) {
  if (dentroZ > 0.5) return 0
  if (dentroX > 0.5) return 90
  if (dentroZ < -0.5) return 180
  return 270
}

/** Paredes do cômodo com o sistema s/d; as diagonais vêm marcadas e ficam sem móveis. */
export function paredesDoComodo(planta) {
  return paredes(planta.cantos).map((p) => {
    const ad = [-p.n[0], -p.n[1]]
    const esquadro = Math.abs(p.u[0]) > 0.999 || Math.abs(p.u[1]) > 0.999
    const mundo = (s, d) => [p.a[0] + p.u[0] * s + ad[0] * d, p.a[1] + p.u[1] * s + ad[1] * d]
    const local = ([x, z]) => [(x - p.a[0]) * p.u[0] + (z - p.a[1]) * p.u[1], (x - p.a[0]) * ad[0] + (z - p.a[1]) * ad[1]]
    return { i: p.i, letra: LETRAS[p.i], comprimento: p.comprimento, esquadro, giro: giroDaParede(...ad), mundo, local, livres: trechosLivres(planta, p.i) }
  })
}

/** Retângulo visto de cima (x0, x1, z0, z1) que envolve os pontos. */
const envolver = (pts, nome) => ({ nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) })

/** Obstáculos fixos: colunas, paredes internas e o giro das portas (folha de porta abre para dentro). */
export function obstaculosDaPlanta(planta, ps) {
  const obs = []
  for (const c of planta.colunas || []) {
    const mx = c.largura / 2, mz = (c.formato === 'redonda' ? c.largura : c.prof) / 2
    obs.push({ nome: 'coluna', x0: c.x - mx, x1: c.x + mx, z0: c.z - mz, z1: c.z + mz })
  }
  for (const w of planta.internas || []) {
    const e = (w.espessura || 100) / 2
    for (let k = 0; k + 1 < w.pontos.length; k++) {
      const [a, b] = [w.pontos[k], w.pontos[k + 1]]
      obs.push(envolver([[a[0] - e, a[1] - e], [a[0] + e, a[1] + e], [b[0] - e, b[1] - e], [b[0] + e, b[1] + e]], 'parede interna'))
    }
  }
  for (const o of planta.aberturas || []) {
    const p = ps[o.parede]
    if (!p || o.tipo === 'janela') continue
    const fundo = o.tipo === 'porta' && o.abre !== 'fora' ? o.largura : 700
    obs.push(envolver([p.mundo(o.x, 0), p.mundo(o.x + o.largura, 0), p.mundo(o.x, fundo), p.mundo(o.x + o.largura, fundo)], o.tipo === 'vao' ? 'vão' : 'porta'))
  }
  return obs
}

/** Junta intervalos que se tocam e devolve em ordem. */
function juntar(lista) {
  const ord = lista.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0])
  const out = []
  for (const [a, b] of ord) {
    if (out.length && a <= out[out.length - 1][1]) out[out.length - 1][1] = Math.max(out[out.length - 1][1], b)
    else out.push([a, b])
  }
  return out
}

/** Tira os blocos dos trechos. */
export function subtrair(trechos, blocos) {
  let out = trechos.map((t) => [...t])
  for (const [a, b] of juntar(blocos)) {
    out = out.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > 1)))
  }
  return out
}

/** Interseção de duas listas de trechos. */
function intersecao(as, bs) {
  const out = []
  for (const [a, b] of as) for (const [c, d] of bs) if (Math.min(b, d) > Math.max(a, c)) out.push([Math.max(a, c), Math.min(b, d)])
  return out
}

/** Trecho [s0, s1] da parede onde os obstáculos entram na faixa de profundidade [d0, d1]. */
function blocosNaFaixa(p, obs, d0, d1) {
  const blocos = []
  for (const o of obs) {
    const cs = [[o.x0, o.z0], [o.x1, o.z0], [o.x1, o.z1], [o.x0, o.z1]].map(p.local)
    const ds = cs.map((c) => c[1]), ss = cs.map((c) => c[0])
    if (Math.max(...ds) > d0 + 1 && Math.min(...ds) < d1 - 1) blocos.push([Math.min(...ss), Math.max(...ss)])
  }
  return blocos
}

/** Até onde dá para andar para dentro do cômodo a partir da parede, no ponto s (para no primeiro obstáculo). */
export function fundoLivre(planta, p, s, obs) {
  for (let d = PASSO_SONDA; d <= ALCANCE_SONDA; d += PASSO_SONDA) {
    const [x, z] = p.mundo(s, d)
    if (!dentro(planta, x, z) || obs.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)) return d - PASSO_SONDA
  }
  return ALCANCE_SONDA
}

/**
 * Trechos da parede onde cabe um móvel de profundidade 'prof' com 'passagem' livre na frente.
 * Alto (guarda-roupa, torre) não passa sobre janela; baixo passa sob janela de peitoril alto,
 * desde que o peitoril fique acima de 'ate' (altura do móvel, como a cabeceira).
 */
export function vagas(planta, p, obs, { prof, passagem, alto, ate = 0 }) {
  if (!p.esquadro) return []
  const base = alto ? intersecao(p.livres.balcao, p.livres.aereo) : p.livres.balcao
  const janelas = (planta.aberturas || []).filter((o) => o.parede === p.i && o.tipo === 'janela' && (o.peitoril || 0) < ate).map((o) => [o.x, o.x + o.largura])
  const sem = subtrair(base, [...blocosNaFaixa(p, obs, 0, prof + passagem), ...janelas])
  const out = []
  for (const [a, b] of sem) {
    let ini = null
    for (let s = a; s <= b + 0.5; s += PASSO_SONDA) {
      const cabe = s < b && fundoLivre(planta, p, Math.min(s + PASSO_SONDA / 2, b - 1), obs) >= prof + passagem
      if (cabe && ini === null) ini = s
      if (!cabe && ini !== null) {
        out.push([ini, Math.min(s, b)])
        ini = null
      }
    }
    if (ini !== null) out.push([ini, b])
  }
  return out.map(([x, y]) => [Math.round(x), Math.round(y)]).filter(([x, y]) => y - x >= 300)
}

/** Maior trecho da lista. */
export const maior = (trechos) => trechos.reduce((m, t) => (!m || t[1] - t[0] > m[1] - m[0] ? t : m), null)

/**
 * Leva os elementos montados no sistema da parede (x ao longo dela a partir de s, z para dentro)
 * para o mundo, girando com a parede; devolve os elementos e o retângulo ocupado visto de cima.
 */
export function levarAoMundo(p, s, elementos) {
  const pts = []
  const els = elementos.map((el) => {
    const [w, , d] = dimsEl(el)
    const cs = [[s + el.x, el.z], [s + el.x + w, el.z], [s + el.x, el.z + d], [s + el.x + w, el.z + d]].map(([a, b]) => p.mundo(a, b))
    pts.push(...cs)
    const x = Math.min(...cs.map((c) => c[0])), z = Math.min(...cs.map((c) => c[1]))
    return { ...el, x: Math.round(x), z: Math.round(z), rot: ((el.rot || 0) + p.giro) % 360 }
  })
  return { elementos: els, ocupa: envolver(pts, 'móvel') }
}
