// Parar ao encostar (Pedro, 18/12, no jeito do SketchUp): o que está sendo arrastado para na face do
// vizinho ou da parede, em vez de entrar nele, e encosta sozinho quando chega perto (ímã). Funções puras
// sobre caixas em mm: { x0, x1, y0, y1, z0, z1, nome }.
import { caixaDe } from './edicao.js'
import { campoDoEixo } from './inferencia.js'

/** Perto assim da face, o arrasto encosta sozinho (mm). */
export const IMA_ENCOSTO = 20
/** Itens que não barram o arrasto: ficam no chão ou na frente da janela e os móveis passam por cima ou atrás. */
const NAO_BARRA = ['tapete', 'cortina']

const sobrepoe = (a0, a1, b0, b1) => a0 < b1 - 1 && b0 < a1 - 1
const OUTROS = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] }

/** Caixa que envolve várias caixas. */
export function uniao(cs) {
  return cs.reduce((m, c) => ({ x0: Math.min(m.x0, c.x0), x1: Math.max(m.x1, c.x1), y0: Math.min(m.y0, c.y0), y1: Math.max(m.y1, c.y1), z0: Math.min(m.z0, c.z0), z1: Math.max(m.z1, c.z1) }))
}

/** Obstáculos do arrasto: os outros elementos (menos tapete e cortina) que não cruzam a caixa no começo (sem caixa, todos). */
export function obstaculosDoArrasto(elementos, ids, caixa, nomeDe = () => 'o vizinho') {
  return elementos
    .filter((o) => !ids.includes(o.id) && !(o.tipo === 'aparelho' && NAO_BARRA.includes(o.ap)))
    .map((o) => ({ ...caixaDe(o), nome: nomeDe(o) }))
    .filter((o) => !caixa || !cruza(caixa, o))
}

/** Faces que barram o movimento no eixo k da caixa b: obstáculos na faixa dos outros eixos e paredes (eixo x ou z). */
function barreiras(b, k, obstaculos, faces) {
  const out = []
  for (const o of obstaculos) {
    if (OUTROS[k].every((q) => sobrepoe(b[`${q}0`], b[`${q}1`], o[`${q}0`], o[`${q}1`]))) out.push({ t0: o[`${k}0`], t1: o[`${k}1`], nome: o.nome })
  }
  if (k !== 'y') {
    const q = k === 'x' ? 'z' : 'x'
    for (const f of faces) if (f.eixo === k && sobrepoe(b[`${q}0`], b[`${q}1`], f.de, f.ate)) out.push({ t0: f.t, t1: f.t, nome: 'a parede' })
  }
  return out
}

/** Folga livre da caixa no eixo k, no sentido s (+1 ou -1), até a barreira mais perto (Infinity sem barreira). */
function folga(b, k, s, bs) {
  let melhor = { mm: Infinity, nome: null }
  for (const f of bs) {
    const mm = s > 0 ? f.t0 - b[`${k}1`] : b[`${k}0`] - f.t1
    if (mm >= -0.5 && mm < melhor.mm) melhor = { mm: Math.max(0, mm), nome: f.nome }
  }
  return melhor
}

/**
 * Limita o deslocamento [dx, dy, dz] da caixa: anda eixo por eixo (x, z e y) e para na face do que vem pela
 * frente; a menos de IMA_ENCOSTO da face, encosta. Devolve { delta, encostos: [{ eixo, nome }] }.
 */
export function pararAoEncostar(caixa, delta, obstaculos, faces = [], ima = IMA_ENCOSTO) {
  const d = [...delta], b = { ...caixa }, encostos = []
  for (const [i, k] of [[0, 'x'], [2, 'z'], [1, 'y']]) {
    if (!d[i]) continue
    const s = Math.sign(d[i]), livre = folga(b, k, s, barreiras(b, k, obstaculos, faces))
    let anda = d[i]
    if (Math.abs(anda) >= livre.mm || livre.mm - Math.abs(anda) <= ima) {
      anda = s * livre.mm
      encostos.push({ eixo: k, nome: livre.nome })
    }
    d[i] = Math.round(anda)
    b[`${k}0`] += d[i]
    b[`${k}1`] += d[i]
  }
  return { delta: d, encostos }
}

