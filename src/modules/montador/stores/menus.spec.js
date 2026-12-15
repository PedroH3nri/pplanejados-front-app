import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from './projeto.js'

describe('menus da faixa do montador', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('abrir um menu fecha o que estava aberto', () => {
    const store = useProjetoStore()
    store.alternarMenu('adicionar')
    expect(store.menuAberto).toBe('adicionar')
    store.alternarBiblioteca()
    expect(store.bibliotecaAberta).toBe(true)
    expect(store.menuAberto).toBe('biblioteca')
    store.alternarMenu('adicionar')
    expect(store.bibliotecaAberta).toBe(false)
  })

  it('clicar de novo fecha, e fechar outro menu não mexe no aberto', () => {
    const store = useProjetoStore()
    store.alternarMenu('atalhos')
    store.alternarBiblioteca(false)
    expect(store.menuAberto).toBe('atalhos')
    store.alternarMenu('atalhos')
    expect(store.menuAberto).toBe('')
  })
})
