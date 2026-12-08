import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import ClienteView from '@/modules/clientes/views/ClienteView.vue'
import OrcamentosView from './OrcamentosView.vue'
import OrcamentoView from './OrcamentoView.vue'

vi.mock('../services/orcamentos', () => ({
  listarOrcamentos: vi.fn(),
  opcoesOrcamento: vi.fn(),
  criarOrcamento: vi.fn(),
  obterOrcamento: vi.fn(),
  adicionarComodo: vi.fn(),
  atualizarComodo: vi.fn(),
  removerComodo: vi.fn(),
  fotoDoOrcamento: vi.fn().mockResolvedValue(new Blob()),
  removerFoto: vi.fn(),
  enviarFoto: vi.fn(),
  listarMoveis: vi.fn().mockResolvedValue([]),
  removerMovel: vi.fn(),
}))
vi.mock('@/modules/clientes/services/clientes', () => ({ obterCliente: vi.fn(), historicoCliente: vi.fn().mockResolvedValue([]) }))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
vi.mock('@/modules/usuarios/services/usuarios', () => ({ vendedoresAtivos: vi.fn().mockResolvedValue([]) }))
import { obterCliente } from '@/modules/clientes/services/clientes'
import { adicionarComodo, atualizarComodo, criarOrcamento, listarMoveis, listarOrcamentos, obterOrcamento, opcoesOrcamento, removerComodo, removerMovel } from '../services/orcamentos'

enableAutoUnmount(afterEach)

const endereco = { id: 'e1', apelido: 'Casa nova', linha: 'Rua Almirante Barroso, 120', bairro: 'Jardim Central' }
const pessoa = (nome) => ({ id: nome, nome })
const comodo = (id, extra = {}) => ({
  id, ordem: 1, tipo: null, identificacao: null, nome: 'Cômodo', pedido: null, combinacao: null,
  materiais: { caixa: null, portas: null, puxador: null, tampo: null }, medidas: [], fotos: [], ...extra,
})
const orcamento = (comodos = []) => ({
  id: 'o1', codigo: 'ORC-2026-001', situacao: 'rascunho', cliente: pessoa('Marina Costa'), endereco, vendedor: pessoa('Juliana'),
  comodos, criado_em: '2026-12-08T12:00:00Z', atualizado_em: '2026-12-08T12:00:00Z',
})
const opcoes = {
  tipos_comodo: ['Cozinha', 'Lavanderia', 'Outro'],
  materiais: { caixa: [{ valor: 'textura:freijo', rotulo: 'MDF Freijó', cor: '#a07850' }], portas: [], puxador: [], tampo: [] },
}

