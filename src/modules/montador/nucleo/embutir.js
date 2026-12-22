// Lava-louças: de inox aparente (item da casa) para embutida com frente de MDF (elemento da marcenaria) e de volta.
import { caixaDe } from './edicao.js'
import { pecasNoAmbiente } from './geometria.js'

const PADRAO = { A: 860, R: 100, P: 600, frente: {} }
const ACABAMENTO = ['frente', 'molModelo', 'modeloMoldura', 'molLarg', 'molProf', 'molPerfil', 'molMiolo', 'furoD', 'furoPasso', 'puxModelo']
const limitar = (v, a, b) => Math.min(b, Math.max(a, Math.round(v)))

/** Face da frente e das costas de uma caixa no giro do elemento, medidas para o lado que ele olha. */
function profundidades(c, rot) {
  if (rot === 90) return [c.x0, c.x1]
  if (rot === 180) return [-c.z1, -c.z0]
  if (rot === 270) return [-c.x1, -c.x0]
  return [c.z0, c.z1]
}

/** Distância entre duas caixas ao longo da parede (0 quando encostam). */
function distancia(a, b, rot) {
  const k = rot % 180 ? 'z' : 'x'
  return Math.max(0, a[`${k}0`] - b[`${k}1`], b[`${k}0`] - a[`${k}1`])
}

/**
 * Altura, rodapé, profundidade, acabamento e textura da frente do armário de baixo mais perto, na mesma parede;
 * sem vizinho que sirva, as medidas de um balcão comum.
 */
export function vizinhoDaLavaLoucas(projeto, el) {
  const rot = el.rot || 0, cx = caixaDe(el), [costas] = profundidades(cx, rot)
  const lista = projeto.elementos.filter((o) => o.id !== el.id && !o.embutido && (o.rot || 0) === rot && ['caixa', 'porta', 'gaveteiro', 'gavetas'].includes(o.tipo) && !o.interna)
  let melhor = null
  for (const o of lista) {
    const frentes = pecasNoAmbiente(o).filter((p) => p.g === 'porta' || p.g === 'frente')
    if (!frentes.length) continue
    const y0 = Math.min(...frentes.map((p) => p.y0)) - 2, y1 = Math.max(...frentes.map((p) => p.y1)) + 2
    const P = Math.max(...frentes.map((p) => profundidades(p, rot)[1])) - costas, d = distancia(cx, caixaDe(o), rot)
    // só serve balcão da mesma parede, com altura para a máquina
    if (y0 > 300 || y1 - y0 < 700 || y1 - y0 > 850 || P < 550 || P > 750 || d > 3000) continue
    if (!melhor || d < melhor.d) melhor = { d, o, y0, y1, P, peca: frentes[0].id }
  }
  if (!melhor) return PADRAO
  const { o, y0, y1, P, peca } = melhor
  const frente = Object.fromEntries(ACABAMENTO.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))
  return { A: Math.round(y1), R: Math.round(y0), P: Math.round(P), frente, tex: projeto.ov?.[`${o.id}/${peca}`]?.tex, matPortas: o.matPortas || o.matFrentes }
}

/** O elemento com outra largura e profundidade, sem sair do meio do vão nem da parede. */
function noMesmoLugar(el, L, P) {
  const rot = el.rot || 0, meio = Math.round((el.L - L) / 2), sobra = el.P - P
  if (rot === 90) return { x: el.x, z: el.z + meio }
  if (rot === 180) return { x: el.x + meio, z: el.z + sobra }
  if (rot === 270) return { x: el.x + sobra, z: el.z + meio }
  return { x: el.x + meio, z: el.z }
}

const lugar = (el) => Object.fromEntries(['id', 'rot', 'movel', 'grupo', 'nome'].filter((k) => el[k] !== undefined).map((k) => [k, el[k]]))

/** Embute a lava-louças: a caixa com a frente igual à dos armários vizinhos e a textura dela. */
export function embutirLavaLoucas(projeto, el) {
  const v = vizinhoDaLavaLoucas(projeto, el), L = limitar(el.L + 4, 440, 640), { x, z } = noMesmoLugar(el, L, v.P)
  const novo = { ...lugar(el), tipo: 'caixa', embutido: 'lavalouca', medidaTotal: true, x, y: 0, z, L, A: v.A, P: v.P, R: v.R, e: 18, n: 1, D: 0, N: 0, fundo: false, matCaixa: 'mdf', ...(v.matPortas ? { matPortas: v.matPortas } : {}), ...v.frente }
  return { novo, tex: v.tex }
}

/** Volta para a lava-louças de inox aparente, no mesmo vão. */
export function desembutirLavaLoucas(el) {
  const L = limitar(el.L - 4, 450, 620), P = limitar(el.P - 30, 500, 600), { x, z } = noMesmoLugar(el, L, P)
  return { ...lugar(el), tipo: 'aparelho', ap: 'lavalouca', acab: 'inox', x, y: 0, z, L, A: limitar(el.A - 5, 800, 870), P }
}
