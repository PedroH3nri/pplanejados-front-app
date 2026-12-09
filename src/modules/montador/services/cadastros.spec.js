import { describe, expect, it } from 'vitest'
import { idDoNome, lerEspessuras, medidasPuxador, parametrosDaEmpresa, textoEspessuras, tipoPuxador } from './cadastros'
import { custo } from '../nucleo/custo.js'

describe('cadastros do montador', () => {
  it('cria id sem acento e sem repetir', () => {
    expect(idDoNome('Freijó Natural')).toBe('freijo-natural')
    expect(idDoNome('Freijó Natural', ['freijo-natural'])).toBe('freijo-natural-2')
    expect(idDoNome('18 mm Branco')).toBe('mm-branco')
    expect(idDoNome('<>')).toBe('item')
  })

  it('lê e mostra espessuras', () => {
    expect(lerEspessuras('18, 15 15;6 abc 200')).toEqual([6, 15, 18])
    expect(textoEspessuras([15, 18])).toBe('15, 18 mm')
    expect(textoEspessuras([])).toBe('—')
  })

  it('descreve o puxador como no protótipo', () => {
    const alca = { forma: 'sobreposto', contorno: 'barra', furos: 128, Pj: 30, C: 150, H: 12, inteiro: false }
    expect(tipoPuxador(alca)).toBe('Sobreposto · barra')
    expect(medidasPuxador(alca)).toBe('128 entre furos, projeção 30')
    const rasgo = { forma: 'recorte', contorno: 'retangulo', H: 20, prof: 10, recuo: 70, inteiro: true }
    expect(tipoPuxador(rasgo)).toBe('Recorte na frente · borda inteira')
    expect(medidasPuxador(rasgo)).toBe('20 mm, 10 de fundo, a 70 da borda')
    expect(medidasPuxador({ forma: 'sobreposto', contorno: 'redondo', C: 28 })).toBe('ø 28 mm')
  })

  it('valores da empresa ignoram campos que faltam (sem NaN no preço)', () => {
    expect(parametrosDaEmpresa({ hora_marcenaria: 65, frete: '120', margem_padrao: null })).toEqual({ valorHora: 65, frete: 120 })
    expect(parametrosDaEmpresa([])).toEqual({})
    const r = custo({ elementos: [] }, [], [], { valorHora: undefined, margem: null })
    expect(Number.isFinite(r.preco.preco)).toBe(true)
  })
})
