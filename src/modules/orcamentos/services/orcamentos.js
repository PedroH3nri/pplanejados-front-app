import { api } from '@/services/api'

const base = (id) => `/orcamentos/${id}`

export const listarOrcamentos = (params) => api.get('/orcamentos', params)
export const opcoesOrcamento = () => api.get('/orcamentos/opcoes')
export const criarOrcamento = (dados) => api.post('/orcamentos', dados)
export const obterOrcamento = (id) => api.get(base(id))
export const adicionarComodo = (id) => api.post(`${base(id)}/comodos`)
export const atualizarComodo = (id, comodoId, dados) => api.patch(`${base(id)}/comodos/${comodoId}`, dados)
export const salvarPlantaDoComodo = (id, comodoId, planta) => api.put(`${base(id)}/comodos/${comodoId}/planta`, planta)
export const removerComodo = (id, comodoId) => api.delete(`${base(id)}/comodos/${comodoId}`)
export const fotoDoOrcamento = (id, fotoId) => api.arquivo(`${base(id)}/fotos/${fotoId}`)
export const removerFoto = (id, fotoId) => api.delete(`${base(id)}/fotos/${fotoId}`)

export function enviarFoto(id, comodoId, arquivo) {
  const corpo = new FormData()
  corpo.append('foto', arquivo)
  return api.post(`${base(id)}/comodos/${comodoId}/fotos`, corpo)
}

// Móveis do montador no orçamento (cada salvar congela uma versão no back).
export const listarMoveis = (id) => api.get(`${base(id)}/moveis`)
export const salvarMovel = (id, comodoId, dados) => api.post(`${base(id)}/comodos/${comodoId}/moveis`, dados)
export const versoesDoMovel = (id, item) => api.get(`${base(id)}/moveis/${item}/versoes`)
export const projetoDaVersao = (id, retratoId) => api.get(`${base(id)}/versoes/${retratoId}/projeto`)
export const recalcularVersao = (id, retratoId) => api.post(`${base(id)}/versoes/${retratoId}/recalcular`)
export const removerMovel = (id, item) => api.delete(`${base(id)}/moveis/${item}`)
export const fotosDaObra = (id, item) => api.get(`${base(id)}/moveis/${item}/fotos-obra`)
export const guardarFotoDaObra = (id, item, dados) => api.post(`${base(id)}/moveis/${item}/fotos-obra`, dados)
// Imagens do modo render na folha da proposta (até 6 por móvel; só no rascunho).
export const rendersDoMovel = (id, item) => api.get(`${base(id)}/moveis/${item}/renders`)
export const rendersDoOrcamento = (id) => api.get(`${base(id)}/renders`)
export const guardarRender = (id, item, dados) => api.post(`${base(id)}/moveis/${item}/renders`, dados)
export const removerRender = (id, item, renderId) => api.delete(`${base(id)}/moveis/${item}/renders/${renderId}`)

// Proposta: desconto, indicação, pagamento, aprovação, envio e versões (valores sempre calculados no back).
export const obterProposta = (id) => api.get(`${base(id)}/proposta`)
export const atualizarProposta = (id, dados) => api.patch(`${base(id)}/proposta`, dados)
export const pedirAprovacao = (id) => api.post(`${base(id)}/proposta/pedir-aprovacao`)
export const aprovarProposta = (id) => api.post(`${base(id)}/proposta/aprovar`)
export const enviarProposta = (id) => api.post(`${base(id)}/enviar`)
export const novaVersao = (id) => api.post(`${base(id)}/nova-versao`)
export const versaoEnviada = (id, numero) => api.get(`${base(id)}/versoes/${numero}`)
