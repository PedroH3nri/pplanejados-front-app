import { describe, expect, it } from 'vitest'
import { AMOSTRAS, direcaoDoCeu, espalhar } from './aparencia.js'

describe('luz da tela de trabalho', () => {
  it('as luzes de céu vêm sempre de cima e com a mesma distância', () => {
    for (let n = -1; n < AMOSTRAS; n++) for (let i = 0; i < 4; i++) {
      const d = direcaoDoCeu(i, n)
      expect(d.y).toBeGreaterThan(0.2)
      expect(d.length()).toBeCloseTo(1, 6)
    }
  })

  it('em movimento a luz não muda de lugar; parada, cada amostra vem de um ponto', () => {
    expect(direcaoDoCeu(2, -1)).toEqual(direcaoDoCeu(2, -1))
    const pontos = new Set(Array.from({ length: AMOSTRAS }, (_, n) => direcaoDoCeu(0, n).toArray().map((v) => v.toFixed(3)).join()))
    expect(pontos.size).toBe(AMOSTRAS)
  })

  it('as amostras cobrem o céu por igual, para a sombra não pender para um lado', () => {
    const quartos = [0, 0, 0, 0]
    for (let n = 0; n < 200; n++) quartos[Math.floor(espalhar(n, 0.61803398875) * 4)]++
    for (const q of quartos) expect(Math.abs(q - 50)).toBeLessThan(5)
  })
})
