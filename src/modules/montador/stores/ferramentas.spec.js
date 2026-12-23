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

  // (Pedro, 23/12) com uma peça selecionada, esticava o móvel todo
  it('com peça selecionada estica só ela; clicando fora da seleção, só a clicada', () => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    const el = (id) => projeto.projeto.elementos.find((o) => o.id === id)
    for (const sel of [['e2'], ['e1']]) {
      projeto.mudar((p) => { p.elementos = balcao() })
      projeto.selecao = sel
      f.face = { id: 'e2', eixo: 'x', lado: 1 }
      f.apertarEmpurrar(cena, { clientX: 0, clientY: 0 })
      f.aplicarEmpurrar(300)
      f.terminarEmpurrar()
      expect(el('e2')).toMatchObject({ x: 582, e: 318 })
      expect(el('e3').L).toBe(564)
    }
  })
  it('com várias peças selecionadas, estica só elas', () => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    projeto.mudar((p) => { p.elementos = [...balcao(), { id: 'e4', tipo: 'painel', orient: 'horizontal', x: 18, y: 0, z: 0, e: 18, L: 564, P: 500, movel: 'm1' }] })
    projeto.selecao = ['e2', 'e3']
    f.face = { id: 'e2', eixo: 'x', lado: 1 }
    f.apertarEmpurrar(cena, { clientX: 0, clientY: 0 })
    f.aplicarEmpurrar(300)
    const el = (id) => projeto.projeto.elementos.find((o) => o.id === id)
    expect(el('e2').x).toBe(882)
    expect(el('e3').L).toBe(864)
    expect(el('e4').L).toBe(564)
  })
})

