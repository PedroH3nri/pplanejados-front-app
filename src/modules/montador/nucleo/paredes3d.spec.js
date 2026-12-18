import { describe, expect, it } from 'vitest'
import { paredesDaPlanta } from './paredes3d.js'

const planta = { cantos: [[0, 0], [4000, 0], [4000, 3000], [0, 3000]], pe_direito: 2600, aberturas: [], pilares: [], pontos: [], detalhes: [] }

describe('paredes no modo render', () => {
  const paredes = paredesDaPlanta(planta, () => '#cccccc').filter((m) => m.userData.veDe && !m.userData.piso)

  it('com a câmera dentro do cômodo, todas as paredes aparecem', () => {
    expect(paredes).toHaveLength(4)
    expect(paredes.every((m) => m.userData.veDe([2000, 1600, 1500]))).toBe(true)
  })

  it('com a câmera fora, só some a parede entre ela e o cômodo; as laterais ficam', () => {
    const fora = [2000, 1600, 6000]
    expect(paredes.filter((m) => !m.userData.veDe(fora))).toHaveLength(1)
  })
})

describe('piso', () => {
  // (Pedro, 18/12) olhando por baixo, o piso some para mostrar o fundo dos móveis; no render ele fica
  it('some com a câmera abaixo dele e fica no render', () => {
    const piso = paredesDaPlanta(planta, () => '#cccccc').find((m) => m.userData.piso)
    expect(piso.userData.ve([0, 0.5, 0.8])).toBe(true)
    expect(piso.userData.ve([0, -0.5, 0.8])).toBe(false)
    expect(piso.userData.veDe([0, -500, 0])).toBe(true)
  })
})
