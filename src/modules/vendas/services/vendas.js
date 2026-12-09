import { api } from '@/services/api'

// Fechar venda, parcelas, recebimentos, comprovantes e indicações (módulo vendas do back).
export const fecharVenda = (orcamentoId, dados) => api.post(`/orcamentos/${orcamentoId}/fechar-venda`, dados)
export const vendaDoOrcamento = (orcamentoId) => api.get(`/orcamentos/${orcamentoId}/venda`)
export const listarParcelas = (params) => api.get('/pagamentos', params)
export const resumoPagamentos = () => api.get('/pagamentos/resumo')
export const baixarCsv = (aba) => api.arquivo(`/pagamentos/csv?aba=${encodeURIComponent(aba)}`)
export const comprovante = (parcelaId) => api.arquivo(`/pagamentos/${parcelaId}/comprovante`)
export const listarVendas = (params) => api.get('/vendas', params)
export const pagarIndicacao = (vendaId) => api.post(`/vendas/${vendaId}/indicacao/paga`)

// Recebimento vai como formulário: a data e, se houver, o arquivo do comprovante.
export function receberParcela(parcelaId, recebidaEm, arquivo = null) {
  const corpo = new FormData()
  corpo.append('recebida_em', recebidaEm)
  if (arquivo) corpo.append('comprovante', arquivo)
  return api.post(`/pagamentos/${parcelaId}/receber`, corpo)
}
