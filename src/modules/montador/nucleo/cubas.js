// Cuba da pia como eletrodoméstico: ela entra pela lista de aparelhos, e o tampo onde ela é
// apoiada ganha o recorte (o mesmo campo cuba/cubaX/cubaZ que o back usa na marmoraria e no custo).
// Funções puras sobre o JSON do projeto.
import { ATRAS_DA_CUBA, MEDIDAS_PADRAO } from './aparelhos.js'
import { caixaDe } from './edicao.js'
import { recortesTampo } from './geometria.js'

/** Recorte que cada modelo de cuba pede no tampo. */
export const FURO_DA_CUBA = { cuba: 'simples', cubadupla: 'dupla' }
const CUBA_DO_FURO = { simples: 'cuba', dupla: 'cubadupla' }
const ALTURA_TOLERADA = 40

/** É uma cuba da lista de eletrodomésticos? */
export const ehCuba = (el) => el.tipo === 'aparelho' && !!FURO_DA_CUBA[el.ap]

/** É um tampo (chapa ou pedra deitada, sem giro) que aceita recorte? */
const ehTampo = (el) => el.tipo === 'painel' && el.orient === 'horizontal' && !(el.rot % 360)

/** Centro da bacia da cuba no ambiente (x da esquerda, z da parede), já com o giro. */
export function centroDaCuba(el) {
  const c = caixaDe(el), meio = ATRAS_DA_CUBA + (el.P - ATRAS_DA_CUBA) / 2
  const rot = (el.rot || 0) % 360
  if (rot === 90) return { x: c.x0 + meio, z: c.z0 + el.L / 2 }
  if (rot === 180) return { x: c.x0 + el.L / 2, z: c.z1 - meio }
  if (rot === 270) return { x: c.x1 - meio, z: c.z0 + el.L / 2 }
  return { x: c.x0 + el.L / 2, z: c.z0 + meio }
}

/** Tampo em que a cuba está apoiada: o centro cai dentro dele e a borda fica na altura de cima. */
export function tampoDaCuba(elementos, cuba) {
  const { x, z } = centroDaCuba(cuba)
  return elementos.find((t) => ehTampo(t) && x > t.x && x < t.x + t.L && z > t.z && z < t.z + t.P && Math.abs(cuba.y - (t.y + t.e)) <= ALTURA_TOLERADA) || null
}

/** Põe o recorte certo em cada tampo pelas cubas apoiadas nele; tampo sem cuba fica sem recorte de cuba. */
export function ligarCubas(projeto) {
  const els = projeto.elementos
  const ligacao = new Map()
  for (const c of els.filter(ehCuba)) {
    const t = tampoDaCuba(els, c)
    if (t && !ligacao.has(t.id)) ligacao.set(t.id, c)
  }
  let mudou = false
  const elementos = els.map((t) => {
    if (!ehTampo(t)) return t
    const c = ligacao.get(t.id)
    const alvo = c ? { cuba: FURO_DA_CUBA[c.ap], cubaX: Math.round(centroDaCuba(c).x - t.x), cubaZ: Math.round(centroDaCuba(c).z - t.z) } : { cuba: 'nenhum' }
    if ((t.cuba || 'nenhum') === alvo.cuba && (!c || (t.cubaX === alvo.cubaX && t.cubaZ === alvo.cubaZ))) return t
    mudou = true
    const { cubaX: _x, cubaZ: _z, ...resto } = t
    return { ...resto, ...alvo }
  })
  return mudou ? { ...projeto, elementos } : projeto
}

/** Projeto antigo (cuba desenhada pelo tampo): cria a cuba de eletrodoméstico em cima do recorte. */
export function migrarCubas(projeto) {
  const novos = []
  let n = projeto.elementos.reduce((m, el) => Math.max(m, Number(/^e(\d+)$/.exec(el.id)?.[1] || 0)), 0)
  for (const t of projeto.elementos) {
    if (!ehTampo(t) || !t.cuba || t.cuba === 'nenhum') continue
    if (projeto.elementos.some((c) => ehCuba(c) && tampoDaCuba([t], c))) continue
    const r = recortesTampo(t).find((x) => x.tipo === 'cuba')
    const ap = CUBA_DO_FURO[t.cuba]
    if (!r || !ap) continue
    const { L, A, P } = MEDIDAS_PADRAO[ap]
    const meio = ATRAS_DA_CUBA + (P - ATRAS_DA_CUBA) / 2
    n += 1
    novos.push({ id: `e${n}`, tipo: 'aparelho', ap, L, A, P, x: Math.round(t.x + r.cx - L / 2), y: t.y + t.e, z: Math.round(t.z + r.cz - meio), rot: 0, ...(t.movel ? { movel: t.movel } : {}) })
  }
  return novos.length ? { ...projeto, elementos: [...projeto.elementos, ...novos] } : projeto
}

/** Onde a cuba nova entra: em cima do tampo escolhido (ou do primeiro), a um quarto da largura. */
export function cubaNoTampo(elementos, ap, preferido) {
  const t = (preferido && ehTampo(preferido) ? preferido : null) || elementos.find(ehTampo)
  if (!t) return null
  const { L, P } = MEDIDAS_PADRAO[ap]
  const cx = Math.max(L / 2, Math.min(t.L - L / 2, t.L / 4))
  const z = Math.max(0, Math.round((t.P - P) / 2))
  return { x: Math.round(t.x + cx - L / 2), y: t.y + t.e, z: t.z + z, ...(t.movel ? { movel: t.movel } : {}) }
}
