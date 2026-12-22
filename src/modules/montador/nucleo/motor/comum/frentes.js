// Portas e gavetas que não abrem: o que fica no caminho da folha (ou da gaveta) de cada móvel gerado.
import { pecasNoAmbiente } from '../../geometria.js'

/** Peças que saem do caminho com a mão ou não atrapalham a abertura. */
const SOLTOS = ['cadeiraescritorio', 'cadeirahome', 'cadeira', 'poltrona', 'pufe', 'banqueta', 'tapete', 'cortina', 'ledbarra', 'luminaria', 'abajur']
/** Fechamento que corre para o lado antes de o armário de dentro abrir (lavanderia escondida). */
const CORRE_ANTES = 'Portas de correr'
// FOLGA: encosto de até 5 mm não segura a folha. MINIMO_GAVETA: gaveta que sai isso já serve.
// QUASE_ABERTA: a folha encostada na parede do lado já abre uns 80°, o que basta (painel fino, puxador do vizinho).
// REGUA: a moldura da porta é peça estreita; quem conta é a folha.
const FOLGA = 5, MINIMO_GAVETA = 350, QUASE_ABERTA = 0.17, REGUA = 120

const entre = (v, a, b) => Math.min(Math.max(v, a), b)
const cruza = (a, b) => ['x', 'y', 'z'].every((k) => Math.min(a[`${k}1`], b[`${k}1`]) - Math.max(a[`${k}0`], b[`${k}0`]) > FOLGA)

/** Espaço que a frente varre ao abrir: a caixa e, na porta de giro vertical, a dobradiça e o raio. */
function varredura(p) {
  const a = p.abre, c = { x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, z0: p.z0, z1: p.z1 }
  if (a.tipo === 'desliza') {
    if (Math.hypot(a.d[0], a.d[2]) < 1 || p.correr) return null
    for (const [k, d] of [['x', a.d[0]], ['z', a.d[2]]]) {
      const s = Math.sign(d) * Math.min(Math.abs(d), MINIMO_GAVETA)
      if (s > 0) { c[`${k}0`] = c[`${k}1`]; c[`${k}1`] += s } else if (s < 0) { c[`${k}1`] = c[`${k}0`]; c[`${k}0`] += s }
    }
    return { c }
  }
  if (Math.abs(a.eixo[1]) < 0.9) return null
  const [px, , pz] = a.p, deitada = p.x1 - p.x0 > p.z1 - p.z0, r = deitada ? p.x1 - p.x0 : p.z1 - p.z0
  // a folha abre 90°: do plano da frente para fora, pelo lado que o ângulo manda
  const cx = (p.x0 + p.x1) / 2 - px, cz = (p.z0 + p.z1) / 2 - pz, g = Math.sign(a.ang * a.eixo[1])
  const fora = deitada ? [0, -Math.sign(cx) * g] : [Math.sign(cz) * g, 0]
  if (fora[1] > 0) { c.z0 = p.z1; c.z1 = p.z1 + r } else if (fora[1] < 0) { c.z1 = p.z0; c.z0 = p.z0 - r }
  if (fora[0] > 0) { c.x0 = p.x1; c.x1 = p.x1 + r } else if (fora[0] < 0) { c.x1 = p.x0; c.x0 = p.x0 - r }
  if (r < REGUA) return null
  const k = deitada ? 'x' : 'z', q = r * QUASE_ABERTA
  if ((deitada ? cx : cz) > 0) c[`${k}0`] += q; else c[`${k}1`] -= q
  return { c, pivo: [px, pz], r }
}

/** Portas e gavetas do projeto que batem em outro móvel antes de abrir: [{ de, em }] pelos nomes dos móveis. */
export function frentesBloqueadas(projeto, catalogo) {
  const nome = (el) => projeto.moveis.find((m) => m.id === el.movel)?.nome || 'Móvel'
  const pecas = projeto.elementos.map((el) => ({ el, ps: pecasNoAmbiente(el, catalogo) })), achados = new Map()
  const obstaculos = pecas.filter(({ el }) => !(el.tipo === 'aparelho' && SOLTOS.includes(el.ap)) && nome(el) !== CORRE_ANTES)
  for (const { el, ps } of pecas) for (const p of ps) {
    const v = p.abre && varredura(p)
    if (!v) continue
    for (const o of obstaculos) {
      if (o.el === el || o.el.movel === el.movel || !o.ps.some((q) => cruza(v.c, q) && (!v.pivo || Math.hypot(entre(v.pivo[0], q.x0, q.x1) - v.pivo[0], entre(v.pivo[1], q.z0, q.z1) - v.pivo[1]) < v.r - FOLGA))) continue
      const k = `${nome(el)}|${nome(o.el)}`
      if (!achados.has(k)) achados.set(k, { de: nome(el), em: nome(o.el), ids: [el, o.el], v })
    }
  }
  return [...achados.values()]
}
