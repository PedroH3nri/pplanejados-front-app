import { describe, expect, it } from 'vitest'
import { compraPor, linhasFiscais, ncmFormatado, opcoesIcms, quantidade } from './unidades'

describe('unidades do inventário', () => {
  it('escreve a quantidade com a unidade curta', () => {
    expect(quantidade('7.00', 'ch')).toBe('7 ch')
    expect(quantidade('1.5', 'm2')).toBe('1,5 m²')
    expect(quantidade(null, 'm')).toBe('0 m')
  })

  it('formata o NCM e mostra traço sem NCM', () => {
    expect(ncmFormatado('44111400')).toBe('4411.14.00')
    expect(ncmFormatado(null)).toBe('–')
  })

  it('chapa compra pelo tamanho; o resto pelo "compra por" ou pela unidade', () => {
    expect(compraPor({ unidade: 'ch', chapa_largura: 2750, chapa_altura: 1840 })).toBe('2750 × 1840 mm')
    expect(compraPor({ unidade: 'm', compra_por: 'rolo de 50 m' })).toBe('rolo de 50 m')
    expect(compraPor({ unidade: 'un' })).toBe('Unidade')
  })

  it('ICMS usa CSOSN no Simples e CST fora dele', () => {
    expect(opcoesIcms(true)[0].rotulo).toMatch(/^CSOSN/)
    expect(opcoesIcms(false)[0].rotulo).toMatch(/^CST/)
  })

  it('marca o campo fiscal próprio e o PIS/COFINS do regime', () => {
    const linhas = linhasFiscais({
      ncm: '44111400', cest: null, origem: '0', unidade_tributavel: 'UN', cfop: '5101',
      icms_cst: '00', icms_aliquota: '19.5', ipi_cst: '53', ipi_aliquota: '0',
      pis_aliquota: '0.65', cofins_aliquota: '3', campos_proprios: ['icms_aliquota'],
    })
    const icms = linhas.find((l) => l.campo === 'icms_cst')
    expect(icms).toMatchObject({ valor: 'CST 00 · 19,5%', proprio: true })
    expect(linhas.find((l) => l.campo === 'ncm').proprio).toBe(false)
    expect(linhas.at(-1)).toMatchObject({ valor: '0,65% e 3%', regime: true })
  })
})
