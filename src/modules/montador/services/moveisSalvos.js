// Móveis salvos (biblioteca do montador) na API: guardar uma cópia, listar, usar e ver a foto.
import { api } from '@/services/api'

const BASE = '/montador/moveis-salvos'
export const AMBIENTES_MOVEL = ['Cozinhas', 'Dormitórios', 'Salas', 'Banheiros', 'Escritórios', 'Outros']

export const listarMoveisSalvos = (filtro = {}) => api.get(BASE, filtro)
export const salvarMovelSalvo = (dados) => api.post(BASE, dados)
export const abrirMovelSalvo = (id) => api.get(`${BASE}/${id}`)
export const usarMovelSalvo = (id) => api.post(`${BASE}/${id}/usar`)
export const fotoMovelSalvo = (id) => api.get(`${BASE}/${id}/foto`)
