// Parar ao encostar (Pedro, 18/12, no jeito do SketchUp): o que está sendo arrastado para na face do
// vizinho ou da parede, em vez de entrar nele, e encosta sozinho quando chega perto (ímã). Funções puras
// sobre caixas em mm: { x0, x1, y0, y1, z0, z1, nome }.
import { caixaDe } from './edicao.js'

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

/** Obstáculos do arrasto: os outros elementos (menos tapete e cortina) que não cruzam a caixa no começo. */
export function obstaculosDoArrasto(elementos, ids, caixa, nomeDe = () => 'o vizinho') {
  return elementos
    .filter((o) => !ids.includes(o.id) && !(o.tipo === 'aparelho' && NAO_BARRA.includes(o.ap)))
    .map((o) => ({ ...caixaDe(o), nome: nomeDe(o) }))
    .filter((o) => !['x', 'y', 'z'].every((k) => sobrepoe(caixa[`${k}0`], caixa[`${k}1`], o[`${k}0`], o[`${k}1`])))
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
