import { describe, expect, it } from 'vitest'
import linhas from './casos/linhas.json'
import casosConexoes from './casos/conexoes.json'
import exemplos from './exemplos.json'
import { aplicarCorrecao, conferir } from './conexoes.js'
import { dobRecomendadas, gerarLinha } from './cozinha.js'

/** Tira chaves com valor padrão para comparar com a saída do protótipo. */
const semVazios = (o) => JSON.parse(JSON.stringify(o))

describe('linha de cozinha', () => {
  it.each(linhas.map((c) => [c.nome, c]))('%s sai igual ao protótipo e ao back', (_, caso) => {
    const g = gerarLinha(caso.linha, caso.linha.alt)
    expect(semVazios(g.elementos)).toEqual(caso.saida.elementos)
    expect(g.moveis).toEqual(caso.saida.moveis)
    expect(g.ov).toEqual(caso.saida.ov)
  })

  it('recomenda dobradiças pela altura', () => {
    expect([700, 900, 901, 1600, 2200, 2400].map(dobRecomendadas)).toEqual([2, 2, 3, 3, 4, 5])
  })
})

describe('conexões do ambiente', () => {
  it.each(casosConexoes.map((c) => [c.nome, c]))('%s confere igual ao back', (_, caso) => {
    const conf = conferir(caso.projeto)
    expect(conf.resumo).toBe(caso.esperado.resumo)
    expect(conf.conexoes.map((c) => [c.tipo, c.titulo, c.ids, c.detalhe, c.correcao])).toEqual(caso.esperado.conexoes.map((c) => [c.tipo, c.titulo, c.ids, c.detalhe, c.correcao]))
  })

  it.each(Object.keys(exemplos))('o exemplo %s abre com "Tudo encaixado"', (k) => {
    expect(conferir(exemplos[k]).resumo).toBe('Tudo encaixado')
  })

  it('aplica a correção sugerida e o aviso some', () => {
    const projeto = casosConexoes.find((c) => c.nome === 'vão curto').projeto
    const aviso = conferir(projeto).conexoes.find((c) => c.tipo === 'aviso')
    expect(conferir(aplicarCorrecao(projeto, aviso.correcao)).resumo).toBe('Tudo encaixado')
  })
})

describe('coluna solta no ambiente', () => {
  it('móvel em cima da coluna dá erro', () => {
    const p = JSON.parse(JSON.stringify(exemplos.referencia)), { L, P } = p.amb
    p.amb.planta = { cantos: [[0, 0], [L, 0], [L, P], [0, P]], aberturas: [], pilares: [], pontos: [], detalhes: [], colunas: [{ id: 'c1', x: 300, z: 300, largura: 300, prof: 300 }] }
    expect(conferir(p).conexoes.map((c) => c.titulo)).toContain('Bate na coluna')
  })
})
