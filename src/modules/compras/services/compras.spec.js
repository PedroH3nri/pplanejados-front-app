import { describe, expect, it } from 'vitest'
import { quantidade } from '@/modules/catalogo/services/unidades'
import { diasDeAtraso, pedidoAberto, resumoItens, somarDias } from './compras'

const item = (nome, q, unidade = 'ch') => ({ quantidade: q, produto: { nome, unidade } })

describe('pedidos de compra', () => {
  it('só aguardando, atrasado e parcial estão abertos', () => {
    expect(['aguardando', 'atrasado', 'parcial', 'recebido', 'cancelado'].map((situacao) => pedidoAberto({ situacao }))).toEqual([true, true, true, false, false])
  })

  it('conta os dias de atraso e nunca fica negativo', () => {
    expect(diasDeAtraso('2026-12-05', '2026-12-09')).toBe(4)
    expect(diasDeAtraso('2026-12-12', '2026-12-09')).toBe(0)
  })

  it('soma dias atravessando o mês', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02')
  })

  it('resume até dois itens e conta o resto', () => {
    expect(resumoItens([item('MDF', '8')], quantidade)).toBe('8 ch MDF')
    expect(resumoItens([item('MDF', '8'), item('HDF', '2'), item('Fita', '50', 'm')], quantidade)).toBe('8 ch MDF · 2 ch HDF · +1')
  })
})
