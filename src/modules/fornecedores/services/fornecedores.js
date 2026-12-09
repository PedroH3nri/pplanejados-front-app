// Chamadas à API de fornecedores.
import { api } from '@/services/api'

export const listarFornecedores = (filtro = {}) => api.get('/fornecedores', filtro)
export const obterFornecedor = (id) => api.get(`/fornecedores/${id}`)
export const historicoFornecedor = (id) => api.get(`/fornecedores/${id}/historico`)
export const criarFornecedor = (dados) => api.post('/fornecedores', dados)
export const criarFornecedorRapido = (dados) => api.post('/fornecedores/rapido', dados)
export const atualizarFornecedor = (id, dados) => api.patch(`/fornecedores/${id}`, dados)
export const vincularProduto = (id, dados) => api.post(`/fornecedores/${id}/produtos`, dados)
export const desvincularProduto = (id, produtoId) => api.delete(`/fornecedores/${id}/produtos/${produtoId}`)

// Todos os fornecedores ativos (para selects): páginas de 100 até acabar.
export async function todosOsFornecedores() {
  const itens = []
  for (let deslocamento = 0; ; deslocamento += 100) {
    const pagina = await listarFornecedores({ limite: 100, deslocamento })
    itens.push(...pagina.itens)
    if (itens.length >= pagina.total || !pagina.itens.length) return itens
  }
}

// 12.345.678/0001-90.
export const cnpjFormatado = (cnpj) =>
  cnpj && cnpj.length === 14 ? `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}` : cnpj || ''

// (45) 3025-1180 ou (45) 99120-3388.
export function telefoneFormatado(tel) {
  const d = String(tel ?? '').replace(/\D/g, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return tel || ''
}

export const prazoTexto = (dias) => (dias === null || dias === undefined ? '–' : dias === 0 ? 'no mesmo dia' : `${dias} ${dias === 1 ? 'dia' : 'dias'}`)
