import { describe, expect, it } from 'vitest'
import { ratearFrete } from './estoque'

describe('rateio do frete', () => {
  it('divide pelo valor de cada item e fecha os centavos na última linha', () => {
    const itens = [{ quantidade: '2', custo_unitario: '100' }, { quantidade: '1', custo_unitario: '100' }]
    expect(ratearFrete('10', itens)).toEqual([6.67, 3.33])
  })

  it('sem custo, divide pela quantidade', () => {
    expect(ratearFrete(9, [{ quantidade: '1' }, { quantidade: '2' }])).toEqual([3, 6])
  })

  it('sem frete ou sem itens válidos, nada a ratear', () => {
    expect(ratearFrete(0, [{ quantidade: '1', custo_unitario: '5' }])).toEqual([0])
    expect(ratearFrete(10, [{ quantidade: '', custo_unitario: '' }])).toEqual([0])
  })
})
