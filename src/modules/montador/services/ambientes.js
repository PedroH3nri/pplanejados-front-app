// Estilos do montador e ambientes salvos (planta e móveis juntos) na API.
import { api } from '@/services/api'

const ESTILOS = '/montador/estilos'
const BASE = '/montador/ambientes'
const COPIADO = 'montador.ambienteCopiado'

export const listarEstilos = (todos = false) => api.get(ESTILOS, todos ? { todos: true } : {})
export const salvarEstilo = (estilo) => api.put(`${ESTILOS}/${encodeURIComponent(estilo.id)}`, estilo)

export const listarAmbientes = (filtro = {}) => api.get(BASE, filtro)
export const salvarAmbiente = (dados) => api.post(BASE, dados)
export const atualizarAmbiente = (id, dados) => api.put(`${BASE}/${id}`, dados)
export const abrirAmbiente = (id) => api.get(`${BASE}/${id}`)
export const duplicarAmbiente = (id) => api.post(`${BASE}/${id}/duplicar`)
export const apagarAmbiente = (id) => api.delete(`${BASE}/${id}`)

/** Se a IA está configurada e quantas gerações restam hoje. */
export const situacaoIa = () => api.get(`${BASE}/gerar-ia`)
/** Arranjo do cômodo pela IA (planta resumida, tipo, estilo, respostas, origem e correção). */
export const arranjoIa = (dados) => api.post(`${BASE}/gerar-ia/arranjo`, dados)
/** Um móvel do arranjo montado pela IA elemento por elemento (com a tentativa anterior e avisos). */
export const montarMovelIa = (geracaoId, indice, dados) => api.post(`${BASE}/gerar-ia/${encodeURIComponent(geracaoId)}/moveis/${encodeURIComponent(indice)}`, dados)

/** Guarda o ambiente copiado (só id e nome) para colar no cômodo de outro orçamento. */
export function copiarAmbiente({ id, nome }) {
  localStorage.setItem(COPIADO, JSON.stringify({ id, nome }))
}

/** Ambiente copiado, ou null. */
export function ambienteCopiado() {
  try {
    const c = JSON.parse(localStorage.getItem(COPIADO) || 'null')
    return c && Number.isInteger(c.id) ? { id: c.id, nome: String(c.nome || '').slice(0, 80) } : null
  } catch {
    return null
  }
}
