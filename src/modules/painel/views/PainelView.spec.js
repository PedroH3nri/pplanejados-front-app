import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import PainelView from './PainelView.vue'

vi.mock('../services/painel', async (original) => ({ ...(await original()), carregarPainel: vi.fn() }))
import { carregarPainel } from '../services/painel'

enableAutoUnmount(afterEach)

const comparado = (valor, anterior = null, quantidade = 0) => ({ valor, anterior, quantidade })
const comercial = {
  vendas_mes: comparado(63900, 57000, 3), ticket_medio: comparado(21300), conversao: comparado(0.38), em_negociacao: comparado(134300, null, 7),
  tempo_de_venda: comparado(24), margem: { media: 31, minima: 25, abaixo: 0 }, meses: [{ mes: 12, valor: 63900, quantidade: 3 }],
  funil: [{ etapa: 'possivel_cliente', quantidade: 4 }, { etapa: 'ganho', quantidade: 1 }],
  origens: [{ origem: 'indicacao', valor: 63900, percentual: 1 }],
  vendedores: [{ nome: 'Juliana Rocha', vendido_mes: 63900, em_negociacao: 134300, conversao: 0.5, margem: 22 }],
}
const painel = (extra = {}) => ({
  hoje: '2026-12-09', comercial, producao: null,
  financeiro: { recebido_mes: comparado(41200, 38000), a_receber_30: comparado(58300, null, 11), atrasado: comparado(4800, null, 1), semanas: [{ inicio: '2026-12-09', fim: '2026-12-13', valor: 12400 }] },
  atencao: [{ tipo: 'atraso', texto: 'Parcela de Rafael Martins venceu em 01/12 (R$ 4.800,00).', destino: '/pagamentos' }],
  agenda: [{ dia: '2026-12-10', tipo: 'montagem', titulo: 'Entrega · Helena Souza', detalhe: 'às 08:00', onde: 'Centro', quem: 'Maicon e Jean', destino: '/montagens' }],
  ...extra,
})

async function montar(acoes, dados = painel()) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Marcos Lima', perfil: 'gerente', acoes }
  carregarPainel.mockResolvedValue(dados)
  const vazio = { template: '<div />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/painel', component: PainelView }, { path: '/:x(.*)', component: vazio }] })
  await router.push('/painel')
  const tela = mount(PainelView, { global: { plugins: [router] } })
  await flushPromises()
  return { tela, router }
}

describe('PainelView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('mostra saudação, indicadores, gráfico, funil, vendedores, atenção e agenda', async () => {
    const { tela } = await montar(['negociar', 'ver_pagamentos', 'ver_montagens'])
    expect(tela.find('h1').text()).toMatch(/, Marcos$/)
    expect(tela.findAll('.pn-kpi')).toHaveLength(8)
    expect(tela.findAll('.pn-col')).toHaveLength(12)
    expect(tela.text()).toContain('Funil de conversão')
    expect(tela.text()).toContain('25%')
    expect(tela.find('.tbl').text()).toContain('Juliana Rocha')
    expect(tela.find('.tbl .tag.wn').text()).toBe('22%')
    expect(tela.find('.pn-alerta').text()).toContain('Atraso')
    expect(tela.find('.pn-compromisso').text()).toContain('Amanhã')
    expect(tela.find('.pn-compromisso').text()).toContain('às 08:00 · Centro · Maicon e Jean')
  })

  it('indicador e alerta levam para a tela que resolve', async () => {
    const { tela, router } = await montar(['negociar', 'ver_pagamentos'])
    await tela.findAll('.pn-kpi')[2].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/negociacoes')
    await tela.find('.pn-alerta').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/pagamentos')
  })

  it('marceneiro vê só produção, atenção e agenda', async () => {
    const producao = { ordens_abertas: 2, horas_na_fila: 31.5, montagens_abertas: 3, prazo_medio_dias: 38, no_prazo: 9, entregues: 10, nota_media: 4.8 }
    const { tela } = await montar(['ver_producao', 'ver_montagens'], painel({ comercial: null, financeiro: null, producao, atencao: [] }))
    expect(tela.findAll('.pn-kpi')).toHaveLength(0)
    expect(tela.text()).not.toContain('Funil de conversão')
    expect(tela.text()).toContain('Produção e montagem')
    expect(tela.text()).toContain('32 h')
    expect(tela.text()).toContain('9 de 10')
    expect(tela.text()).toContain('4,8 de 5')
    expect(tela.text()).toContain('Nada pedindo atenção agora.')
  })

  it('avisa quando não carrega e tenta de novo', async () => {
    setActivePinia(createPinia())
    useSessaoStore().usuario = { nome: 'Marcos', perfil: 'gerente', acoes: [] }
    carregarPainel.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(painel({ comercial: null, financeiro: null, atencao: [], agenda: [] }))
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: PainelView }] })
    const tela = mount(PainelView, { global: { plugins: [router] } })
    await flushPromises()
    expect(tela.find('[role="alert"]').exists()).toBe(true)
    await tela.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(carregarPainel).toHaveBeenCalledTimes(2)
    expect(tela.find('[role="alert"]').exists()).toBe(false)
  })
})
