import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import NovoPossivelClienteModal from './NovoPossivelClienteModal.vue'

vi.mock('../services/negociacoes', () => ({
  criarNegociacao: vi.fn(),
  lerConfigurador: vi.fn(),
  importarConfigurador: vi.fn(),
}))
import { criarNegociacao, importarConfigurador, lerConfigurador } from '../services/negociacoes'

enableAutoUnmount(afterEach)

const MENSAGEM = 'Código: CFG-7Q2K\nMóvel: Cozinha · 3,00 m\nCorpo: Freijó'
const corpoDaJanela = () => document.body.querySelector('[role=dialog]')

async function preencher(seletor, valor) {
  const campo = corpoDaJanela().querySelector(seletor)
  campo.value = valor
  campo.dispatchEvent(new Event('input'))
  await flushPromises()
}

describe('NovoPossivelClienteModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('lê a mensagem do configurador e cria cliente e negociação', async () => {
    lerConfigurador.mockResolvedValue({ codigo: 'CFG-7Q2K', movel: 'Cozinha · 3,00 m', itens: ['Móvel: Cozinha · 3,00 m', 'Corpo: Freijó'], negociacao_id: null })
    importarConfigurador.mockResolvedValue({ id: 'n1' })
    const w = mount(NovoPossivelClienteModal, { attachTo: document.body })
    await preencher('textarea', MENSAGEM)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(lerConfigurador).toHaveBeenCalledWith(MENSAGEM)
    expect(corpoDaJanela().textContent).toContain('Lido automaticamente pelo código CFG-7Q2K')
    expect(corpoDaJanela().querySelectorAll('.tag.ac')).toHaveLength(2)
    const [nome, telefone] = corpoDaJanela().querySelectorAll('.grade-campos input')
    nome.value = 'Patrícia Moraes'
    nome.dispatchEvent(new Event('input'))
    telefone.value = '(45) 99821-4410'
    telefone.dispatchEvent(new Event('input'))
    ;[...corpoDaJanela().querySelectorAll('button')].find((b) => b.textContent.includes('Criar cliente')).click()
    await flushPromises()
    expect(importarConfigurador).toHaveBeenCalledWith({ mensagem: MENSAGEM, nome: 'Patrícia Moraes', telefone: '(45) 99821-4410' })
    expect(w.emitted('criada')[0][0]).toEqual({ id: 'n1' })
  })

  it('pedido já importado bloqueia e oferece abrir a negociação', async () => {
    lerConfigurador.mockResolvedValue({ codigo: 'CFG-7Q2K', movel: null, itens: [], negociacao_id: 'n9' })
    const w = mount(NovoPossivelClienteModal, { attachTo: document.body })
    await preencher('textarea', MENSAGEM)
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    const criar = [...corpoDaJanela().querySelectorAll('button')].find((b) => b.textContent.includes('Criar cliente'))
    expect(criar.disabled).toBe(true)
    ;[...corpoDaJanela().querySelectorAll('button')].find((b) => b.textContent.includes('Abrir negociação')).click()
    expect(w.emitted('abrir')[0]).toEqual(['n9'])
  })

  it('contato direto manda cliente novo, ambientes e valor', async () => {
    criarNegociacao.mockResolvedValue({ id: 'n2' })
    mount(NovoPossivelClienteModal, { props: { modoInicial: 'direto' }, attachTo: document.body })
    await flushPromises()
    const campos = corpoDaJanela().querySelectorAll('.grade-campos input')
    const valores = ['Ricardo Tavares', '45999001122', 'Área gourmet', '22400']
    campos.forEach((c, i) => {
      c.value = valores[i]
      c.dispatchEvent(new Event('input'))
    })
    ;[...corpoDaJanela().querySelectorAll('button')].find((b) => b.textContent.includes('Criar cliente')).click()
    await flushPromises()
    expect(criarNegociacao).toHaveBeenCalledWith({
      cliente: { nome: 'Ricardo Tavares', telefone: '45999001122', origem: 'indicacao' },
      ambientes: 'Área gourmet',
      valor_estimado: '22400',
    })
  })
})
