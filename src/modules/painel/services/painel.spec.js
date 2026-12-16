import { describe, expect, it } from 'vitest'
import { barrasDeOrigem, barrasDosMeses, conversaoTotal, diaDaAgenda, escala, etapasDoFunil, indicadores, saudacao, semanas, subtitulo, variacao } from './painel'

const comercial = {
  vendas_mes: { valor: 63900, anterior: 57000, quantidade: 3 },
  ticket_medio: { valor: 21300, anterior: 20480, quantidade: 6 },
  conversao: { valor: 0.38, anterior: 0.41, quantidade: 5 },
  em_negociacao: { valor: 134300, anterior: null, quantidade: 7 },
  tempo_de_venda: { valor: 24, anterior: 26, quantidade: 6 },
  margem: { media: 31.2, minima: 25, abaixo: 1 },
  meses: [{ mes: 11, valor: 57000, quantidade: 3 }, { mes: 12, valor: 63900, quantidade: 3 }],
  funil: [
    { etapa: 'possivel_cliente', quantidade: 20 }, { etapa: 'medicao', quantidade: 12 }, { etapa: 'projeto_3d', quantidade: 8 },
    { etapa: 'proposta_enviada', quantidade: 5 }, { etapa: 'ganho', quantidade: 2 },
  ],
  origens: [{ origem: 'indicacao', valor: 40000, percentual: 0.625 }, { origem: 'instagram', valor: 24000, percentual: 0.375 }],
  vendedores: null,
}
const financeiro = {
  recebido_mes: { valor: 41200, anterior: 38000, quantidade: 0 },
  a_receber_30: { valor: 58300, anterior: null, quantidade: 11 },
  atrasado: { valor: 4800, anterior: null, quantidade: 1 },
  semanas: [{ inicio: '2026-12-09', fim: '2026-12-13', valor: 12400 }, { inicio: '2026-12-14', fim: '2026-12-20', valor: 18900 }],
}

describe('painel', () => {
  it('saudação pela hora e subtítulo com o dia', () => {
    expect([saudacao(8), saudacao(14), saudacao(20)]).toEqual(['Bom dia', 'Boa tarde', 'Boa noite'])
    expect(subtitulo('2026-12-04')).toBe('Sexta, 4 de dezembro · números de dezembro até hoje, comparados com os mesmos dias de novembro')
  })

  it('variação em %, pontos percentuais e dias, com a cor pelo que é melhor', () => {
    expect(variacao(63900, 57000)).toEqual({ texto: '+12%', classe: 'sobe' })
    expect(variacao(0.38, 0.41, 'pp')).toEqual({ texto: '−3 p.p.', classe: 'desce' })
    expect(variacao(24, 26, 'dias', false)).toEqual({ texto: '−2 dias', classe: 'sobe' })
    expect(variacao(100, 0)).toBeNull()
    expect(variacao(null, 10)).toBeNull()
  })

  it('oito indicadores para o gerente, sem os de vendas para quem não negocia', () => {
    const todos = indicadores({ hoje: '2026-12-09', comercial, financeiro })
    expect(todos.map((k) => k.chave)).toEqual(['vendas', 'ticket', 'conversao', 'margem', 'negociacao', 'recebido', 'receber', 'tempo'])
    expect(todos[0].rotulo).toBe('Vendas em dezembro')
    expect(todos[3]).toMatchObject({ valor: '31%', sub: 'mínima 25% · 1 venda abaixo', alerta: true })
    expect(todos[6].sub).toMatch(/11 parcelas · R\$\s4\.800 em atraso/)
    const vendedor = indicadores({ hoje: '2026-12-09', comercial: { ...comercial, margem: null }, financeiro })
    expect(vendedor.map((k) => k.chave)).not.toContain('margem')
    expect(indicadores({ hoje: '2026-12-09', comercial: null, financeiro: null })).toEqual([])
  })

  it('barras dos 12 meses com escala redonda e o mês atual parcial', () => {
    expect(escala(81000)).toEqual([100, 75, 50, 25, 0])
    const g = barrasDosMeses(comercial.meses, '2026-12-09')
    expect(g.barras).toHaveLength(12)
    expect(g.marcas[0]).toBe('100 mil')
    expect(g.barras[11]).toMatchObject({ parcial: true, rotulo: '63,9 mil', altura: '63.9%' })
    expect(g.barras[10].rotulo).toBe('')
    expect(g.barras[0].dica).toContain('jan/2026')
  })

  it('funil com quanto avançou de uma etapa para a outra', () => {
    const etapas = etapasDoFunil(comercial.funil)
    expect(etapas[0]).toMatchObject({ nome: 'Possível cliente', quantidade: '20 negociações', largura: '100%', avancou: null })
    expect(etapas[1].avancou).toBe('60% avançaram')
    expect(etapas[4].nome).toBe('Venda fechada')
    expect(conversaoTotal(comercial.funil)).toBe('10%')
    expect(conversaoTotal([{ etapa: 'possivel_cliente', quantidade: 0 }])).toBe('–')
  })

  it('etapa sem negociação fica sem barra', () => {
    const etapas = etapasDoFunil([{ etapa: 'possivel_cliente', quantidade: 5 }, { etapa: 'medicao', quantidade: 0 }])
    expect(etapas[0].largura).toBe('100%')
    expect(etapas[1].largura).toBe('0%')
  })

  it('origens, semanas e o dia da agenda', () => {
    expect(barrasDeOrigem(comercial.origens)[1]).toEqual({ nome: 'Instagram', percentual: '38%', largura: '60%' })
    expect(semanas(financeiro.semanas).map((s) => s.nome)).toEqual(['Esta semana', '14/12 a 20/12'])
    expect([diaDaAgenda('2026-12-09', '2026-12-09'), diaDaAgenda('2026-12-10', '2026-12-09'), diaDaAgenda('2026-12-11', '2026-12-09')]).toEqual(['Hoje', 'Amanhã', 'sex, 11/12'])
  })
})