describe('Peça solta de metalon (Pedro, 23/12)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  /** Prateleira com a barra da frente entre duas colunas, como a estante do gerador. */
  const estante = (z = 270) => [
    { id: 'e1', tipo: 'barra', orient: 'vertical', tubo: 30, L: 1150, x: 0, y: 1450, z: 270 },
    { id: 'e2', tipo: 'barra', orient: 'vertical', tubo: 30, L: 1150, x: 830, y: 1450, z: 270 },
    { id: 'e3', tipo: 'painel', orient: 'horizontal', L: 800, P: 240, e: 18, x: 30, y: 1810, z: 30 },
    { id: 'e4', tipo: 'barra', orient: 'horizontal', tubo: 30, L: 800, x: 30, y: 1780, z },
  ]
  const montar = (z) => {
    const projeto = useProjetoStore(), f = useFerramentasStore()
    projeto.mudar((p) => { p.elementos = estante(z) })
    projeto.selecao = ['e4']
    f.encaixeEm = () => null
    return { projeto, f, barra: () => projeto.projeto.elementos.find((o) => o.id === 'e4') }
  }

  it('no eixo verde, a barra encosta na frente da prateleira; Alt solta o ímã', () => {
    const { f, barra } = montar(300)
    f.iniciarArraste([400, 1780, 300], ['e4'], { eixo: 'z', tela: { x: 400, y: -1780 } })
    // eixo z na tela: (0,5; 0,5) px por mm; 18 px na diagonal pedem 24 mm para trás
    f.moverMover(cena, { clientX: 388, clientY: -1792 })
    expect(barra().z).toBe(270)
    expect(f.op.encostos[0]).toMatchObject({ eixo: 'z' })
    f.moverMover(cena, { clientX: 388, clientY: -1792, altKey: true })
    expect(barra().z).toBe(276)
  })
  it('puxar a ponta para na coluna; Alt atravessa', () => {
    const { projeto, f, barra } = montar()
    projeto.mudar((p) => { p.elementos.find((o) => o.id === 'e4').L = 500 })
    f.face = { id: 'e4', eixo: 'x', lado: 1 }
    f.apertarEmpurrar(cena, { clientX: 0, clientY: 0 })
    f.moverEmpurrar(cena, { clientX: 2000, clientY: 0 })
    expect(barra().L).toBe(800)
    expect(projeto.aviso).toContain('parou em')
    f.moverEmpurrar(cena, { clientX: 2000, clientY: 0, altKey: true })
    expect(barra().L).toBe(2500)
  })
  it('a medida digitada no painel também para no vizinho', () => {
    const { projeto, barra } = montar()
    projeto.mudar((p) => { p.elementos.find((o) => o.id === 'e4').L = 500 })
    projeto.medir('e4', 'L', 5000)
    expect(barra().L).toBe(800)
    projeto.medir('e4', 'L', 300)
    expect(barra().L).toBe(300)
  })
  // (Pedro, 23/12 10:02) a barra comprida demais ficava presa na frente das colunas (z 300)
  it('barra maior que o vão, empurrada entre as colunas, é aparada e entra', () => {
    const { projeto, f, barra } = montar(300)
    projeto.mudar((p) => { Object.assign(p.elementos.find((o) => o.id === 'e4'), { x: 26, L: 900 }) })
    const mover = (px, extra = {}) => f.moverMover(cena, { clientX: 400 - px, clientY: -1780 - px, ...extra })
    f.iniciarArraste([400, 1780, 300], ['e4'], { eixo: 'z', tela: { x: 400, y: -1780 } })
    mover(14)
    expect(barra()).toMatchObject({ x: 30, L: 800, z: 270 })
    // voltando para a frente no mesmo arrasto, a medida volta
    mover(-20)
    expect(barra()).toMatchObject({ x: 26, L: 900 })
    mover(14)
    f.terminarMover()
    expect(projeto.aviso).toContain('Encaixada no vão: ficou com 800 mm')
    projeto.desfazer()
    expect(barra()).toMatchObject({ x: 26, L: 900, z: 300 })
  })
  // o print do Pedro: colunas de 278 a 308 e a barra em 300, já cruzando as pontas
  it('barra que já cruza as colunas é aparada ao ser arrastada para o lugar', () => {
    const { projeto, f, barra } = montar(290)
    projeto.mudar((p) => { Object.assign(p.elementos.find((o) => o.id === 'e4'), { x: 12, L: 855 }) })
    f.iniciarArraste([400, 1780, 290], ['e4'], { eixo: 'z', tela: { x: 400, y: -1780 } })
    f.moverMover(cena, { clientX: 392, clientY: -1788 })
    expect(barra()).toMatchObject({ x: 30, L: 800, z: 270 })
  })
  it('travessa do meio, atrás do lugar da barra, não impede o encaixe', () => {
    const { projeto, f, barra } = montar(300)
    projeto.mudar((p) => {
      Object.assign(p.elementos.find((o) => o.id === 'e4'), { x: 12, L: 855 })
      p.elementos.push({ id: 'e5', tipo: 'barra', orient: 'profundidade', tubo: 30, L: 240, x: 415, y: 1780, z: 30 })
    })
    f.iniciarArraste([400, 1780, 300], ['e4'], { eixo: 'z', tela: { x: 400, y: -1780 } })
    f.moverMover(cena, { clientX: 382, clientY: -1798 })
    expect(barra()).toMatchObject({ x: 30, L: 800, z: 270 })
  })
  it('coluna no meio do caminho não deixa encaixar: a barra para nela', () => {
    const { projeto, f, barra } = montar(300)
    projeto.mudar((p) => { p.elementos.push({ id: 'e5', tipo: 'barra', orient: 'vertical', tubo: 30, L: 1150, x: 415, y: 1450, z: 270 }) })
    f.iniciarArraste([400, 1780, 300], ['e4'], { eixo: 'z', tela: { x: 400, y: -1780 } })
    f.moverMover(cena, { clientX: 386, clientY: -1794 })
    expect(barra()).toMatchObject({ x: 30, L: 800, z: 300 })
  })
})
