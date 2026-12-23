import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { exposicaoDaCena, usarCurvaDaFoto } from './exposicao.js'

/** Cena com uma parte clara e o resto escuro. */
const cena = (claro, escuro, parte = 0.4) => Array.from({ length: 1000 }, (_, i) => (i < parte * 1000 ? claro : escuro)).flatMap((v) => [v, v, v, 1])

describe('exposição do render', () => {
  it('quarto com pouca luz abre a exposição; a mesma cena com metade da luz sai igual', () => {
    const a = exposicaoDaCena(cena(0.6, 0.1)), b = exposicaoDaCena(cena(0.3, 0.05))
    expect(b / a).toBeCloseTo(2)
  })

  it('móvel preto não estoura a parede clara', () => {
    const k = exposicaoDaCena(cena(0.5, 0.01))
    expect(k * 0.5).toBeLessThan(2)
    expect(k * 0.5).toBeGreaterThan(0.6)
  })

  it('tem limite e não quebra com cena vazia ou apagada', () => {
    expect(exposicaoDaCena([])).toBe(1)
    expect(exposicaoDaCena(cena(0, 0))).toBe(6)
    expect(exposicaoDaCena(cena(0, 0), 0.5)).toBe(3)
  })

  it('a curva da foto entra no shader do three', () => {
    usarCurvaDaFoto()
    expect(THREE.ShaderChunk.tonemapping_pars_fragment).toContain('const float inicio = 0.7')
  })
})
