// Adicionar num cômodo com móveis do gerador: o novo nasce dentro, separado dos outros, e o que ficou fora entra arrastando.
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import irregulares from '../nucleo/motor/casos/irregulares.json'
import { caixaDe } from '../nucleo/edicao.js'
import { meioDentro } from '../nucleo/lugarLivre.js'
import { useFerramentasStore } from './ferramentas.js'
import { useProjetoStore } from './projeto.js'

const armario = (id, movel, z) => ({ id, tipo: 'caixa', movel, x: 2650, y: 0, z, L: 600, A: 2400, P: 600, e: 18, D: 0, N: 0, n: 0, R: 0, fundo: true, matCaixa: 'mdf', rot: 0 })
const cena = { canvasRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }), projetar: (p) => ({ x: p[0], y: p[2] }), eixosTela: () => [[1, 0], [0, -1], [0, 1]], noPlano: (x, y) => [x, 0, y] }

describe('elemento novo no cômodo', () => {
  let store
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    store = useProjetoStore()
    store.abrir({ versao_esquema: 1, nome: 'Quarto', amb: { L: 3250, P: 5500, A: 2700, planta: irregulares.plantas.pedro }, moveis: [{ id: 'm1', nome: 'Armário' }, { id: 'm2', nome: 'Estante' }], elementos: [armario('e1', 'm1', 0), armario('e2', 'm2', 1500)], ov: {}, ocultas: {} })
  })
  const novo = () => store.projeto.elementos.at(-1)

  it.each([['painel', true], ['painel', false], ['barra', true], ['barra', false]])('%s nasce dentro do cômodo num móvel próprio (Ambiente: %s)', (tipo, ambiente) => {
    if (ambiente) store.entrarAmbiente()
    store.adicionar(tipo)
    expect(meioDentro(store.ambiente, caixaDe(novo()))).toBe(true)
    expect(novo().movel).toBe('m3')
    expect(store.selecao).toEqual([novo().id])
    expect(store.novos.ids).toEqual([novo().id])
    expect(store.aviso).toContain('no espaço livre do cômodo')
    store.desfazer()
    expect(store.projeto.elementos).toHaveLength(2)
  })

  it('com uma peça selecionada, a nova entra no mesmo móvel', () => {
    store.selecionar('e2')
    store.adicionar('painel')
    expect(novo().movel).toBe('m2')
  })

  it('duplicar, colar e item da biblioteca também ficam dentro', () => {
    store.selecionar('e1')
    store.duplicarSelecao()
    expect(meioDentro(store.ambiente, caixaDe(novo()))).toBe(true)
    store.copiarSelecao()
    store.colarClip()
    store.colarClip()
    store.colocarItem('geladeira')
    expect(store.projeto.elementos).toHaveLength(6)
    for (const el of store.projeto.elementos) expect(meioDentro(store.ambiente, caixaDe(el))).toBe(true)
  })

  it('o que já estava fora do cômodo entra arrastando, sem parar na parede nem no armário', () => {
    const f = useFerramentasStore()
    store.aplicar((p) => { p.elementos.push({ id: 'e9', tipo: 'painel', movel: 'm1', orient: 'lateral', x: 3250, y: 0, z: 0, L: 600, A: 700, P: 350, e: 18, rot: 0 }) })
    f.iniciarArraste([3250, 0, 0], ['e9'])
    f.moverMover(cena, { clientX: 1500, clientY: 0 })
    f.terminarMover()
    expect(novo().x).toBe(1500)
    f.iniciarArraste([1500, 0, 0], ['e9'])
    f.moverMover(cena, { clientX: 3000, clientY: 0 })
    expect(caixaDe(novo()).x1).toBe(2650)
  })
})
