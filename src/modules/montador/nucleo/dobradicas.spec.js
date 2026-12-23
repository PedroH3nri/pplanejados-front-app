import { describe, expect, it } from 'vitest'
import { acertarDobradicas, dobradicasSemEspaco } from './dobradicas.js'
import { pecasNoAmbiente } from './geometria.js'

const CAIXA = { id: 'e1', movel: 'm1', tipo: 'caixa', x: 0, y: 0, z: 0, rot: 0, L: 600, A: 2000, P: 500, e: 18, R: 80, D: 0, N: 0, n: 2, fundo: true }
const prateleira = (y, extra = {}) => ({ id: `p${y}`, movel: 'm1', tipo: 'painel', orient: 'horizontal', x: 18, y, z: 0, rot: 0, L: 564, A: 18, P: 480, e: 18, ...extra })
const alturas = (p) => pecasNoAmbiente(p.elementos[0]).filter((q) => q.g === 'dobradica' && q.porta === 1).map((q) => (q.y0 + q.y1) / 2)

describe('espaço das dobradiças', () => {
  it('a dobradiça que cairia na prateleira anda até o lugar livre mais perto', () => {
    const padrao = alturas({ elementos: [CAIXA] }), p = { elementos: [CAIXA, prateleira(padrao[1] - 5)] }
    expect(dobradicasSemEspaco(p).map((d) => d.por)).toEqual(['chapa', 'chapa'])
    const certo = acertarDobradicas(p), novas = alturas(certo)
    expect(dobradicasSemEspaco(certo)).toEqual([])
    expect(novas).toHaveLength(padrao.length)
    expect(Math.abs(novas[1] - padrao[1])).toBeGreaterThan(30)
    expect(Math.abs(novas[1] - padrao[1])).toBeLessThan(60)
    expect([novas[0], novas[2]]).toEqual([padrao[0], padrao[2]])
  })

  it('sem nada no caminho o projeto não muda, e a altura escolhida sai quando a prateleira sai', () => {
    const livre = { elementos: [CAIXA] }
    expect(acertarDobradicas(livre)).toBe(livre)
    const y = alturas(livre)[1], certo = acertarDobradicas({ elementos: [CAIXA, prateleira(y)] })
    expect(certo.elementos[0].cfgPortas[0].alturasDob).toHaveLength(4)
    expect(acertarDobradicas(certo)).toBe(certo)
    expect(alturas(acertarDobradicas({ elementos: [certo.elementos[0]] }))).toEqual(alturas(livre))
  })

  it('a prateleira da própria caixa conta; a de outro móvel, não', () => {
    const y = alturas({ elementos: [CAIXA] })[1]
    expect(dobradicasSemEspaco({ elementos: [CAIXA, prateleira(y, { movel: 'm2' })] })).toEqual([])
    const baixa = { ...CAIXA, A: 1150, R: 0, N: 1 }
    expect(dobradicasSemEspaco({ elementos: [baixa] }).length).toBeGreaterThan(0)
    expect(dobradicasSemEspaco(acertarDobradicas({ elementos: [baixa] }))).toEqual([])
  })

  it('a gaveta de dentro que passa pela dobradiça é avisada; com a régua do lado, não bate', () => {
    const gaveteiro = (r) => ({ id: 'g', movel: 'm1', tipo: 'gaveteiro', x: 18 + r, y: 98, z: 0, rot: 0, L: 564 - 2 * r, A: 700, P: 450, e: 18, R: 0, G: 4, trilho: 'telescopico', fundo: true, puxModelo: 'cava-reta' })
    expect(dobradicasSemEspaco({ elementos: [CAIXA, gaveteiro(0)] }).map((d) => d.por)).toContain('gaveta')
    expect(dobradicasSemEspaco(acertarDobradicas({ elementos: [CAIXA, gaveteiro(45)] }))).toEqual([])
  })

  it('gaveta interna e prateleira deslizante postas à mão, e o gaveteiro do roupeiro, passam longe da dobradiça', () => {
    const vao = { x: 18, y: 98, z: 0, rot: 0, L: 564, P: 462, e: 18, movel: 'm1', id: 'g', tipo: 'gavetas', interna: true, trilho: 'telescopico', matFrentes: 'mdf', frente: 'lisa', puxModelo: 'toque', fy0: 0 }
    const internas = { ...vao, G: 4, A: 729, fy1: 729, fx0: 22, fx1: 542 }, deslizantes = { ...vao, bandeja: true, G: 3, A: 700, fy1: 700, fx0: 20, fx1: 544 }
    const roupeiro = { ...CAIXA, A: 2400, P: 600, interno: [{ tipo: 'cabideiro_gaveteiro', gavetas: 4 }] }
    for (const elementos of [[CAIXA, internas], [CAIXA, deslizantes], [roupeiro]]) expect(dobradicasSemEspaco(acertarDobradicas({ elementos })).map((d) => d.por)).toEqual([])
  })
})