async function montar(caminho, acoes = ['ver_orcamentos', 'salvar_orcamento', 'ver_clientes', 'editar_clientes']) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Juliana', perfil: 'vendas', acoes }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/clientes', name: 'clientes', component: { template: '<div class="tela-clientes" />' } },
      { path: '/clientes/:id', name: 'cliente', component: ClienteView, props: true },
      { path: '/negociacoes', name: 'negociacoes', component: { template: '<div />' } },
      { path: '/orcamentos', name: 'orcamentos', component: OrcamentosView },
      { path: '/orcamentos/:id', name: 'orcamento', component: OrcamentoView, props: true },
      { path: '/montador', name: 'montador', component: { template: '<div />' } },
    ],
  })
  router.push(caminho)
  await router.isReady()
  const w = mount({ template: '<RouterView />' }, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

beforeEach(() => {
  vi.clearAllMocks()
  listarMoveis.mockResolvedValue([])
})

describe('OrcamentosView', () => {
  it('lista os orçamentos com cômodos e situação, e Novo orçamento leva a Clientes', async () => {
    listarOrcamentos.mockResolvedValue({ itens: [{ ...orcamento(), comodos: ['Cozinha', 'Lavanderia'] }], total: 1 })
    const { w, router } = await montar('/orcamentos')
    expect(listarOrcamentos).toHaveBeenCalledWith(expect.objectContaining({ limite: 10, deslocamento: 0 }))
    const linha = w.find('tbody tr')
    expect(linha.text()).toContain('ORC-2026-001')
    expect(linha.text()).toContain('Cozinha, Lavanderia')
    expect(linha.text()).toContain('Rascunho')
    await w.findAll('button').find((b) => b.text() === 'Novo orçamento').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('clientes')
  })

  it('esconde Novo orçamento de quem não salva orçamento', async () => {
    listarOrcamentos.mockResolvedValue({ itens: [], total: 0 })
    const { w } = await montar('/orcamentos', ['ver_orcamentos'])
    expect(w.findAll('button').some((b) => b.text() === 'Novo orçamento')).toBe(false)
    expect(w.text()).toContain('Nenhum orçamento ainda')
  })
})

describe('OrcamentoView', () => {
  beforeEach(() => opcoesOrcamento.mockResolvedValue(opcoes))

  it('mostra o rascunho com resumo e o que falta', async () => {
    obterOrcamento.mockResolvedValue(orcamento([comodo('c1')]))
    const { w } = await montar('/orcamentos/o1')
    expect(w.find('h1').text()).toBe('Novo orçamento')
    expect(w.text()).toContain('ORC-2026-001 · Marina Costa · Casa nova')
    expect(w.findAll('.comodo')).toHaveLength(1)
    expect(w.find('.resumo-orc').text()).toContain('Escolha o tipo de cada cômodo.')
    expect(w.find('.resumo-orc').text()).toContain('0 de 4')
  })

  it('adiciona cômodo e salva só os alterados, com medidas em mm', async () => {
    obterOrcamento.mockResolvedValue(orcamento([comodo('c1')]))
    adicionarComodo.mockResolvedValue(comodo('c2', { ordem: 2 }))
    atualizarComodo.mockImplementation(async (_o, id, dados) => comodo(id, { ...dados, medidas: dados.medidas.map((m, i) => ({ id: `m${i}`, ...m })) }))
    const { w } = await montar('/orcamentos/o1')
    await w.findAll('button').find((b) => b.text() === '+ Adicionar cômodo').trigger('click')
    await flushPromises()
    expect(w.findAll('.comodo')).toHaveLength(2)

    const primeiro = w.findAll('.comodo')[0]
    await primeiro.find('textarea').setValue('Armários até o teto')
    await primeiro.findAll('button').find((b) => b.text() === '+ Medida').trigger('click')
    const campos = primeiro.findAll('.medida input')
    await campos[0].setValue('Parede da pia')
    await campos[1].setValue('3200')
    await campos[2].setValue('2700')
    await w.findAll('button').find((b) => b.text() === 'Salvar rascunho').trigger('click')
    await flushPromises()

    expect(atualizarComodo).toHaveBeenCalledTimes(1)
    expect(atualizarComodo).toHaveBeenCalledWith('o1', 'c1', expect.objectContaining({
      pedido: 'Armários até o teto',
      medidas: [{ onde: 'Parede da pia', largura: 3200, altura: 2700, profundidade: null }],
    }))
    expect(w.findAll('button').some((b) => b.text() === 'Rascunho salvo')).toBe(true)
  })

  it('mostra os móveis do cômodo com total; vendas não vê custo', async () => {
    obterOrcamento.mockResolvedValue(orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]))
    const movel = { id: 9, item: 1, versao: 2, comodo_id: 'c1', nome: 'Aéreo da pia', quantidade: 1, medidas: '1.200 × 700 × 350 mm', preco_total: 4200, custo_total: null, margem_final: null, abaixo_minima: true, foto: null }
    listarMoveis.mockResolvedValue([movel])
    removerMovel.mockResolvedValue(null)
    const { w } = await montar('/orcamentos/o1')
    const cartao = w.find('.comodo')
    expect(cartao.find('.movel').text()).toContain('Aéreo da pia')
    expect(cartao.find('.movel').text()).toContain('versão 2')
    expect(cartao.find('.movel').text()).not.toContain('custo')
    expect(w.find('.resumo-orc').text()).toContain('Total dos móveis')
    expect(w.find('.resumo-orc').text()).not.toContain('Margem')
    expect(w.find('.resumo-orc').text()).toContain('precisar do gerente')
    expect(cartao.find('a.tracejado').attributes('href')).toContain('/montador?orcamento=o1&comodo=c1')
    await cartao.find('[aria-label="Tirar Aéreo da pia do orçamento"]').trigger('click')
    await flushPromises()
    expect(removerMovel).toHaveBeenCalledWith('o1', 1)
    expect(w.findAll('.movel')).toHaveLength(0)
  })

  it('remove cômodo depois de confirmar', async () => {
    obterOrcamento.mockResolvedValue(orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]))
    removerComodo.mockResolvedValue(null)
    const { w } = await montar('/orcamentos/o1')
    await w.findAll('button').find((b) => b.text() === 'Remover cômodo').trigger('click')
    await flushPromises()
    expect(removerComodo).toHaveBeenCalledWith('o1', 'c1')
    expect(w.findAll('.comodo')).toHaveLength(0)
  })
})

