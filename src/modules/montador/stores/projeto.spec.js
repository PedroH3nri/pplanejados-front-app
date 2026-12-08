import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from './projeto.js'

const chapa = { id: 'e1', tipo: 'painel', orient: 'horizontal', L: 800, A: 18, P: 550, e: 18, x: 0, y: 0, z: 0 }

describe('projeto do montador', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('começa vazio', () => {
    expect(useProjetoStore().pecas).toEqual([])
  })

  it('gera as peças dos elementos e desfaz/refaz mudanças', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push(chapa))
    expect(s.pecas).toHaveLength(1)
    expect(s.pecas[0].el).toBe('e1')
    s.mudar((p) => { p.elementos[0].x = 100 })
    expect(s.pecas[0].x0).toBe(100)
    s.desfazer()
    expect(s.pecas[0].x0).toBe(0)
    s.refazer()
    expect(s.pecas[0].x0).toBe(100)
    s.desfazer(); s.desfazer()
    expect(s.pecas).toEqual([])
    expect(s.podeDesfazer).toBe(false)
  })
})

describe('ações de edição', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('adiciona, move com travadinha, copia, cola, desfaz e apaga', () => {
    const s = useProjetoStore()
    s.adicionar('painel')
    s.adicionar('painel')
    expect(s.selecao).toEqual(['e2'])
    expect(s.ativo.x).toBe(18)
    s.selecionar('e1')
    s.moverSelecao('x', 1, 10, 0)
    expect(s.ativo.x).toBe(10)
    s.moverSelecao('x', 1, 10, 1000)
    expect(s.ativo.x).toBe(18)
    expect(s.aviso).toContain('alinhou')
    s.moverSelecao('x', 1, 10, 1100)
    expect(s.ativo.x).toBe(18)
    s.copiarSelecao()
    s.colarClip()
    expect(s.projeto.elementos).toHaveLength(3)
    s.desfazer()
    expect(s.projeto.elementos).toHaveLength(2)
    s.selecionar('e2')
    s.apagarSelecao()
    expect(s.projeto.elementos.map((e) => e.id)).toEqual(['e1'])
  })
})
