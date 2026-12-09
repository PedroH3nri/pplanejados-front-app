import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import PedidosCompraView from './PedidosCompraView.vue'
import SugestoesView from './SugestoesView.vue'

vi.mock('../services/compras', async (original) => ({
  ...(await original()),
  listarPedidos: vi.fn(),
  resumoCompras: vi.fn(),
  sugestoesDeCompra: vi.fn(),
  criarPedido: vi.fn(),
}))
vi.mock('@/modules/catalogo/services/catalogo', () => ({ todosOsProdutos: vi.fn().mockResolvedValue([]), fotoDoProduto: vi.fn() }))
vi.mock('@/modules/fornecedores/services/fornecedores', async (original) => ({
  ...(await original()),
  todosOsFornecedores: vi.fn().mockResolvedValue([{ id: 'f1', nome_fantasia: 'Chapas Oeste', servico: false, prazo_entrega_dias: 3 }]),
}))
import { listarPedidos, resumoCompras, sugestoesDeCompra } from '../services/compras'

enableAutoUnmount(afterEach)

const pedido = (situacao) => ({
  id: `p-${situacao}`, codigo: 'PC-2026-001', situacao, fornecedor: { id: 'f1', nome_fantasia: 'Chapas Oeste' },
  pedido_em: '2026-12-01', entrega_prevista: '2026-12-05', frete: '0',
  itens: [{ produto: { id: 'x', nome: 'MDF', codigo: 'MDF', unidade: 'ch' }, quantidade: '8', recebido: '0', custo_previsto: '200' }],
})
const grupo = {
  fornecedor: { id: 'f1', nome_fantasia: 'Chapas Oeste' }, prazo_entrega_dias: 3, pagamento: 'Boleto 28 dias', pedido_minimo: '1500',
  total_estimado: '840', falta_para_minimo: '660',
  itens: [{ produto: { id: 'x', nome: 'MDF', codigo: 'MDF', unidade: 'ch' }, categoria: 'Chapas', tem_foto: false, saldo: '1', reservado: '0', livre: '1', estoque_minimo: '4', a_caminho: '0', pedidos_a_caminho: [], sugerido: '7', custo_medio: '120', estimado: '840' }],
}

async function montar(Tela, caminho, acoes = ['ver_inventario', 'editar_inventario']) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Jean', perfil: 'marceneiro', acoes }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/compras', name: 'compras', component: PedidosCompraView },
      { path: '/compras/sugestoes', name: 'sugestoes', component: SugestoesView },
    ],
  })
  await router.push(caminho)
  const tela = mount(Tela, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return tela
}

describe('Pedidos de compra', () => {
  beforeEach(() => {
    listarPedidos.mockResolvedValue({ itens: [pedido('atrasado'), pedido('recebido')], total: 2 })
    resumoCompras.mockResolvedValue({ a_caminho: 1, fornecedores_a_caminho: ['Chapas Oeste'], proxima_entrega: null, proxima_entrega_pedido: null, atrasados: 1, recebidos_no_mes: 0 })
    sugestoesDeCompra.mockResolvedValue([grupo])
  })

  it('mostra o atraso, o aviso de sugestões e Receber só no pedido aberto', async () => {
    const tela = await montar(PedidosCompraView, '/compras')
    expect(tela.text()).toContain('1 produto')
    const linhas = tela.findAll('tbody tr')
    expect(linhas[0].text()).toContain('Receber')
    expect(linhas[1].text()).toContain('Detalhes')
    expect(linhas[0].find('.texto-erro').exists()).toBe(true)
  })

  it('Receber abre a nota já com o que falta chegar do pedido', async () => {
    const tela = await montar(PedidosCompraView, '/compras')
    await tela.findAll('tbody button').find((b) => b.text() === 'Receber').trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Registrar entrada')
    expect(document.body.querySelector('.nota-linha input[type="number"]').value).toBe('8')
  })

  it('?novo=<fornecedor> abre o novo pedido', async () => {
    await montar(PedidosCompraView, '/compras?novo=f1')
    expect(document.body.textContent).toContain('Novo pedido de compra')
  })

  it('filtra pela situação', async () => {
    const tela = await montar(PedidosCompraView, '/compras')
    await tela.findAll('.seg button').find((b) => b.text() === 'Atrasado').trigger('click')
    await flushPromises()
    expect(listarPedidos).toHaveBeenLastCalledWith(expect.objectContaining({ situacao: 'atrasado', deslocamento: 0 }))
  })
})

describe('Sugestões de compra', () => {
  beforeEach(() => sugestoesDeCompra.mockResolvedValue([grupo]))

  it('mostra o sugerido, o que falta para o mínimo e gera o pedido com a quantidade ajustada', async () => {
    const tela = await montar(SugestoesView, '/compras/sugestoes')
    const campo = tela.find('.qtd-compra input')
    expect(campo.element.value).toBe('7')
    expect(tela.text()).toContain('para o mínimo')
    await campo.setValue(10)
    await tela.findAll('button').find((b) => b.text() === 'Gerar pedido de compra').trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Novo pedido de compra')
    expect(document.body.querySelector('.nota-linha input[type="number"]').value).toBe('10')
  })

  it('vendas vê, mas não gera pedido', async () => {
    const tela = await montar(SugestoesView, '/compras/sugestoes', ['ver_inventario'])
    expect(tela.text()).not.toContain('Gerar pedido de compra')
    expect(tela.find('.qtd-compra input').attributes('disabled')).toBeDefined()
  })
})
