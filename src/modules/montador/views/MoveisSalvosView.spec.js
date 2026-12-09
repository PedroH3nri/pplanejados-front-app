import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import MoveisSalvosView from './MoveisSalvosView.vue'

vi.mock('../services/moveisSalvos.js', async (original) => ({
  ...(await original()),
  listarMoveisSalvos: vi.fn(),
  fotoMovelSalvo: vi.fn(),
}))
vi.mock('@/modules/orcamentos/services/orcamentos', () => ({
  listarOrcamentos: vi.fn(),
  obterOrcamento: vi.fn(),
}))
import { fotoMovelSalvo, listarMoveisSalvos } from '../services/moveisSalvos.js'
import { listarOrcamentos, obterOrcamento } from '@/modules/orcamentos/services/orcamentos'

enableAutoUnmount(afterEach)

const movel = (extra = {}) => ({
  id: 7, nome: 'Aéreo da pia', orcamento: 'ORC-2026-001', elementos: 3, ambiente: 'Cozinhas', medidas: '1200 × 700 × 350',
  preco: 2450.5, usos: 2, tem_foto: false, autor: 'Jean', criado_em: '2026-12-09T10:00:00Z', ...extra,
})

async function montar() {
  setActivePinia(createPinia())
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/moveis', component: MoveisSalvosView },
      { path: '/montador', name: 'montador', component: { template: '<div />' } },
    ],
  })
  await router.push('/moveis')
  const tela = mount(MoveisSalvosView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { tela, router }
}

describe('MoveisSalvosView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarMoveisSalvos.mockResolvedValue({ itens: [movel()], total: 1 })
  })

  it('mostra os cards com medidas, ambiente, usos e preço', async () => {
    const { tela } = await montar()
    const texto = tela.text()
    expect(texto).toContain('Aéreo da pia')
    expect(texto).toContain('1200 × 700 × 350 mm · 3 elementos')
    expect(texto).toContain('Usado 2 vezes')
    expect(texto).toMatch(/R\$\s?2\.450,50/)
    expect(fotoMovelSalvo).not.toHaveBeenCalled()
  })

  it('filtra pelo ambiente', async () => {
    const { tela } = await montar()
    await tela.findAll('.seg button').find((b) => b.text() === 'Cozinhas').trigger('click')
    await flushPromises()
    expect(listarMoveisSalvos).toHaveBeenLastCalledWith(expect.objectContaining({ ambiente: 'Cozinhas', deslocamento: 0 }))
  })

  it('só mostra foto em data URL de imagem', async () => {
    listarMoveisSalvos.mockResolvedValue({ itens: [movel({ tem_foto: true })], total: 1 })
    fotoMovelSalvo.mockResolvedValue({ foto: 'javascript:alert(1)' })
    const { tela } = await montar()
    expect(tela.find('.ms-foto img').exists()).toBe(false)
  })

  it('abrir no montador leva o id do móvel', async () => {
    const { tela, router } = await montar()
    await tela.findAll('button').find((b) => b.text() === 'Abrir no montador').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ movel: '7' })
  })

  it('usar no orçamento escolhe o rascunho e o cômodo', async () => {
    listarOrcamentos.mockResolvedValue({ itens: [{ id: 'o1', codigo: 'ORC-2026-002', cliente: { nome: 'Ana' } }], total: 1 })
    obterOrcamento.mockResolvedValue({ id: 'o1', comodos: [{ id: 'c1', nome: 'Cozinha' }] })
    const { tela, router } = await montar()
    await tela.findAll('button').find((b) => b.text() === 'Usar no orçamento').trigger('click')
    await flushPromises()
    expect(listarOrcamentos).toHaveBeenCalledWith({ situacao: 'rascunho', limite: 100 })
    const modal = tela.findComponent({ name: 'UsarNoOrcamentoModal' })
    modal.vm.$.setupState.orcamentoId = 'o1'
    await flushPromises()
    const abrir = [...document.querySelectorAll('.janela button')].find((b) => b.textContent === 'Abrir no montador')
    abrir.click()
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ orcamento: 'o1', comodo: 'c1', movel: '7' })
  })
})
