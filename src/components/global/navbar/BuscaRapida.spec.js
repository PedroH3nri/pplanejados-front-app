import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import BuscaRapida from './BuscaRapida.vue'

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
})
