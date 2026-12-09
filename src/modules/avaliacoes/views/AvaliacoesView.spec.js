import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import AvaliacoesView from './AvaliacoesView.vue'

vi.mock('../services/avaliacoes', async (original) => ({
  ...(await original()),
  listarAvaliacoes: vi.fn(),
  resumoAvaliacoes: vi.fn(),
  aprovarAvaliacao: vi.fn(),
  arquivarAvaliacao: vi.fn(),
  reenviarLink: vi.fn(),
}))
vi.mock('@/services/api', async (original) => ({ ...(await original()), api: { arquivo: vi.fn().mockResolvedValue(new Blob()) } }))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
import { confirmar } from '@/components/global/feedback/confirmar'
import { aprovarAvaliacao, arquivarAvaliacao, listarAvaliacoes, reenviarLink, resumoAvaliacoes } from '../services/avaliacoes'

enableAutoUnmount(afterEach)
URL.createObjectURL = vi.fn(() => 'blob:x')
URL.revokeObjectURL = vi.fn()

const avaliacao = (extra = {}) => ({
  id: 'a1', montagem_id: 'm1', montagem: 'MT-2026-001', cliente: 'Patrícia Moraes', ambientes: 'Cozinha', situacao: 'aprovar',
  nota: 4, texto: 'Ficou exatamente como no projeto 3D.', nome_publico: 'Patrícia M.', bairro: 'Jardim Central', autoriza_publicar: true,
  foto_id: 'f1', enviado_em: '2026-12-01T12:00:00Z', expira_em: '2026-12-31T12:00:00Z', envios: 1, respondida_em: '2026-12-02T12:00:00Z', moderada_em: null, ...extra,
})

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Bia', perfil: 'vendas', acoes }
  const tela = mount(AvaliacoesView)
  await flushPromises()
  return tela
}
const botao = (tela, texto) => tela.findAll('button').find((b) => b.text() === texto)

describe('AvaliacoesView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarAvaliacoes.mockResolvedValue({ itens: [avaliacao()], total: 1 })
    resumoAvaliacoes.mockResolvedValue({ aprovar: 1, aguardando: 2, publicada: 3, nota_media: 4.5 })
    aprovarAvaliacao.mockResolvedValue({})
    arquivarAvaliacao.mockResolvedValue({})
    reenviarLink.mockResolvedValue({ whatsapp: 'https://wa.me/55' })
  })

  it('abas com contagem e cartão com nota, texto e autorização', async () => {
    const tela = await montar(['ver_site', 'gerir_site'])
    expect(tela.text()).toContain('Para aprovar (1)')
    expect(tela.text()).toContain('Aguardando cliente (2)')
    const cartao = tela.find('.av-card').text()
    expect(cartao).toContain('“Ficou exatamente como no projeto 3D.”')
    expect(cartao).toContain('Patrícia M. · Jardim Central')
    expect(cartao).toContain('Autorizou publicar nome, bairro e foto')
    expect(tela.find('.av-estrelas').attributes('aria-label')).toBe('4 de 5 estrelas')
    expect(tela.findAll('.av-estrelas svg[fill="currentColor"]')).toHaveLength(4)
    await botao(tela, 'Aprovar e publicar').trigger('click')
    await flushPromises()
    expect(aprovarAvaliacao).toHaveBeenCalledWith('a1')
  })

  it('sem autorização não oferece publicar, só arquivar com confirmação', async () => {
    listarAvaliacoes.mockResolvedValue({ itens: [avaliacao({ autoriza_publicar: false })], total: 1 })
    const tela = await montar(['ver_site', 'gerir_site'])
    expect(botao(tela, 'Aprovar e publicar')).toBeUndefined()
    await botao(tela, 'Arquivar').trigger('click')
    await flushPromises()
    expect(confirmar).toHaveBeenCalled()
    expect(arquivarAvaliacao).toHaveBeenCalledWith('a1')
  })

  it('aguardando cliente mostra validade e reenvia o link', async () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null)
    const tela = await montar(['ver_site', 'pedir_avaliacao'])
    listarAvaliacoes.mockResolvedValue({ itens: [avaliacao({ situacao: 'aguardando', nota: null, texto: null })], total: 1 })
    await botao(tela, 'Aguardando cliente (2)').trigger('click')
    await flushPromises()
    expect(listarAvaliacoes).toHaveBeenLastCalledWith({ situacao: 'aguardando', limite: 10, deslocamento: 0 })
    expect(tela.find('.av-espera').text()).toContain('Link vale até 31/12')
    await botao(tela, 'Reenviar no WhatsApp').trigger('click')
    await flushPromises()
    expect(reenviarLink).toHaveBeenCalledWith('m1')
    expect(abrir).toHaveBeenCalled()
    abrir.mockRestore()
  })

  it('quem só vê não tem botões de moderação', async () => {
    const tela = await montar(['ver_site'])
    expect(tela.text()).toContain('Somente leitura')
    expect(botao(tela, 'Arquivar')).toBeUndefined()
  })
})
