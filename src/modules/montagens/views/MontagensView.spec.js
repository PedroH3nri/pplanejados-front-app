import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import MontagensView from './MontagensView.vue'

vi.mock('../services/montagens', async (original) => ({
  ...(await original()),
  listarMontagens: vi.fn(),
  avancarMontagem: vi.fn(),
  pedirAvaliacao: vi.fn(),
}))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
import { confirmar } from '@/components/global/feedback/confirmar'
import { avancarMontagem, listarMontagens, pedirAvaliacao } from '../services/montagens'

enableAutoUnmount(afterEach)

const montagem = (extra = {}) => ({
  id: 'm1', codigo: 'MT-2026-001', venda: 'VEN-2026-001', ordem_id: 'o1', ordem: 'OP-2026-0001', cliente: 'Helena Souza',
  ambientes: 'Cozinha + Sala', bairro: 'Jardim Panorama', moveis: ['Balcão', 'Aéreo'], etapa: 1, etapa_nome: 'Montagem',
  proximo_passo: 'Montagem', equipe_id: 'e1', equipe: 'Maicon e Jean', proximo_em: '2026-12-07', proximo_nota: 'dia 2 de 3',
  atrasada: false, pendencias: [{ codigo: 'MAR-2026-001', titulo: 'Balcão · tampo', etapa_nome: 'Gabarito na obra' }],
  fotos: [], passos: {}, concluida_em: null, avaliacao: null, ...extra,
})

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Jean', perfil: 'marceneiro', acoes }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/montagens', component: MontagensView }, { path: '/montador', component: { template: '<div />' } }, { path: '/producao', component: { template: '<div />' } }] })
  await router.push('/montagens')
  const tela = mount(MontagensView, { global: { plugins: [router] } })
  await flushPromises()
  return { tela, router }
}
const botao = (tela, texto) => tela.findAll('button').find((b) => b.text() === texto)

describe('MontagensView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarMontagens.mockResolvedValue({ itens: [montagem()], total: 1 })
    avancarMontagem.mockResolvedValue(montagem({ etapa: 2, etapa_nome: 'Ajustes', proximo_passo: 'Ajustes', proximo_em: null, proximo_nota: null }))
    pedirAvaliacao.mockResolvedValue({ link: 'https://app/avaliar/x', whatsapp: 'https://wa.me/55119', expira_em: '2027-01-08T00:00:00Z' })
  })

  it('mostra cliente, passos, equipe, próximo e a pendência do tampo', async () => {
    const { tela } = await montar(['ver_montagens', 'editar_montagens', 'ver_producao', 'usar_montador'])
    const cartao = tela.find('.mt-card').text()
    expect(cartao).toContain('Helena Souza')
    expect(cartao).toContain('Cozinha + Sala · Jardim Panorama')
    expect(cartao).toContain('Maicon e Jean')
    expect(cartao).toContain('Montagem seg, 07/12 dia 2 de 3')
    expect(cartao).toContain('Tampo de pedra: marmoraria em gabarito na obra')
    expect(cartao).toContain('Ver na marmoraria')
    expect(tela.findAll('.mt-passos li.feito')).toHaveLength(2)
    expect(listarMontagens).toHaveBeenCalledWith({ entregues: undefined, limite: 10, deslocamento: 0 })
  })

  it('conclui o passo atual e troca o cartão', async () => {
    const { tela } = await montar(['ver_montagens', 'editar_montagens'])
    await botao(tela, 'Concluir montagem').trigger('click')
    await flushPromises()
    expect(avancarMontagem).toHaveBeenCalledWith('m1')
    expect(tela.find('.mt-card').text()).toContain('Concluir ajustes')
  })

  it('vistoria pede confirmação e avisa do tampo pendente', async () => {
    listarMontagens.mockResolvedValue({ itens: [montagem({ etapa: 3, etapa_nome: 'Vistoria', proximo_passo: 'Vistoria' })], total: 1 })
    const { tela } = await montar(['ver_montagens', 'editar_montagens'])
    await botao(tela, 'Concluir vistoria').trigger('click')
    await flushPromises()
    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ texto: expect.stringContaining('tampo de pedra') }))
  })

  it('vendas só vê e pede avaliação de montagem entregue', async () => {
    const abrir = vi.spyOn(window, 'open').mockReturnValue(null)
    listarMontagens.mockResolvedValue({ itens: [montagem({ etapa: 4, etapa_nome: 'Entregue', proximo_passo: null, concluida_em: '2026-11-27T15:00:00Z', pendencias: [] })], total: 1 })
    const { tela } = await montar(['ver_montagens', 'pedir_avaliacao'])
    expect(tela.text()).not.toContain('Agendar')
    expect(tela.text()).toContain('Entregue em sex, 27/11')
    await botao(tela, 'Pedir avaliação no WhatsApp').trigger('click')
    await flushPromises()
    expect(pedirAvaliacao).toHaveBeenCalledWith('m1')
    expect(abrir).toHaveBeenCalledWith('https://wa.me/55119', '_blank', 'noopener')
    expect(tela.text()).toContain('Link de avaliação enviado')
    abrir.mockRestore()
  })

  it('ver em AR pergunta o móvel quando a ordem tem mais de um', async () => {
    const { tela, router } = await montar(['ver_montagens', 'usar_montador'])
    await botao(tela, 'Ver em AR').trigger('click')
    await flushPromises()
    const aereo = [...document.querySelectorAll('.mt-moveis button')].find((b) => b.textContent === 'Aéreo')
    aereo.click()
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/montador?ordem=o1&item=1&ar=1')
  })
})