/**
 * Distância livre da caixa até o próximo vizinho ou parede, no sentido em que ela anda em x e em z
 * (para mostrar ao lado dela durante o arrasto). Devolve [{ eixo, sentido, mm, nome }].
 */
export function folgasNoSentido(caixa, delta, obstaculos, faces = []) {
  const out = []
  for (const [i, k] of [[0, 'x'], [2, 'z']]) {
    if (!delta[i]) continue
    const s = Math.sign(delta[i]), f = folga(caixa, k, s, barreiras(caixa, k, obstaculos, faces))
    if (Number.isFinite(f.mm)) out.push({ eixo: k, sentido: s, mm: Math.round(f.mm), nome: f.nome })
  }
  return out
}

/** Vizinho mais longe que isto da peça não chama o alinhamento (mm). */
const PERTO = 60

/**
 * Alinha as faces da caixa, no eixo k, com as faces das peças vizinhas a até ima mm: encostadas ou no
 * mesmo plano. lados diz quais faces se mexem (-1 e +1). Devolve { mm, nome, encostou } ou null.
 */
export function alinharNoEixo(caixa, k, vizinhas, ima, lados = [-1, 1]) {
  let melhor = null
  for (const o of vizinhas) {
    if (!OUTROS[k].every((q) => caixa[`${q}0`] < o[`${q}1`] + PERTO && o[`${q}0`] < caixa[`${q}1`] + PERTO)) continue
    for (const l of lados) {
      const face = l > 0 ? caixa[`${k}1`] : caixa[`${k}0`]
      for (const m of [-1, 1]) {
        const mm = (m > 0 ? o[`${k}1`] : o[`${k}0`]) - face
        if (Math.abs(mm) <= ima && (!melhor || Math.abs(mm) < Math.abs(melhor.mm))) melhor = { mm, nome: o.nome, encostou: l !== m }
      }
    }
  }
  return melhor
}

/** Quanto as caixas podem crescer no eixo k, no sentido s, até o primeiro vizinho ou parede: { mm, nome }. */
export function livreParaCrescer(caixas, k, s, elementos, ids, faces = [], nomeDe) {
  return caixas.reduce((melhor, c) => {
    const f = folga(c, k, s, barreiras(c, k, obstaculosDoArrasto(elementos, ids, c, nomeDe), faces))
    return f.mm < melhor.mm ? f : melhor
  }, { mm: Infinity, nome: null })
}

/**
 * Medidas novas de um elemento (patch) sem atravessar os vizinhos: a que passaria para na face deles.
 * Devolve { patch, parou: nome do vizinho ou null }.
 */
export function limitarMedidas(el, patch, elementos, faces = [], nomeDe) {
  const novo = { ...patch }
  let parou = null
  for (const k of ['x', 'y', 'z']) {
    const campo = campoDoEixo(el, k)
    if (!campo || !(novo[campo] > el[campo])) continue
    const livre = livreParaCrescer([caixaDe(el)], k, 1, elementos, [el.id], faces, nomeDe)
    if (novo[campo] - el[campo] <= livre.mm) continue
    novo[campo] = Math.round(el[campo] + livre.mm)
    parou = livre.nome
  }
  return { patch: novo, parou }
}

/** Encaixar no vão só apara a peça até sobrar esta parte dela; mais que isso, ela para no vizinho. */
const SOBRA_MINIMA = 0.5

const cruza = (a, b) => ['x', 'y', 'z'].every((k) => sobrepoe(a[`${k}0`], a[`${k}1`], b[`${k}0`], b[`${k}1`]))
/** A caixa andando d mm no eixo k. */
const andar = (c, k, d) => ({ ...c, [`${k}0`]: c[`${k}0`] + d, [`${k}1`]: c[`${k}1`] + d })

