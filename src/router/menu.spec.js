import { describe, expect, it } from 'vitest'
import { itensDoPainel, menuDasAcoes, telasDasAcoes } from './menu'

const ITENS = [
  { chave: 'painel', rotulo: 'Painel', rota: '/painel' },
  {
    chave: 'vendas',
    rotulo: 'Vendas',
    filhos: [
      { chave: 'clientes', rotulo: 'Clientes', rota: '/clientes', acao: 'ver_clientes' },
      { chave: 'pagamentos', rotulo: 'Pagamentos', rota: '/pagamentos', acao: 'ver_pagamentos' },
    ],
  },
  { chave: 'fabrica', rotulo: 'Fábrica', filhos: [{ chave: 'producao', rota: '/producao', acao: 'ver_producao' }] },
]

describe('menu', () => {
  it('filtra filhos pela ação e some com grupo vazio', () => {
    const menu = menuDasAcoes(ITENS, ['ver_clientes'])
    expect(menu.map((i) => i.chave)).toEqual(['painel', 'vendas'])
    expect(menu[1].filhos.map((f) => f.chave)).toEqual(['clientes'])
  })

  it('item com várias ações exige todas', () => {
    const itens = [{ chave: 'rel', filhos: [{ chave: 'margem', acoes: ['ver_relatorios', 'ver_custos'] }] }]
    expect(menuDasAcoes(itens, ['ver_relatorios'])).toEqual([])
    expect(menuDasAcoes(itens, ['ver_relatorios', 'ver_custos'])[0].filhos).toHaveLength(1)
  })

  it('lista as telas com os filhos no lugar do grupo', () => {
    expect(telasDasAcoes(ITENS, ['ver_producao']).map((t) => t.rota)).toEqual(['/painel', '/producao'])
  })

  it('abre uma seção a cada troca e só a primeira fica sem linha', () => {
    const itens = itensDoPainel([
      { chave: 'negociacoes', secao: 'Comercial' },
      { chave: 'orcamentos', secao: 'Comercial' },
      { chave: 'pagamentos', secao: 'Financeiro' },
    ])
    const rotulo = (i) => (i.chave.startsWith('secao-') ? `${i.secao}:${i.primeira}` : i.chave)
    expect(itens.map(rotulo)).toEqual([
      'Comercial:true',
      'negociacoes',
      'orcamentos',
      'Financeiro:false',
      'pagamentos',
    ])
  })
})
