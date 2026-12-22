import { describe, expect, it } from 'vitest'
import { PhysicalPathTracingMaterial } from 'three-gpu-pathtracer'
import { escolherLuzPelaImportancia, TROCAS } from './amostragem.js'

describe('escolha da luz no path tracing', () => {
  it('acha todos os trechos na versão instalada da biblioteca', () => {
    const m = new PhysicalPathTracingMaterial()
    for (const [de] of TROCAS) expect(m.fragmentShader).toContain(de)
    expect(escolherLuzPelaImportancia(m)).toBe(true)
    expect(m.fragmentShader).toContain('luzPelaImportancia( lights.tex')
    expect(m.fragmentShader).not.toContain('envPdf /= lightsDenom')
  })

  it('com outra versão não mexe em nada', () => {
    const m = { fragmentShader: 'void main() {}' }
    expect(escolherLuzPelaImportancia(m)).toBe(false)
    expect(m.fragmentShader).toBe('void main() {}')
  })
})
