import { describe, expect, it } from 'vitest'
import { faixasDoFundo, pecasDoElemento } from './geometria.js'

const corpo = (o = {}) => ({ id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 1800, A: 2200, P: 600, e: 18, N: 0, n: 0, ...o })
const fundos = (o) => pecasDoElemento(corpo(o)).filter((p) => p.g === 'fundo')

describe('fundo único da caixa (igual ao back)', () => {
  it('fica inteiro quando cabe numa chapa de HDF', () => {
    expect(faixasDoFundo(10, 1790, 2180, [900])).toEqual([[10, 1790]])
    expect(fundos()).toHaveLength(1)
  })

  it('emenda atrás de uma divisória quando passa da chapa', () => {
    const f = fundos({ L: 2400, D: 2 })
    const meios = pecasDoElemento(corpo({ L: 2400, D: 2 })).filter((p) => p.g === 'divisoria').map((d) => Math.round(((d.x0 + d.x1) / 2) * 100) / 100)
    expect(f).toHaveLength(2)
    expect(meios).toContain(Math.round(f[0].x1 * 100) / 100)
    expect(f[0].x1).toBe(f[1].x0)
    expect(f.every((p) => p.x1 - p.x0 <= 1820)).toBe(true)
  })

  it('sem divisória que sirva, emenda no limite da chapa', () => {
    expect(faixasDoFundo(0, 4000, 1000, [])).toEqual([[0, 2730], [2730, 4000]])
  })
})
