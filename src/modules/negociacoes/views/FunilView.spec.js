import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import FunilView from './FunilView.vue'

vi.mock('../services/negociacoes', () => ({
  listarFunil: vi.fn(),
  mudarEtapa: vi.fn(),
  obterNegociacao: vi.fn(),
  criarNegociacao: vi.fn(),
  lerConfigurador: vi.fn(),
  importarConfigurador: vi.fn(),
  registrarContato: vi.fn(),
}))
import { listarFunil, mudarEtapa } from '../services/negociacoes'

enableAutoUnmount(afterEach)

const cartao = (id, etapa, extra = {}) => ({
  id,
  cliente_id: `c${id}`,
  cliente_nome: `Cliente ${id}`,
  etapa,
  ambientes: 'Cozinha',
  valor: '22400.00',
  origem: 'instagram',
  vendedor: { id: 'v', nome: 'Juliana Rocha' },
  proximo_retorno: null,
  etiqueta: null,
  motivo_perda: null,
  atualizado_em: '2026-12-08T12:00:00Z',
  ...extra,
})

async function montar() {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Juliana', perfil: 'vendas', acoes: ['negociar'] }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/negociacoes', name: 'negociacoes', component: FunilView }] })
  router.push('/negociacoes')
  await router.isReady()
  const w = mount(FunilView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return w
}

describe('FunilView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('mostra as 6 colunas, o resumo e os cards', async () => {
    listarFunil.mockResolvedValue([cartao(1, 'medicao', { etiqueta: 'retorno_atrasado' }), cartao(2, 'medicao')])
    const w = await montar()
    expect(w.findAll('.kcol')).toHaveLength(6)
    expect(w.findAll('.kcol')[1].findAll('.deal')).toHaveLength(2)
    expect(w.find('.fbar').text()).toContain('R$ 44,8 mil')
    expect(w.find('.deal').text()).toContain('Retorno atrasado')
    expect(w.findAll('.kfoot')).toHaveLength(5)
  })

  it('seta para a direita avança a etapa', async () => {
    listarFunil.mockResolvedValue([cartao(1, 'medicao')])
    mudarEtapa.mockResolvedValue(cartao(1, 'projeto_3d'))
    const w = await montar()
    await w.find('.deal').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(mudarEtapa).toHaveBeenCalledWith(1, { etapa: 'projeto_3d' })
  })

  it('ganho antes da proposta enviada não chama a API', async () => {
    listarFunil.mockResolvedValue([cartao(1, 'projeto_3d')])
    const w = await montar()
    const ganho = w.findAll('.kcol')[4]
    await w.find('.deal').trigger('dragstart', { dataTransfer: { setData: () => {}, effectAllowed: '' } })
    await ganho.trigger('drop')
    await flushPromises()
    expect(mudarEtapa).not.toHaveBeenCalled()
  })

  it('soltar em perdido pede o motivo antes de mover', async () => {
    listarFunil.mockResolvedValue([cartao(1, 'medicao')])
    mudarEtapa.mockResolvedValue(cartao(1, 'perdido', { motivo_perda: 'prazo' }))
    const w = await montar()
    await w.find('.deal').trigger('dragstart', { dataTransfer: { setData: () => {}, effectAllowed: '' } })
    await w.findAll('.kcol')[5].trigger('drop')
    await flushPromises()
    expect(mudarEtapa).not.toHaveBeenCalled()
    const janela = document.body.querySelector('[role=dialog]')
    janela.querySelector('select').value = 'prazo'
    janela.querySelector('select').dispatchEvent(new Event('change'))
    ;[...janela.querySelectorAll('button')].find((b) => b.textContent.includes('Marcar como perdido')).click()
    await flushPromises()
    expect(mudarEtapa).toHaveBeenCalledWith(1, { etapa: 'perdido', motivo: 'prazo', detalhe: null })
  })
})