/** Primeiro vizinho que a caixa atravessa ao andar d mm no eixo k (também o que ela já cruza e continua cruzando). */
function quemBarra(caixa, k, d, obstaculos) {
  const s = Math.sign(d), fim = andar(caixa, k, d)
  const dist = (o) => (s > 0 ? o[`${k}0`] - caixa[`${k}1`] : caixa[`${k}0`] - o[`${k}1`])
  const passaPor = { ...caixa, [`${k}0`]: Math.min(caixa[`${k}0`], fim[`${k}0`]), [`${k}1`]: Math.max(caixa[`${k}1`], fim[`${k}1`]) }
  return obstaculos.filter((o) => cruza(passaPor, o) && (!cruza(caixa, o) || cruza(fim, o))).sort((a, b) => dist(a) - dist(b))[0] || null
}

/** Corte menor numa das pontas da peça (eixos) que tira a caixa do caminho do vizinho o; null se tira demais. */
function corteDaPonta(c, o, eixos, original) {
  return eixos.flatMap((a) => [
    { a, ponta: 0, v: o[`${a}1`], tira: o[`${a}1`] - c[`${a}0`] },
    { a, ponta: 1, v: o[`${a}0`], tira: c[`${a}1`] - o[`${a}0`] },
  ]).filter(({ a, tira }) => c[`${a}1`] - c[`${a}0`] - tira >= (original[`${a}1`] - original[`${a}0`]) * SOBRA_MINIMA)
    .sort((x, y) => x.tira - y.tira)[0] || null
}

/**
 * Apara a caixa no que ela bate com as pontas ao andar d mm no eixo k. O que está no meio do caminho não dá
 * para aparar: a caixa anda só até ele (e só é aparada pelo que vem antes). Devolve { caixa, d, aparadas }.
 */
function apararNoCaminho(caixa, k, d, eixos, obstaculos) {
  const c = { ...caixa }, aparadas = []
  for (let o = quemBarra(c, k, d, obstaculos); o; o = quemBarra(c, k, d, obstaculos)) {
    const corte = corteDaPonta(c, o, eixos, caixa)
    if (!corte) {
      const livre = d > 0 ? o[`${k}0`] - c[`${k}1`] : c[`${k}0`] - o[`${k}1`]
      return livre > 0.5 ? apararNoCaminho(caixa, k, Math.sign(d) * livre, eixos, obstaculos) : { caixa, d: 0, aparadas: [] }
    }
    c[`${corte.a}${corte.ponta}`] = corte.v
    aparadas.push(`${corte.a}${corte.ponta}`)
  }
  return { caixa: c, d, aparadas }
}

/**
 * (Pedro, 23/12) Encaixar no vão: a peça que bate só com as pontas (a barra mais comprida que o vão entre as
 * colunas) é aparada para caber entre elas e segue o movimento delta; a ponta oposta a até folgaMax mm do
 * vizinho encosta nele. eixos: por onde a peça pode ser aparada. Devolve a caixa nova, ainda no lugar de
 * partida, ou null quando não há o que aparar.
 */
export function encaixarNoVao(caixa, delta, eixos, obstaculos, folgaMax = IMA_ENCOSTO) {
  let c = { ...caixa }
  const aparadas = new Set(), andou = { x: 0, y: 0, z: 0 }
  for (const [i, k] of [[0, 'x'], [2, 'z'], [1, 'y']]) {
    if (!delta[i]) continue
    const passo = apararNoCaminho(c, k, delta[i], eixos.filter((a) => a !== k), obstaculos)
    passo.aparadas.forEach((l) => aparadas.add(l))
    c = andar(passo.caixa, k, passo.d)
    andou[k] = passo.d
  }
  if (!aparadas.size) return null
  for (const lado of aparadas) {
    const a = lado[0], outra = lado[1] === '0' ? 1 : 0, s = outra ? 1 : -1
    if (aparadas.has(`${a}${outra}`)) continue
    const livre = folga(c, a, s, barreiras(c, a, obstaculos, []))
    if (livre.mm <= folgaMax) c[`${a}${outra}`] += s * livre.mm
  }
  return Object.keys(andou).reduce((b, k) => andar(b, k, -andou[k]), c)
}
