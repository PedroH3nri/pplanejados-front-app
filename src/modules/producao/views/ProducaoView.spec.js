import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import ProducaoView from './ProducaoView.vue'

vi.mock('../services/producao', async (original) => ({
  ...(await original()),
  listarOrdens: vi.fn(),
  resumoProducao: vi.fn(),
  vendasLiberadas: vi.fn(),
  enviarParaMarcenaria: vi.fn(),
  avancarOrdem: vi.fn(),
  listarMarmoraria: vi.fn(),
  avancarMarmoraria: vi.fn(),
}))
vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn().mockResolvedValue(true) }))
import { confirmar } from '@/components/global/feedback/confirmar'
import { avancarMarmoraria, avancarOrdem, enviarParaMarcenaria, listarMarmoraria, listarOrdens, resumoProducao, vendasLiberadas } from '../services/producao'

enableAutoUnmount(afterEach)

const ordem = (extra = {}) => ({
  id: 'o1', codigo: 'OP-2026-0001', venda_id: 'v1', venda: 'VEN-2026-001', cliente: 'Ana Souza', vendedor: 'Bia',
  etapa: 1, etapa_nome: 'Corte', proxima_etapa: 'Fita de borda', horas: '12.5', pecas: 24, entrega_prevista: '2026-12-20',
  atrasada: false, chapas_reservadas: 2, retalhos_reservados: 1, moveis: [{ item: 1, nome: 'Aéreo da pia', ambiente: 'Cozinha', quantidade: 2, pecas: 12, horas: 6 }],
  a_comprar: [{ descricao: 'HDF 3 mm', quantidade: 1 }], marmoraria: 0, criado_em: '2026-12-09T10:00:00Z', concluida_em: null, ...extra,
})
const tampo = { id: 'm1', codigo: 'MAR-2026-001', ordem: 'OP-2026-0001', cliente: 'Ana Souza', titulo: 'Balcão · Granito', quantidade: 1, etapa: 0, etapa_nome: 'Projeto enviado', proxima_etapa: 'Gabarito na obra', pedido: { largura: 1800, profundidade: 600, recortes: [{}] }, criado_em: '', instalado_em: null }

async function montar(acoes) {
  setActivePinia(createPinia())
  useSessaoStore().usuario = { nome: 'Jean', perfil: 'marceneiro', acoes }
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/producao', component: ProducaoView }] })
  await router.push('/producao')
  const tela = mount(ProducaoView, { global: { plugins: [router] } })
  await flushPromises()
  return tela
}
const botao = (tela, texto) => tela.findAll('button').find((b) => b.text() === texto)

describe('ProducaoView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listarOrdens.mockResolvedValue({ itens: [ordem()], total: 1 })
    resumoProducao.mockResolvedValue({ ordens_abertas: 1, horas_na_fila: 8.3, chapas_reservadas: 2, retalhos_reservados: 1, chapas_a_comprar: 1, pecas: 24 })
    vendasLiberadas.mockResolvedValue([{ id: 'v2', codigo: 'VEN-2026-002', cliente: 'Caio', valor: '5000', criado_em: '2026-12-08T12:00:00Z' }])
    listarMarmoraria.mockResolvedValue({ itens: [tampo], total: 1 })
    enviarParaMarcenaria.mockResolvedValue({})
    avancarOrdem.mockResolvedValue({})
    avancarMarmoraria.mockResolvedValue({})
  })

  it('mostra indicadores e o cartão da ordem com móveis, chapas e etapa', async () => {
    const tela = await montar(['ver_producao', 'editar_producao'])
    expect(tela.text()).toContain('Marcenaria (1)')
    expect(tela.text()).toContain('Marmoraria parceira (1)')
    expect(tela.find('.kpis').text()).toContain('8,3 h')
    const cartao = tela.find('.pr-card').text()
    expect(cartao).toContain('2× Aéreo da pia')
    expect(cartao).toContain('2 chapas do estoque · 1 retalho · 1 a comprar')
    expect(cartao).toContain('etapa 2 de 6')
    expect(listarOrdens).toHaveBeenCalledWith({ limite: 10, deslocamento: 0, prontas: undefined })
  })

  it('envia a venda liberada para a marcenaria depois de confirmar', async () => {
    const tela = await montar(['ver_producao', 'editar_producao'])
    expect(tela.find('.pr-liberadas').text()).toContain('VEN-2026-002')
    await botao(tela, 'Enviar para a marcenaria').trigger('click')
    await flushPromises()
    expect(confirmar).toHaveBeenCalled()
    expect(enviarParaMarcenaria).toHaveBeenCalledWith('v2')
  })

  it('concluir o corte pede confirmação porque dá baixa no estoque', async () => {
    const tela = await montar(['ver_producao', 'editar_producao'])
    await botao(tela, 'Concluir corte').trigger('click')
    await flushPromises()
    expect(confirmar).toHaveBeenCalledWith(expect.objectContaining({ botao: 'Concluir corte' }))
    expect(avancarOrdem).toHaveBeenCalledWith('o1')
  })

  it('vendas só acompanha: sem liberadas nem botões de avançar', async () => {
    const tela = await montar(['ver_producao'])
    expect(vendasLiberadas).not.toHaveBeenCalled()
    expect(tela.find('.pr-liberadas').exists()).toBe(false)
    expect(botao(tela, 'Concluir corte')).toBeUndefined()
    expect(tela.text()).toContain('Somente leitura')
  })

  it('a aba Marmoraria lista os tampos e avança a etapa', async () => {
    const tela = await montar(['ver_producao', 'editar_producao'])
    await botao(tela, 'Marmoraria parceira (1)').trigger('click')
    await flushPromises()
    expect(tela.find('.pr-card').text()).toContain('MAR-2026-001')
    expect(tela.findAll('.pr-passos li.feito')).toHaveLength(1)
    await botao(tela, 'Gabarito tirado').trigger('click')
    await flushPromises()
    expect(avancarMarmoraria).toHaveBeenCalledWith('m1')
  })
})
