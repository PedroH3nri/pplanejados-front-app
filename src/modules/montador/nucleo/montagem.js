// Seletor "Em módulos / Corpo único": o montador escolhe pelo tamanho do fundo (cabe numa chapa de HDF =
// corpo único; não cabe = em módulos) e o vendedor troca nos dois sentidos. Não guarda nada novo no
// projeto: o estado sai das peças (uma caixa com colunas ou módulos lado a lado).
import { corpoDe, frenteDe, fundoCabeNumaChapa, partesDoFundo } from './geometria.js'
import { emModulos } from './modulos.js'

const FOLGA = 1

/** Caixa que pode virar módulos: de giro, sem giro no ambiente e com mais de uma coluna. */
export const podeSeparar = (el) => el?.tipo === 'caixa' && (el.D || 0) > 0 && el.abertura !== 'correr' && !el.rot && !el.r

/** Módulo candidato a juntar: caixa de uma coluna, de giro e sem giro no ambiente. */
const ehModulo = (el) => el?.tipo === 'caixa' && !(el.D > 0) && el.abertura !== 'correr' && !el.rot && !el.r

/** Módulos encostados lado a lado com o elemento (ele incluído), da esquerda para a direita. */
export function vizinhosLadoALado(elementos, id) {
  const el = elementos.find((o) => o.id === id)
  if (!ehModulo(el)) return []
  const mesmos = elementos.filter((o) => ehModulo(o) && o.movel === el.movel && Math.abs((o.y || 0) - (el.y || 0)) <= FOLGA && Math.abs((o.z || 0) - (el.z || 0)) <= FOLGA)
  const cadeia = [el]
  for (let a = el; (a = mesmos.find((o) => Math.abs((o.x || 0) + o.L - (cadeia[0].x || 0)) <= FOLGA)); ) cadeia.unshift(a)
  for (let b = el; (b = mesmos.find((o) => Math.abs((cadeia.at(-1).x || 0) + cadeia.at(-1).L - (o.x || 0)) <= FOLGA)); ) cadeia.push(b)
  return cadeia.length > 1 ? cadeia : []
}

/** Por que os módulos não juntam num corpo único (vazio quando juntam). */
export function motivoNaoJunta(mods) {
  if (mods.length < 2) return 'Não há outro módulo encostado ao lado deste.'
  const [m] = mods
  const igual = (f) => mods.every((o) => Math.abs(f(o) - f(m)) <= FOLGA)
  if (!igual((o) => o.A) || !igual(corpoDe) || !igual((o) => o.e || 18) || !igual((o) => o.R || 0)) {
    return 'Para juntar num corpo único, os módulos precisam estar lado a lado, encostados, com a mesma altura e a mesma profundidade.'
  }
  return ''
}

/** Junta os módulos numa caixa só, com uma coluna por módulo (o primeiro empresta id, acabamento e posição). */
export function juntarModulos(mods) {
  const [m] = mods
  const interno = mods.map((o) => ({ ...(o.interno?.[0] || { tipo: 'prateleiras', n: o.N || 0 }) }))
  const temInterno = mods.some((o) => o.interno?.length)
  const n = mods.reduce((s, o) => s + (o.n || 0), 0)
  const cfg = mods.flatMap((o) => (o.cfgPortas?.length === (o.n || 0) ? o.cfgPortas : []))
  const { nome, cfgPortas, interno: _i, ...base } = m
  const caixa = { ...base, L: mods.reduce((s, o) => s + o.L, 0), D: mods.length - 1, n, ...(temInterno ? { interno } : {}) }
  if (cfg.length === n && n > 0) caixa.cfgPortas = cfg
  caixa.P = caixa.medidaTotal ? corpoDe(m) + frenteDe(caixa) : corpoDe(m)
  return caixa
}

/** Estado do seletor para o elemento: modo, se é o automático, partes do fundo e o que dá para fazer. */
export function estadoDaMontagem(elementos, id) {
  const el = elementos.find((o) => o.id === id)
  if (podeSeparar(el)) {
    const cabe = fundoCabeNumaChapa(el)
    return { modo: 'unico', auto: cabe, partes: partesDoFundo(el), ids: [el.id], motivo: '' }
  }
  const mods = vizinhosLadoALado(elementos, id)
  if (!mods.length) return null
  const motivo = motivoNaoJunta(mods)
  const junto = motivo ? null : juntarModulos(mods)
  return { modo: 'modulos', auto: motivo ? true : !fundoCabeNumaChapa(junto), partes: junto ? partesDoFundo(junto) : 0, ids: mods.map((o) => o.id), motivo }
}

/** Separa a caixa em módulos para o seletor (um por coluna, mesmo sem interno). */
export const separarParaOSeletor = (el, novoId) => emModulos(el, novoId, { sempre: true })
