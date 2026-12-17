import { beforeEach, describe, expect, it } from 'vitest'
import { fotosObra, recalcular, salvarFotoObra, salvarNoOrcamento, versoes } from './orcamento.js'
import { juntarMovel } from '../nucleo/edicao.js'
import { medidasTotais } from '../nucleo/orcamento.js'

const caixa = { id: 'e1', tipo: 'caixa', L: 800, A: 700, P: 350, e: 18, N: 1, n: 2, cfgPortas: [{ dob: 2 }, { dob: 2 }], x: 0, y: 0, z: 0 }
const pedido = (extra = {}) => ({ orcamento: 'ORC-2026-061', nome: 'Aéreo pia', projeto: { nome: 'Aéreo', elementos: [caixa], ov: {} }, estoque: [], usarEstoque: true, parametros: {}, ...extra })

describe('salvar no orçamento', () => {
  beforeEach(() => localStorage.clear())

  it('item novo é versão 1; salvar de novo no item vira versão 2 e a 1 não muda', () => {
    const v1 = salvarNoOrcamento(pedido({ quantidade: 2 }))
    expect([v1.item, v1.versao, v1.medidas]).toEqual([1, 1, '800 × 700 × 368 mm'])
    expect(v1.preco_total).toBeCloseTo(2 * v1.preco_unitario)
    expect(v1.materiais[0].nome).toBe('Chapas')
    const v2 = salvarNoOrcamento(pedido({ item: 1, projeto: { nome: 'Aéreo', elementos: [{ ...caixa, L: 1200 }], ov: {} } }))
    expect([v2.item, v2.versao]).toEqual([1, 2])
    expect(v2.preco_unitario).toBeGreaterThan(v1.preco_unitario)
    expect(versoes('ORC-2026-061', 1).map((r) => [r.versao, r.preco_unitario])).toEqual([[1, v1.preco_unitario], [2, v2.preco_unitario]])
    expect(salvarNoOrcamento(pedido({ nome: 'Balcão' })).item).toBe(2)
  })

  it('recalcular sem mudança de preço dá diferença zero', () => {
    const r = salvarNoOrcamento(pedido())
    expect(recalcular(r.id)).toMatchObject({ diferenca: 0, linhas: [] })
  })

  it.each([[{ orcamento: 'ORC-61' }], [{ nome: '<b>' }], [{ quantidade: 0 }], [{ foto: 'javascript:alert(1)' }]])('barra pedido inválido %j', (campo) => {
    expect(() => salvarNoOrcamento(pedido(campo))).toThrow()
  })
})

describe('medidas totais', () => {
  it('mede pelas peças: chapa em pé de lado, porta na frente e sem o puxador', () => {
    const lat = (id, x) => ({ id, tipo: 'painel', orient: 'lateral', x, y: 0, z: 0, L: 600, A: 820, P: 560, e: 18 })
    const porta = { id: 'e3', tipo: 'porta', x: 2, y: 102, z: 560, L: 796, A: 716, e: 18, n: 1, R: 0 }
    const projeto = { elementos: [lat('e1', 0), lat('e2', 782), porta], ov: {} }
    expect(medidasTotais(projeto)).toBe('800 × 820 × 578 mm')
  })

  it('não conta eletrodoméstico e nunca mostra NaN', () => {
    expect(medidasTotais({ elementos: [{ id: 'e1', tipo: 'aparelho', ap: 'geladeira', L: 700, A: 1800, P: 700, x: 0, y: 0, z: 0 }] })).toBe('sem elementos')
    expect(medidasTotais({ elementos: [caixa] })).not.toMatch(/NaN/)
  })
})

describe('usar móvel salvo', () => {
  it('entra ao lado do que existe com as texturas e não muda o atual', () => {
    const salvo = { elementos: [caixa], ov: { 'e1/porta-1': { tex: 'freijo' } } }
    const atual = { elementos: [{ ...caixa, id: 'e1', x: 100 }], ov: {} }
    const { projeto, ids } = juntarMovel(atual, salvo)
    expect(ids).toEqual(['e2'])
    expect(projeto.elementos[1].x).toBe(900)
    expect(projeto.ov['e2/porta-1']).toEqual({ tex: 'freijo' })
    expect(medidasTotais(projeto)).toBe('1.600 × 700 × 368 mm')
    expect(atual.elementos).toHaveLength(1)
  })
})
