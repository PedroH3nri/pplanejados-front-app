import { describe, expect, it } from 'vitest'
import { diaMes, diaRelativo, hojeIso, linkWhatsApp, mil, moeda } from './formatos'

describe('formatos', () => {
  it('moeda sem centavos e resumo em mil', () => {
    expect(moeda('22400.00')).toBe('R$ 22.400')
    expect(moeda(null)).toBe('')
    expect(mil(32200)).toBe('R$ 32,2 mil')
    expect(mil(0)).toBe('–')
  })

  it('datas no dia de Brasília', () => {
    const agora = new Date('2026-12-08T02:30:00Z') // ainda dia 07 em Brasília
    expect(hojeIso(agora)).toBe('2026-12-07')
    expect(diaRelativo('2026-12-07', agora)).toBe('Hoje')
    expect(diaRelativo('2026-12-06', agora)).toBe('Ontem')
    expect(diaRelativo('2026-12-01', agora)).toBe('01/12')
    expect(diaMes('2026-12-09')).toBe('09/12')
  })

  it('link do WhatsApp só com dígitos', () => {
    expect(linkWhatsApp('(45) 99812-3301')).toBe('https://wa.me/5545998123301')
  })
})
