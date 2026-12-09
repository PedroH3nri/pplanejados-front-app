import { describe, expect, it } from 'vitest'
import { gerarParcelas, problemaDoComprovante, resumirParcelas, rotuloParcela, somarMeses, textoIndicacao } from './parcelas'

const formas = [
  { id: 'pix', nome: 'Pix' },
  { id: 'cc', nome: 'Cartão de crédito' },
]

describe('parcelas', () => {
  it('soma meses mantendo o dia e prendendo no fim do mês', () => {
    expect(somarMeses('2026-12-09', 1)).toBe('2027-01-09')
    expect(somarMeses('2026-01-31', 1)).toBe('2026-02-28')
    expect(somarMeses('2026-11-30', 3)).toBe('2027-02-28')
  })

  it('gera as parcelas como o back: centavos na última e ordem de vencimento', () => {
    const p = gerarParcelas(
      [
        { forma_id: 'cc', valor: 100, parcelas: 3, vencimento: '2027-01-10' },
        { forma_id: 'pix', valor: 50, parcelas: 1, vencimento: '2026-12-09' },
      ],
      formas,
    )
    expect(p.map((x) => x.descricao)).toEqual(['Pix · à vista', 'Cartão de crédito · 1 de 3', 'Cartão de crédito · 2 de 3', 'Cartão de crédito · 3 de 3'])
    expect(p.map((x) => x.valor)).toEqual([50, 33.33, 33.33, 33.34])
    expect(p.at(-1).vencimento).toBe('2027-03-10')
  })

  it('resume listas longas em 5 + "mais" + última', () => {
    const lista = Array.from({ length: 10 }, (_, i) => ({ ordem: i, descricao: `P${i}`, vencimento: '', valor: 1 }))
    const r = resumirParcelas(lista)
    expect(r).toHaveLength(7)
    expect(r[5].descricao).toBe('… mais 4 pagamentos')
    expect(r[6].descricao).toBe('P9')
  })

  it('rótulo da parcela conta os dias', () => {
    expect(rotuloParcela({ situacao: 'atrasada', vencimento: '2026-12-06' }, '2026-12-09').rotulo).toBe('Atrasada 3 dias')
    expect(rotuloParcela({ situacao: 'vence_logo', vencimento: '2026-12-10' }, '2026-12-09').rotulo).toBe('Vence em 1 dia')
    expect(rotuloParcela({ situacao: 'recebida', vencimento: '2026-12-01' }, '2026-12-09').rotulo).toBe('Recebida')
  })

  it('texto da indicação e conferência do comprovante', () => {
    expect(textoIndicacao({ indicacao_situacao: 'sem' })).toBe('Sem indicação')
    expect(textoIndicacao({ indicacao_situacao: 'liberada', indicacao_pct: 2.5, indicacao: 500, indicador: 'Carla' })).toBe('Carla · 2,5% · R$ 500,00 · a pagar')
    expect(problemaDoComprovante({ type: 'text/html', size: 10 })).toContain('PDF')
    expect(problemaDoComprovante({ type: 'application/pdf', size: 6 * 1024 * 1024 })).toContain('5 MB')
    expect(problemaDoComprovante({ type: 'image/png', size: 100 })).toBe('')
  })
})
