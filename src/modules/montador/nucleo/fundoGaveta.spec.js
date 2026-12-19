import { describe, expect, it } from 'vitest'
import { listaDeCorte } from './corte.js'
import { pecasGiradas } from './geometria.js'
import { usinagem } from './producao.js'

// (Pedro, 19/12) fundo da gaveta pelo peso, no canal das laterais (nada de prego); o de 15 vai parafusado
describe('fundo da gaveta', () => {
  const base = { id: 'g1', tipo: 'gaveteiro', L: 600, A: 800, P: 560, e: 18, R: 100, G: 2, fundo: false, trilho: 'telescopico' }
  it.each([['hdf3', 3, 'hdf', 8], ['mdf6', 6, 'mdf', 8], ['mdf15', 15, 'mdf', 0], [undefined, 6, 'mdf', 8]])('%s: %i mm de %s, canal de %i mm', (fundoGav, esp, mat, canal) => {
    const el = { ...base, ...(fundoGav ? { fundoGav } : {}) }
    const pecas = pecasGiradas(el)
    const [f] = pecas.filter((p) => p.g === 'gav-fundo'), lat = pecas.find((p) => p.g === 'gav-lateral')
    expect(f.y1 - f.y0).toBe(esp)
    expect(f.y0).toBe(lat.y0 + (canal ? 10 : 0))
    expect(f.x0).toBeCloseTo(lat.x1 - canal)
    const corte = listaDeCorte({ nome: 't', elementos: [el], ov: {} }).filter((p) => p.nome.startsWith('Fundo'))
    expect(new Set(corte.map((p) => `${p.esp}/${p.mat}`))).toEqual(new Set([`${esp}/${mat}`]))
  })

  it.each([
    ['hdf3', 'canal da base de 3 × 8 mm a 10 mm da borda de baixo', 'entra no canal das laterais'],
    ['mdf6', 'canal da base de 6 × 8 mm a 10 mm da borda de baixo', 'entra no canal das laterais'],
    ['mdf15', 'base da gaveta parafusada entre as laterais', 'parafusada entre as laterais'],
  ])('%s: a etiqueta da lateral e da traseira manda fazer o canal', (fundoGav, lateral, fundo) => {
    const el = { ...base, fundoGav }
    expect(usinagem(el, { g: 'gav-lateral' })).toBe(lateral)
    expect(usinagem(el, { g: 'gav-traseira' })).toBe(lateral)
    expect(usinagem(el, { g: 'gav-fundo' })).toBe(fundo)
  })
})
