import { api } from '@/services/api'

export const listarClientes = (params) => api.get('/clientes', params)
export const obterCliente = (id) => api.get(`/clientes/${id}`)
export const historicoCliente = (id) => api.get(`/clientes/${id}/historico`)
// Consulta auditada: o back registra quem viu CPF/CNPJ e endereço completos.
export const dadosPessoais = (id) => api.get(`/clientes/${id}/dados-pessoais`)
