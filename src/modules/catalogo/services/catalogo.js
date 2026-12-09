// Chamadas à API de categorias e produtos (Inventário).
import { api } from '@/services/api'

export const listarCategorias = (inativas = false) => api.get('/catalogo/categorias', { inativas: inativas || undefined })
export const criarCategoria = (dados) => api.post('/catalogo/categorias', dados)
export const atualizarCategoria = (id, dados) => api.patch(`/catalogo/categorias/${id}`, dados)

export const listarProdutos = (filtro = {}) => api.get('/catalogo/produtos', filtro)
export const obterProduto = (id) => api.get(`/catalogo/produtos/${id}`)
export const criarProduto = (dados) => api.post('/catalogo/produtos', dados)
export const criarProdutoRapido = (dados) => api.post('/catalogo/produtos/rapido', dados)
export const atualizarProduto = (id, dados) => api.patch(`/catalogo/produtos/${id}`, dados)
export const fotoDoProduto = (id) => api.arquivo(`/catalogo/produtos/${id}/foto`)

export function trocarFoto(id, arquivo) {
  const corpo = new FormData()
  corpo.append('foto', arquivo)
  return api.put(`/catalogo/produtos/${id}/foto`, corpo)
}

// Todos os produtos ativos (para selects de nota e pedido): páginas de 100 até acabar.
export async function todosOsProdutos(filtro = {}) {
  const itens = []
  for (let deslocamento = 0; ; deslocamento += 100) {
    const pagina = await listarProdutos({ ...filtro, limite: 100, deslocamento })
    itens.push(...pagina.itens)
    if (itens.length >= pagina.total || !pagina.itens.length) return itens
  }
}
