// Modelo visual dos itens da casa na cena: monta o modelo detalhado uma vez por forma (mesmas medidas e opções)
// e devolve cópias que dividem a geometria. A caixa oficial (aparelhos.js) continua valendo para tudo o resto.
import * as THREE from 'three'
import { MODELOS } from './modelos.js'

/** Campos que não mudam a forma do item (posição, giro, nome, ids). */
const FORA_DA_FORMA = new Set(['id', 'x', 'y', 'z', 'rot', 'nome', 'movel', 'comp', 'grupo', 'tipo'])
const moldes = new Map()

/** O item tem modelo detalhado? (item da casa, ou tampo com cooktop) */
export function temModelo(el) {
  return (el?.tipo === 'aparelho' && !!MODELOS[el.ap]) || (el?.tipo === 'painel' && !!el.cooktop)
}

/** A peça da caixa oficial dá lugar ao modelo? No tampo, só a placa e os queimadores do cooktop. */
export function trocaPeloModelo(el, p) {
  return el.tipo === 'painel' ? p.g === 'cooktop' || p.g === 'queimador' : !!p.aparelho
}

/** Cooktop do tampo como item da casa, ocupando a placa que a geometria desenha sobre a pedra. */
export function cooktopDoTampo(el, placa) {
  const rot = ((el.rot || 0) % 360 + 360) % 360, deitado = rot === 90 || rot === 270
  const [dx, dz] = [placa.x1 - placa.x0, placa.z1 - placa.z0]
  return { id: el.id, tipo: 'aparelho', ap: 'cooktop', L: deitado ? dz : dx, A: 8, P: deitado ? dx : dz, bocas: el.cooktop, inducao: !!el.inducao, x: placa.x0, y: placa.y0, z: placa.z0, rot }
}

/** Chave da forma do item: tudo o que muda o desenho, sem posição nem giro. */
export function chaveDaForma(el) {
  const campos = Object.keys(el).filter((k) => !FORA_DA_FORMA.has(k)).sort()
  return JSON.stringify(campos.map((k) => [k, el[k]]))
}

/** Molde do modelo (guardado por forma); nunca vai direto para a cena. */
function molde(el) {
  const chave = chaveDaForma(el)
  if (!moldes.has(chave)) {
    const g = MODELOS[el.ap](el)
    g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix() })
    moldes.set(chave, g)
    if (moldes.size > 400) moldes.delete(moldes.keys().next().value)
  }
  return moldes.get(chave)
}

/** Cópia do modelo do item já girada e posicionada no ambiente (mesma regra de giro da geometria.js). */
export function modeloNoAmbiente(el) {
  const g = molde(el).clone()
  g.matrixAutoUpdate = true
  const rot = ((el.rot || 0) % 360 + 360) % 360
  const desloc = { 0: [0, 0], 90: [0, el.L], 180: [el.L, el.P], 270: [el.P, 0] }[rot] || [0, 0]
  g.rotation.y = THREE.MathUtils.degToRad(rot)
  g.position.set((el.x || 0) + desloc[0], el.y || 0, (el.z || 0) + desloc[1])
  g.userData = { el: el.id, visual: true }
  g.traverse((o) => { if (o.isMesh) o.userData = { el: el.id, visual: true } })
  return g
}
