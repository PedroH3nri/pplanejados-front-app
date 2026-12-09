// Chamadas à API do estoque: resumo, movimentos, ajustes, notas, retalhos e chapas para o montador.
import { api } from '@/services/api'

export const resumoEstoque = () => api.get('/estoque/resumo')
export const listarMovimentos = (filtro = {}) => api.get('/estoque/movimentos', filtro)
export const ajustarEstoque = (dados) => api.post('/estoque/ajustes', dados)
export const listarNotas = (filtro = {}) => api.get('/estoque/notas', filtro)
export const obterNota = (id) => api.get(`/estoque/notas/${id}`)
export const lancarNota = (dados) => api.post('/estoque/notas', dados)
export const estornarNota = (id, motivo) => api.post(`/estoque/notas/${id}/estorno`, { motivo })
export const fornecedoresDoProduto = (id) => api.get(`/estoque/produtos/${id}/fornecedores`)
export const chapasDoEstoque = () => api.get('/estoque/chapas')

export const TIPOS_MOVIMENTO = {
  entrada: { rotulo: 'Entrada de nota', classe: 'tag ok' },
  estorno: { rotulo: 'Estorno de nota', classe: 'tag er' },
  ajuste: { rotulo: 'Ajuste de inventário', classe: 'tag wn' },
  baixa: { rotulo: 'Baixa no corte', classe: 'tag ac' },
}

// Rateio do frete pelo valor de cada item (igual ao back), para a prévia da nota.
export function ratearFrete(frete, itens) {
  const centavos = Math.round(Number(frete || 0) * 100)
  let pesos = itens.map((i) => Number(i.quantidade || 0) * Number(i.custo_unitario || 0))
  if (!pesos.some((p) => p > 0)) pesos = itens.map((i) => Number(i.quantidade || 0))
  const total = pesos.reduce((a, b) => a + b, 0)
  if (!total) return itens.map(() => 0)
  const partes = pesos.map((p) => Math.round((centavos * p) / total))
  partes[partes.length - 1] += centavos - partes.reduce((a, b) => a + b, 0)
  return partes.map((c) => c / 100)
}

export const listarRetalhos = (filtro = {}) => api.get('/estoque/retalhos', filtro)

export const SITUACOES_RETALHO = {
  livre: { rotulo: 'Livre', classe: 'tag ok' },
  reservado: { rotulo: 'Reservado', classe: 'tag ac' },
  usado: { rotulo: 'Usado', classe: 'tag' },
}
