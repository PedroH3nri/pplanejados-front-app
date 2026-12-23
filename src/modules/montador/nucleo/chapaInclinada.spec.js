import { describe, expect, it } from 'vitest'
import { chapaNaPegada, deitar, dimsEl, pegadaInclinada } from './edicao.js'
import { empurrarPuxar } from './inferencia.js'
import { criarModelo, inserirModelo } from './modelos.js'
import { conjuntoDe } from './vaos.js'

const xis = (id, ang) => ({ id, tipo: 'painel', orient: 'inclinada', xis: true, ang, x: 0, y: 0, z: 0, rot: 0, L: 489, A: 359, P: 315, e: 18, mat: 'mdf', raio: 0, movel: 'm1', bloco: 'b1' })
const perto = (a, b) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(1))

describe('chapa inclinada', () => {
  it('a pegada soma o comprimento e a espessura inclinados e gira com o elemento', () => {
    perto(dimsEl(xis('e1', 45)), [358.5, 358.5, 315])
    perto(dimsEl({ ...xis('e1', -30), rot: 90 }), [315, 260.1, 432.5])
  })
  it('acha a chapa que preenche um vão deitado, e a pegada volta a mesma', () => {
    const c = chapaNaPegada(500, 300, 18)
    expect(c.ang).toBeLessThan(45)
    perto(pegadaInclinada({ ...c, e: 18 }), [500, 300])
  })
  it('no modelo reescalado, as duas chapas do X acompanham o vão novo', () => {
    const projeto = { nome: 'x', moveis: [{ id: 'm1', nome: 'X' }], elementos: [xis('e1', 45), xis('e2', -45)], ov: {} }
    const m = criarModelo(projeto, ['e1', 'e2'], 'X'), novo = inserirModelo({ nome: 'y', moveis: [], elementos: [], ov: {} }, m, { L: m.L * 1.5, A: m.A })
    const [a, b] = novo.projeto.elementos
    perto(pegadaInclinada(a), [m.L * 1.5, m.A])
    expect(b.ang).toBeCloseTo(-a.ang)
  })
  it('puxar a face explica onde mudar, a profundidade puxa normal e deitar volta para a chapa deitada', () => {
    expect(empurrarPuxar(xis('e1', 45), 'x', 1, 50).erro).toContain('inclinação')
    expect(empurrarPuxar(xis('e1', 45), 'z', 1, 50)).toMatchObject({ patch: { P: 365 } })
    expect(deitar(xis('e1', 45)).orient).toBe('horizontal')
  })
  it('não entra no mapa dos vãos das chapas do móvel', () => {
    const lateral = { ...xis('e3', 0), orient: 'lateral', papel: 'lateral' }
    expect(conjuntoDe([lateral, xis('e1', 45)], lateral).map((o) => o.id)).toEqual(['e3'])
  })
})
