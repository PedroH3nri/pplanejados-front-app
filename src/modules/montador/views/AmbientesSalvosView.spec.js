import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { pedidoDeConfirmacao } from '@/components/global/feedback/confirmar.js'
import AmbientesSalvosView from './AmbientesSalvosView.vue'

vi.mock('../services/ambientes.js', async (original) => ({
  ...(await original()),
  listarAmbientes: vi.fn(),
  listarEstilos: vi.fn(),
  duplicarAmbiente: vi.fn(),
  apagarAmbiente: vi.fn(),
}))
import { apagarAmbiente, duplicarAmbiente, listarAmbientes, listarEstilos } from '../services/ambientes.js'

enableAutoUnmount(afterEach)

const amb = (extra = {}) => ({ id: 4, nome: 'Quarto do casal', tipo: 'quarto_casal', estilo: 'claro', orcamento: 'ORC-2026-001', comodo: 'Suíte', versao: 2, moveis: 3, autor: 'Jean', atualizado_em: '2026-12-09T10:00:00Z', ...extra })

async function montar(acoes = ['usar_montador']) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Jean', perfil: 'gerente', acoes }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/ambientes', component: AmbientesSalvosView }, { path: '/montador', name: 'montador', component: { template: '<div />' } }] })
  await router.push('/ambientes')
  const tela = mount(AmbientesSalvosView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { tela, router }
}

describe('Ambientes salvos', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    listarEstilos.mockResolvedValue([{ id: 'claro', nome: 'Claro monocromático' }])
  })

  it('lista com tipo, estilo, orçamento e versão; abrir vai ao montador', async () => {
    listarAmbientes.mockResolvedValue({ itens: [amb()], total: 1 })
    const { tela, router } = await montar()
    const linha = tela.find('tbody tr').text()
    expect(linha).toContain('Quarto de casal')
    expect(linha).toContain('Claro monocromático')
    expect(linha).toContain('ORC-2026-001 · Suíte')
    expect(tela.text()).not.toContain('Apagar')
    await tela.findAll('tbody button').find((b) => b.text() === 'Abrir').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ ambiente: '4' })
  })

  it('duplicar e copiar; copiado libera o colar no cômodo', async () => {
    listarAmbientes.mockResolvedValue({ itens: [amb()], total: 1 })
    duplicarAmbiente.mockResolvedValue(amb({ id: 5, nome: 'Quarto do casal (cópia)' }))
    const { tela } = await montar()
    const botao = (t) => tela.findAll('button').find((b) => b.text() === t)
    await botao('Duplicar').trigger('click')
    await flushPromises()
    expect(duplicarAmbiente).toHaveBeenCalledWith(4)
    expect(tela.text()).toContain('Quarto do casal (cópia) criado.')
    await botao('Copiar').trigger('click')
    expect(botao('Colar no cômodo do orçamento')).toBeTruthy()
  })

  it('só o gerente apaga, depois de confirmar', async () => {
    listarAmbientes.mockResolvedValue({ itens: [amb()], total: 1 })
    apagarAmbiente.mockResolvedValue(null)
    const { tela } = await montar(['usar_montador', 'apagar_ambientes'])
    await tela.findAll('button').find((b) => b.text() === 'Apagar').trigger('click')
    expect(pedidoDeConfirmacao.aberto).toBe(true)
    pedidoDeConfirmacao.responder(true)
    await flushPromises()
    expect(apagarAmbiente).toHaveBeenCalledWith(4)
  })

  it('sem ambientes mostra o aviso dentro da tabela', async () => {
    listarAmbientes.mockResolvedValue({ itens: [], total: 0 })
    const { tela } = await montar()
    expect(tela.find('.linha-vazia').text()).toContain('Ainda não há ambientes salvos')
    expect(tela.text()).toContain('0 registros')
  })
})
