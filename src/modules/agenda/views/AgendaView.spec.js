import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import AgendaView from './AgendaView.vue'

vi.mock('../services/agenda', async (original) => ({
  ...(await original()),
  carregarAgenda: vi.fn(), obterVisita: vi.fn(), marcarVisita: vi.fn(), visitaFeita: vi.fn(), visitaFaltou: vi.fn(), desligarOrcamento: vi.fn(),
}))
vi.mock('@/modules/clientes/services/clientes', () => ({
  listarClientes: vi.fn().mockResolvedValue({ itens: [{ id: 'c1', nome: 'Ana Paula Ribeiro', cidade: 'Foz do Iguaçu' }], total: 1 }),
  obterCliente: vi.fn().mockResolvedValue({ enderecos: [{ id: 'e1', apelido: 'Casa', logradouro: 'Rua A', numero: '1', bairro: 'Centro' }] }),
}))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
vi.mock('@/services/formatos', async (original) => ({ ...(await original()), hojeIso: () => '2026-12-09' }))
import { carregarAgenda, desligarOrcamento, marcarVisita, obterVisita, visitaFaltou, visitaFeita } from '../services/agenda'
import { confirmar } from '@/components/global/feedback/confirmar'

enableAutoUnmount(afterEach)

const pessoas = [{ id: 'eu', nome: 'Marcos Lima', perfil: 'vendas' }, { id: 'outro', nome: 'Airton Souza', perfil: 'vendas' }]
const agenda = {
  de: '2026-12-07', ate: '2026-12-12', pessoas,
  visitas: [
    { id: 'v1', responsavel_id: 'eu', responsavel: 'Marcos Lima', inicio: '2026-12-10T12:00:00Z', duracao_min: 60, situacao: 'agendada', ocupado: false, tipo: 'medicao', cliente: 'Ana Paula Ribeiro', bairro: 'Centro' },
    { id: 'v2', responsavel_id: 'outro', responsavel: 'Airton Souza', inicio: '2026-12-10T17:00:00Z', duracao_min: 60, situacao: 'agendada', ocupado: true },
  ],
  montagens: [],
}
const detalhe = {
  ...agenda.visitas[0], cliente_id: 'c1', endereco_id: 'e1', endereco: 'Rua A, 1 · Centro, Foz do Iguaçu/PR', lembrete_min: 60, relato: null,
  encerrada_em: null, whatsapp: 'https://wa.me/5545999990000?text=Ol%C3%A1', pode_editar: true,
  ligados: [{ tipo: 'Orçamento', id: 'o1', codigo: 'ORC-2026-014', situacao: 'rascunho' }],
}
const botao = (texto) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === texto)

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { id: 'eu', nome: 'Marcos Lima', perfil: 'vendas', acoes }
  carregarAgenda.mockResolvedValue(agenda)
  const vazio = { template: '<div />' }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/agenda', component: AgendaView }, { path: '/:x(.*)', component: vazio }] })
  await router.push('/agenda')
  const tela = mount({ template: '<RouterView />' }, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return tela
}

describe('AgendaView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('semana com a visita, a alheia só como ocupado e horários livres para marcar', async () => {
    const tela = await montar(['ver_agenda', 'agendar'])
    expect(carregarAgenda).toHaveBeenCalledWith('2026-12-07', '2026-12-12')
    expect(tela.text()).toContain('Semana de 07/12 a 12/12 · 2 compromissos')
    const eventos = tela.findAll('.ag-ev')
    expect(eventos.map((e) => e.find('b').text())).toEqual(['09:00 Medição', '14:00 Ocupado'])
    expect(eventos[1].attributes('disabled')).toBeDefined()
    expect(tela.findAll('.ag-livre-b').length).toBeGreaterThan(0)
    await tela.find('button[aria-label="Próximo"]').trigger('click')
    await flushPromises()
    expect(carregarAgenda).toHaveBeenLastCalledWith('2026-12-14', '2026-12-19')
  })

  it('marceneiro vê a agenda sem botões de marcar', async () => {
    const tela = await montar(['ver_agenda'])
    expect(tela.text()).not.toContain('Agendar visita')
    expect(tela.findAll('.ag-livre-b')).toHaveLength(0)
  })

  it('horário livre abre Agendar visita com dia, hora e o próprio vendedor', async () => {
    const tela = await montar(['ver_agenda', 'agendar'])
    marcarVisita.mockResolvedValue({ id: 'nova' })
    await tela.find('button[aria-label="Marcar em Qui 10/12 às 15:00"]').trigger('click')
    await flushPromises()
    const janela = document.querySelector('[role="dialog"]')
    expect(janela.textContent).toContain('10/12 às 15:00 · Marcos')
    botao('Agendar').click()
    await flushPromises()
    expect(marcarVisita).not.toHaveBeenCalled()
    document.querySelector('#agn-cliente').click()
    await flushPromises()
    document.querySelector('[role=option]').dispatchEvent(new Event('mousedown'))
    await flushPromises()
    botao('Agendar').click()
    await flushPromises()
    expect(marcarVisita).toHaveBeenCalledWith({
      cliente_id: 'c1', endereco_id: 'e1', responsavel_id: 'eu', tipo: 'medicao', inicio: '2026-12-10T15:00:00-03:00', duracao_min: 60, lembrete_min: 60,
    })
  })

  it('janela da visita: Como chegar, WhatsApp, relato obrigatório, feita, falta e "Não é desta visita"', async () => {
    obterVisita.mockResolvedValue(detalhe)
    visitaFeita.mockResolvedValue({ ...detalhe, situacao: 'feita', relato: 'Mediu a cozinha.' })
    const tela = await montar(['ver_agenda', 'agendar', 'salvar_orcamento'])
    await tela.findAll('.ag-ev')[0].trigger('click')
    await flushPromises()
    const janela = document.querySelector('[role="dialog"]')
    expect(janela.textContent).toContain('Medição · Ana Paula Ribeiro')
    const links = [...janela.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links[0]).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=Rua%20A/)
    expect(links[1]).toBe(detalhe.whatsapp)
    expect(janela.textContent).toContain('ORC-2026-014')
    botao('Marcar como feita').click()
    await flushPromises()
    expect(visitaFeita).not.toHaveBeenCalled()
    expect(janela.textContent).toContain('Conte o que foi feito')
    const texto = janela.querySelector('textarea')
    texto.value = 'Mediu a cozinha.'
    texto.dispatchEvent(new Event('input'))
    botao('Marcar como feita').click()
    await flushPromises()
    expect(visitaFeita).toHaveBeenCalledWith('v1', 'Mediu a cozinha.')
    expect(document.querySelector('[role="dialog"]').textContent).toContain('aparece também no histórico do cliente')
    obterVisita.mockResolvedValue({ ...detalhe, situacao: 'feita', ligados: [] })
    botao('Não é desta visita').click()
    await flushPromises()
    expect(confirmar).toHaveBeenCalled()
    expect(desligarOrcamento).toHaveBeenCalledWith('v1', 'o1')
    expect(visitaFaltou).not.toHaveBeenCalled()
  })
})
