import { describe, expect, it } from 'vitest'
import casosCorte from './casos/corte.json'
import casosCalculo from './casos/calculo.json'
import exemplos from './exemplos.json'
import { listaDeCorte, medidaDaChapaNova, planoCorte } from './corte.js'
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

describe('medida da chapa nova', () => {
  const peca = (n, c, l) => ({ n, mat: 'mdf', esp: 18, tex: 'padrao', c, l, girar: true })
  const cadastro = [{ id: 'p1', tipo: 'chapa', mat: 'mdf', esp: 18, tex: 'padrao', L: 2440, A: 1830, qtd: 0 }]

  it('sem produto cadastrado compra a chapa padrão de 2750 × 1850', () => {
    const [g] = planoCorte([peca(1, 2000, 1000)], [], false)
    expect([g.chapas[0].L, g.chapas[0].A]).toEqual([2750, 1850])
  })

  it('o produto cadastrado dá a medida da chapa a comprar, mesmo sem saldo e sem usar o estoque', () => {
    expect(medidaDaChapaNova(cadastro, 'mdf', 18, 'freijo')).toEqual([2440, 1830])
    const [g] = planoCorte([peca(1, 2000, 1000)], cadastro, false)
    expect([g.chapas[0].origem, g.chapas[0].L, g.chapas[0].A]).toEqual(['comprar', 2440, 1830])
    expect(planoCorte([peca(2, 2600, 1700)], cadastro, true)[0].nao_cabe).toEqual([2])
  })
})
