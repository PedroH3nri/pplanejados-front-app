import { describe, expect, it } from 'vitest'
import casos from './casos/geometria.json'
import { pecasGiradas, pecasNoAmbiente } from './geometria.js'

describe('geometria do montador', () => {
  it.each(casos.casos.map((c) => [c.nome, c]))('%s sai igual ao protótipo e ao back', (_, caso) => {
    const pecas = pecasGiradas(caso.elemento)
    expect(pecas.map((p) => p.id)).toEqual(caso.caixas.map((c) => c.id))
    pecas.forEach((p, i) => {
      const c = caso.caixas[i]
      expect(p.g).toBe(c.g)
      for (const k of ['x0', 'x1', 'y0', 'y1', 'z0', 'z1']) expect(Math.abs(p[k] - c[k]), `${p.id} ${k}`).toBeLessThan(0.01)
    })
  })

  it('soma a posição do elemento no ambiente', () => {
    const [p] = pecasNoAmbiente({ id: 'e1', tipo: 'painel', orient: 'horizontal', L: 800, A: 18, P: 550, e: 18, x: 100, y: 850, z: 10 })
    expect([p.x0, p.x1, p.y0, p.y1, p.z0, p.z1]).toEqual([100, 900, 850, 868, 10, 560])
  })

  it('recusa tipo sem geometria', () => {
    expect(() => pecasGiradas({ tipo: 'foguete' })).toThrow()
  })
})
