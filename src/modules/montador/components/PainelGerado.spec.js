import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useAmbientesStore } from '../stores/ambientes.js'
import PainelGerado from './PainelGerado.vue'

const GERADO = { projeto: {}, motivos: ['Guarda-roupa na parede A: parede inteira livre.'], avisos: [], opcoes: 1, variante: 0 }

describe('painel do ambiente gerado', () => {
  let a
  beforeEach(() => {
    setActivePinia(createPinia())
    a = useAmbientesStore()
    a.ia.configurada = true
    a.ia.restantes = 10
  })

  it('mostra as etapas enquanto a IA trabalha e deixa cancelar', async () => {
    a.ia.etapa = 'Montando e conferindo'
    a.cancelarIa = vi.fn()
    const w = mount(PainelGerado)
    expect(w.text()).toContain('Gerando com IA')
    expect(w.find('.gerado__etapa--feita').text()).toBe('Pensando o arranjo')
    expect(w.find('.gerado__etapa--agora').text()).toBe('Montando e conferindo')
    await w.findAll('button').find((b) => b.text() === 'Cancelar').trigger('click')
    expect(a.cancelarIa).toHaveBeenCalled()
  })

  it('gerado com IA: selo, resumo e pedir ajuste com o mesmo pedido', async () => {
    a.gerado = { ...GERADO, origem: 'ia', resumoIa: 'Cama na parede da janela.', pedido: 'mais gavetas' }
    a.gerarIa = vi.fn()
    const w = mount(PainelGerado)
    expect(w.find('.gerado__selo--ia').text()).toBe('Gerado com IA')
    expect(w.text()).toContain('Cama na parede da janela.')
    await w.find('#gerado-ajuste').setValue('troca as portas para giro')
    await w.findAll('button').find((b) => b.text() === 'Ajustar').trigger('click')
    expect(a.gerarIa).toHaveBeenCalledWith('mais gavetas', 'troca as portas para giro')
  })

  it('quando a IA falha, avisa que foi gerado por regras e não mostra ajuste', () => {
    a.gerado = { ...GERADO, origem: 'regras', falhaIa: 'A IA não conseguiu desta vez.' }
    const w = mount(PainelGerado)
    expect(w.find('.gerado__selo').text()).toBe('Gerado por regras: A IA não conseguiu desta vez.')
    expect(w.find('#gerado-ajuste').exists()).toBe(false)
  })
})
