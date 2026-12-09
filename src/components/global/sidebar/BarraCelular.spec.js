import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import BarraCelular from './BarraCelular.vue'

enableAutoUnmount(afterEach)

const ITENS = [
  { chave: 'painel', rotulo: 'Painel', rota: '/painel' },
  { chave: 'clientes', rotulo: 'Clientes', rota: '/clientes' },
  { chave: 'agenda', rotulo: 'Agenda da equipe', curto: 'Agenda', rota: '/agenda' },
  {
    chave: 'fabrica',
    rotulo: 'Fábrica',
    filhos: [
      { chave: 'producao', rotulo: 'Produção', rota: '/producao' },
      { chave: 'moveis', rotulo: 'Móveis salvos', rota: '/moveis', acao: 'usar_montador' },
    ],
  },
  { chave: 'montagens', rotulo: 'Montagens', filhos: [{ chave: 'obras', rotulo: 'Montagens', rota: '/montagens' }] },
]

async function montar(perfil) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Juliana Rocha', perfil, acoes: [] }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/painel', '/clientes', '/agenda', '/producao', '/moveis', '/montagens', '/entrar'].map((path) => ({ path, name: path, component: { template: '<div />' } })),
  })
  router.push('/painel')
  await router.isReady()
  return mount(BarraCelular, { props: { itens: ITENS }, global: { plugins: [router], stubs: { Transition: false } }, attachTo: document.body })
}

describe('BarraCelular', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mostra 3 atalhos do perfil de vendas e o Mais', async () => {
    const w = await montar('vendas')
    expect(w.findAll('.cel-i').map((b) => b.text())).toEqual(['Painel', 'Clientes', 'Agenda', 'Mais'])
  })

  it('marceneiro tem Painel, Produção e Montagens', async () => {
    const w = await montar('marceneiro')
    expect(w.findAll('.cel-i').map((b) => b.text())).toEqual(['Painel', 'Produção', 'Montagens', 'Mais'])
  })

  it('Mais abre o resto do menu nos grupos, sem o que o perfil não pode, e fecha com Esc', async () => {
    const w = await montar('vendas')
    await w.find('#mais-btn').trigger('click')
    const folha = document.querySelector('.folha')
    expect(folha.textContent).toContain('Fábrica')
    expect(folha.textContent).toContain('Produção')
    expect(folha.textContent).not.toContain('Móveis salvos')
    expect(folha.textContent).not.toContain('Clientes')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(w.find('#mais-btn').attributes('aria-expanded')).toBe('false')
  })
})
