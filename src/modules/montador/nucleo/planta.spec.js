import { describe, expect, it } from 'vitest'
import casos from './casos/planta.json'
import * as pl from './planta.js'

const RET = [[0, 0], [3600, 0], [3600, 2800], [0, 2800]]

describe('planta do cômodo: mesmos casos do back', () => {
  it.each(casos.map((c) => [c.nome, c]))('%s', (_, caso) => {
    const p = pl.normalizar(caso.planta), esp = caso.esperado, n = p.cantos.length
    expect(pl.paredes(p.cantos).map((w) => pl.r1(w.comprimento))).toEqual(esp.comprimentos)
    expect(p.cantos.map((_, i) => pl.r1(pl.anguloInterno(p.cantos, i)))).toEqual(esp.angulos)
    expect(pl.r1(pl.area(p.cantos))).toEqual(esp.area)
    expect(pl.caixa(p)).toEqual(esp.caixa)
    expect([...Array(n).keys()].map((i) => [0, 500, 10000].map((x) => pl.r1(pl.teto(p, i, x))))).toEqual(esp.tetos)
    expect([...Array(n).keys()].map((i) => pl.trechosLivres(p, i))).toEqual(esp.livres)
    expect(esp.dentro.map(([x, z, f]) => [x, z, f, pl.dentro(p, x, z, f)])).toEqual(esp.dentro)
    for (const op of esp.operacoes) {
      const mudar = op.op === 'comprimento' ? pl.mudarComprimento : pl.mudarAngulo
      expect(mudar(p.cantos, op.i, op.valor)).toEqual(op.cantos)
    }
    expect(pl.problema(p)).toBeNull()
  })
})

describe('planta do cômodo', () => {
  it('mudar o ângulo do canto que fecha o cômodo não é permitido', () => {
    expect(() => pl.mudarAngulo(RET, 3, 100)).toThrow('sai das outras paredes')
  })

  it('teto inclinado entre cantos de alturas diferentes', () => {
    const p = pl.normalizar({ cantos: RET, alturas: { 1: 2400 } })
    expect(pl.teto(p, 0, 1800)).toBe(2550)
    expect(pl.teto(p, 1, 0)).toBe(2400)
  })

  it('retangular e caixa convertem o ambiente antigo', () => {
    expect(pl.caixa(pl.retangular(3000, 2200, 2600))).toEqual([3000, 2200, 2600])
  })

  it('aponta planta invertida, cruzada ou com item fora da parede', () => {
    expect(pl.problema({ cantos: [[0, 0], [0, 2800], [3600, 2800], [3600, 0]] })).toMatch('sentido horário')
    expect(pl.problema({ cantos: [[0, 0], [3600, 0], [0, 2800], [3600, 2800]] })).toMatch('cruzando')
    expect(pl.problema({ cantos: RET, pilares: [{ id: 'p', parede: 0, x: 3500, largura: 300, prof: 200 }] })).toMatch('passa do fim')
  })
})

describe('aberturas e detalhes na altura', () => {
  it('recusa janela, porta e viga que passam do teto', () => {
    const base = { cantos: [[0, 0], [3600, 0], [3600, 2800], [0, 2800]], pe_direito: 2600 }
    expect(pl.problema({ ...base, aberturas: [{ id: 'j', tipo: 'janela', parede: 0, x: 500, largura: 1200, peitoril: 1500, altura: 1200 }] })).toBe('A janela da parede A passa do teto.')
    expect(pl.problema({ ...base, aberturas: [{ id: 'j', tipo: 'janela', parede: 0, x: 500, largura: 1200, peitoril: 1400, altura: 1200 }] })).toBeNull()
    expect(pl.problema({ ...base, aberturas: [{ id: 'p', tipo: 'porta', parede: 1, x: 100, largura: 800, altura: 2700 }] })).toBe('A porta da parede B passa do teto.')
    expect(pl.problema({ ...base, detalhes: [{ id: 'v', tipo: 'viga', parede: 2, x: 0, largura: 600, altura: 2600 }] })).toBe('A viga da parede C desce até o chão.')
  })
})

describe('coluna solta', () => {
  const sala = { cantos: [[0, 0], [4000, 0], [4000, 3000], [0, 3000]] }

  it('mede de cada face até a parede da frente', async () => {
    const { cotasColuna } = await import('./desenhoPlanta.js')
    const mm = cotasColuna(sala, { x: 1000, z: 1500, largura: 300, prof: 200 }).map((q) => q.mm)
    expect(mm).toEqual([2850, 850, 1400, 1400])
  })

  it('coluna fora do cômodo impede salvar', () => {
    const p = pl.normalizar({ ...sala, colunas: [{ id: 'c1', x: 5000, z: 100, largura: 300, prof: 300 }] })
    expect(pl.problema(p)).toBe('Uma coluna ficou fora do cômodo.')
    expect(pl.problema({ ...p, colunas: [{ ...p.colunas[0], x: 2000 }] })).toBeNull()
  })
})
