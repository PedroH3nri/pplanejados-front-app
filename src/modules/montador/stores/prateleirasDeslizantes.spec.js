import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from './projeto.js'
import { avancarAbertura, escalonar } from '../nucleo/abertura.js'
import { dentroDe, vaoDe } from '../nucleo/vaos.js'

const ch = (id, orient, x, y, L, A) => ({ id, tipo: 'painel', orient, x, y, z: 0, rot: 0, L, A, P: 560, e: 18, mat: 'mdf' })
const ARMARIO = [ch('e1', 'lateral', 0, 0, 560, 720), ch('e2', 'lateral', 782, 0, 560, 720), ch('e3', 'horizontal', 18, 0, 764, 18), ch('e4', 'horizontal', 18, 702, 764, 18)]

describe('prateleiras deslizantes no mapa dos vãos', () => {
  let store
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    store = useProjetoStore()
    store.mudar((p) => { p.elementos = structuredClone(ARMARIO) })
    store.selecao = ['e1']
  })
  const bandeja = () => store.projeto.elementos.find((o) => o.bandeja)
  const dentro = () => {
    const v = vaoDe(store.projeto.elementos, store.projeto.elementos[0])
    return dentroDe(store.projeto, v, v.celulas[0])
  }

  it('entram no lugar das prateleiras fixas e saem quando elas voltam', () => {
    store.montarNoVao('dentro', { N: 2 }, [0])
    store.montarNoVao('dentro', { desl: 3 }, [0])
    expect(bandeja()).toMatchObject({ tipo: 'gavetas', interna: true, G: 3, L: 764, x: 18, y: 18 })
    expect(dentro()).toMatchObject({ desl: 3, N: 0, gavInt: null })
    store.montarNoVao('dentro', { N: 1, espMin: null }, [0])
    expect(bandeja()).toBeUndefined()
    expect(dentro()).toMatchObject({ desl: null, N: 1 })
  })

  it('não entram quando não cabem na altura', () => {
    store.montarNoVao('dentro', { desl: 6 }, [0])
    expect(bandeja()).toBeUndefined()
    expect(store.aviso).toContain('Não cabem 6 prateleiras deslizantes')
  })

  it('um clique na porta puxa as prateleiras; com 2 portas, só com as duas abertas', () => {
    store.montarNoVao('dentro', { desl: 2 }, [0])
    store.montarNoVao('porta', 2)
    const portas = store.projeto.elementos.filter((o) => o.tipo === 'porta')
    expect(portas).toHaveLength(2)
    const id = bandeja().id
    store.alternarAbertura({ el: portas[0].id, porta: 1 })
    expect(store.abertas[id]).toEqual([])
    store.alternarAbertura({ el: portas[1].id, porta: 1 })
    expect(store.abertas[id]).toEqual(['g1', 'g2'])
    store.alternarAbertura({ el: portas[0].id, porta: 1 })
    expect(store.abertas[id]).toEqual([])
  })

  it('a porta sai primeiro e volta por último', () => {
    const porta = { t: 0, v: 0, alvo: 1 }, b = { t: 0, v: 0, alvo: 1 }
    const mudou = [{ a: porta }, { a: b, bandeja: true, k: 1 }]
    escalonar(mudou)
    for (let i = 0; i < 12; i++) mudou.forEach((m) => avancarAbertura(m.a, 1 / 60))
    expect(porta.t).toBeGreaterThan(0.3)
    expect(b.t).toBe(0)
    for (let i = 0; i < 120; i++) mudou.forEach((m) => avancarAbertura(m.a, 1 / 60))
    expect([porta.t, b.t]).toEqual([1, 1])
    porta.alvo = b.alvo = 0
    escalonar(mudou)
    for (let i = 0; i < 15; i++) mudou.forEach((m) => avancarAbertura(m.a, 1 / 60))
    expect(porta.t).toBe(1)
    expect(b.t).toBeLessThan(0.7)
  })
})
