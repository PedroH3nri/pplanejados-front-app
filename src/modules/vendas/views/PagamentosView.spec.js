import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import PagamentosView from './PagamentosView.vue'

vi.mock('../services/vendas', () => ({
  listarParcelas: vi.fn(),
  resumoPagamentos: vi.fn(),
  listarVendas: vi.fn(),
  receberParcela: vi.fn(),
  pagarIndicacao: vi.fn(),
  comprovante: vi.fn(),
  baixarCsv: vi.fn(),
}))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
import { listarParcelas, listarVendas, pagarIndicacao, receberParcela, resumoPagamentos } from '../services/vendas'

enableAutoUnmount(afterEach)

const cliente = { id: 'c1', nome: 'Marina Costa' }
const parcela = (extra = {}) => ({
  id: 'p1', venda_id: 'v1', venda: 'VEN-2026-001', orcamento_id: 'o1', cliente, forma: 'Pix', descricao: 'Pix · à vista',
  vencimento: '2026-12-01', valor: 4200, recebida_em: null, tem_comprovante: false, situacao: 'atrasada', ...extra,
})
const venda = (extra = {}) => ({
  id: 'v1', codigo: 'VEN-2026-001', orcamento_id: 'o1', cliente, vendedor: { id: 'u', nome: 'Juliana' }, versao: 1, valor: 4200, pago: 4200,
  fechada_em: '2026-12-01T12:00:00Z', condicao: 'R$ 4.200,00 no Pix', proxima: null, situacao: 'quitada',
  indicacao: 210, indicacao_pct: 5, indicador: 'Carla', indicacao_situacao: 'liberada', indicacao_paga_em: null, ...extra,
})

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Pedro', perfil: 'gerente', acoes }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/pagamentos', name: 'pagamentos', component: PagamentosView },
      { path: '/clientes/:id', name: 'cliente', component: { template: '<div />' } },
      { path: '/orcamentos/:id', name: 'orcamento', component: { template: '<div />' } },
    ],
  })
  router.push('/pagamentos')
  await router.isReady()
  const w = mount({ template: '<RouterView />' }, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return w
}
const botao = (w, texto) => w.findAll('button').find((b) => b.text().startsWith(texto))

beforeEach(() => {
  vi.clearAllMocks()
  resumoPagamentos.mockResolvedValue({ a_receber_mes: 4200, a_receber_mes_qtd: 1, recebido_mes: 0, atrasado: 4200, atrasado_qtd: 1, entradas_aguardando: 1 })
  listarParcelas.mockResolvedValue({ itens: [parcela()], total: 1 })
  listarVendas.mockResolvedValue({ itens: [venda()], total: 1 })
})

describe('PagamentosView', () => {
  it('mostra indicadores e parcelas a receber; gerente registra o recebimento', async () => {
    receberParcela.mockResolvedValue(parcela({ recebida_em: '2026-12-09', situacao: 'recebida' }))
    const w = await montar(['ver_pagamentos', 'receber_pagamento'])
    expect(listarParcelas).toHaveBeenCalledWith({ aba: 'receber', limite: 10, deslocamento: 0 })
    expect(w.text()).toContain('Entradas aguardando')
    expect(w.text()).toContain('1 parcela')
    expect(w.text()).toMatch(/Atrasada \d+ dias/)
    await botao(w, 'Registrar recebimento').trigger('click')
    await flushPromises()
    const janela = document.querySelector('[aria-modal="true"]')
    ;[...janela.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Registrar recebimento').click()
    await flushPromises()
    expect(receberParcela).toHaveBeenCalledWith('p1', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), null)
    expect(listarParcelas).toHaveBeenCalledTimes(2)
    expect(resumoPagamentos).toHaveBeenCalledTimes(2)
  })

  it('vendas sem receber_pagamento não veem o botão; abas por venda e indicações', async () => {
    const w = await montar(['ver_pagamentos'])
    expect(botao(w, 'Registrar recebimento')).toBeUndefined()
    await botao(w, 'Por venda').trigger('click')
    await flushPromises()
    expect(listarVendas).toHaveBeenCalledWith({ indicacoes: undefined, limite: 10, deslocamento: 0 })
    expect(w.text()).toContain('Quitada')
    expect(w.text()).toContain('Carla · 5% · R$ 210,00 · a pagar')
    await botao(w, 'Indicações').trigger('click')
    await flushPromises()
    expect(listarVendas).toHaveBeenLastCalledWith({ indicacoes: true, limite: 10, deslocamento: 0 })
    expect(botao(w, 'Marcar como paga')).toBeUndefined()
  })

  it('gerente marca a indicação liberada como paga', async () => {
    pagarIndicacao.mockResolvedValue(venda({ indicacao_situacao: 'paga' }))
    const w = await montar(['ver_pagamentos', 'pagar_indicacao'])
    await botao(w, 'Indicações').trigger('click')
    await flushPromises()
    await botao(w, 'Marcar como paga').trigger('click')
    await flushPromises()
    expect(pagarIndicacao).toHaveBeenCalledWith('v1')
  })
})
