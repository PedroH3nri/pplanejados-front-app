import { describe, expect, it } from 'vitest'
import { pecasNoAmbiente } from './geometria.js'
import { interpretar, montarMovel, pedidoInicial, podeSepararCaixa, separarCaixa } from './montarMovel.js'
import { emModulos, viraModulos } from './modulos.js'
import { girarNoGrupo } from './edicao.js'
import { montarVao, vaoDe } from './vaos.js'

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

  it('caixa com cantos curvos não separa; girada separa', () => {
    expect(podeSepararCaixa({ ...caixa, raio: 50 })).toMatch(/curvos/)
    expect(podeSepararCaixa({ ...caixa, rot: 90 })).toBe('')
  })

  // (Pedro, 18/12) o mapa dos vãos abre em qualquer giro do móvel
  for (const R of [90, 180, 270]) {
    it(`caixa girada ${R}°: separa no mesmo lugar e o mapa dos vãos é o do móvel a 0°`, () => {
      const pecas = (els) => els.flatMap((o) => pecasNoAmbiente(o)).map((p) => ['x0', 'x1', 'y0', 'y1', 'z0', 'z1'].map((k) => Math.round(p[k])).join(',')).sort()
      const reto = separarCaixa({ elementos: [caixa], ov: {} }, 'e1')
      const girada = separarCaixa({ elementos: [girarNoGrupo(caixa, R)], ov: {} }, 'e1')
      expect(girada.erro).toBeUndefined()
      expect(pecas(girada.projeto.elementos)).toEqual(pecas(reto.projeto.elementos.map((o) => girarNoGrupo(o, R))))
      const lat = girada.projeto.elementos.find((o) => o.id === girada.lateral)
      const v = vaoDe(girada.projeto.elementos, lat)
      expect(v.giro).toBe(R)
      expect(v.vaos.length).toBe(2)
      expect(v.prats.length).toBe(6)
      const m = montarVao(girada.projeto, lat, 'div', 2)
      const m0 = montarVao(reto.projeto, reto.projeto.elementos.find((o) => o.id === reto.lateral), 'div', 2)
      expect(m.erro).toBeUndefined()
      expect(pecas(m.projeto.elementos)).toEqual(pecas(m0.projeto.elementos.map((o) => girarNoGrupo(o, R))))
      expect(vaoDe(m.projeto.elementos, m.projeto.elementos.find((o) => o.id === girada.lateral)).vaos.length).toBe(3)
    })
  }

  it('girar um grupo 4 vezes volta ao mesmo lugar', () => {
    const els = separarCaixa({ elementos: [caixa], ov: {} }, 'e1').projeto.elementos
    let g = els
    for (let i = 0; i < 4; i++) g = g.map((o) => girarNoGrupo(o, 90, 700, 280))
    expect(g.map((o) => [o.x, o.z, o.rot || 0])).toEqual(els.map((o) => [o.x, o.z, o.rot || 0]))
  })
})

describe('prateleiras dentro de um módulo', () => {
  it('dividir em módulos cria módulos no mapa; prateleiras ficam dentro do módulo', async () => {
    const { montarVao } = await import('./vaos.js')
    const r = separarCaixa({ elementos: [{ ...caixa, D: 1, N: 0, n: 0 }], ov: {} }, 'e1')
    const lat = () => m.projeto.elementos.find((o) => o.id === r.lateral)
    let m = montarVao(r.projeto, r.projeto.elementos.find((o) => o.id === r.lateral), 'regiao', { modo: 'mod', N: 4 }, [0])
    expect(m.erro).toBeUndefined()
    expect(m.msg).toMatch(/4 módulos/)
    expect(vaoDe(m.projeto.elementos, lat()).celulas.length).toBe(5)
    m = montarVao(m.projeto, lat(), 'regiao', { modo: 'prat', N: 1 }, [0, 1, 2, 3])
    expect(m.erro).toBeUndefined()
    const v = vaoDe(m.projeto.elementos, lat())
    expect(v.celulas.length).toBe(5)
    expect(v.celulas.slice(0, 4).map((c) => c.soltas.length)).toEqual([1, 1, 1, 1])
    m = montarVao(m.projeto, lat(), 'regiao', { modo: 'prat', N: 0 }, [0])
    expect(vaoDe(m.projeto.elementos, lat()).soltas.length).toBe(3)
  })

  it('muda a largura de cada coluna e o conteúdo acompanha', async () => {
    const { montarVao } = await import('./vaos.js')
    const r = separarCaixa({ elementos: [{ ...caixa, D: 1, N: 1, n: 0 }], ov: {} }, 'e1')
    const lat = (p) => p.elementos.find((o) => o.id === r.lateral)
    const v = vaoDe(r.projeto.elementos, lat(r.projeto))
    const total = v.vaos.reduce((a, [x0, x1]) => a + x1 - x0, 0)
    const m = montarVao(r.projeto, lat(r.projeto), 'larguras', [300, total - 300])
    expect(m.erro).toBeUndefined()
    const d = vaoDe(m.projeto.elementos, lat(m.projeto))
    expect(d.vaos.map(([x0, x1]) => Math.round(x1 - x0))).toEqual([300, Math.round(total - 300)])
    expect(d.celulas.length).toBe(4)
    expect(montarVao(r.projeto, lat(r.projeto), 'larguras', [50, total - 50]).erro).toMatch(/100 mm/)
  })

  it('não deixa espremer prateleiras num vão baixo', async () => {
    const { montarVao } = await import('./vaos.js')
    const r = separarCaixa({ elementos: [{ ...caixa, A: 300, R: 0, D: 0, N: 0, n: 0 }], ov: {} }, 'e1')
    const lat = r.projeto.elementos.find((o) => o.id === r.lateral)
    expect(montarVao(r.projeto, lat, 'regiao', { modo: 'prat', N: 5 }, [0]).erro).toMatch(/Não cabem/)
  })
})

