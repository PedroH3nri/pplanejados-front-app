import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import ClientesView from './ClientesView.vue'
import ClienteView from './ClienteView.vue'

vi.mock('../services/clientes', () => ({
  listarClientes: vi.fn(),
  obterCliente: vi.fn(),
  historicoCliente: vi.fn(),
  atualizarCliente: vi.fn(),
  adicionarEndereco: vi.fn(),
  atualizarEndereco: vi.fn(),
  removerEndereco: vi.fn(),
  criarCliente: vi.fn(),
}))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
vi.mock('@/modules/usuarios/services/usuarios', () => ({ vendedoresAtivos: vi.fn().mockResolvedValue([]) }))
import { confirmar } from '@/components/global/feedback/confirmar'
import { atualizarCliente, criarCliente, listarClientes, obterCliente, historicoCliente, removerEndereco } from '../services/clientes'

enableAutoUnmount(afterEach)

const linha = (id, extra = {}) => ({
  id,
  tipo: 'PF',
  nome: `Cliente ${id}`,
  telefone: '(45) 99812-3315',
  bairro: 'Centro',
  cidade: 'Foz do Iguaçu/PR',
  origem: 'indicacao',
  situacao: 'Em negociação',
  ultimo_contato: null,
  vendedor: { id: 'v', nome: 'Juliana Rocha' },
  atualizado_em: '2026-12-08T12:00:00Z',
  ...extra,
})

const ficha = {
  ...linha('1'),
  documento: '529.982.247-25',
  email: null,
  consentimento_contato_em: '2026-12-02T12:00:00Z',
  criado_em: '2026-12-02T12:00:00Z',
  enderecos: [{ id: 'e1', apelido: 'Casa nova', cep: '85851000', logradouro: 'Rua Almirante Barroso', numero: '120', complemento: null, bairro: 'Jardim Central', cidade: 'Foz do Iguaçu', uf: 'PR' }],
  negociacoes: [{ id: 'n1', ambientes: 'Cozinha', codigo_configurador: 'CFG-7Q2K', valor_estimado: '28400.00', etapa: 'projeto_3d' }],
}

async function montar(acoes = ['ver_clientes', 'editar_clientes', 'negociar'], caminho = '/clientes') {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Juliana', perfil: 'vendas', acoes }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/clientes', name: 'clientes', component: ClientesView },
      { path: '/clientes/:id', name: 'cliente', component: ClienteView, props: true },
      { path: '/negociacoes', name: 'negociacoes', component: { template: '<div />' } },
    ],
  })
  router.push(caminho)
  await router.isReady()
  const w = mount({ template: '<RouterView />' }, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { w, router }
}

describe('ClientesView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarClientes.mockResolvedValue({ itens: [linha('1'), linha('2', { tipo: 'PJ', nome: 'Construtora' })], total: 2 })
    obterCliente.mockResolvedValue(ficha)
    historicoCliente.mockResolvedValue([{ texto: 'Cliente cadastrado', quando: '2026-12-02T12:00:00Z', usuario_nome: null }])
  })

  it('lista com as colunas do decor e filtra por tipo', async () => {
    const { w } = await montar()
    expect(w.findAll('thead th').map((t) => t.text())).toEqual(['Cliente', 'WhatsApp', 'Bairro', 'Origem', 'Situação', 'Último contato', 'Opções'])
    expect(w.findAll('tbody tr')[1].text()).toContain('Empresa · Juliana Rocha')
    expect(w.text()).toContain('2 clientes')
    await w.findAll('.seg button')[2].trigger('click')
    await flushPromises()
    expect(listarClientes).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'PJ', deslocamento: 0 }))
  })

  it('esconde o filtro de vendedor de quem não vê todas as carteiras', async () => {
    const { w } = await montar()
    expect(w.find('#filtro-vendedor').exists()).toBe(false)
  })

  it('abre a página do cliente com CPF completo, endereço, negociação e indicadores', async () => {
    const { w, router } = await montar()
    await w.findAll('tbody tr')[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/clientes/1')
    expect(w.text()).toContain('529.982.247-25')
    expect(w.text()).toContain('Rua Almirante Barroso, 120')
    expect(w.text()).toContain('Projeto 3D')
    expect(w.find('.kpis').text()).toContain('R$ 28.400')
  })

  it('link antigo da ficha (?c=) leva para a página', async () => {
    const { router } = await montar(undefined, '/clientes?c=1')
    expect(router.currentRoute.value.fullPath).toBe('/clientes/1')
  })

  it('Novo cliente cadastra só os dados e abre a página', async () => {
    criarCliente.mockResolvedValue({ ...ficha, id: '9', nome: 'Rafael Martins' })
    const { w, router } = await montar()
    const botao = (texto) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === texto)
    botao('Novo cliente').click()
    await flushPromises()
    const janela = document.querySelector('[role="dialog"]')
    expect(janela.textContent).not.toContain('Ambiente')
    const campos = janela.querySelectorAll('input.in')
    campos[0].value = 'Rafael Martins'
    campos[0].dispatchEvent(new Event('input'))
    campos[2].value = '45999887766'
    campos[2].dispatchEvent(new Event('input'))
    document.querySelector('#novo-origem').click()
    await flushPromises()
    ;[...document.querySelectorAll('[role=option]')].find((o) => o.textContent.trim() === 'Instagram').dispatchEvent(new Event('mousedown'))
    await flushPromises()
    botao('Cadastrar cliente').click()
    await flushPromises()
    expect(criarCliente).toHaveBeenCalledWith({ tipo: 'PF', nome: 'Rafael Martins', telefone: '45999887766', origem: 'instagram', consentimento_contato: false })
    expect(router.currentRoute.value.fullPath).toBe('/clientes/9')
    w.unmount()
  })

  it('edita só os campos alterados e remove endereço com confirmação', async () => {
    atualizarCliente.mockResolvedValue(ficha)
    removerEndereco.mockResolvedValue(null)
    await montar(undefined, '/clientes/1')
    const botao = (texto) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === texto)
    botao('Editar').click()
    await flushPromises()
    const email = document.querySelector('input[type="email"]')
    email.value = 'ana@exemplo.com.br'
    email.dispatchEvent(new Event('input'))
    botao('Remover').click()
    await flushPromises()
    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ perigo: true }))
    expect(removerEndereco).toHaveBeenCalledWith('1', 'e1')
    botao('Salvar alterações').click()
    await flushPromises()
    expect(atualizarCliente).toHaveBeenCalledWith('1', { email: 'ana@exemplo.com.br' })
  })
})
