// Geometria do montador para a prévia no navegador: elemento -> peças (caixas em mm).
// A fonte oficial é o back (app/modules/montador/services/geometria.py); os dois lados passam
// pelos mesmos casos de teste (casos/geometria.json). Código puro, sem Vue nem three.js.

/** Cria o acumulador de peças que numera cada grupo na ordem (lateral-1, lateral-2...). */
function acumulador() {
  const lista = []
  const contagem = {}
  const add = (g, x0, x1, y0, y1, z0, z1) => {
    contagem[g] = (contagem[g] || 0) + 1
    lista.push({ id: `${g}-${contagem[g]}`, g, x0, x1, y0, y1, z0, z1 })
  }
  return { lista, add }
}

/** Devolve as peças do elemento sem giro. */
export function pecasDoElemento(el) {
  if (el.tipo === 'painel') return pecasPainel(el)
  if (el.tipo === 'caixa' || el.tipo === 'nicho') return pecasCaixa(el)
  if (el.tipo === 'metalon') return el.suspenso ? pecasMetalonSuspenso(el) : pecasMetalon(el)
  throw new Error(`tipo de elemento sem geometria: ${el.tipo}`)
}

/** Devolve as peças já giradas em torno do eixo vertical (0, 90, 180 ou 270). */
export function pecasGiradas(el) {
  const pecas = pecasDoElemento(el)
  const rot = el.rot || 0
  if (!rot) return pecas
  const [largura, prof] = dimsBase(el)
  return pecas.map((p) => girar(p, rot, largura, prof))
}

/** Devolve as peças giradas e deslocadas para a posição do elemento no ambiente. */
export function pecasNoAmbiente(el) {
  const { x = 0, y = 0, z = 0 } = el
  return pecasGiradas(el).map((p) => ({ ...p, x0: p.x0 + x, x1: p.x1 + x, y0: p.y0 + y, y1: p.y1 + y, z0: p.z0 + z, z1: p.z1 + z }))
}

/** Largura e profundidade da pegada do elemento antes do giro. */
function dimsBase(el) {
  if (el.tipo === 'painel' && el.orient === 'lateral') return [el.e, el.P]
  if (el.tipo === 'painel' && el.orient === 'vertical') return [el.L, el.e]
  return [el.L, el.P]
}

/** Leva o ponto (x, z) para a posição girada na pegada largura x profundidade. */
function girarPonto(x, z, rot, largura, prof) {
  if (rot === 90) return [z, largura - x]
  if (rot === 180) return [largura - x, prof - z]
  return [prof - z, x]
}

/** Gira uma peça mantendo o canto mínimo da pegada em zero. */
function girar(p, rot, largura, prof) {
  const a = girarPonto(p.x0, p.z0, rot, largura, prof)
  const b = girarPonto(p.x1, p.z1, rot, largura, prof)
  return { ...p, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }
}

/** Chapa lateral, deitada ou de frente; a de frente pode ser ripada. */
function pecasPainel(el) {
  const { lista, add } = acumulador()
  if (el.orient === 'lateral') add('painel', 0, el.e, 0, el.A, 0, el.P)
  else if (el.orient === 'horizontal') add('painel', 0, el.L, 0, el.e, 0, el.P)
  else if (el.ripado) {
    const rl = el.ripaL ?? 40, rv = el.ripaV ?? 20, rp = el.ripaP ?? 25
    const n = Math.max(1, Math.floor((el.L + rv) / (rl + rv)))
    const sobra = (el.L - (n * rl + (n - 1) * rv)) / 2
    add('painel', 0, el.L, 0, el.A, 0, 15)
    for (let i = 0; i < n; i++) {
      const x = sobra + i * (rl + rv)
      add('ripa', x, x + rl, 0, el.A, 15, 15 + rp)
    }
  } else add('painel', 0, el.L, 0, el.A, 0, el.e)
  return lista
}

