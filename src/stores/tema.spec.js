import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useTemaStore } from './tema'

describe('tema', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('alterna claro e escuro no <html> e guarda a escolha', () => {
    const tema = useTemaStore()
    tema.aplicar('light')
    tema.alternar()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('real-tema')).toBe('dark')
  })

  it('volta com o tema salvo', () => {
    localStorage.setItem('real-tema', 'dark')
    expect(useTemaStore().tema).toBe('dark')
  })
})
