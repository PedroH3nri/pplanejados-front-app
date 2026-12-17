import { describe, expect, it } from 'vitest'
import { montarMovel, pedidoInicial } from './montarMovel.js'
import { medidasTotais } from './orcamento.js'

/** Monta um móvel do tipo pedido num projeto vazio, com as medidas por cima do modelo. */
const montar = (tipo, extra) => montarMovel({ elementos: [], ov: {} }, null, { ...pedidoInicial(null, tipo), ...extra })

describe('Montar móvel: as medidas digitadas são as totais', () => {
  it('balcão de 580 de profundidade ocupa 580, com portas, estrutura e fundo', () => {
    const r = montar('balcao', { L: 580, A: 820, P: 580 })
    expect(r.erro).toBeUndefined()
    expect(medidasTotais(r.projeto)).toBe('580 × 820 × 580 mm')
  })

  it('gaveteiro e móvel com cabideiro também ficam na medida total', () => {
    expect(medidasTotais(montar('gaveteiro', { L: 500, A: 820, P: 560 }).projeto)).toBe('500 × 820 × 560 mm')
    const r = montar('roupeiro', { L: 1600, A: 2400, P: 600, interno: [{ tipo: 'cabideiro_longo' }, { tipo: 'cabideiro_longo' }] })
    expect(medidasTotais(r.projeto)).toBe('1.600 × 2.400 × 600 mm')
  })

  it('estante sem portas usa a profundidade inteira no corpo', () => {
    expect(medidasTotais(montar('estante', { L: 900, A: 1800, P: 350 }).projeto)).toBe('900 × 1.800 × 350 mm')
  })

  it('o fundo fica no canal, dentro do corpo, e as prateleiras começam na frente dele', () => {
    const els = montar('balcao', { L: 800, A: 820, P: 560 }).projeto.elementos
    const fundo = els.find((o) => o.papel === 'fundo')
    expect(fundo).toMatchObject({ z: 10, e: 3 })
    for (const p of els.filter((o) => o.papel === 'prateleira')) expect(p.z).toBeGreaterThanOrEqual(13)
  })
})
