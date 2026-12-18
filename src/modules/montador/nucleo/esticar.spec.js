import { describe, expect, it } from 'vitest'
import { caixaDe } from './edicao.js'
import { esticarMovel, pecasDoMovel } from './esticar.js'
import { interpretar, montarMovel, pedidoInicial } from './montarMovel.js'

/** Aéreo de 1000 × 400 × 350 com 2 portas montado peça por peça. */
function aereo() {
  const pedido = { ...pedidoInicial(null, 'aereo'), ...interpretar('aéreo 1000 x 400 x 350 mm 2 portas').pedido }
  const r = montarMovel({ elementos: [] }, null, pedido)
  expect(r.erro).toBeUndefined()
  return r.projeto.elementos
}

/** Aplica os patches e devolve os elementos novos. */
const aplicar = (els, patches) => els.map((o) => ({ ...o, ...(patches[o.id] || {}) }))
const largura = (els) => { const cs = els.map(caixaDe); return Math.max(...cs.map((c) => c.x1)) - Math.min(...cs.map((c) => c.x0)) }

describe('esticar o móvel inteiro', () => {
  it('puxar a lateral direita alonga o móvel todo, com portas e peças horizontais', () => {
    const els = aereo()
    const dir = els.filter((o) => o.tipo === 'painel' && o.orient === 'lateral').sort((a, b) => b.x - a.x)[0]
    const r = esticarMovel(els, dir.id, 'x', 1, 300)
    expect(r.erro).toBeUndefined()
    const novos = aplicar(els, r.patches)
    expect(largura(novos)).toBe(largura(els) + 300)
    const ld = novos.find((o) => o.id === dir.id)
    expect(ld.x).toBe(dir.x + 300)
    expect(ld.L).toBe(dir.L)
    for (const o of els.filter((o) => o.tipo === 'painel' && o.orient === 'horizontal')) expect(novos.find((n) => n.id === o.id).L).toBe(o.L + 300)
  })

  it('puxar a lateral esquerda cresce para a esquerda e a direita fica parada', () => {
    const els = aereo()
    const lats = els.filter((o) => o.tipo === 'painel' && o.orient === 'lateral').sort((a, b) => a.x - b.x)
    const r = esticarMovel(els, lats[0].id, 'x', -1, 200)
    const novos = aplicar(els, r.patches)
    expect(novos.find((o) => o.id === lats[0].id).x).toBe(lats[0].x - 200)
    expect(novos.find((o) => o.id === lats.at(-1).id).x).toBe(lats.at(-1).x)
    expect(largura(novos)).toBe(largura(els) + 200)
  })

  it('não mexe em outro móvel', () => {
    const els = aereo()
    const outro = { id: 'zz', tipo: 'painel', orient: 'lateral', x: 1500, y: 0, z: 0, e: 18, A: 400, P: 350, movel: 'm9' }
    const dir = els.filter((o) => o.orient === 'lateral').sort((a, b) => b.x - a.x)[0]
    const r = esticarMovel([...els, outro], dir.id, 'x', 1, 300)
    expect(r.patches.zz).toBeUndefined()
  })

  it('encolher demais avisa', () => {
    const els = aereo()
    const dir = els.filter((o) => o.orient === 'lateral').sort((a, b) => b.x - a.x)[0]
    expect(esticarMovel(els, dir.id, 'x', 1, -2000).erro).toBeTruthy()
  })
})

describe('portas ao esticar', () => {
  it('as 2 portas do aéreo ficam iguais, com a mesma folga, cobrindo o móvel', () => {
    const els = aereo()
    const portas0 = els.filter((o) => o.tipo === 'porta').sort((a, b) => a.x - b.x)
    const folga = portas0[1].x - (portas0[0].x + portas0[0].L)
    const dir = els.filter((o) => o.orient === 'lateral').sort((a, b) => b.x - a.x)[0]
    const novos = aplicar(els, esticarMovel(els, dir.id, 'x', 1, 300).patches)
    const [p1, p2] = novos.filter((o) => o.tipo === 'porta').sort((a, b) => a.x - b.x)
    expect(Math.abs(p1.L - p2.L)).toBeLessThanOrEqual(1)
    expect(p2.x - (p1.x + p1.L)).toBe(folga)
    expect(p1.x).toBe(portas0[0].x)
    expect(p2.x + p2.L).toBe(portas0[1].x + portas0[1].L + 300)
  })

  it('com divisória atrás da junta, cada porta segue a sua coluna', () => {
    const els = aereo()
    const portas0 = els.filter((o) => o.tipo === 'porta').sort((a, b) => a.x - b.x)
    const div = { id: 'dv', tipo: 'painel', orient: 'lateral', papel: 'divisoria', x: 491, y: 1468, z: 0, e: 18, A: 364, P: 332, movel: els[0].movel }
    const comDiv = [...els, div]
    const dir = els.filter((o) => o.orient === 'lateral').sort((a, b) => b.x - a.x)[0]
    const novos = aplicar(comDiv, esticarMovel(comDiv, dir.id, 'x', 1, 300).patches)
    const [p1] = novos.filter((o) => o.tipo === 'porta').sort((a, b) => a.x - b.x)
    expect(p1.L).toBe(portas0[0].L)
    expect(novos.find((o) => o.id === 'dv').x).toBe(491)
  })
})

// (Pedro, 18/12 18:19) na cozinha gerada (um móvel por parede, de armários prontos) o P esticava a parede toda
describe('móvel de armários prontos', () => {
  it('o P estica só o armário clicado', () => {
    const els = [
      { id: 'a1', tipo: 'caixa', x: 0, y: 1500, z: 0, L: 800, A: 1050, P: 350, movel: 'm1' },
      { id: 'a2', tipo: 'caixa', x: 800, y: 1500, z: 0, L: 800, A: 1050, P: 350, movel: 'm1' },
      { id: 't', tipo: 'painel', orient: 'vertical', x: 0, y: 2550, z: 332, L: 1600, A: 150, e: 18, movel: 'm1' },
    ]
    expect(pecasDoMovel(els, 'a1').map((o) => o.id)).toEqual(['a1'])
    expect(pecasDoMovel(els, 't').map((o) => o.id)).toEqual(['t'])
  })
})
