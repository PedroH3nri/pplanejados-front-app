import { afterEach, describe, expect, it } from 'vitest'
import { definirUnidade, emMm, medida, medidas, naUnidade } from './medidas'

describe('medidas', () => {
  afterEach(() => definirUnidade('mm'))

  it('mostra em mm por padrão', () => {
    expect(medida(2750)).toBe('2.750')
    expect(medidas(2750, 1840)).toBe('2.750 × 1.840 mm')
  })

  it('em cm divide por 10 e converte o digitado de volta', () => {
    definirUnidade('cm')
    expect(naUnidade(2755)).toBe(275.5)
    expect(medidas(2750, 18)).toBe('275 × 1,8 cm')
    expect(emMm(27.55)).toBe(276)
    definirUnidade('m')
    expect(medidas(10)).toBe('10 mm')
  })
})
