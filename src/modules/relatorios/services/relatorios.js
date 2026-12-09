// Relatórios: lista do menu (com as ações que cada um exige), chamada à API, escalas dos gráficos e o CSV.
import { api } from '@/services/api'

const COMERCIAL = ['ver_relatorios', 'negociar', 'ver_todas_carteiras']

export const RELATORIOS = [
  { chave: 'vendas', titulo: 'Vendas', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'funil', titulo: 'Funil', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'conversao', titulo: 'Conversão de orçamentos', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'vendedores', titulo: 'Vendedores', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'origem', titulo: 'Origem dos clientes', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'previsao', titulo: 'Previsão de fechamento', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'perdas', titulo: 'Perdas', grupo: 'Comercial', acoes: COMERCIAL },
  { chave: 'mapa', titulo: 'Mapa de montagens', grupo: 'Montagens', acoes: [...COMERCIAL, 'ver_montagens'] },
  { chave: 'obras', titulo: 'Prazos e notas', grupo: 'Montagens', acoes: ['ver_relatorios', 'ver_montagens'] },
  { chave: 'marcenaria', titulo: 'Marcenaria', grupo: 'Produção', acoes: ['ver_relatorios', 'editar_producao'] },
  { chave: 'aproveitamento', titulo: 'Aproveitamento', grupo: 'Produção', acoes: ['ver_relatorios', 'editar_producao'] },
  { chave: 'estoque', titulo: 'Estoque e giro', grupo: 'Inventário e margem', acoes: ['ver_relatorios', 'editar_inventario'] },
  { chave: 'compras', titulo: 'Compras e fornecedores', grupo: 'Inventário e margem', acoes: ['ver_relatorios', 'editar_inventario'] },
  { chave: 'margem', titulo: 'Margem e descontos', grupo: 'Inventário e margem', acoes: [...COMERCIAL, 'ver_custos'] },
]

export const PERIODOS = [
  { valor: '30', rotulo: '30 dias' },
  { valor: '90', rotulo: '90 dias' },
  { valor: 'ano', rotulo: 'No ano' },
]

export const carregarRelatorio = (chave, periodo, vendedorId) =>
  api.get(`/relatorios/${chave}`, { periodo, ...(vendedorId ? { vendedor_id: vendedorId } : {}) })

/** Relatórios que as ações do usuário liberam. */
export const liberados = (acoes) => RELATORIOS.filter((r) => r.acoes.every((a) => acoes.includes(a)))

/** Largura (%) de cada barra deitada: pelo máximo do bloco ou pela maior barra. */
export function larguras(bloco) {
  const maior = bloco.maximo ?? Math.max(0, ...bloco.linhas.map((l) => l.valor))
  return bloco.linhas.map((l) => ({ ...l, largura: maior > 0 ? Math.max(0, Math.min(100, (l.valor / maior) * 100)) : 0 }))
}

/** Altura (%) de cada coluna, com um mínimo visível quando há valor. */
export function alturas(bloco) {
  const maior = Math.max(0, ...bloco.linhas.map((l) => l.valor))
  return bloco.linhas.map((l) => ({ ...l, altura: maior > 0 && l.valor > 0 ? Math.max(3, (l.valor / maior) * 100) : 0 }))
}

// Célula que o Excel leria como fórmula (=, +, -, @) ganha um apóstrofo na frente.
const seguro = (texto) => {
  const t = String(texto ?? '')
  const celula = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t
  return /[;"\n]/.test(celula) ? `"${celula.replaceAll('"', '""')}"` : celula
}
const linha = (...celulas) => celulas.map(seguro).join(';')

/** CSV do relatório (separado por ; e com BOM, para abrir direto no Excel em português). */
export function csv(rel) {
  const partes = [linha(rel.titulo, rel.periodo), '']
  if (rel.indicadores.length) {
    partes.push(linha('Resumo', 'Valor', 'Detalhe'), ...rel.indicadores.map((i) => linha(i.rotulo, i.valor, i.detalhe)), '')
  }
  for (const b of rel.blocos) {
    partes.push(linha(b.titulo, b.dica))
    if (b.tipo === 'tabela') partes.push(linha(...b.cabecalho), ...b.celulas.map((c) => linha(...c)))
    else partes.push(...b.linhas.map((l) => linha(l.rotulo, l.texto)))
    partes.push('')
  }
  if (rel.nota) partes.push(linha(rel.nota))
  return `﻿${partes.join('\r\n')}`
}

/** Nome do arquivo: relatorio-vendas-2026-12-09.csv. */
export const nomeDoArquivo = (chave, hoje) => `relatorio-${chave}-${hoje}.csv`
