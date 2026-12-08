import { describe, expect, it } from 'vitest'
import casos from './casos/producao.json'
import casosCalculo from './casos/calculo.json'
import exemplos from './exemplos.json'
import { calcular } from './custo.js'
import { fmt, producao } from './producao.js'
import { desenhoTampo, miniatura } from './desenhos.js'
import { pecasNoAmbiente } from './geometria.js'

/** Tira chaves com valor indefinido para comparar com o JSON do back. */
const json = (o) => JSON.parse(JSON.stringify(o))

describe('produção, marmoraria e montagem', () => {
  it.each(casos.map((c) => [c.nome, c]))('%s sai igual ao back', (_, caso) => {
    const projeto = caso.exemplo ? exemplos[caso.exemplo] : caso.projeto
    const calc = calcular(projeto, { estoque: casosCalculo.estoque, usarEstoque: true, parametros: caso.parametros })
    expect(json(producao(projeto, calc))).toEqual(caso.saida)
  })

  it('formata como no back: milhar com ponto, decimal com vírgula', () => {
    expect(fmt(1234.5)).toBe('1.235')
    expect(fmt(55.95, 1)).toBe('56,0')
    expect(fmt(2750)).toBe('2.750')
  })
})

describe('desenhos da produção', () => {
  const caixa = { id: 'e1', tipo: 'caixa', L: 600, A: 700, P: 350, e: 18, N: 1, n: 0 }

  it('miniatura destaca só a peça pedida, em três faces', () => {
    const pecas = pecasNoAmbiente(caixa).map((p) => ({ ...p, el: 'e1' }))
    const m = miniatura(pecas, 'e1', 'lateral-1')
    expect(m.alvo).toHaveLength(3)
    expect(m.caminho.startsWith('M')).toBe(true)
    expect(miniatura(pecas, 'e1', 'nao-existe').alvo).toEqual([])
    expect(miniatura([], 'e1', 'x')).toBeNull()
  })

  it('tampo com cuba: cotas em cadeia na frente somam a largura', () => {
    const d = desenhoTampo({ largura: 1800, profundidade: 600, espessura: 20, borda: 'saia', rodabanca: 100, ponta_esquerda_na_parede: true, ponta_direita_na_parede: false, recortes: [{ tipo: 'cuba', w: 470, d: 370, cx: 500, cz: 310 }] })
    const frente = d.rotulos.filter((r) => r.tipo === 'cota').map((r) => Number(r.texto.replace('.', '')))
    expect(frente.slice(0, 3)).toEqual([265, 470, 1065])
    expect(frente[3]).toBe(1800)
    expect(d.linhas.filter((l) => l.tipo === 'parede')).toHaveLength(2)
    expect(d.rects.map((r) => r.tipo)).toEqual(['pedra', 'hachura', 'hachura', 'recorte'])
  })
})
