// Esticar o móvel inteiro com o Empurrar/Puxar: as peças do lado puxado andam, as que atravessam o
// móvel até ali crescem e as do outro lado ficam paradas (como o Esticar do SketchUp).

import { caixaDe } from './edicao.js'
import { campoDoEixo, empurrarPuxar } from './inferencia.js'

/** Até onde, a partir da face puxada, uma peça conta como "do lado puxado" (mm). */
const FAIXA = 50
const TOL = 1

/** Armários prontos (caixa, gaveteiro, nicho): esticam sozinhos, sem levar o resto do móvel. */
const UNIDADES = new Set(['caixa', 'gaveteiro', 'nicho'])

/**
 * Peças que esticam junto com o elemento id: o móvel inteiro quando ele é feito de chapas.
 * Móvel com armários prontos (a cozinha gerada é um móvel por parede) devolve só o elemento.
 */
export function pecasDoMovel(elementos, id) {
  const ref = elementos.find((o) => o.id === id)
  if (!ref) return []
  const mid = ref.movel || 'm1'
  const pecas = elementos.filter((o) => (o.movel || 'm1') === mid)
  return pecas.some((o) => UNIDADES.has(o.tipo)) ? [ref] : pecas
}

/** Plano de corte do esticar: até 50 mm para dentro da face puxada do elemento de referência. */
function planoDeCorte(ref, eixo, lado) {
  const c = caixaDe(ref), lo = c[`${eixo}0`], hi = c[`${eixo}1`]
  return lado > 0 ? hi - Math.min(hi - lo, FAIXA) : lo + Math.min(hi - lo, FAIXA)
}

/** Peças que se mexem (andam ou crescem) ao puxar a face (eixo, lado) do elemento id. */
export function pecasQueEsticam(pecas, id, eixo, lado) {
  const corte = planoDeCorte(pecas.find((o) => o.id === id), eixo, lado)
  return pecas.filter((o) => (lado > 0 ? caixaDe(o)[`${eixo}1`] >= corte - TOL : caixaDe(o)[`${eixo}0`] <= corte + TOL))
}

/**
 * Patches para esticar as peças junto com o elemento id: a face (eixo, lado) puxada em delta mm.
 * O plano de corte fica a até 50 mm para dentro da face (a espessura da peça, se for chapa).
 * Devolve { patches: { id: patch } } ou { erro }.
 */
export function esticarMovel(elementos, id, eixo, lado, delta, pecas = pecasDoMovel(elementos, id)) {
  const ref = pecas.find((o) => o.id === id)
  if (!ref) return { erro: 'Peça não encontrada.' }
  const corte = planoDeCorte(ref, eixo, lado)
  const patches = {}
  for (const o of pecas) {
    const b = caixaDe(o), a0 = b[`${eixo}0`], a1 = b[`${eixo}1`]
    const anda = lado > 0 ? a0 >= corte - TOL : a1 <= corte + TOL
    const cresce = !anda && (lado > 0 ? a1 >= corte - TOL : a0 <= corte + TOL)
    if (anda) patches[o.id] = { [eixo]: Math.round(o[eixo] + lado * delta) }
    else if (cresce) {
      const r = empurrarPuxar(o, eixo, lado, delta)
      if (r.erro) return r
      patches[o.id] = r.patch
    }
  }
  if (eixo === 'y' && Object.values(patches).some((p) => p.y < 0)) return { erro: 'Passaria do chão.' }
  repartirPortas(pecas, eixo, patches)
  return { patches }
}

const OUTROS = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] }

/**
 * Portas lado a lado num vão só (sem divisória atrás das juntas) ficam iguais depois de esticar,
 * mantendo as folgas entre elas; com divisória, cada porta segue a sua coluna.
 */
function repartirPortas(pecas, eixo, patches) {
  const depois = (o) => ({ ...o, ...(patches[o.id] || {}) })
  const [u, w] = OUTROS[eixo]
  const fileiras = new Map()
  for (const o of pecas) {
    if (o.tipo !== 'porta') continue
    const c = caixaDe(o)
    if (c[`${eixo}1`] - c[`${eixo}0`] <= FAIXA) continue
    const k = [u, w].map((a) => `${Math.round(c[`${a}0`])}:${Math.round(c[`${a}1`])}`).join('|')
    fileiras.set(k, [...(fileiras.get(k) || []), o])
  }
  for (const portas of fileiras.values()) {
    if (portas.length < 2 || !portas.some((o) => patches[o.id])) continue
    const ord = portas.slice().sort((a, b) => caixaDe(depois(a))[`${eixo}0`] - caixaDe(depois(b))[`${eixo}0`])
    const cx = ord.map((o) => caixaDe(depois(o)))
    const ini = cx[0][`${eixo}0`], fim = cx.at(-1)[`${eixo}1`]
    const folgas = cx.slice(1).map((c, i) => c[`${eixo}0`] - cx[i][`${eixo}1`])
    if (folgas.some((f) => f < 0 || f > 10)) continue
    const c0 = cx[0]
    const temDivisoria = pecas.some((o) => {
      if (o.tipo === 'porta') return false
      const b = caixaDe(depois(o)), a0 = b[`${eixo}0`], a1 = b[`${eixo}1`]
      return a1 - a0 <= FAIXA && a0 > ini + FAIXA && a1 < fim - FAIXA && b[`${u}1`] > c0[`${u}0`] && b[`${u}0`] < c0[`${u}1`]
    })
    if (temDivisoria) continue
    const livre = fim - ini - folgas.reduce((s, f) => s + f, 0)
    const larg = Math.floor(livre / ord.length)
    let pos = ini
    ord.forEach((o, i) => {
      const L = i === ord.length - 1 ? Math.round(fim - pos) : larg
      patches[o.id] = { ...(patches[o.id] || {}), [eixo]: Math.round(pos), [campoDoEixo(o, eixo)]: L }
      pos += L + (folgas[i] || 0)
    })
  }
}
