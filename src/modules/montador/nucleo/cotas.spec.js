import { describe, expect, it } from 'vitest'
import { cadeiasDoConjunto, cadeiasDoElemento, cortes, tracosDaCadeia } from './cotas.js'
import { caixaDe } from './edicao.js'
import { vistasDoProjeto } from './elevacao.js'
import EXEMPLOS from './exemplos.json'
import { pecasDoProjeto } from './pecasDoProjeto.js'

const caixa = (x0, x1, y0 = 0, y1 = 800, z0 = 0, z1 = 600) => ({ x0, x1, y0, y1, z0, z1 })
const soma = (l) => l.slice(1).reduce((s, v, i) => s + v - l[i], 0)

describe('cortes da cadeia', () => {
  it('divide nas divisas dos módulos e a soma dá o total', () => {
    const l = cortes([caixa(0, 600), caixa(600, 1400), caixa(1400, 1800)], 'x')
    expect(l).toEqual([0, 600, 1400, 1800])
    expect(soma(l)).toBe(1800)
  })

  it('a folga entre duas portas é uma divisa só, no meio dela', () => {
    expect(cortes([caixa(0, 1200), caixa(2, 598.5), caixa(601.5, 1198)], 'x')).toEqual([0, 600, 1200])
  })

  it('chapa em pé marca pelo meio, trecho pequeno demais não entra e há limite de trechos', () => {
    expect(cortes([caixa(0, 18), caixa(591, 609), caixa(1182, 1200)], 'x')).toEqual([0, 600, 1200])
    expect(cortes([caixa(0, 600), caixa(620, 1200)], 'x')).toEqual([0, 600, 620, 1200])
    expect(cortes([caixa(0, 600), caixa(609, 1200)], 'x')).toHaveLength(3)
    expect(cortes(Array.from({ length: 30 }, (_, i) => caixa(i * 100, i * 100 + 100)), 'x', 6).length).toBeLessThanOrEqual(7)
  })
})

describe('cadeias no 3D', () => {
  it('chão e aéreo têm cadeias próprias, com o total por fora', () => {
    const cs = cadeiasDoConjunto([{ caixa: caixa(0, 600) }, { caixa: caixa(600, 1400) }, { caixa: caixa(0, 700, 1600, 2300, 0, 350) }, { caixa: caixa(700, 1400, 1600, 2300, 0, 350) }])
    const larguras = cs.filter((c) => c.eixo === 'x')
    expect(larguras.map((c) => c.cortes)).toEqual([[0, 600, 1400], [0, 1400], [0, 700, 1400], [0, 1400]])
    expect(larguras[1].fora).toBeGreaterThan(larguras[0].fora)
    expect(cs.filter((c) => c.eixo === 'z')).toHaveLength(1)
  })

  it('a ilha tem cadeia própria, na frente dela', () => {
    const cs = cadeiasDoConjunto([{ caixa: caixa(0, 3000) }, { caixa: caixa(500, 2000, 0, 900, 1700, 2500) }]).filter((c) => c.eixo === 'x')
    expect(cs.map((c) => [c.cortes, c.base[2]])).toEqual([[[0, 3000], 600], [[500, 2000], 2500]])
  })

  it('móvel girado mede a largura no eixo z', () => {
    expect(cadeiasDoConjunto([{ caixa: caixa(0, 600, 0, 800, 0, 1500), rot: 90 }]).some((c) => c.eixo === 'z' && c.cortes.at(-1) === 1500 && c.base[1] === 2)).toBe(true)
  })

  it('o elemento selecionado divide pelas portas dele', () => {
    const p = EXEMPLOS.referencia, el = p.elementos.find((e) => e.id === 'e16')
    const [larg] = cadeiasDoElemento(caixaDe(el), pecasDoProjeto(p).filter((q) => q.el === 'e16'))
    expect(larg.cortes).toEqual([1400, 2000, 2600])
    expect(tracosDaCadeia(larg).trechos.map((t) => t.mm)).toEqual([600, 600])
  })
})

describe('vista de frente da proposta', () => {
  it('sai uma vista por parede, com o total certo e a cadeia somando o total', () => {
    const [v, ...resto] = vistasDoProjeto(EXEMPLOS.referencia)
    expect(resto).toHaveLength(0)
    const x = v.cotas.filter((c) => c.eixo === 'x').map((c) => c.cortes)
    expect(soma(x[0])).toBe(soma(x[1]))
    expect(x[1]).toEqual([0, 3340])
    expect(v.rects.length).toBeGreaterThan(20)
  })

  it('vista de lado espelha certo: o que está mais ao fundo fica à direita na parede esquerda', () => {
    const el = (id, z) => ({ id, tipo: 'caixa', L: 600, A: 700, P: 500, e: 18, N: 0, n: 0, x: 0, y: 0, z, rot: 90 })
    const [v] = vistasDoProjeto({ elementos: [el('e1', 0), el('e2', 600)], ov: {} })
    expect(v.nome).toBe('Vista da parede esquerda')
    expect(v.limites.x0).toBe(-1200)
    expect(v.limites.x1).toBeCloseTo(0)
  })
})
