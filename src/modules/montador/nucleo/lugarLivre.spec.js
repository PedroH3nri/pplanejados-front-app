// Elemento novo num cômodo nasce dentro dele, em espaço livre (Pedro, 22/12).
import { describe, expect, it } from 'vitest'
import irregulares from './motor/casos/irregulares.json'
import { caixaDe, novoElemento } from './edicao.js'
import { trazerParaDentro } from './lugarLivre.js'
import { dentro } from './planta.js'

const planta = irregulares.plantas.pedro
const amb = { L: 3250, P: 5500, A: 2700, planta }
const armario = { id: 'e1', tipo: 'caixa', movel: 'm1', x: 650, y: 0, z: 0, L: 2600, A: 2700, P: 600, rot: 0 }

/** Projeto com o elemento novo na posição de sempre (à direita de tudo). */
function comNovo(tipo, elementos = [armario], ambiente = amb, extra = {}) {
  const p = { amb: ambiente, elementos }
  return { ...p, elementos: [...elementos, novoElemento(p, tipo, extra)] }
}
const novoDe = (r) => caixaDe(r.projeto.elementos.at(-1))
const naPlanta = (c, p = planta) => [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]].every(([x, z]) => dentro(p, x, z, 1))

describe('trazerParaDentro', () => {
  it.each(['painel', 'barra', 'pes'])('%s novo nasce dentro do quarto com parede em diagonal, sem bater no armário', (tipo) => {
    const p = comNovo(tipo)
    expect(caixaDe(p.elementos[1]).x0).toBe(3250)
    const r = trazerParaDentro(p, ['e2'])
    expect(r).toMatchObject({ entrou: true, livre: true, cabe: true })
    expect(naPlanta(novoDe(r))).toBe(true)
    expect(novoDe(r).z0).toBeGreaterThanOrEqual(600)
  })

  it('fica perto do que estava selecionado', () => {
    const r = trazerParaDentro(comNovo('painel'), ['e2'], { junto: { x0: 650, x1: 1250, y0: 0, y1: 2700, z0: 0, z1: 600 } })
    expect(novoDe(r).x0).toBeLessThan(1300)
    expect(novoDe(r).z0).toBeLessThan(700)
  })

  it('não mexe no que já está dentro nem em projeto sem cômodo', () => {
    const dentroJa = comNovo('painel', [{ ...armario, x: 0 }])
    expect(trazerParaDentro(dentroJa, ['e2']).projeto).toBe(dentroJa)
    const solto = comNovo('painel', [armario], undefined)
    expect(trazerParaDentro({ ...solto, amb: undefined }, ['e2']).entrou).toBe(false)
  })

  it('cômodo sem planta usa a largura e a lateral', () => {
    const r = trazerParaDentro(comNovo('painel', [armario], { L: 3250, P: 3000, A: 2700 }), ['e2'])
    expect(novoDe(r).x1).toBeLessThanOrEqual(3250)
    expect(novoDe(r).z1).toBeLessThanOrEqual(3000)
  })

  it('vários elementos novos entram juntos, sem mudar a distância entre eles', () => {
    const p = comNovo('painel')
    p.elementos.push({ ...p.elementos[1], id: 'e3', x: p.elementos[1].x + 500 })
    const [, a, b] = trazerParaDentro(p, ['e2', 'e3']).projeto.elementos
    expect(b.x - a.x).toBe(500)
    expect(b.z).toBe(a.z)
  })

  it('cômodo cheio: fica dentro, em cima de outro móvel, e diz isso', () => {
    const cheio = { ...armario, x: 0, L: 3250, P: 5500 }
    const r = trazerParaDentro(comNovo('painel', [cheio]), ['e2'])
    expect(r).toMatchObject({ entrou: true, livre: false })
    expect(naPlanta(novoDe(r))).toBe(true)
  })

  it('o que não cabe entre as paredes fica onde estava e avisa', () => {
    expect(trazerParaDentro(comNovo('barra', [armario], amb, { L: 6000 }), ['e2'])).toMatchObject({ entrou: false, cabe: false })
  })

  it('não nasce em cima de coluna', () => {
    const p = { cantos: [[0, 0], [2000, 0], [2000, 2000], [0, 2000]], colunas: [{ x: 1000, z: 1000, largura: 400, prof: 400 }] }
    const c = novoDe(trazerParaDentro(comNovo('painel', [{ ...armario, x: 0, L: 2000 }], { L: 2000, P: 2000, A: 2700, planta: p }), ['e2']))
    expect(c.x1 <= 800 || c.x0 >= 1200 || c.z1 <= 800 || c.z0 >= 1200).toBe(true)
  })
})
