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

describe('puxador em porta baixa', () => {
  it('fica deitado no alto e inteiro dentro da porta quando não cabe em pé', () => {
    const caixa = { id: 'e1', tipo: 'caixa', x: 0, y: 140, z: 0, L: 400, A: 180, P: 350, e: 18, D: 0, N: 0, n: 1, R: 0, fundo: true, frente: 'lisa', matCaixa: 'mdf', matPortas: 'mdf', puxModelo: 'alca-128' }
    const pecas = pecasGiradas(caixa)
    const porta = pecas.find((p) => p.g === 'porta'), pux = pecas.filter((p) => p.g === 'puxador')
    expect(pux.length).toBeGreaterThan(0)
    for (const p of pux) {
      expect(p.y0).toBeGreaterThanOrEqual(porta.y0 - 0.01)
      expect(p.y1).toBeLessThanOrEqual(porta.y1 + 0.01)
      expect(p.x1 - p.x0).toBeGreaterThan(p.y1 - p.y0)
    }
  })
})

// (Pedro, 22/12) estrutura de metalon presa na parede não tem pés
describe('estrutura de metalon', () => {
  const metalon = { id: 'e1', tipo: 'metalon', x: 0, y: 0, z: 0, L: 900, A: 640, P: 200, e: 18, N: 1, tubo: 30 }
  const sobra = (el) => { const ps = pecasNoAmbiente(el), de = (g) => Math.min(...ps.filter((p) => p.g === g).map((p) => p.y0)); return de('travessa-fr') - de('montante') }

  it('no chão fica sobre pés de 100', () => {
    expect(sobra(metalon)).toBe(100)
  })
  it('presa na parede começa na prateleira de baixo', () => {
    expect(sobra({ ...metalon, y: 1500 })).toBe(0)
    expect(sobra({ ...metalon, pendurado: true })).toBe(0)
  })
})
