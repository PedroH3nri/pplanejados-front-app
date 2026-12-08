import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import BarraLateral from './BarraLateral.vue'

enableAutoUnmount(afterEach)

const ITENS = [
  { chave: 'painel', rotulo: 'Painel', rota: '/painel' },
  {
    chave: 'vendas',
    rotulo: 'Vendas',
    filhos: [
      { chave: 'clientes', rotulo: 'Clientes', rota: '/clientes' },
      { chave: 'pagamentos', rotulo: 'Pagamentos', rota: '/pagamentos', acao: 'ver_pagamentos' },
    ],
  },
]

async function montar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/painel', '/clientes', '/pagamentos', '/entrar'].map((path) => ({ path, name: path, component: { template: '<div />' } })),
  })
  router.push('/painel')
  await router.isReady()
  return mount(BarraLateral, { props: { itens: ITENS }, global: { plugins: [router] }, attachTo: document.body })
}

describe('BarraLateral', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSessaoStore().usuario = { nome: 'Juliana Rocha', perfil: 'vendas', acoes: [] }
  })

  it('mostra o trilho e abre o painel do grupo só com o que o perfil pode', async () => {
    const w = await montar()
    expect(w.findAll('.rl').map((b) => b.text())).toEqual(['Painel', 'Vendas', 'JR'])
    await w.find('#vendas-btn').trigger('click')
    expect(document.querySelector('.fly').textContent).toContain('Clientes')
    expect(document.querySelector('.fly').textContent).not.toContain('Pagamentos')
  })

  it('fecha o painel com Esc e devolve o foco ao botão', async () => {
    const w = await montar()
    await w.find('#vendas-btn').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(document.querySelector('.fly')).toBeNull()
    expect(document.activeElement.id).toBe('vendas-btn')
  })
})
