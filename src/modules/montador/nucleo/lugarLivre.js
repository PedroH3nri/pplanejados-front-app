// Lugar do elemento novo no cômodo (Pedro, 22/12): o que entra num cômodo com paredes nasce dentro dele, num
// espaço livre e perto do que está selecionado, nunca atrás da parede. Funções puras em mm, vistas de cima.
import { caixaDe } from './edicao.js'
import { uniao } from './encosto.js'
import { dentro } from './planta.js'

const PASSO_BUSCA = 50
/** Espaço em volta do elemento novo, para ele não nascer colado nos móveis. */
const RESPIRO = 30
/** Até aqui para fora da parede ainda conta como dentro (peça rente ou medida quebrada). */
const TOLERANCIA = 20

const cruza = (a, b, folga = 0) => ['x', 'y', 'z'].every((k) => a[`${k}0`] < b[`${k}1`] + folga - 1 && b[`${k}0`] < a[`${k}1`] + folga - 1)
const mover = (c, dx, dz) => ({ ...c, x0: c.x0 + dx, x1: c.x1 + dx, z0: c.z0 + dz, z1: c.z1 + dz })
const meioDe = (c) => [(c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2]

/** Cantos do cômodo: os da planta ou, sem planta, os do retângulo L × P. */
const cantosDe = (amb) => amb.planta?.cantos || [[0, 0], [amb.L, 0], [amb.L, amb.P], [0, amb.P]]

/** O meio da caixa está dentro do cômodo? */
export const meioDentro = (amb, c) => dentro({ cantos: cantosDe(amb) }, ...meioDe(c))

/** A caixa cabe inteira entre as paredes, com 'tol' mm de tolerância? */
function cabeNoPiso(cantos, c, tol = 1) {
  const tx = Math.min(tol, (c.x1 - c.x0) / 2 - 0.1), tz = Math.min(tol, (c.z1 - c.z0) / 2 - 0.1)
  const x0 = c.x0 + tx, x1 = c.x1 - tx, z0 = c.z0 + tz, z1 = c.z1 - tz
  const planta = { cantos }
  if (![[x0, z0], [x1, z0], [x1, z1], [x0, z1]].every(([x, z]) => dentro(planta, x, z))) return false
  return !cantos.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1)
}

/** Colunas e paredes internas da planta como caixas do chão ao teto. */
function fixosDaPlanta(planta) {
  const alto = { y0: 0, y1: 1e5 }
  const colunas = (planta?.colunas || []).map((c) => {
    const mx = c.largura / 2, mz = (c.formato === 'redonda' ? c.largura : c.prof) / 2
    return { ...alto, x0: c.x - mx, x1: c.x + mx, z0: c.z - mz, z1: c.z + mz }
  })
  const internas = (planta?.internas || []).flatMap((w) => w.pontos.slice(1).map((b, i) => {
    const a = w.pontos[i], e = (w.espessura || 100) / 2
    return { ...alto, x0: Math.min(a[0], b[0]) - e, x1: Math.max(a[0], b[0]) + e, z0: Math.min(a[1], b[1]) - e, z1: Math.max(a[1], b[1]) + e }
  }))
  return [...colunas, ...internas]
}

/** Posição de busca de min a max, de 50 em 50, com a ponta incluída. */
function passos(min, max) {
  const out = []
  for (let v = Math.ceil(min); v < max; v += PASSO_BUSCA) out.push(v)
  if (max >= min) out.push(Math.floor(max))
  return out
}

/**
 * Quanto andar (dx, dz) para a caixa ficar dentro do cômodo no lugar livre mais perto de 'perto' ([x, z]).
 * Com 'naParede', tenta antes sem mudar o z (item que fica na parede do fundo). Sem lugar livre, fica dentro
 * do cômodo mesmo em cima de outro móvel (livre: false). null quando não cabe entre as paredes.
 */
export function lugarNoComodo(amb, caixa, ocupado, perto, naParede = false) {
  const cantos = cantosDe(amb), xs = cantos.map((c) => c[0]), zs = cantos.map((c) => c[1])
  const L = caixa.x1 - caixa.x0, P = caixa.z1 - caixa.z0
  const candidatos = []
  for (const x of passos(Math.min(...xs), Math.max(...xs) - L)) {
    for (const z of [...passos(Math.min(...zs), Math.max(...zs) - P), ...(naParede ? [caixa.z0] : [])]) {
      const c = mover(caixa, x - caixa.x0, z - caixa.z0), [mx, mz] = meioDe(c)
      candidatos.push({ c, d: Math.hypot(mx - perto[0], mz - perto[1]), parede: naParede && z === caixa.z0 })
    }
  }
  candidatos.sort((a, b) => b.parede - a.parede || a.d - b.d)
  let ocupada = null
  for (const { c } of candidatos) {
    if (!cabeNoPiso(cantos, c)) continue
    if (!ocupado.some((o) => cruza(c, o, RESPIRO))) return { dx: c.x0 - caixa.x0, dz: c.z0 - caixa.z0, livre: true }
    ocupada ||= c
  }
  return ocupada && { dx: ocupada.x0 - caixa.x0, dz: ocupada.z0 - caixa.z0, livre: false }
}

/**
 * Elementos novos (ids) que caíram fora do cômodo entram nele, juntos, no lugar livre mais perto da caixa
 * 'junto' (a seleção de antes) ou do meio do cômodo. Quem já está dentro não se mexe. Devolve
 * { projeto, entrou, livre, cabe }.
 */
export function trazerParaDentro(projeto, ids, { junto = null, naParede = false } = {}) {
  const amb = projeto.amb, novos = projeto.elementos.filter((el) => ids.includes(el.id))
  const parado = { projeto, entrou: false, livre: true, cabe: true }
  if (!amb || !novos.length) return parado
  const cantos = cantosDe(amb), caixa = uniao(novos.map(caixaDe)), fixos = fixosDaPlanta(amb.planta)
  if (cabeNoPiso(cantos, caixa, TOLERANCIA) && !fixos.some((o) => cruza(caixa, o))) return parado
  // tapete fica no chão e revestimento fica na parede: nenhum dos dois ocupa o lugar de um móvel
  const soltos = (el) => el.tipo === 'aparelho' && ['tapete', 'parede'].includes(el.ap)
  const vizinhos = novos.every(soltos) ? [] : projeto.elementos.filter((el) => !ids.includes(el.id) && !soltos(el)).map(caixaDe)
  const xs = cantos.map((c) => c[0]), zs = cantos.map((c) => c[1])
  const meio = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]
  const r = lugarNoComodo(amb, caixa, [...vizinhos, ...fixos], junto && meioDentro(amb, junto) ? meioDe(junto) : meio, naParede)
  if (!r) return { ...parado, livre: false, cabe: false }
  const elementos = projeto.elementos.map((el) => (ids.includes(el.id) ? { ...el, x: Math.round(el.x + r.dx), z: Math.round(el.z + r.dz) } : el))
  return { projeto: { ...projeto, elementos }, entrou: true, livre: r.livre, cabe: true }
}
