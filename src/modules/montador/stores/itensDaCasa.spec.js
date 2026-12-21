import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from './projeto.js'

const TAMPO = { id: 'e1', tipo: 'painel', orient: 'horizontal', papel: 'tampo', mat: 'pedra', pedra: 'carrara', x: 0, y: 880, z: 0, rot: 0, L: 1800, A: 600, P: 600, e: 20 }

describe('biblioteca de itens no projeto', () => {
  let store
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    store = useProjetoStore()
    store.projeto.elementos.push({ ...TAMPO })
  })

  it('item de bancada entra em cima do tampo e vai para os usados agora', () => {
    store.colocarItem('cafeteira', 'p', { tampoId: 'e1' })
    const el = store.projeto.elementos.at(-1)
    expect([el.ap, el.y, el.acab]).toEqual(['cafeteira', 900, 'inox'])
    expect(store.itens.recentes[0]).toEqual(['cafeteira', 'p'])
    expect(JSON.parse(localStorage.getItem('montador.itensRecentes'))[0]).toEqual(['cafeteira', 'p'])
  })

  it('cooktop vira recorte do tampo, com indução, no ponto solto', () => {
    store.colocarItem('cooktop', 'inducao', { tampoId: 'e1', ponto: [1200, 900, 300] })
    expect(store.projeto.elementos).toHaveLength(1)
    expect(store.projeto.elementos[0]).toMatchObject({ cooktop: 4, inducao: true, cooktopX: 1200 })
  })

  it('cooktop não entra em tampo pequeno (recorte com folga de 40 até as bordas)', () => {
    store.projeto.elementos.push({ ...TAMPO, id: 'e2', L: 930, P: 150, mat: 'mdf' })
    store.colocarItem('cooktop', 'gas5', { tampoId: 'e2' })
    expect(store.projeto.elementos[1].cooktop).toBeUndefined()
    expect(store.aviso).toMatch(/pequeno para o cooktop de 5 bocas: precisa de 810 × 580 mm/)
    store.atualizar('e2', { cooktop: 4 })
    expect(store.projeto.elementos[1].cooktop).toBeUndefined()
    store.atualizar('e1', { cooktop: 5 })
    expect(store.projeto.elementos[0].cooktop).toBe(5)
  })

  it('cooktop sem tampo avisa e não muda nada', () => {
    store.projeto.elementos = []
    store.colocarItem('cooktop', 'gas5')
    expect(store.projeto.elementos).toEqual([])
    expect(store.aviso).toMatch(/tampo/)
  })

  it('pendente desce do teto do ambiente', () => {
    store.colocarItem('pendente', 'domo', { ponto: [900, 0, 1200] })
    const el = store.projeto.elementos.at(-1)
    expect([el.cupula, el.y, el.x]).toEqual(['domo', store.ambiente.A - 900, 710])
  })

  it('trocar mantém o lugar, o giro e o acabamento', () => {
    store.colocarItem('geladeira', 'duplex', { ponto: [2000, 0, 400] })
    const id = store.projeto.elementos.at(-1).id
    store.atualizar(id, { acab: 'inox-preto', rot: 90 })
    store.alternarItens(true, id)
    store.colocarItem('geladeira', 'sidebyside')
    const el = store.projeto.elementos.find((e) => e.id === id)
    expect([el.modelo, el.acab, el.rot, el.L, el.x + el.L / 2]).toEqual(['sidebyside', 'inox-preto', 90, 910, 2000])
    expect(store.itens.trocar).toBeNull()
    expect(store.projeto.elementos).toHaveLength(2)
  })
})
