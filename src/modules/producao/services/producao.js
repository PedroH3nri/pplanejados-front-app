// Chamadas à API da Fábrica: ordens de produção, planos da marcenaria e pedidos da marmoraria.
import { api } from '@/services/api'

export const listarOrdens = (filtro = {}) => api.get('/producao/ordens', filtro)
export const resumoProducao = () => api.get('/producao/resumo')
export const vendasLiberadas = () => api.get('/producao/liberadas')
export const enviarParaMarcenaria = (vendaId) => api.post(`/producao/ordens?venda_id=${encodeURIComponent(vendaId)}`)
export const planoDaOrdem = (id) => api.get(`/producao/ordens/${id}/plano`)
export const avancarOrdem = (id) => api.post(`/producao/ordens/${id}/avancar`)
export const listarMarmoraria = (filtro = {}) => api.get('/producao/marmoraria', filtro)
export const avancarMarmoraria = (id) => api.post(`/producao/marmoraria/${id}/avancar`)

// Nome curto da etapa atual da ordem, para o botão "Concluir ...".
export const ETAPA_CURTA = ['separação', 'corte', 'fita', 'usinagem', 'pré-montagem', 'embalagem']
export const ULTIMA_ETAPA = 6
// Ação de cada etapa do tampo na marmoraria (a última, Instalado, não tem ação).
export const ACAO_MARMORARIA = ['Gabarito tirado', 'Tampo em produção', 'Tampo pronto', 'Tampo instalado']
export const ETAPAS_MARMORARIA = ['Projeto enviado', 'Gabarito na obra', 'Em produção', 'Instalação', 'Instalado']

/** Texto dos móveis da ordem: "2× Aéreo da pia · Balcão". */
export const textoMoveis = (moveis) => moveis.map((m) => (m.quantidade > 1 ? `${m.quantidade}× ${m.nome}` : m.nome)).join(' · ')

/** Texto das chapas da ordem: reservadas, retalhos e a comprar. */
export function textoChapas(ordem) {
  const partes = []
  if (ordem.chapas_reservadas) partes.push(`${ordem.chapas_reservadas} ${ordem.chapas_reservadas === 1 ? 'chapa' : 'chapas'} do estoque`)
  if (ordem.retalhos_reservados) partes.push(`${ordem.retalhos_reservados} ${ordem.retalhos_reservados === 1 ? 'retalho' : 'retalhos'}`)
  const comprar = ordem.a_comprar.reduce((s, c) => s + c.quantidade, 0)
  if (comprar && ordem.etapa <= 1) partes.push(`${comprar} a comprar`)
  return partes.join(' · ') || (ordem.etapa > 1 ? 'material já cortado' : 'sem chapas')
}

/** Link que o QR da etiqueta abre: a peça no móvel da ordem (só números, nenhum dado do cliente). */
export const linkDaPeca = (ordemId, item, n, origem = window.location.origin) =>
  `${origem}/producao/peca/${encodeURIComponent(ordemId)}/${Number(item) || 0}/${Number(n)}`
