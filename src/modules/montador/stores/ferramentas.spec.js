import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useFerramentasStore } from './ferramentas.js'
import { useProjetoStore } from './projeto.js'

const cena = { canvasRect: () => ({ left: 0, top: 0 }), projetar: (p) => ({ x: p[0], y: -p[1] }), eixosTela: () => [[1, 0], [0, -1], [0.5, 0.5]], noPlano: () => null }

describe('Mover do montador', () => {
  beforeEach(() => setActivePinia(createPinia()))

  // (Pedro, 18/12) com o eixo travado o encaixe num canto de outro móvel não pode tirar o móvel do eixo
  it('eixo travado vence o encaixe: o ponto encaixado só diz até onde ir no eixo', () => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    projeto.mudar((p) => { p.elementos = [{ id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 600, A: 800, P: 500 }] })
    f.op = { tipo: 'mover', origem: [0, 0, 0], ids: ['e1'], base: { e1: { x: 0, y: 0, z: 0 } }, delta: [0, 0, 0] }
    f.encaixeEm = () => ({ p: [900, 2100, 300], id: 'e2', tipo: 'ponto' })
    f.eixo = 'x'
    f.moverMover(cena, { clientX: 880, clientY: -2000 })
    expect(projeto.projeto.elementos[0]).toMatchObject({ x: 900, y: 0, z: 0 })
    f.eixo = null
    f.moverMover(cena, { clientX: 880, clientY: -2000 })
    expect(projeto.projeto.elementos[0]).toMatchObject({ x: 900, y: 2100, z: 300 })
  })
})
