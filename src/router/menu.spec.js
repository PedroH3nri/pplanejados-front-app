import { describe, expect, it } from 'vitest'
import { menuDasAcoes, telasDasAcoes } from './menu'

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

  it('lista as telas com os filhos no lugar do grupo', () => {
    expect(telasDasAcoes(ITENS, ['ver_producao']).map((t) => t.rota)).toEqual(['/painel', '/producao'])
  })
})
