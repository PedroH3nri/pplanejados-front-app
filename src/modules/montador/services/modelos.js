// Modelos de móvel (templates paramétricos) na API: guardados para toda a empresa.
import { api } from '@/services/api'

const BASE = '/montador/modelos'

export const listarModelos = () => api.get(BASE)
export const salvarModelo = (dados) => api.post(BASE, dados)
export const apagarModelo = (id) => api.delete(`${BASE}/${encodeURIComponent(id)}`)
