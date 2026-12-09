// Chamadas à API das avaliações: abas, resumo, aprovar ou arquivar e o reenvio do link.
import { api } from '@/services/api'

export const listarAvaliacoes = (filtro = {}) => api.get('/avaliacoes', filtro)
export const resumoAvaliacoes = () => api.get('/avaliacoes/resumo')
export const aprovarAvaliacao = (id) => api.post(`/avaliacoes/${id}/aprovar`)
export const arquivarAvaliacao = (id) => api.post(`/avaliacoes/${id}/arquivar`)
export const reenviarLink = (montagemId) => api.post(`/montagens/${montagemId}/avaliacao`)
export const enderecoFotoAvaliacao = (id) => `/avaliacoes/${id}/foto`

/** Estrelas cheias e vazias para desenhar a nota. */
export const estrelas = (nota) => [1, 2, 3, 4, 5].map((n) => n <= (nota ?? 0))

/** "Patrícia M. · Jardim Central · 09/12" (o que aparece no site, mais a data). */
export const assinatura = (a, dia) => [a.nome_publico, a.bairro, dia].filter(Boolean).join(' · ')
