import { api } from '@/services/api'

export const listarFunil = (params) => api.get('/negociacoes', params)
export const obterNegociacao = (id) => api.get(`/negociacoes/${id}`)
export const criarNegociacao = (dados) => api.post('/negociacoes', dados)
export const mudarEtapa = (id, dados) => api.post(`/negociacoes/${id}/etapa`, dados)
export const registrarContato = (id, dados) => api.post(`/negociacoes/${id}/interacoes`, dados)
export const lerConfigurador = (mensagem) => api.post('/negociacoes/configurador/ler', { mensagem })
export const importarConfigurador = (dados) => api.post('/negociacoes/configurador', dados)
