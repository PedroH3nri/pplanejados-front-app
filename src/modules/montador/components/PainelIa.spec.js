import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useAmbientesStore } from '../stores/ambientes.js'
import PainelIa from './PainelIa.vue'

vi.mock('@/components/global/feedback/confirmar.js', () => ({ confirmar: vi.fn(async () => true) }))

const GERADO = { projeto: {}, origem: 'ia', resumoIa: 'Balcão na parede A e aéreos até o teto.', motivos: ['Pia na parede da janela.'], avisos: [], pedido: 'mais gavetas' }

describe('chat do gerar com IA', () => {
  let a
  beforeEach(() => {
    setActivePinia(createPinia())
    a = useAmbientesStore()
    a.ia.configurada = true
    a.ia.restantes = 10
  })

  it('primeira mensagem gera com o pedido e mostra a resposta da IA', async () => {
    a.gerarIa = vi.fn(async () => { a.ia.rodada++; a.gerado = GERADO })
    const w = mount(PainelIa)
    await w.find('#ia-texto').setValue('mais gavetas')
    await w.find('#ia-texto').trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(a.chat.mensagens.length).toBe(2))
    expect(a.gerarIa).toHaveBeenCalledWith('mais gavetas')
    expect(a.chat.mensagens[0]).toEqual({ de: 'voce', texto: 'mais gavetas' })
    expect(w.text()).toContain('Balcão na parede A')
  })

  it('depois de gerar, a mensagem vira ajuste do mesmo pedido', async () => {
    a.gerado = GERADO
    a.gerarIa = vi.fn(async () => { a.ia.rodada++; a.gerado = { ...GERADO, resumoIa: 'Portas de giro.' } })
    const w = mount(PainelIa)
    await w.find('#ia-texto').setValue('troca as portas para giro')
    await w.find('#ia-texto').trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(a.chat.mensagens.length).toBe(2))
    expect(a.gerarIa).toHaveBeenCalledWith('mais gavetas', 'troca as portas para giro')
    expect(a.chat.mensagens[1].texto).toBe('Portas de giro.')
  })

  it('quando cai nas regras, a resposta avisa', async () => {
    a.gerarIa = vi.fn(async () => { a.ia.rodada++; a.gerado = { ...GERADO, origem: 'regras', falhaIa: 'A IA não conseguiu desta vez.' } })
    const w = mount(PainelIa)
    await w.find('#ia-texto').trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(a.chat.mensagens.length).toBe(2))
    expect(a.chat.mensagens[1].erro).toBe(true)
    expect(a.chat.mensagens[1].texto).toContain('gerador por regras')
  })
})
