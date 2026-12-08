import { describe, expect, it } from 'vitest'
import exemplos from './exemplos.json'
import { malhas } from './exportacao.js'
import { grupoAR, usdzAR } from './ar.js'

describe('AR com three.js', () => {
  const ms = malhas(exemplos.referencia)

  it('grupo tem uma malha por cor com as medidas do móvel', () => {
    const g = grupoAR(ms)
    expect(g.children.map((m) => m.name)).toEqual(ms.map((m) => m.nome))
    g.updateMatrixWorld()
    const caixa = { min: Infinity, max: -Infinity }
    g.traverse((o) => {
      if (!o.geometry) return
      o.geometry.computeBoundingBox()
      caixa.min = Math.min(caixa.min, o.geometry.boundingBox.min.y)
      caixa.max = Math.max(caixa.max, o.geometry.boundingBox.max.y)
    })
    expect(caixa.min).toBeCloseTo(0, 5)
    expect(caixa.max).toBeCloseTo(2.3, 3)
  })

  it('USDZ é um zip com a cena', async () => {
    const dados = await usdzAR(ms)
    expect([...dados.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04])
    expect(new TextDecoder().decode(dados.slice(30, 30 + 40))).toMatch(/\.usda/)
  })
})
