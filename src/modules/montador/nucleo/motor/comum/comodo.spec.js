import { describe, expect, it } from 'vitest'
import { paredesDoComodo } from '../../gerador/espaco.js'
import { normalizar } from '../../planta.js'
import { areaDoComodo, caixaDoComodo, larguraDe, noComodo, opostaDe, pessoaNoComodo, vizinhaDe } from './comodo.js'

const PEDRO = [[3250, 0], [3250, 3750], [2100, 3750], [0, 5500], [0, 0]]

describe('geometria do cômodo para os motores', () => {
  it('no retângulo fica só a caixa (os motores geram igual às rodadas)', () => {
    const c = caixaDoComodo([[0, 0], [3000, 0], [3000, 4000], [0, 4000]])
    expect(c).toEqual({ x0: 0, x1: 3000, z0: 0, z1: 4000 })
    expect(areaDoComodo(c)).toBe(12)
  })

  it('fora do retângulo a peça não pode passar da parede em diagonal', () => {
    const c = caixaDoComodo(PEDRO)
    expect(c.pol).toHaveLength(5)
    expect(areaDoComodo(c)).toBeCloseTo(14.025, 3)
    // encostada na parede D, perto do canto agudo: a ponta sai pela diagonal C
    expect(noComodo(c, { x0: 0, x1: 600, z0: 4600, z1: 5400 })).toBe(false)
    expect(noComodo(c, { x0: 0, x1: 600, z0: 2000, z1: 4100 })).toBe(true)
    // no recorte entre B e C (fora do piso, dentro da caixa)
    expect(noComodo(c, { x0: 2300, x1: 3000, z0: 4000, z1: 4600 })).toBe(false)
  })

  it('a pessoa passa ao longo da diagonal com a mesma folga da parede reta', () => {
    const c = caixaDoComodo(PEDRO)
    // a 300 da diagonal C passa; a 200 não
    const [nx, nz] = [1750 / 2734, 2100 / 2734], p = (d) => [1050 - nx * d, 4625 - nz * d]
    const [x1, z1] = p(310), [x2, z2] = p(200)
    expect(pessoaNoComodo(c, { x0: x1 - 300, x1: x1 + 300, z0: z1 - 300, z1: z1 + 300 })).toBe(true)
    expect(pessoaNoComodo(c, { x0: x2 - 300, x1: x2 + 300, z0: z2 - 300, z1: z2 + 300 })).toBe(false)
  })

  it('vizinha, parede de frente e largura valem para qualquer número de paredes', () => {
    const ps = paredesDoComodo(normalizar({ cantos: PEDRO })), c = caixaDoComodo(PEDRO)
    expect(vizinhaDe(ps, ps[0], -1).letra).toBe('E')
    expect(vizinhaDe(ps, ps[4], 1).letra).toBe('A')
    expect(opostaDe(ps, ps[3]).letra).toBe('A')
    expect(opostaDe(ps, ps[4]).letra).toBe('B')
    expect(opostaDe(ps, ps[2])).toBeNull()
    expect(larguraDe(ps, ps[3], c)).toBeCloseTo(3250)
  })
})
