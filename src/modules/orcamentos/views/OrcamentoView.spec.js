import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import ClienteView from '@/modules/clientes/views/ClienteView.vue'
import exemplos from '@/modules/montador/nucleo/exemplos.json'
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
  projetoDaVersao: vi.fn(),
  rendersDoOrcamento: vi.fn().mockResolvedValue([]),
  removerMovel: vi.fn(),
  obterProposta: vi.fn(),
  atualizarProposta: vi.fn(),
  pedirAprovacao: vi.fn(),
  aprovarProposta: vi.fn(),
  enviarProposta: vi.fn(),
  novaVersao: vi.fn(),
  versaoEnviada: vi.fn(),
}))
vi.mock('@/modules/vendas/services/formasPagamento', () => ({ listarFormas: vi.fn() }))
vi.mock('@/modules/vendas/services/vendas', () => ({ vendaDoOrcamento: vi.fn().mockResolvedValue(null), fecharVenda: vi.fn() }))
vi.mock('@/modules/clientes/services/clientes', () => ({ obterCliente: vi.fn(), historicoCliente: vi.fn().mockResolvedValue([]) }))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
vi.mock('@/modules/usuarios/services/usuarios', () => ({ vendedoresAtivos: vi.fn().mockResolvedValue([]) }))
import { obterCliente } from '@/modules/clientes/services/clientes'
import { listarFormas } from '@/modules/vendas/services/formasPagamento'
import { fecharVenda, vendaDoOrcamento } from '@/modules/vendas/services/vendas'
import {
  adicionarComodo, aprovarProposta, atualizarComodo, atualizarProposta, criarOrcamento, enviarProposta, listarMoveis, listarOrcamentos,
  novaVersao, obterOrcamento, obterProposta, opcoesOrcamento, projetoDaVersao, removerComodo, removerMovel,
} from '../services/orcamentos'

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

const FORMAS = [
  { id: 'pix', nome: 'Pix', frase: 'no Pix', ativa: true, parcelas_max: 1, taxa: 0, dias: 0 },
  { id: 'cc', nome: 'Cartão de crédito', frase: 'no cartão de crédito', ativa: true, parcelas_max: 12, taxa: 4.5, dias: 30 },
]
const proposta = (extra = {}) => ({
  versao: 1, situacao: 'rascunho', itens: 0, desconto_pct: 0, indicacao_pct: 0, prazo_dias: 35, validade_dias: 15, validade_ate: '2026-12-24',
  subtotal: 0, desconto: 0, total: 0, indicacao: 0, custo: null, taxas: null, lucro: null, margem: null, margem_minima: 25, desconto_maximo: 8,
  pagamentos: [], soma_pagamentos: 0, falta: 0, desconto_alto: false, margem_baixa: false, precisa_aprovacao: false, aprovado: false,
  aprovacao_pedida_em: null, aprovado_por: null, pendencias: [], enviado_em: null, versoes: [], ...extra,
})
const movel = { id: 9, item: 1, versao: 2, comodo_id: 'c1', nome: 'Aéreo da pia', quantidade: 1, medidas: '1.200 × 700 × 350 mm', preco_total: 4200, custo_total: null, margem_final: null, abaixo_minima: true, foto: null }
const pix = (valor) => ({ forma_id: 'pix', forma: 'Pix', frase: 'no Pix', valor, parcelas: 1, taxa_pct: 0, taxa: 0, dias: 0 })

beforeEach(() => {
  vi.clearAllMocks()
  listarMoveis.mockResolvedValue([])
  obterProposta.mockResolvedValue(proposta())
  listarFormas.mockResolvedValue(FORMAS)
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
    expect(w.text()).toContain('Ainda não há orçamentos')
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
    await w.findAll('button').find((b) => b.text() === 'Adicionar cômodo').trigger('click')
    await flushPromises()
    expect(w.findAll('.comodo')).toHaveLength(2)

    const primeiro = w.findAll('.comodo')[0]
    await primeiro.find('textarea').setValue('Armários até o teto')
    await primeiro.findAll('button').find((b) => b.text() === 'Medida').trigger('click')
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
    expect(w.findAll('button').some((b) => b.text() === 'Salvar rascunho')).toBe(false)
    expect(w.find('.status-salvo').text()).toMatch(/^Rascunho salvo às \d{2}:\d{2}$/)
  })

  it('mostra os móveis do cômodo com total; vendas não vê custo', async () => {
    obterOrcamento.mockResolvedValue(orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]))
    listarMoveis.mockResolvedValue([movel])
    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, margem_baixa: true, precisa_aprovacao: true, pagamentos: [pix(4200)] }))
    removerMovel.mockResolvedValue(null)
    const { w } = await montar('/orcamentos/o1')
    const cartao = w.find('.comodo')
    expect(cartao.find('.movel').text()).toContain('Aéreo da pia')
    expect(cartao.find('.movel').text()).toContain('versão 2')
    expect(cartao.find('.movel').text()).not.toContain('custo')
    const resumo = w.find('.proposta').text()
    expect(resumo).toContain('Resumo da proposta')
    expect(resumo).toContain('R$ 4.200,00')
    expect(resumo).not.toContain('Custo dos móveis')
    expect(resumo).toContain('Margem abaixo da mínima')
    expect(resumo).toContain('Pedir aprovação ao gerente')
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

