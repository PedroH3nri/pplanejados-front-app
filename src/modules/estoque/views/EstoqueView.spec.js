import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import EstoqueView from './EstoqueView.vue'

vi.mock('../services/estoque', async (original) => ({
  ...(await original()),
  resumoEstoque: vi.fn(),
  listarMovimentos: vi.fn(),
  listarNotas: vi.fn(),
  listarRetalhos: vi.fn(),
  obterNota: vi.fn(),
}))
vi.mock('@/modules/catalogo/services/catalogo', () => ({
  listarCategorias: vi.fn().mockResolvedValue([{ id: 'c1', nome: 'Chapas', produtos: 2 }]),
  listarProdutos: vi.fn(),
  fotoDoProduto: vi.fn(),
  todosOsProdutos: vi.fn().mockResolvedValue([]),
}))
import { listarProdutos } from '@/modules/catalogo/services/catalogo'
import { listarMovimentos, listarRetalhos, resumoEstoque } from '../services/estoque'

enableAutoUnmount(afterEach)

const produto = (id, nome, categoria, extra = {}) => ({
  id, nome, codigo: `P-${id}`, unidade: 'ch', categoria: { id: categoria, nome: categoria === 'c1' ? 'Chapas' : 'Fitas' },
  chapa_largura: 2750, chapa_altura: 1840, saldo: '5', reservado: '0', livre: '5', estoque_minimo: '4',
  abaixo_minimo: false, custo_medio: '210', valor_estoque: '1050', tem_foto: false, ...extra,
})

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Jean', perfil: 'marceneiro', acoes }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/estoque', component: EstoqueView }] })
  await router.push('/estoque')
  const tela = mount(EstoqueView, { global: { plugins: [router] } })
  await flushPromises()
  return tela
}

describe('EstoqueView', () => {
  beforeEach(() => {
    resumoEstoque.mockResolvedValue({ produtos_com_saldo: 3, abaixo_do_minimo: 1, com_reserva: 0, valor_em_estoque: '1500' })
    listarProdutos.mockResolvedValue({
      itens: [produto('1', 'MDF 18 Branco', 'c1'), produto('2', 'MDF 15 Branco', 'c1', { livre: '1', abaixo_minimo: true }), produto('3', 'Fita 1 mm', 'c2')],
      total: 3,
    })
    listarMovimentos.mockResolvedValue({ itens: [], total: 0 })
  })

  it('mostra o saldo com uma linha por categoria e alerta abaixo do mínimo', async () => {
    const tela = await montar(['ver_inventario', 'editar_inventario'])
    expect(tela.findAll('tr.est-cat').map((t) => t.text())).toEqual(['Chapas', 'Fitas'])
    expect(tela.find('tbody .texto-alerta').text()).toBe('1 ch')
    expect(tela.text()).toContain('Registrar entrada')
    expect(listarProdutos).toHaveBeenCalledWith(expect.objectContaining({ limite: 10, deslocamento: 0 }))
  })

  it('vendas só consulta', async () => {
    const tela = await montar(['ver_inventario'])
    expect(tela.text()).not.toContain('Registrar entrada')
    expect(tela.text()).toContain('Somente leitura')
  })

  it('a aba Movimentos busca os movimentos', async () => {
    const tela = await montar(['ver_inventario'])
    await tela.findAll('.seg button').find((b) => b.text() === 'Movimentos').trigger('click')
    await flushPromises()
    expect(listarMovimentos).toHaveBeenCalled()
    expect(tela.text()).toContain('Ainda não há movimentos')
  })

  it('a aba Retalhos mostra as sobras do corte com a situação', async () => {
    listarRetalhos.mockResolvedValue({
      itens: [{ id: 'r1', codigo: 'R-0001', material: 'mdf', espessura: '18.0', textura_id: 'padrao', largura: 1240, altura: 610, origem: 'OP-2026-0001', local: '', situacao: 'livre', ordem_id: null }],
      total: 1,
    })
    const tela = await montar(['ver_inventario'])
    await tela.findAll('.seg button').find((b) => b.text() === 'Retalhos').trigger('click')
    await flushPromises()
    expect(listarRetalhos).toHaveBeenCalledWith({ limite: 10, deslocamento: 0 })
    const linha = tela.find('tbody tr').text()
    expect(linha).toContain('R-0001')
    expect(linha).toContain('MDF 18 mm')
    expect(linha).toContain('1.240 × 610 mm')
    expect(linha).toContain('Livre')
  })
})