describe('montar móvel com interno escrito', () => {
  it('lê cabideiro, gaveteiro interno e sapateira na ordem, sem virar gaveta nem gaveteiro', () => {
    const { pedido, entendi } = interpretar('guarda-roupa 180x240x60 com cabideiro com gaveteiro, cabideiro longo e sapateira')
    expect(pedido).toMatchObject({ tipo: 'roupeiro', L: 1800, A: 2400, P: 600 })
    expect(pedido.gavetas).toBeUndefined()
    expect(pedido.interno).toEqual([{ tipo: 'cabideiro_gaveteiro', gavetas: 3 }, { tipo: 'cabideiro_longo' }, { tipo: 'sapateira' }])
    expect(entendi.at(-1)).toBe('interno: cabideiro com gaveteiro (3), cabideiro longo, sapateira')
  })

  it('entende quantidade, duplo, curto e gavetas internas', () => {
    expect(interpretar('roupeiro cabideiro duplo e 4 gavetas internas').pedido.interno).toEqual([{ tipo: 'cabideiro_duplo' }, { tipo: 'cabideiro_gaveteiro', gavetas: 4 }])
    expect(interpretar('closet 2 cabideiros curtos').pedido).toMatchObject({ tipo: 'roupeiro', interno: [{ tipo: 'cabideiro_curto' }, { tipo: 'cabideiro_curto' }] })
    expect(interpretar('roupeiro 120x240x60 cabideiro').pedido.interno).toEqual([{ tipo: 'cabideiro_longo' }])
    expect(interpretar('balcão 120x82x56 com 2 portas e 3 gavetas').pedido.interno).toBeUndefined()
  })

  it('monta em corpo único, separa em um módulo por item de interno, e o mapa dos vãos leva o interno para dentro', () => {
    const pedido = { ...pedidoInicial(null, 'roupeiro'), ...interpretar('guarda-roupa 180x240x60 com cabideiro com gaveteiro, cabideiro longo').pedido }
    const r = montarMovel({ elementos: [] }, null, pedido)
    expect(r.ids).toHaveLength(1)
    const [corpo] = r.projeto.elementos
    expect(corpo).toMatchObject({ tipo: 'caixa', D: 1, interno: [{ tipo: 'cabideiro_gaveteiro', gavetas: 3 }, { tipo: 'cabideiro_longo' }] })
    expect(viraModulos(corpo)).toBe(true)
    const m1 = emModulos(corpo, () => 'm1')[0]
    expect(m1).toMatchObject({ tipo: 'caixa', interno: [{ tipo: 'cabideiro_gaveteiro', gavetas: 3 }] })
    expect(podeSepararCaixa(m1)).toBe('')
    const s = separarCaixa({ ...r.projeto, elementos: [m1] }, m1.id)
    expect(s.erro).toBeUndefined()
    const gav = s.projeto.elementos.find((o) => o.tipo === 'gavetas' && o.interna)
    expect(gav.G).toBe(3)
    expect(s.projeto.elementos.some((o) => o.tipo === 'cabideiro')).toBe(true)
    const v = vaoDe(s.projeto.elementos, s.projeto.elementos.find((o) => o.id === s.lateral))
    expect(v.celulas[0].internas).toEqual([gav.id])
    expect(v.celulas[0].fills.length).toBeGreaterThan(0)
  })

  it('guarda-roupa girado também vira módulos, lado a lado na largura dele', () => {
    const pedido = { ...pedidoInicial(null, 'roupeiro'), ...interpretar('guarda-roupa 180x240x60 com cabideiro com gaveteiro, cabideiro longo').pedido }
    const [corpo] = montarMovel({ elementos: [] }, null, pedido).projeto.elementos
    const pecas = (els) => els.flatMap((o) => pecasNoAmbiente(o)).map((p) => ['x0', 'x1', 'z0', 'z1'].map((k) => Math.round(p[k])).join(',')).sort()
    for (const R of [90, 180, 270]) {
      const g = girarNoGrupo(corpo, R)
      expect(viraModulos(g)).toBe(true)
      const mods = emModulos(g, () => 'm2')
      expect(mods).toHaveLength(2)
      expect(mods.every((m) => m.rot === R)).toBe(true)
      expect(pecas(mods)).toEqual(pecas(emModulos(corpo, () => 'm2').map((m) => girarNoGrupo(m, R))))
    }
  })

  it('com pés, a caixa sobe e os pés ficam embaixo; colunas estreitas demais dão erro', () => {
    const r = montarMovel({ elementos: [] }, null, { tipo: 'roupeiro', L: 900, A: 2000, P: 600, base: 'pes', portas: 2, interno: [{ tipo: 'cabideiro_curto' }] })
    expect(r.projeto.elementos.map((o) => [o.tipo, o.y, o.R ?? null])).toEqual([['caixa', 150, 0], ['pes', 0, null]])
    expect(montarMovel({ elementos: [] }, null, { tipo: 'roupeiro', L: 400, A: 2000, P: 600, base: 'nenhuma', interno: Array(4).fill({ tipo: 'sapateira' }) }).erro).toMatch(/estreitas/)
  })
})
