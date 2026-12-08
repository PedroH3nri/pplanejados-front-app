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
  etapa_desde: null,
  ...extra,
})

// Responde cada vista com os cards da etapa certa, como o back.
function responder(lista) {
  listarFunil.mockImplementation(async ({ vista }) =>
    lista.filter((c) => (vista === 'ganhas' ? c.etapa === 'ganho' : vista === 'perdidas' ? c.etapa === 'perdido' : !['ganho', 'perdido'].includes(c.etapa))),
  )
}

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

  it('mostra as 4 etapas abertas com total no cabeçalho e o resumo', async () => {
    responder([cartao(1, 'medicao', { etiqueta: 'retorno_atrasado', proximo_retorno: '2026-12-05' }), cartao(2, 'medicao'), cartao(3, 'ganho')])
    const w = await montar()
    expect(listarFunil).toHaveBeenCalledWith({ busca: '', vendedor_id: '', vista: 'andamento' })
    expect(w.findAll('.kcol')).toHaveLength(4)
    expect(w.findAll('.kcol')[1].findAll('.deal')).toHaveLength(2)
    expect(w.findAll('.kcol')[1].find('.kh').text()).toContain('R$ 44.800')
    expect(w.text()).toContain('2 negociações em andamento · R$ 44.800')
    expect(w.find('.deal').text()).toContain('Retorno atrasado · 05/12')
    expect(w.findAll('.kfoot')).toHaveLength(3)
    expect(w.find('.seg').text()).toMatch(/Ganhas\s*1/)
  })

  it('card sem etiqueta mostra há quantos dias está na etapa', async () => {
    const tresDias = new Date(Date.now() - 3 * 864e5).toISOString()
    responder([cartao(1, 'medicao', { etapa_desde: tresDias })])
    const w = await montar()
    expect(w.find('.deal').text()).toContain('há 3 dias na etapa')
  })

  it('vista Perdidas mostra tabela com o motivo', async () => {
    responder([cartao(1, 'medicao'), cartao(2, 'perdido', { motivo_perda: 'prazo' })])
    const w = await montar()
    await w.findAll('.seg button')[2].trigger('click')
    expect(w.find('.kb').exists()).toBe(false)
    const linhas = w.findAll('tbody tr')
    expect(linhas).toHaveLength(1)
    expect(linhas[0].text()).toContain('Prazo de entrega')
  })

  it('áreas Ganho e Perdido só aparecem ao arrastar', async () => {
    responder([cartao(1, 'medicao')])
    const w = await montar()
    expect(w.find('.drop-fim').exists()).toBe(false)
    await w.find('.deal').trigger('dragstart', { dataTransfer: { setData: () => {}, effectAllowed: '' } })
    expect(w.findAll('.dz')).toHaveLength(2)
  })

  it('seta para a direita avança a etapa', async () => {
    responder([cartao(1, 'medicao')])
    mudarEtapa.mockResolvedValue(cartao(1, 'projeto_3d'))
    const w = await montar()
    await w.find('.deal').trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(mudarEtapa).toHaveBeenCalledWith(1, { etapa: 'projeto_3d' })
  })

  it('ganho antes da proposta enviada não chama a API', async () => {
    responder([cartao(1, 'projeto_3d')])
    const w = await montar()
    await w.find('.deal').trigger('dragstart', { dataTransfer: { setData: () => {}, effectAllowed: '' } })
    await w.find('.dz.ok').trigger('drop')
    await flushPromises()
    expect(mudarEtapa).not.toHaveBeenCalled()
  })

  it('soltar em perdido pede o motivo antes de mover', async () => {
    responder([cartao(1, 'medicao')])
    mudarEtapa.mockResolvedValue(cartao(1, 'perdido', { motivo_perda: 'prazo' }))
    const w = await montar()
    await w.find('.deal').trigger('dragstart', { dataTransfer: { setData: () => {}, effectAllowed: '' } })
    await w.find('.dz.er').trigger('drop')
    await flushPromises()
    expect(mudarEtapa).not.toHaveBeenCalled()
    const janela = document.body.querySelector('[role=dialog]')
    janela.querySelector('#perdido-motivo').click()
    await flushPromises()
    ;[...document.querySelectorAll('[role=option]')].find((o) => o.textContent.trim() === 'Prazo de entrega').dispatchEvent(new Event('mousedown'))
    await flushPromises()
    ;[...janela.querySelectorAll('button')].find((b) => b.textContent.includes('Marcar como perdido')).click()
    await flushPromises()
    expect(mudarEtapa).toHaveBeenCalledWith(1, { etapa: 'perdido', motivo: 'prazo', detalhe: null })
  })
})
