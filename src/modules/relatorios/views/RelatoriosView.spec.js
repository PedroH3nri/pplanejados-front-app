import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import rotas from '../routes'

vi.mock('../services/relatorios', async (original) => ({ ...(await original()), carregarRelatorio: vi.fn() }))
vi.mock('@/modules/usuarios/services/usuarios', () => ({ vendedoresAtivos: vi.fn().mockResolvedValue([{ id: 'v1', nome: 'Marcos Lima' }]) }))
import { carregarRelatorio } from '../services/relatorios'

enableAutoUnmount(afterEach)

const GERENTE = ['ver_relatorios', 'negociar', 'ver_todas_carteiras', 'ver_custos']
const relatorio = {
  chave: 'vendas', titulo: 'Vendas', grupo: 'Comercial', periodo: 'últimos 30 dias (10/11 a 09/12)', usa_vendedor: true, nota: 'Nota do relatório.',
  indicadores: [{ rotulo: 'Fechado', valor: 'R$ 63.900', detalhe: '+12% sobre o anterior', alerta: false }, { rotulo: 'Desconto médio', valor: '4,8%', detalhe: '1 venda acima de 8%', alerta: true }],
  blocos: [
    { tipo: 'colunas', titulo: 'Fechado por mês', dica: 'em mil reais', linhas: [{ rotulo: 'nov', valor: 57000, texto: '57', destaque: false }, { rotulo: 'dez', valor: 63900, texto: '64 parcial', destaque: true }], maximo: null, cabecalho: [], celulas: [], largo: false },
    { tipo: 'barras', titulo: 'Por vendedor', dica: '', linhas: [{ rotulo: 'Marcos', valor: 38500, texto: 'R$ 38,5 mil', destaque: false }], maximo: null, cabecalho: [], celulas: [], largo: false },
    { tipo: 'tabela', titulo: 'Vendas do período', dica: '', linhas: [], maximo: null, cabecalho: ['Venda', 'Cliente'], celulas: [['VEN-2026-041', 'Ana Paula Ribeiro']], largo: true },
  ],
}

async function montar(acoes, caminho = '/relatorios/vendas') {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { id: 'g', nome: 'Pedro', perfil: 'gerente', acoes }
  carregarRelatorio.mockResolvedValue(relatorio)
  const vazio = { template: '<div />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [...rotas, { path: '/:x(.*)', component: vazio }] })
  await router.push(caminho)
  const tela = mount({ template: '<RouterView />' }, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { tela, router }
}

describe('RelatoriosView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('mostra título, período, resumo, colunas, barras e tabela', async () => {
    const { tela } = await montar(GERENTE)
    expect(carregarRelatorio).toHaveBeenCalledWith('vendas', '30', null)
    expect(tela.find('h1').text()).toBe('Vendas')
    expect(tela.text()).not.toContain('Relatórios · Comercial')
    expect(tela.findAll('.kpi')).toHaveLength(2)
    expect(tela.find('.kpi-d.texto-alerta').text()).toBe('1 venda acima de 8%')
    expect(tela.findAll('.rel-col')).toHaveLength(2)
    expect(tela.find('.rel-col-area i.atual').exists()).toBe(true)
    expect(tela.find('.rel-trilho i').attributes('style')).toContain('width: 100%')
    expect(tela.find('table').text()).toContain('VEN-2026-041')
    expect(tela.text()).toContain('Nota do relatório.')
  })

  it('troca o período e recarrega', async () => {
    const { tela } = await montar(GERENTE)
    const noAno = tela.findAll('.seg button').find((b) => b.text() === 'No ano')
    await noAno.trigger('click')
    await flushPromises()
    expect(carregarRelatorio).toHaveBeenLastCalledWith('vendas', 'ano', null)
  })

  it('/relatorios abre o primeiro liberado', async () => {
    const { router } = await montar(GERENTE, '/relatorios')
    expect(router.currentRoute.value.path).toBe('/relatorios/vendas')
  })

  it('sem relatório liberado avisa', async () => {
    const { tela } = await montar(['ver_relatorios'], '/relatorios')
    expect(tela.text()).toContain('Nenhum relatório liberado')
  })
})