describe('Novo orçamento na página do cliente', () => {
  const cliente = {
    id: '1', tipo: 'PF', nome: 'Marina Costa', telefone: '(45) 99812-3315', documento: null, email: null, origem: 'indicacao',
    situacao: 'Em negociação', ultimo_contato: null, consentimento_contato_em: null, criado_em: '2026-12-02T12:00:00Z',
    vendedor: pessoa('Juliana'), negociacoes: [],
    enderecos: [{ id: 'e1', apelido: 'Casa nova', cep: '85851000', logradouro: 'Rua Almirante Barroso', numero: '120', complemento: null, bairro: 'Jardim Central', cidade: 'Foz do Iguaçu', uf: 'PR' }],
  }

  it('abre o rascunho pelo endereço e lista os orçamentos do cliente', async () => {
    obterCliente.mockResolvedValue(cliente)
    listarOrcamentos.mockResolvedValue({ itens: [{ ...orcamento(), comodos: ['Cozinha'] }], total: 1 })
    criarOrcamento.mockResolvedValue(orcamento())
    obterOrcamento.mockResolvedValue(orcamento())
    const { w, router } = await montar('/clientes/1')
    expect(listarOrcamentos).toHaveBeenCalledWith({ cliente_id: '1', limite: 10 })
    expect(w.text()).toContain('ORC-2026-001')
    await w.findAll('button').find((b) => b.text() === 'Novo orçamento aqui').trigger('click')
    await flushPromises()
    expect(criarOrcamento).toHaveBeenCalledWith({ cliente_id: '1', endereco_id: 'e1' })
    expect(router.currentRoute.value.name).toBe('orcamento')
  })

  it('o botão do topo pergunta o endereço antes de abrir', async () => {
    obterCliente.mockResolvedValue(cliente)
    listarOrcamentos.mockResolvedValue({ itens: [], total: 0 })
    criarOrcamento.mockResolvedValue(orcamento())
    obterOrcamento.mockResolvedValue(orcamento())
    const { w } = await montar('/clientes/1')
    await w.findAll('button').find((b) => b.text() === 'Novo orçamento').trigger('click')
    await flushPromises()
    const abrir = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Abrir orçamento')
    expect(abrir.disabled).toBe(false)
    abrir.click()
    await flushPromises()
    expect(criarOrcamento).toHaveBeenCalledWith({ cliente_id: '1', endereco_id: 'e1' })
  })

  it('sem permissão de salvar orçamento, os botões não aparecem', async () => {
    obterCliente.mockResolvedValue(cliente)
    const { w } = await montar('/clientes/1', ['ver_clientes'])
    expect(w.text()).not.toContain('Novo orçamento')
    expect(listarOrcamentos).not.toHaveBeenCalled()
  })
})
