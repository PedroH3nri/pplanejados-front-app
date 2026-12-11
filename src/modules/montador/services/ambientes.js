// Estilos do montador e ambientes salvos (planta e móveis juntos) na API.
import { api, ErroApi } from '@/services/api'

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
const ESPERA = 2000
/** A IA pode levar até 5 min por chamada e o back corrige sozinho; aqui só desiste bem depois. */
export const LIMITE_DA_IA = 15 * 60 * 1000
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms))

/** Começa um trabalho da IA no servidor e pergunta a cada 2 s até ficar pronto, falhar ou passar do limite. */
async function acompanhar(iniciar, ver, oQue, { esperar = dormir, agora = () => Date.now() } = {}) {
  const inicio = await iniciar()
  const fim = agora() + LIMITE_DA_IA
  for (;;) {
    await esperar(ESPERA)
    const r = await ver(inicio)
    if (r?.estado !== 'pensando') return r
    if (agora() > fim) throw new ErroApi(504, `a IA passou de ${LIMITE_DA_IA / 60000} min ${oQue}.`)
  }
}

/**
 * Arranjo do cômodo pela IA (planta resumida, tipo, estilo, respostas, origem e ajuste). O back
 * pensa em segundo plano e já corrige o que a conferência achar.
 */
export const arranjoIa = (dados, opcoes) => acompanhar(
  () => api.post(`${BASE}/gerar-ia/arranjo/iniciar`, dados),
  ({ geracao_id: id }) => api.get(`${BASE}/gerar-ia/${encodeURIComponent(id)}/arranjo`),
  'pensando o arranjo', opcoes,
)

/** Um móvel do arranjo montado pela IA elemento por elemento; o back corrige até 3 vezes. */
export function montarMovelIa(geracaoId, indice, dados, opcoes) {
  const url = `${BASE}/gerar-ia/${encodeURIComponent(geracaoId)}/moveis/${encodeURIComponent(indice)}`
  return acompanhar(() => api.post(`${url}/iniciar`, dados), () => api.get(url), 'montando o móvel', opcoes)
}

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
