import { describe, expect, it } from 'vitest'
import { alturas, csv, larguras, liberados, nomeDoArquivo } from './relatorios'

describe('relatorios', () => {
  it('libera só os relatórios com todas as ações', () => {
    const gerente = ['ver_relatorios', 'negociar', 'ver_todas_carteiras', 'ver_custos']
    expect(liberados(gerente).map((r) => r.chave)).toContain('margem')
    expect(liberados(gerente.slice(0, 3)).map((r) => r.chave)).not.toContain('margem')
    expect(liberados(['ver_relatorios'])).toEqual([])
    const marceneiro = ['ver_relatorios', 'ver_montagens', 'editar_producao', 'editar_inventario', 'ver_custos']
    expect(liberados(marceneiro).map((r) => r.chave)).toEqual(['obras', 'marcenaria', 'aproveitamento', 'estoque', 'compras'])
  })

  it('barras pelo máximo do bloco ou pela maior; colunas com mínimo visível', () => {
    const b = { linhas: [{ valor: 50 }, { valor: 25 }], maximo: null }
    expect(larguras(b).map((l) => l.largura)).toEqual([100, 50])
    expect(larguras({ ...b, maximo: 100 }).map((l) => l.largura)).toEqual([50, 25])
    expect(alturas({ linhas: [{ valor: 1000 }, { valor: 1 }, { valor: 0 }] }).map((l) => l.altura)).toEqual([100, 3, 0])
    expect(larguras({ linhas: [{ valor: 0 }] })[0].largura).toBe(0)
  })

  it('CSV com ; e BOM, sem deixar o Excel rodar fórmula', () => {
    const rel = {
      titulo: 'Vendas', periodo: 'últimos 30 dias', nota: 'Obs.',
      indicadores: [{ rotulo: 'Fechado', valor: 'R$ 1.000', detalhe: '+5% sobre o anterior' }],
      blocos: [
        { tipo: 'tabela', titulo: 'Vendas do período', dica: '', cabecalho: ['Venda', 'Cliente'], celulas: [['VEN-1', '=HYPERLINK("x")'], ['VEN-2', 'Ana; Beto']] },
        { tipo: 'barras', titulo: 'Por vendedor', dica: '', linhas: [{ rotulo: 'Marcos', texto: 'R$ 1 mil' }] },
      ],
    }
    const texto = csv(rel)
    expect(texto.startsWith('﻿Vendas;últimos 30 dias')).toBe(true)
    expect(texto).toContain(`VEN-1;"'=HYPERLINK(""x"")"`)
    expect(texto).toContain('VEN-2;"Ana; Beto"')
    expect(texto).toContain("Fechado;R$ 1.000;'+5% sobre o anterior")
    expect(texto).toContain('Marcos;R$ 1 mil')
    expect(nomeDoArquivo('vendas', '2026-12-09')).toBe('relatorio-vendas-2026-12-09.csv')
  })
})
