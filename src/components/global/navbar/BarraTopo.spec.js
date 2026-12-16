import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import BarraTopo from './BarraTopo.vue'

enableAutoUnmount(afterEach)

const tela = { template: '<div />' }

async function trilhaEm(caminho) {
  setActivePinia(createPinia())
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/montagens', component: tela, meta: { titulo: 'Montagens', menu: 'obras' } },
      { path: '/negociacoes', component: tela, meta: { titulo: 'Negociação', menu: 'negociacoes' } },
    ],
  })
  router.push(caminho)
  await router.isReady()
  const w = mount(BarraTopo, { global: { plugins: [router], stubs: { BuscaRapida: true } } })
  await flushPromises()
  return w.findAll('.crumbs > span').map((s) => s.text()).filter((t) => t !== '/').join(' / ')
}

describe('BarraTopo', () => {
  it('mostra grupo e tela quando os nomes são diferentes', async () => {
    expect(await trilhaEm('/negociacoes')).toBe('Real Planejados / Vendas / Negociação')
  })

  it('não repete o nome quando o grupo e a tela são iguais', async () => {
    expect(await trilhaEm('/montagens')).toBe('Real Planejados / Montagens')
  })
})
