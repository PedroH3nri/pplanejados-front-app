import { beforeEach, describe, expect, it } from 'vitest'
import { abrirMovel, fotosObra, listarMoveis, recalcular, salvarFotoObra, salvarMovel, salvarNoOrcamento, versoes } from './orcamento.js'
import { juntarMovel } from '../nucleo/edicao.js'
import { medidasTotais } from '../nucleo/orcamento.js'

const caixa = { id: 'e1', tipo: 'caixa', L: 800, A: 700, P: 350, e: 18, N: 1, n: 2, cfgPortas: [{ dob: 2 }, { dob: 2 }], x: 0, y: 0, z: 0 }
const pedido = (extra = {}) => ({ orcamento: 'ORC-2026-061', nome: 'Aéreo pia', projeto: { nome: 'Aéreo', elementos: [caixa], ov: {} }, estoque: [], usarEstoque: true, parametros: {}, ...extra })

describe('salvar no orçamento', () => {
  beforeEach(() => localStorage.clear())

  it('item novo é versão 1; salvar de novo no item vira versão 2 e a 1 não muda', () => {
    const v1 = salvarNoOrcamento(pedido({ quantidade: 2 }))
    expect([v1.item, v1.versao, v1.medidas]).toEqual([1, 1, '800 × 700 × 350 mm'])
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

describe('biblioteca de móveis', () => {
  beforeEach(() => localStorage.clear())

  it('guarda, busca e entra ao lado do que existe com as texturas', () => {
    const salvo = salvarMovel({ nome: 'Armário aéreo pia', orcamento: 'ORC-2026-054', projeto: { elementos: [caixa], ov: { 'e1/porta-1': { tex: 'freijo' } } } })
    expect(listarMoveis('054').map((m) => m.id)).toEqual([salvo.id])
    expect(listarMoveis('guarda')).toEqual([])
    const atual = { elementos: [{ ...caixa, id: 'e1', x: 100 }], ov: {} }
    const { projeto, ids } = juntarMovel(atual, abrirMovel(salvo.id))
    expect(ids).toEqual(['e2'])
    expect(projeto.elementos[1].x).toBe(900)
    expect(projeto.ov['e2/porta-1']).toEqual({ tex: 'freijo' })
    expect(medidasTotais(projeto)).toBe('1.600 × 700 × 350 mm')
    expect(atual.elementos).toHaveLength(1)
  })
})

describe('foto da obra', () => {
  beforeEach(() => localStorage.clear())
  const foto = 'data:image/jpeg;base64,AAAA'

  it('só guarda no item que existe no orçamento', () => {
    expect(() => salvarFotoObra({ orcamento: 'ORC-2026-061', item: 1, foto })).toThrow('não encontrado')
    salvarNoOrcamento(pedido())
    const f = salvarFotoObra({ orcamento: 'ORC-2026-061', item: 1, foto, legenda: 'Parede da pia' })
    expect(f).toMatchObject({ id: 1, item: 1, legenda: 'Parede da pia' })
    expect(fotosObra('ORC-2026-061', 1)).toHaveLength(1)
    expect(fotosObra('ORC-2026-061', 2)).toHaveLength(0)
  })

  it('recusa foto que não é imagem e legenda com tag', () => {
    salvarNoOrcamento(pedido())
    expect(() => salvarFotoObra({ orcamento: 'ORC-2026-061', item: 1, foto: 'data:text/html;base64,AAAA' })).toThrow('Foto inválida')
    expect(() => salvarFotoObra({ orcamento: 'ORC-2026-061', item: 1, foto, legenda: '<b>' })).toThrow('Legenda')
  })
})
