import { api } from '@/services/api'

export const listarClientes = (params) => api.get('/clientes', params)
export const obterCliente = (id) => api.get(`/clientes/${id}`)
export const historicoCliente = (id) => api.get(`/clientes/${id}/historico`)
export const atualizarCliente = (id, dados) => api.patch(`/clientes/${id}`, dados)
export const adicionarEndereco = (id, dados) => api.post(`/clientes/${id}/enderecos`, dados)
export const atualizarEndereco = (id, enderecoId, dados) => api.patch(`/clientes/${id}/enderecos/${enderecoId}`, dados)
export const removerEndereco = (id, enderecoId) => api.delete(`/clientes/${id}/enderecos/${enderecoId}`)
export const criarCliente = (dados) => api.post('/clientes', dados)
