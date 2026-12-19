import { describe, expect, it } from 'vitest'
import { listaDeCorte } from './corte.js'
import { pecasGiradas } from './geometria.js'
import { usinagem } from './producao.js'
import { envolvente } from './solidos.js'
import { canalNoLimite, comCanalDaEmpresa } from './interno.js'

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

describe('canal da base da gaveta', () => {
  const base = { id: 'g1', tipo: 'gaveteiro', L: 600, A: 800, P: 560, e: 18, R: 100, G: 1, fundo: false, trilho: 'telescopico', fundoGav: 'hdf3' }
  it('fundo e altura vêm da gaveta e o rasgo aparece na face de dentro', () => {
    const pecas = pecasGiradas({ ...base, canalProf: 6, canalAlt: 14 })
    const f = pecas.find((p) => p.g === 'gav-fundo'), lats = pecas.filter((p) => p.g === 'gav-lateral')
    expect(f.x0).toBe(lats[0].x1 - 6)
    expect(f.y0).toBe(lats[0].y0 + 14)
    for (const p of [...lats, ...pecas.filter((q) => q.g === 'gav-traseira')]) {
      expect(p.solidos).toHaveLength(1)
      expect(envolvente(p.solidos)).toEqual([p.x0, p.x1, p.y0, p.y1, p.z0, p.z1])
    }
    // uma peça só: 8 faces do perfil (o rasgo é o recuo de 6 mm na face de dentro) e 3 faces em cada ponta
    const [faces] = lats[0].solidos
    expect(faces).toHaveLength(14)
    const fundoDoRasgo = faces.find((fc) => fc.every((q) => q[0] === lats[0].x1 - 6))
    expect(Math.min(...fundoDoRasgo.map((q) => q[1]))).toBe(f.y0)
    expect(Math.max(...fundoDoRasgo.map((q) => q[1]))).toBe(f.y1)
    expect(usinagem({ ...base, canalProf: 6, canalAlt: 14 }, { g: 'gav-lateral' })).toBe('canal da base de 3 × 6 mm a 14 mm da borda de baixo')
  })
  it('MDF 15 não tem rasgo', () => {
    const lat = pecasGiradas({ ...base, fundoGav: 'mdf15', canalProf: 6 }).find((p) => p.g === 'gav-lateral')
    expect(lat.solidos).toBeUndefined()
  })
  it('limita a faixa e só põe o padrão da empresa em gaveta nova quando ele muda', () => {
    expect(canalNoLimite('canalProf', 15)).toBe(10)
    expect(canalNoLimite('canalAlt', 2)).toBe(5)
    expect(comCanalDaEmpresa(base)).toBe(base)
    expect(comCanalDaEmpresa(base, 7, 12)).toMatchObject({ canalProf: 7, canalAlt: 12 })
    expect(comCanalDaEmpresa({ ...base, canalProf: 5 }, 7, 12)).toMatchObject({ canalProf: 5, canalAlt: 12 })
    expect(comCanalDaEmpresa({ tipo: 'caixa' }, 7, 12)).toEqual({ tipo: 'caixa' })
  })
})
