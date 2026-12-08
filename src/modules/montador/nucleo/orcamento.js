import { GRUPOS } from './custo.js'
import { fmt } from './producao.js'

// Partes puras do "Salvar no orçamento" (espelho de app/modules/montador/services/orcamento.py):
// medidas totais, lista de materiais congelada e as linhas do custo que mudaram.

export const AMBIENTES = ['Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Lavanderia']
export const CODIGO_ORCAMENTO = /^ORC-\d{4}-\d{3,6}$/

/** Largura × altura × profundidade da caixa de todos os elementos, em mm. */
export function medidasTotais(projeto) {
  const els = projeto.elementos
  if (!els.length) return 'sem elementos'
  const ext = (k, d) => Math.max(...els.map((e) => (e[k] || 0) + e[d])) - Math.min(...els.map((e) => e[k] || 0))
  return `${fmt(ext('x', 'L'))} × ${fmt(ext('y', 'A'))} × ${fmt(ext('z', 'P'))} mm`
}

/** Lista de materiais por grupo do custo, multiplicada pela quantidade do item. */
export function materiais(calc, quantidade) {
  return GRUPOS.map((nome) => ({ nome, itens: calc.linhas.filter((l) => l.grupo === nome).map((l) => ({ nome: l.nome, qtd: l.qtd * quantidade, un: l.un })) })).filter((g) => g.itens.length)
}

/** Linhas do custo cujo total mudou, entrou ou saiu. */
export function linhasMudadas(antes, agora) {
  const mapa = (c) => new Map(c.linhas.map((l) => [`${l.grupo}|${l.nome}`, l]))
  const a = mapa(antes), b = mapa(agora)
  const r2 = (v) => Math.round(v * 100) / 100
  return [...new Set([...a.keys(), ...b.keys()])].map((k) => {
    const [grupo, nome] = k.split('|')
    return { grupo, nome, antes: a.get(k)?.total || 0, agora: b.get(k)?.total || 0 }
  }).filter((l) => r2(l.antes) !== r2(l.agora))
}