describe('Proposta', () => {
  const comMovel = () => {
    obterOrcamento.mockResolvedValue(orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]))
    listarMoveis.mockResolvedValue([movel])
  }
  const botao = (w, texto) => w.findAll('button').find((b) => b.text() === texto)
  const espera = () => new Promise((r) => setTimeout(r, 700))

  it('rascunho sem pagamento ganha o Pix com o total e grava no back', async () => {
    comMovel()
    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, pendencias: ['Escolha a forma de pagamento.'] }))
    atualizarProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, pagamentos: [pix(4200)] }))
    const { w } = await montar('/orcamentos/o1')
    await espera()
    await flushPromises()
    expect(atualizarProposta).toHaveBeenCalledWith('o1', { pagamentos: [{ forma_id: 'pix', valor: 4200, parcelas: 1 }] })
    expect(w.find('.proposta').text()).toContain('R$ 4.200,00 no Pix')
    expect(w.find('[aria-current="step"]').text()).toContain('3 · Proposta')
  })

  it('com pendência não envia; sem pendência envia e abre o WhatsApp do cliente', async () => {
    comMovel()
    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, pagamentos: [pix(4100)], pendencias: ['A soma das formas de pagamento precisa fechar o total.'] }))
    const janela = { close: vi.fn(), location: {}, opener: {} }
    vi.spyOn(window, 'open').mockReturnValue(janela)
    const { w } = await montar('/orcamentos/o1')
    await botao(w, 'Enviar no WhatsApp').trigger('click')
    await flushPromises()
    expect(enviarProposta).not.toHaveBeenCalled()
    expect(janela.close).toHaveBeenCalled()

    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, pagamentos: [pix(4200)] }))
    enviarProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, pagamentos: [pix(4200)], situacao: 'enviado', enviado_em: '2026-12-09T12:00:00Z', versoes: [{ numero: 1, enviado_em: '2026-12-09T12:00:00Z', total: 4200 }] }))
    obterCliente.mockResolvedValue({ nome: 'Marina Costa', telefone: '(45) 99812-3315' })
    const { w: w2 } = await montar('/orcamentos/o1')
    await botao(w2, 'Enviar no WhatsApp').trigger('click')
    await flushPromises()
    expect(enviarProposta).toHaveBeenCalledWith('o1')
    expect(janela.location.href).toMatch(/^https:\/\/wa\.me\/5545998123315\?text=Ol%C3%A1%2C%20Marina!/)
    expect(janela.opener).toBeNull()
    expect(w2.text()).toContain('v1 atual')
    expect(botao(w2, 'Nova versão')).toBeTruthy()
  })

  it('gerente vê custo e margem e aprova o desconto alto', async () => {
    comMovel()
    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, desconto_pct: 10, desconto: 420, total: 3780, custo: 2500, margem: 33.9, desconto_alto: true, precisa_aprovacao: true, pagamentos: [pix(3780)] }))
    aprovarProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, desconto_pct: 10, desconto: 420, total: 3780, custo: 2500, margem: 33.9, desconto_alto: true, precisa_aprovacao: true, aprovado: true, aprovado_por: 'Marcos', pagamentos: [pix(3780)] }))
    const { w } = await montar('/orcamentos/o1', ['ver_orcamentos', 'salvar_orcamento', 'ver_custos', 'aprovar_orcamento'])
    const resumo = w.find('.proposta').text()
    expect(resumo).toContain('Custo dos móveis')
    expect(resumo).toContain('33,9%')
    expect(resumo).toContain('Acima de 8% precisa de aprovação')
    await botao(w, 'Aprovar desconto e margem').trigger('click')
    await flushPromises()
    expect(aprovarProposta).toHaveBeenCalledWith('o1')
    expect(w.find('.proposta').text()).toContain('Aprovado por Marcos')
  })

  it('enviado fica só leitura e Nova versão reabre', async () => {
    comMovel()
    obterOrcamento.mockResolvedValue({ ...orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]), situacao: 'enviado' })
    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, situacao: 'enviado', enviado_em: '2026-12-09T12:00:00Z', pagamentos: [pix(4200)], versoes: [{ numero: 1, enviado_em: '2026-12-09T12:00:00Z', total: 4200 }] }))
    novaVersao.mockResolvedValue(proposta({ versao: 2 }))
    const { w } = await montar('/orcamentos/o1')
    expect(w.find('#proposta-desconto').element.closest('fieldset').disabled).toBe(true)
    await botao(w, 'Nova versão').trigger('click')
    await flushPromises()
    expect(novaVersao).toHaveBeenCalledWith('o1')
  })

  it('Baixar PDF imprime a vista de frente com medidas, e um móvel que não abre não trava a proposta', async () => {
    comMovel()
    listarMoveis.mockResolvedValue([movel, { ...movel, id: 10, item: 2, nome: 'Torre quente' }])
    obterOrcamento.mockResolvedValue({ ...orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]), situacao: 'enviado' })
    obterProposta.mockResolvedValue(proposta({ itens: 2, subtotal: 8400, total: 8400, situacao: 'enviado', pagamentos: [pix(8400)], versoes: [{ numero: 1, enviado_em: '2026-12-09T12:00:00Z', total: 8400 }] }))
    projetoDaVersao.mockImplementation((_, id) => (id === 9 ? Promise.resolve({ projeto: exemplos.referencia }) : Promise.reject(new Error('fora do ar'))))
    window.print = vi.fn()
    const { w } = await montar('/orcamentos/o1')
    await botao(w, 'Baixar PDF').trigger('click')
    await vi.waitFor(() => expect(window.print).toHaveBeenCalled())
    const vistas = [...document.querySelectorAll('.ip-vista')]
    expect(vistas.map((v) => v.querySelector('h2').textContent)).toEqual(['Aéreo da pia'])
    expect(vistas[0].textContent).toContain('3.360')
  })

  it('cliente aprovou: fecha a venda com a condição da proposta e mostra a venda', async () => {
    comMovel()
    const enviado = { ...orcamento([comodo('c1', { tipo: 'Cozinha', nome: 'Cozinha' })]), situacao: 'enviado' }
    obterOrcamento.mockResolvedValue(enviado)
    obterProposta.mockResolvedValue(proposta({ itens: 1, subtotal: 4200, total: 4200, situacao: 'enviado', indicacao_pct: 5, indicacao: 210, pagamentos: [pix(4200)], versoes: [{ numero: 1, enviado_em: '2026-12-09T12:00:00Z', total: 4200 }] }))
    const venda = { id: 'v1', codigo: 'VEN-2026-001', situacao: 'aguardando_entrada', valor: 4200, pago: 0, condicao: 'R$ 4.200,00 no Pix', proxima: null }
    fecharVenda.mockResolvedValue(venda)
    const { w } = await montar('/orcamentos/o1', ['ver_orcamentos', 'salvar_orcamento', 'fechar_venda'])
    await botao(w, 'Cliente aprovou: fechar venda').trigger('click')
    await flushPromises()
    const janela = document.querySelector('[aria-modal="true"]')
    expect(janela.textContent).toContain('Soma certa')
    expect(janela.textContent).toContain('Pix · à vista')
    const quem = janela.querySelector('input[type="text"]')
    quem.value = 'Carla'
    quem.dispatchEvent(new Event('input'))
    obterOrcamento.mockResolvedValue({ ...enviado, situacao: 'aprovado' })
    vendaDoOrcamento.mockResolvedValue(venda)
    ;[...janela.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Fechar venda').click()
    await flushPromises()
    const corpo = fecharVenda.mock.calls[0][1]
    expect(fecharVenda.mock.calls[0][0]).toBe('o1')
    expect(corpo.indicador).toBe('Carla')
    expect(corpo.linhas).toEqual([{ forma_id: 'pix', valor: 4200, parcelas: 1, vencimento: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }])
    expect(w.text()).toContain('Venda VEN-2026-001')
    expect(w.text()).not.toContain('Cliente aprovou: fechar venda')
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
