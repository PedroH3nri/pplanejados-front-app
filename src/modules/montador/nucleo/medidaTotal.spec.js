import { describe, expect, it } from 'vitest'
import { TIPOS } from './edicao.js'
import { caixaDasPecas } from './orcamento.js'
import { corpoDe, frenteDe, paraMedidaTotal, pecasNoAmbiente } from './geometria.js'

/** Caixa, gaveteiro e nicho antigos (P = corpo), com e sem giro. */
const ANTIGOS = [
  { id: 'a', tipo: 'caixa', x: 100, y: 0, z: 0, L: 800, A: 720, P: 560, e: 18, D: 0, N: 1, n: 2, R: 100, fundo: true },
  { id: 'b', tipo: 'caixa', x: 0, y: 0, z: 0, L: 1600, A: 2400, P: 600, e: 18, D: 1, N: 2, n: 2, R: 100, abertura: 'correr', fundo: true },
  { id: 'c', tipo: 'gaveteiro', x: 0, y: 0, z: 0, L: 500, A: 820, P: 540, e: 18, D: 0, N: 0, R: 100, G: 4, trilho: 'telescopico', fundo: true },
  { id: 'd', tipo: 'nicho', x: 0, y: 1300, z: 0, L: 600, A: 300, P: 250, e: 18, D: 0, N: 0, n: 0, R: 0, fundo: true },
]
const caixaDe = (el) => caixaDasPecas(pecasNoAmbiente(el))
const arred = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v * 10) / 10]))

describe('medida total da caixa, do gaveteiro e do nicho', () => {
  it('converter um elemento antigo não mexe em nenhuma peça, em qualquer giro', () => {
    for (const el of ANTIGOS) {
      for (const rot of [0, 90, 180, 270]) {
        const antigo = { ...el, rot }
        const novo = paraMedidaTotal(antigo)
        expect(novo.medidaTotal).toBe(true)
        expect(novo.P).toBe(el.P + frenteDe(el))
        expect(pecasNoAmbiente(novo).map((p) => arred(p))).toEqual(pecasNoAmbiente(antigo).map((p) => arred(p)))
      }
    }
  })

  it('o P guardado é a profundidade do móvel inteiro, frentes e fundo incluídos', () => {
    for (const el of ANTIGOS.map(paraMedidaTotal)) {
      const c = caixaDe({ ...el, rot: 0 })
      expect(Math.round(c.z1 - c.z0)).toBe(el.P)
    }
  })

  it('caixa nova já nasce na medida total: 580 de profundidade ocupa 580 com 2 portas', () => {
    const el = { ...TIPOS.caixa.novo, id: 'n', tipo: 'caixa', x: 0, y: 0, z: 0, rot: 0, L: 580, A: 820, P: 580, n: 2 }
    const c = caixaDe(el)
    expect(Math.round(c.z1 - c.z0)).toBe(580)
    expect(corpoDe(el)).toBe(562)
  })

  it('converter duas vezes não soma a frente de novo', () => {
    const uma = paraMedidaTotal(ANTIGOS[0])
    expect(paraMedidaTotal(uma)).toBe(uma)
  })
})
