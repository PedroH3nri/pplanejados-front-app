import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import BuscaRapida from './BuscaRapida.vue'

vi.mock('@/modules/clientes/services/clientes', () => ({ listarClientes: vi.fn(async () => ({ itens: [{ id: 7, nome: 'Ana Souza', telefone: '11999990000' }] })) }))

enableAutoUnmount(afterEach)

describe('BuscaRapida', () => {
  it('a seta para baixo escolhe o próximo item e rola a lista até ele', async () => {
    setActivePinia(createPinia())
    useSessaoStore().usuario = { nome: 'G', perfil: 'gerente', acoes: ['ver_inventario'] }
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }] })
    const rolar = vi.fn()
    Element.prototype.scrollIntoView = rolar
    mount(BuscaRapida, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    const caixa = document.querySelector('.cmdk-caixa')
    for (let n = 0; n < 4; n++) caixa.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    await flushPromises()
    const escolhido = document.querySelector('[aria-selected="true"]')
    expect([...document.querySelectorAll('[role="option"]')].indexOf(escolhido)).toBe(4)
    expect(rolar).toHaveBeenCalledWith({ block: 'nearest' })
    expect(rolar.mock.contexts.at(-1)).toBe(escolhido)
    delete Element.prototype.scrollIntoView
  })
  it('escolher um cliente abre a ficha dele', async () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    useSessaoStore().usuario = { nome: 'G', perfil: 'gerente', acoes: ['ver_clientes'] }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/clientes/:id', name: 'cliente', component: { template: '<div />' } }, { path: '/:p(.*)*', component: { template: '<div />' } }],
    })
    const w = mount(BuscaRapida, { global: { plugins: [router] }, attachTo: document.body })
    await w.vm.$nextTick()
    const campo = document.querySelector('.cmdk-campo input')
    campo.value = 'ana'
    campo.dispatchEvent(new Event('input'))
    await vi.advanceTimersByTimeAsync(250)
    vi.useRealTimers()
    await flushPromises()
    document.querySelector('.cmdk-caixa').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/clientes/7')
  })
})
