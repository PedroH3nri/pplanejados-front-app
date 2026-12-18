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
  // (Pedro, 18/12) arrastar o selecionado move no piso e para na face do vizinho
  it('arrastar no piso para ao encostar no vizinho; Alt atravessa', () => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    projeto.mudar((p) => {
      p.elementos = [
        { id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 600, A: 800, P: 500 },
        { id: 'e2', tipo: 'caixa', x: 1000, y: 0, z: 0, L: 600, A: 800, P: 500 },
      ]
    })
    projeto.selecao = ['e1']
    const piso = { ...cena, noPlano: (x) => [x, 0, 100] }
    f.encaixeEm = () => null
    f.iniciarArraste([100, 0, 100], ['e1'])
    f.moverMover(piso, { clientX: 900, clientY: 0 })
    expect(projeto.projeto.elementos[0]).toMatchObject({ x: 400, y: 0, z: 0 })
    expect(f.op.encostos[0].eixo).toBe('x')
    f.moverMover(piso, { clientX: 900, clientY: 0, altKey: true })
    expect(projeto.projeto.elementos[0].x).toBe(800)
    f.terminarMover()
    expect(f.op).toBe(null)
  })

  it('arrastar não sobe sozinho com o encaixe (só com a seta para cima)', () => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    projeto.mudar((p) => { p.elementos = [{ id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 600, A: 800, P: 500 }] })
    f.encaixeEm = () => ({ p: [300, 2100, 0], id: 'e9', tipo: 'extremidade' })
    f.iniciarArraste([0, 0, 0], ['e1'])
    f.moverMover(cena, { clientX: 300, clientY: 0 })
    expect(projeto.projeto.elementos[0]).toMatchObject({ x: 300, y: 0 })
  })
})

describe('Girar no canto', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('o canto clicado fica parado', () => {
    const projeto = useProjetoStore()
    projeto.mudar((p) => { p.elementos = [{ id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 600, A: 800, P: 400 }] })
    projeto.selecao = ['e1']
    projeto.girarSelecao([600, 0, 0])
    const el = projeto.projeto.elementos[0]
    expect(el.rot).toBe(90)
    const xs = [el.x, el.x + (el.rot % 180 ? el.P : el.L)], zs = [el.z, el.z + (el.rot % 180 ? el.L : el.P)]
    expect(xs.includes(600) && zs.includes(0)).toBe(true)
  })

  it('sem ponto (botão do painel), gira no lugar', () => {
    const projeto = useProjetoStore()
    projeto.mudar((p) => { p.elementos = [{ id: 'e1', tipo: 'caixa', x: 100, y: 0, z: 50, L: 600, A: 800, P: 400 }] })
    projeto.selecao = ['e1']
    projeto.girarSelecao({ type: 'click' })
    expect(projeto.projeto.elementos[0]).toMatchObject({ x: 100, z: 50, rot: 90 })
  })
})

describe('Duplo clique no Ambiente', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('abre o móvel no modo Móvel e o Esc volta ao Ambiente com o móvel selecionado', () => {
    const projeto = useProjetoStore()
    projeto.mudar((p) => {
      p.moveis = [{ id: 'm1', nome: 'Balcão' }, { id: 'm2', nome: 'Aéreo' }]
      p.elementos = [{ id: 'e1', tipo: 'caixa', movel: 'm2', x: 0, y: 0, z: 0, L: 600, A: 800, P: 400 }]
    })
    projeto.entrarAmbiente()
    projeto.entrarNoMovel('e1')
    expect(projeto.modoAmbiente).toBe(false)
    expect(projeto.selecao).toEqual(['e1'])
    projeto.subirNivel()
    expect(projeto.modoAmbiente).toBe(true)
    expect(projeto.movelSel).toBe('m2')
  })
})

describe('Empurrar/Puxar no móvel', () => {
  beforeEach(() => setActivePinia(createPinia()))

  /** Balcão de 2 laterais, tampo e porta no mesmo móvel. */
  const balcao = () => [
    { id: 'e1', tipo: 'painel', orient: 'lateral', x: 0, y: 0, z: 0, e: 18, A: 800, P: 500, movel: 'm1' },
    { id: 'e2', tipo: 'painel', orient: 'lateral', x: 582, y: 0, z: 0, e: 18, A: 800, P: 500, movel: 'm1' },
    { id: 'e3', tipo: 'painel', orient: 'horizontal', x: 18, y: 782, z: 0, e: 18, L: 564, P: 500, movel: 'm1' },
  ]

  // (Pedro, 18/12) o P na lateral de um móvel alonga o móvel inteiro; com Alt estica só a peça
  it('puxar a lateral alonga o móvel; Alt estica só a peça', () => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    projeto.mudar((p) => { p.elementos = balcao() })
    f.face = { id: 'e2', eixo: 'x', lado: 1 }
    f.apertarEmpurrar(cena, { clientX: 0, clientY: 0 })
    f.aplicarEmpurrar(300)
    f.terminarEmpurrar()
    const el = (id) => projeto.projeto.elementos.find((o) => o.id === id)
    expect(el('e2').x).toBe(882)
    expect(el('e3').L).toBe(864)
    expect(el('e1').x).toBe(0)

    projeto.mudar((p) => { p.elementos = balcao() })
    f.face = { id: 'e2', eixo: 'x', lado: 1 }
    f.apertarEmpurrar(cena, { clientX: 0, clientY: 0, altKey: true })
    f.aplicarEmpurrar(300)
    f.terminarEmpurrar()
    expect(el('e2')).toMatchObject({ x: 582, e: 318 })
    expect(el('e3').L).toBe(564)
  })
})
