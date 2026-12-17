import { GRUPOS } from './custo.js'
import { fmt } from './producao.js'
import { pecasNoAmbiente } from './geometria.js'

// Partes puras do "Salvar no orçamento" (espelho de app/modules/montador/services/orcamento.py):
// medidas totais, lista de materiais congelada e as linhas do custo que mudaram.

export const AMBIENTES = ['Cozinha', 'Banheiro', 'Quarto', 'Sala', 'Lavanderia']
export const CODIGO_ORCAMENTO = /^ORC-\d{4}-\d{3,6}$/

// Puxador, cooktop, cuba, rodabanca e recortes saem da medida: ela é a do móvel, não a dos acessórios.
const FORA_DA_MEDIDA = new Set(['puxador', 'cooktop', 'queimador', 'cuba', 'rodabanca', 'recorte'])

/** Caixa (x0..z1, em mm) que envolve as peças do móvel, sem puxadores nem acessórios; null sem peças. */
export function caixaDasPecas(pecas) {
  const ps = pecas.filter((p) => !FORA_DA_MEDIDA.has(p.g))
  if (!ps.length) return null
  const ext = (a, b) => [Math.min(...ps.map((p) => p[a])), Math.max(...ps.map((p) => p[b]))]
  const [x0, x1] = ext('x0', 'x1'), [y0, y1] = ext('y0', 'y1'), [z0, z1] = ext('z0', 'z1')
  return [x0, x1, y0, y1, z0, z1].every(Number.isFinite) ? { x0, x1, y0, y1, z0, z1 } : null
}

/** Largura × altura × profundidade do móvel pelas peças de verdade (com o giro e a orientação de cada chapa), em mm. */
export function medidasTotais(projeto) {
  const els = projeto.elementos.filter((el) => el.tipo !== 'aparelho')
  if (!els.length) return 'sem elementos'
  const c = caixaDasPecas(els.flatMap((el) => pecasNoAmbiente(el)))
  if (!c) return 'a conferir'
  return `${fmt(c.x1 - c.x0)} × ${fmt(c.y1 - c.y0)} × ${fmt(c.z1 - c.z0)} mm`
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
