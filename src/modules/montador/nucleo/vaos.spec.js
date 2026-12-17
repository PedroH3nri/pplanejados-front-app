import { describe, expect, it } from 'vitest'
import { conjuntoDe, montarVao, vaoDe } from './vaos.js'

const ch = (id, orient, x, y, z, L, A, P, extra = {}) => ({ id, tipo: 'painel', orient, x, y, z, rot: 0, L, A, P, e: 18, mat: 'mdf', ...extra })
/** Armário de 800 × 700 × 350 montado chapa por chapa: 2 laterais, base e tampo. */
const armario = () => [
  ch('e1', 'lateral', 0, 0, 0, 600, 700, 350),
  ch('e2', 'lateral', 782, 0, 0, 600, 700, 350),
  ch('e3', 'horizontal', 18, 0, 0, 764, 18, 350),
  ch('e4', 'horizontal', 18, 682, 0, 764, 18, 350),
]
const proj = (elementos) => ({ versao_esquema: 1, nome: 't', moveis: [], elementos, ov: {}, ocultas: {} })

describe('vão das chapas', () => {
  it('acha o conjunto que se toca e o vão interno', () => {
    const els = [...armario(), ch('e9', 'lateral', 2000, 0, 0, 600, 700, 350)]
    expect(conjuntoDe(els, els[0]).map((o) => o.id)).toEqual(['e1', 'e3', 'e4', 'e2'])
    const v = vaoDe(els, els[0])
    expect(v.V).toEqual({ x0: 18, x1: 782, y0: 18, y1: 682, z0: 0, z1: 350 })
    expect(v.celulas).toHaveLength(1)
  })

  it('chapa solta não tem vão', () => {
    expect(vaoDe([ch('e1', 'lateral', 0, 0, 0, 1, 700, 350)], ch('e1', 'lateral', 0, 0, 0, 1, 700, 350))).toBeNull()
  })

  it('divide com divisória e prateleiras iguais e cria células', () => {
    const p = proj(armario())
    const r1 = montarVao(p, p.elementos[0], 'div', 1)
    const div = r1.projeto.elementos.find((o) => o.papel === 'divisoria')
    expect(div).toMatchObject({ orient: 'lateral', x: 391, y: 18, A: 664, P: 350 })
    const r2 = montarVao(r1.projeto, r1.projeto.elementos[0], 'prat', 1)
    const prats = r2.projeto.elementos.filter((o) => o.papel === 'prateleira')
    expect(prats.map((o) => [o.x, o.L, o.y, o.P])).toEqual([[19, 371, 341, 330], [410, 371, 341, 330]])
    expect(vaoDe(r2.projeto.elementos, r2.projeto.elementos[0]).celulas).toHaveLength(4)
    expect(r2.msg).toContain('1 prateleira em cada vão')
  })

  it('coloca 2 portas sobrepostas com dobradiças pela altura e o fundo no canal', () => {
    const p = proj(armario())
    const r = montarVao(p, p.elementos[0], 'porta', 2)
    const portas = r.projeto.elementos.filter((o) => o.tipo === 'porta')
    expect(portas.map((o) => [o.x, o.L, o.y, o.A, o.z, o.cfgPortas[0].lado, o.cfgPortas[0].dob])).toEqual([
      [2, 397, 2, 696, 350, 'esquerda', 2],
      [402, 397, 2, 696, 350, 'direita', 2],
    ])
    const f = montarVao(r.projeto, r.projeto.elementos[0], 'fundo', 1).projeto.elementos.find((o) => o.papel === 'fundo')
    expect(f).toMatchObject({ mat: 'hdf', e: 3, orient: 'vertical', x: 10, L: 780, A: 680, z: 10 })
  })

  it('gavetas num vão e juntar dois vãos tira a prateleira do meio', () => {
    let p = proj(armario())
    p = montarVao(p, p.elementos[0], 'prat', 1).projeto
    const r = montarVao(p, p.elementos[0], 'regiao', { modo: 'gav', G: 2 }, 0)
    const g = r.projeto.elementos.find((o) => o.tipo === 'gavetas')
    expect(g).toMatchObject({ x: 18, y: 18, L: 764, G: 2, fx0: -16, fx1: 780, fy0: -16 })
    const j = montarVao(p, p.elementos[0], 'regiao', { modo: 'pe', juntar: true }, [0, 1])
    expect(j.projeto.elementos.some((o) => o.papel === 'prateleira')).toBe(false)
    expect(j.projeto.elementos.filter((o) => o.tipo === 'porta')).toHaveLength(1)
    expect(j.msg).toContain('sem a prateleira do meio')
  })

  it('juntar vãos que não formam retângulo avisa', () => {
    let p = proj(armario())
    p = montarVao(p, p.elementos[0], 'div', 1).projeto
    p = montarVao(p, p.elementos[0], 'prat', 1).projeto
    expect(montarVao(p, p.elementos[0], 'regiao', { modo: 'pe', juntar: true }, [0, 3]).erro).toContain('retângulo')
  })
})
