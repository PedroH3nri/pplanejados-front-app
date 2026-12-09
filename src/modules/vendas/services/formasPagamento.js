import { api } from '@/services/api'

// Formas de pagamento da empresa: todos que fazem orçamento leem, só o gerente altera.
export const listarFormas = (todas = false) => api.get('/formas-pagamento', todas ? { todas: true } : undefined)
export const criarForma = (dados) => api.post('/formas-pagamento', dados)
export const atualizarForma = (id, dados) => api.patch(`/formas-pagamento/${id}`, dados)
export const removerForma = (id) => api.delete(`/formas-pagamento/${id}`)
