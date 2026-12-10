import { describe, expect, it } from 'vitest'
import { pecasNoAmbiente } from './geometria.js'
import { podeSepararCaixa, separarCaixa } from './montarMovel.js'
import { vaoDe } from './vaos.js'

const caixa = { id: 'e1', tipo: 'caixa', x: 100, y: 0, z: 0, L: 1200, A: 820, P: 560, e: 18, D: 1, N: 3, n: 2, R: 100, fundo: true, matCaixa: 'mdf', movel: 'm1', rot: 0, puxModelo: 'alca-128', frente: 'moldura' }
const projeto = { elementos: [caixa, { id: 'e2', tipo: 'painel', orient: 'lateral', x: 2000, y: 0, z: 0, A: 700, P: 300, e: 18, L: 18 }], ov: { 'e1/lateral-1': { tex: 'freijo' }, 'e1/porta-1': { tex: 'preto-tx' }, 'e2/painel-1': { tex: 'teca' } } }

/** Caixa que envolve todas as peças dos elementos. */
function envolve(proj, ids) {
  const ps = proj.elementos.filter((o) => ids.includes(o.id)).flatMap((o) => pecasNoAmbiente(o))
  return ['x0', 'y0', 'x1', 'y1'].map((k) => Math[k.endsWith('0') ? 'min' : 'max'](...ps.map((p) => p[k])))
}

describe('separar a caixa em chapas', () => {
  it('fica no mesmo lugar, com 2 colunas, prateleiras, portas e as texturas da caixa', () => {
    const r = separarCaixa(projeto, 'e1')
    expect(r.erro).toBeUndefined()
    const [x0, y0, x1, y1] = envolve(r.projeto, r.ids)
    expect(x0).toBe(100)
    expect(x1).toBe(1300)
    expect(y0).toBe(0)
    expect(y1).toBe(820)
    const v = vaoDe(r.projeto.elementos, r.projeto.elementos.find((o) => o.id === r.lateral))
    expect(v.vaos.length).toBe(2)
    expect(v.prats.length).toBe(6)
    const portas = r.projeto.elementos.filter((o) => o.tipo === 'porta')
    expect(portas.length).toBeGreaterThan(0)
    expect(portas.every((p) => p.puxModelo === 'alca-128' && p.frente === 'moldura')).toBe(true)
    expect(r.projeto.ov[`${r.lateral}/painel-1`]).toEqual({ tex: 'freijo' })
    expect(r.projeto.ov[`${portas[0].id}/porta-1`]).toEqual({ tex: 'preto-tx' })
    expect(r.projeto.ov['e2/painel-1']).toEqual({ tex: 'teca' })
    expect(Object.keys(r.projeto.ov).some((k) => k.startsWith('e1/lateral'))).toBe(false)
    expect(new Set(r.projeto.elementos.map((o) => o.id)).size).toBe(r.projeto.elementos.length)
  })

  it('caixa girada ou com cantos curvos não separa', () => {
    expect(podeSepararCaixa({ ...caixa, rot: 90 })).toMatch(/Gire/)
    expect(podeSepararCaixa({ ...caixa, raio: 50 })).toMatch(/curvos/)
    expect(separarCaixa({ elementos: [{ ...caixa, rot: 90 }] }, 'e1').erro).toBeTruthy()
  })
})

describe('prateleiras dentro de um módulo', () => {
  it('uma coluna sem prateleiras vira 4 módulos com 3 prateleiras no vão marcado', async () => {
    const { montarVao } = await import('./vaos.js')
    const r = separarCaixa({ elementos: [{ ...caixa, D: 1, N: 0, n: 0 }], ov: {} }, 'e1')
    const lat = r.projeto.elementos.find((o) => o.id === r.lateral)
    const v = vaoDe(r.projeto.elementos, lat)
    expect(v.celulas.length).toBe(2)
    const m = montarVao(r.projeto, lat, 'regiao', { modo: 'prat', N: 3 }, [0])
    expect(m.erro).toBeUndefined()
    const depois = vaoDe(m.projeto.elementos, m.projeto.elementos.find((o) => o.id === r.lateral))
    expect(depois.celulas.length).toBe(5)
    expect(m.msg).toMatch(/4 módulos/)
  })

  it('não deixa espremer prateleiras num vão baixo', async () => {
    const { montarVao } = await import('./vaos.js')
    const r = separarCaixa({ elementos: [{ ...caixa, A: 300, R: 0, D: 0, N: 0, n: 0 }], ov: {} }, 'e1')
    const lat = r.projeto.elementos.find((o) => o.id === r.lateral)
    expect(montarVao(r.projeto, lat, 'regiao', { modo: 'prat', N: 5 }, [0]).erro).toMatch(/Não cabem/)
  })
})
