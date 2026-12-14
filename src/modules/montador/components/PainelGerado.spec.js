import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useAmbientesStore } from '../stores/ambientes.js'
import PainelGerado from './PainelGerado.vue'

const GERADO = { projeto: {}, motivos: ['Guarda-roupa na parede A: parede inteira livre.'], avisos: ['Conferir: algo.'], opcoes: 2, variante: 0 }

describe('painel do ambiente gerado', () => {
  let a
  beforeEach(() => {
    setActivePinia(createPinia())
    a = useAmbientesStore()
  })

  it('enquanto o motor trabalha, deixa cancelar', async () => {
    a.motor.gerando = true
    a.cancelarMotor = vi.fn()
    const w = mount(PainelGerado)
    expect(w.text()).toContain('Gerando o ambiente')
    await w.findAll('button').find((b) => b.text() === 'Cancelar').trigger('click')
    expect(a.cancelarMotor).toHaveBeenCalled()
  })

  it('gerado: motivos, avisos, outra opção, usar e desfazer', async () => {
    a.gerado = { ...GERADO, origem: 'motor' }
    a.outraOpcao = vi.fn()
    const w = mount(PainelGerado)
    expect(w.text()).toContain('Guarda-roupa na parede A')
    expect(w.find('.gerado__avisos').text()).toBe('Conferir: algo.')
    expect(w.text()).not.toMatch(/IA/)
    await w.findAll('button').find((b) => b.text().startsWith('Outra opção')).trigger('click')
    expect(a.outraOpcao).toHaveBeenCalled()
  })
})
