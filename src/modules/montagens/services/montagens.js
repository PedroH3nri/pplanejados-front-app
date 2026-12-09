// Chamadas à API das montagens: cartões, passos, agenda da equipe, fotos e pedido de avaliação.
import { api } from '@/services/api'
import { hojeIso } from '@/services/formatos'

export const listarMontagens = (filtro = {}) => api.get('/montagens', filtro)
export const avancarMontagem = (id) => api.post(`/montagens/${id}/avancar`)
export const agendarMontagem = (id, dados) => api.put(`/montagens/${id}/agenda`, dados)
export const pedirAvaliacao = (id) => api.post(`/montagens/${id}/avaliacao`)
export const removerFotoMontagem = (id, fotoId) => api.delete(`/montagens/${id}/fotos/${fotoId}`)
export const enderecoFotoMontagem = (id, fotoId) => `/montagens/${id}/fotos/${fotoId}`
export const listarEquipes = () => api.get('/equipe/equipes')

export function enviarFotoMontagem(id, arquivo) {
  const corpo = new FormData()
  corpo.append('foto', arquivo)
  return api.post(`/montagens/${id}/fotos`, corpo)
}

export const PASSOS = ['Entrega', 'Montagem', 'Ajustes', 'Vistoria', 'Entregue']
export const ENTREGUE = 4
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/** "qua, 09/12" a partir de uma data (AAAA-MM-DD) ou de um instante da API (dia de Brasília). */
export function diaDaSemana(iso) {
  const dia = iso.length > 10 ? hojeIso(new Date(iso)) : iso
  const [a, m, d] = dia.split('-').map(Number)
  return `${DIAS[new Date(a, m - 1, d).getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/** Texto da linha "Próximo" do cartão. */
export function textoProximo(m) {
  if (m.etapa >= ENTREGUE) return m.concluida_em ? `Entregue em ${diaDaSemana(m.concluida_em)}` : 'Entregue'
  if (!m.proximo_em) return `${m.proximo_passo}: dia a combinar`
  const nota = m.proximo_nota ? ` ${m.proximo_nota}` : ''
  return `${m.proximo_passo} ${diaDaSemana(m.proximo_em)}${nota}`
}

/** Texto da pendência do tampo: "Tampo de pedra (MAR-2026-001): marmoraria em gabarito na obra". */
export const textoPendencia = (p) => `Tampo de pedra: marmoraria em ${p.etapa_nome.toLowerCase()}`

/** "Concluir entrega", "Concluir montagem"... */
export const textoConcluir = (m) => `Concluir ${PASSOS[m.etapa].toLowerCase()}`
