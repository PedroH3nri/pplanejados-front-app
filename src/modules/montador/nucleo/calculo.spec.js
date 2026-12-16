import { describe, expect, it } from 'vitest'
import casosCorte from './casos/corte.json'
import casosCalculo from './casos/calculo.json'
import exemplos from './exemplos.json'
import { listaDeCorte, planoCorte } from './corte.js'
import { calcular } from './custo.js'

/** Tira chaves com valor indefinido para comparar com o JSON do back. */
const json = (o) => JSON.parse(JSON.stringify(o))

describe('plano de corte', () => {
  it.each(casosCorte.map((c) => [c.nome, c]))('%s sai igual ao protótipo', (_, caso) => {
    const saida = planoCorte(caso.pecas, caso.estoque, caso.usar_estoque).map((g) => ({ ...g, chapas: g.chapas.map(({ local, ...c }) => c) }))
    expect(json(saida)).toEqual(caso.saida)
  })
})

describe('cálculo de produção', () => {
  it.each(casosCalculo.casos.map((c) => [c.nome, c]))('%s sai igual ao back', (_, caso) => {
    const projeto = caso.exemplo ? exemplos[caso.exemplo] : caso.projeto
    const r = calcular(projeto, { estoque: casosCalculo.estoque, usarEstoque: caso.usarEstoque, parametros: caso.parametros })
    expect(json(r)).toEqual(caso.saida)
  })

  it('caixa simples dá laterais, base, tampo, prateleira na frente do fundo e fundo no canal', () => {
    const projeto = { elementos: [{ id: 'e1', tipo: 'caixa', L: 800, A: 700, P: 500, e: 18, N: 1, n: 0 }], ov: {} }
    expect(listaDeCorte(projeto).map((p) => [p.nome, p.c, p.l, p.esp])).toEqual([
      ['Lateral 1', 700, 500, 18], ['Lateral 2', 700, 500, 18], ['Base', 764, 500, 18], ['Tampo', 764, 500, 18], ['Prateleira 1', 762, 467, 18], ['Fundo 1', 780, 680, 3],
    ])
  })
})
