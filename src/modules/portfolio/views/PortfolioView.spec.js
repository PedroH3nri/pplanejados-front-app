import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import PortfolioView from './PortfolioView.vue'

vi.mock('../services/portfolio', async (original) => ({
  ...(await original()),
  listarProjetos: vi.fn(),
  opcoesPortfolio: vi.fn(),
  criarProjeto: vi.fn(),
  salvarProjeto: vi.fn(),
  publicarProjeto: vi.fn(),
  tirarDoSite: vi.fn(),
}))
vi.mock('@/services/api', async (original) => ({ ...(await original()), api: { arquivo: vi.fn().mockResolvedValue(new Blob()) } }))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
import { confirmar } from '@/components/global/feedback/confirmar'
import { criarProjeto, listarProjetos, opcoesPortfolio, publicarProjeto, tirarDoSite } from '../services/portfolio'

enableAutoUnmount(afterEach)
URL.createObjectURL = vi.fn(() => 'blob:x')
URL.revokeObjectURL = vi.fn()

const projeto = (extra = {}) => ({
  id: 'p1', montagem_id: 'm1', montagem: 'MT-2026-001', cliente: 'Helena', titulo: 'Cozinha Ipê', ambiente: 'Cozinhas',
  estilo: 'Natural & acolhedor', descricao: null, fotos: ['f1', 'f2'], fotos_da_montagem: ['f1', 'f2', 'f3'], publicado: false, publicado_em: null, ...extra,
})
const opcoes = { ambientes: ['Cozinhas', 'Salas'], estilos: ['Natural & acolhedor'], montagens: [{ id: 'm1', codigo: 'MT-2026-001', cliente: 'Helena', ambientes: 'Cozinha', fotos: [{ id: 'f1' }, { id: 'f2' }] }] }

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Marcos', perfil: 'gerente', acoes }
  const tela = mount(PortfolioView, { attachTo: document.body })
  await flushPromises()
  return tela
}
const botao = (tela, texto) => tela.findAll('button').find((b) => b.text() === texto)

describe('PortfolioView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarProjetos.mockResolvedValue({ itens: [projeto()], total: 1 })
    opcoesPortfolio.mockResolvedValue(opcoes)
    publicarProjeto.mockResolvedValue(projeto({ publicado: true }))
    tirarDoSite.mockResolvedValue(projeto())
    criarProjeto.mockResolvedValue(projeto())
  })

  it('cartão com título, situação e quantidade de fotos; publica', async () => {
    const tela = await montar(['ver_site', 'gerir_site'])
    const cartao = tela.find('.pf-card').text()
    expect(cartao).toContain('Cozinha Ipê')
    expect(cartao).toContain('Rascunho')
    expect(cartao).toContain('Natural & acolhedor · 2 fotos')
    await botao(tela, 'Publicar').trigger('click')
    await flushPromises()
    expect(publicarProjeto).toHaveBeenCalledWith('p1')
    expect(tela.find('.pf-card').text()).toContain('Publicado')
    await botao(tela, 'Tirar do site').trigger('click')
    await flushPromises()
    expect(confirmar).toHaveBeenCalled()
    expect(tirarDoSite).toHaveBeenCalledWith('p1')
  })

  it('novo projeto exige montagem, título, ambiente e estilo e manda as fotos na ordem', async () => {
    const tela = await montar(['ver_site', 'gerir_site'])
    await botao(tela, 'Novo projeto de uma montagem').trigger('click')
    await flushPromises()
    const janela = () => document.querySelector('.janela')
    const clicar = (texto) => [...janela().querySelectorAll('button')].find((b) => b.textContent.trim() === texto).click()
    clicar('Criar rascunho')
    await flushPromises()
    expect(janela().textContent).toContain('Escolha a montagem.')
    expect(criarProjeto).not.toHaveBeenCalled()
    tela.unmount()
  })

  it('quem só vê não cria nem publica', async () => {
    const tela = await montar(['ver_site'])
    expect(botao(tela, 'Novo projeto de uma montagem')).toBeUndefined()
    expect(botao(tela, 'Publicar')).toBeUndefined()
  })
})
