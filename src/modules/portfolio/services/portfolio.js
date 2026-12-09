// Chamadas à API do portfólio do site: projetos, opções, publicar e tirar do site.
import { api } from '@/services/api'

export const listarProjetos = (filtro = {}) => api.get('/portfolio', filtro)
export const opcoesPortfolio = () => api.get('/portfolio/opcoes')
export const criarProjeto = (dados) => api.post('/portfolio', dados)
export const salvarProjeto = (id, dados) => api.put(`/portfolio/${id}`, dados)
export const publicarProjeto = (id) => api.post(`/portfolio/${id}/publicar`)
export const tirarDoSite = (id) => api.post(`/portfolio/${id}/tirar`)
export const enderecoFotoProjeto = (montagemId, fotoId) => `/portfolio/montagens/${montagemId}/fotos/${fotoId}`

/** Liga ou desliga a foto na escolha; a ordem dos cliques é a ordem no site (a primeira é a capa). */
export const alternarFoto = (escolhidas, id) => (escolhidas.includes(id) ? escolhidas.filter((f) => f !== id) : [...escolhidas, id])

/** "Natural & acolhedor · 8 fotos". */
export const detalheProjeto = (p) => `${p.estilo} · ${p.fotos.length} ${p.fotos.length === 1 ? 'foto' : 'fotos'}`