/** Laterais, base, tampo, divisórias, prateleiras (recuo 20), rodapé (recuo 50) e fundo. */
function pecasCaixa(el) {
  const { L, A, P, e } = el
  const D = el.D || 0, N = el.N || 0, R = el.R || 0
  const vaos = D + 1
  const lv = (L - 2 * e - D * e) / vaos
  const { lista, add } = acumulador()
  add('lateral', 0, e, 0, A, 0, P)
  add('lateral', L - e, L, 0, A, 0, P)
  add('basetampo', e, L - e, R, R + e, 0, P)
  add('basetampo', e, L - e, A - e, A, 0, P)
  for (let i = 0; i < D; i++) {
    const x = e + (i + 1) * lv + i * e
    add('divisoria', x, x + e, R + e, A - e, 0, P)
  }
  const gap = (A - R - 2 * e - N * e) / (N + 1)
  for (let v = 0; v < vaos; v++) {
    const x = e + v * (lv + e)
    for (let k = 0; k < N; k++) {
      const y = R + e + (k + 1) * gap + k * e
      add('prateleira', x + 1, x + lv - 1, y, y + e, 0, P - 20)
    }
  }
  if (R > 0) add('rodape', e, L - e, 0, R, P - 50 - e, P - 50)
  if (el.fundo ?? true) add('fundo', 2, L - 2, R + 2, A - 2, -3, 0)
  return lista
}

/** Alturas das travessas (do chão) e espessura da prateleira da estrutura de piso. */
export function niveisMetalon(el) {
  const e = el.matPrat === 'vidro' ? 8 : el.e
  const base = 100, topo = el.A - e - el.tubo, N = el.N || 0
  const ys = [base]
  for (let k = 1; k <= N; k++) ys.push(base + (topo - base) * k / (N + 1))
  ys.push(topo)
  return { ys, e }
}

/** Estrutura de metalon de piso com prateleiras, fundo opcional e portas de quadro. */
function pecasMetalon(el) {
  const { L, A, P } = el, t = el.tubo
  const { ys, e } = niveisMetalon(el)
  const { lista, add } = acumulador()
  for (const [x0, z0] of [[0, 0], [L - t, 0], [0, P - t], [L - t, P - t]]) add('montante', x0, x0 + t, 0, A, z0, z0 + t)
  for (const y of ys) {
    add('travessa-fr', t, L - t, y, y + t, 0, t)
    add('travessa-fr', t, L - t, y, y + t, P - t, P)
    add('travessa-lat', 0, t, y, y + t, t, P - t)
    add('travessa-lat', L - t, L, y, y + t, t, P - t)
    add('prat-met', t, L - t, y + t, y + t + e, el.fundoMet ? t + 15 : t, P - t)
  }
  if (el.fundoMet) add('fundo-met', t, L - t, 0, A, t, t + 15)
  portasMetalon(el, add)
  return lista
}

/** Portas com quadro de tubo de 20 mm, folha de vidro ou chapa, e puxador vertical. */
function portasMetalon(el, add) {
  const n = el.portasMet || 0, q = 20, fg = 3, A = el.A
  if (!n) return
  const wd = (el.L - fg * (n + 1)) / n, z0 = el.P + 2, z1 = z0 + q
  for (let i = 0; i < n; i++) {
    const x0 = fg + i * (wd + fg), x1 = x0 + wd
    add('quadro-met', x0, x0 + q, 0, A, z0, z1)
    add('quadro-met', x1 - q, x1, 0, A, z0, z1)
    add('quadro-met', x0 + q, x1 - q, 0, q, z0, z1)
    add('quadro-met', x0 + q, x1 - q, A - q, A, z0, z1)
    if (el.folhaMet === 'chapa') add('miolo-met', x0 + q, x1 - q, q, A - q, z0 + 3, z0 + 18)
    else add('vidro-met', x0 + q, x1 - q, q, A - q, z0 + 8, z0 + 12)
    const esquerda = n > 1 && i < n / 2
    const hx = esquerda ? x1 - q - 30 : x0 + q + 18, hy = A > 900 ? 950 : A / 2
    add('puxador', hx, hx + 12, Math.max(q, hy - 110), Math.min(A - q, hy + 110), z1, z1 + 30)
  }
}

/** Prateleira pendurada no teto: quadros de montantes com travessas e prateleiras de madeira. */
function pecasMetalonSuspenso(el) {
  const { L, A, P } = el, t = el.tubo, te = el.e || 18
  const n = Math.max(1, el.prats || 3), vao = el.vaoPrat || 350
  const ys = Array.from({ length: n }, (_, i) => i * vao)
  const k = Math.max(2, Math.ceil(L / 900) + 1)
  const { lista, add } = acumulador()
  for (let i = 0; i < k; i++) {
    const xq = i * (L - t) / (k - 1)
    add('montante', xq, xq + t, 0, A, 0, t)
    add('montante', xq, xq + t, 0, A, P - t, P)
    for (const y of ys) add('travessa-lat', xq, xq + t, y, y + t, t, P - t)
  }
  for (const y of ys) {
    add('travessa-fr', t, L - t, y, y + t, P - t, P)
    add('prat-met', 0, L, y + t, y + t + te, t, P - t)
  }
  return lista
}
