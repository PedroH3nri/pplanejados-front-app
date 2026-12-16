// Painel (protótipo aprovado): textos e números prontos para a tela, a partir de GET /painel.
import { ORIGEM } from '@/modules/clientes/services/rotulos'
import { moeda } from '@/services/formatos'
import { api } from '@/services/api'

export const carregarPainel = () => api.get('/painel')

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const FUNIL = { possivel_cliente: 'Possível cliente', medicao: 'Medição', projeto_3d: 'Projeto 3D', proposta_enviada: 'Proposta enviada', ganho: 'Venda fechada' }

const data = (iso) => new Date(`${iso}T12:00:00Z`)
const porcento = (v) => `${Math.round(v * 100)}%`
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

export function saudacao(hora) {
  if (hora < 12) return 'Bom dia'
  return hora < 18 ? 'Boa tarde' : 'Boa noite'
}

// "Sexta, 4 de dezembro · números de dezembro até hoje, comparados com novembro"
export function subtitulo(hoje) {
  const d = data(hoje)
  const mes = d.getUTCMonth()
  const anterior = MESES_LONGOS[(mes + 11) % 12]
  return `${DIAS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES_LONGOS[mes]} · números de ${MESES_LONGOS[mes]} até hoje, comparados com os mesmos dias de ${anterior}`
}

export const nomeDoMes = (hoje) => MESES_LONGOS[data(hoje).getUTCMonth()]

// Variação contra o período anterior: percentual (valores), pontos percentuais (taxas) ou dias.
export function variacao(atual, anterior, tipo = 'pct', melhorSubindo = true) {
  if (atual == null || anterior == null) return null
  let diferenca
  let texto
  if (tipo === 'pct') {
    if (!anterior) return null
    diferenca = (atual - anterior) / anterior
    texto = `${Math.round(Math.abs(diferenca) * 100)}%`
  } else if (tipo === 'pp') {
    diferenca = atual - anterior
    texto = `${Math.round(Math.abs(diferenca) * 100)} p.p.`
  } else {
    diferenca = Math.round(atual - anterior)
    texto = plural(Math.abs(diferenca), 'dia', 'dias')
  }
  if (Math.round(diferenca * 100) === 0) return { texto: 'igual', classe: '' }
  const subiu = diferenca > 0
  return { texto: `${subiu ? '+' : '−'}${texto}`, classe: subiu === melhorSubindo ? 'sobe' : 'desce' }
}

// Os 8 indicadores do topo, na ordem do protótipo; cada um some se o bloco não veio.
export function indicadores(p) {
  const c = p.comercial
  const f = p.financeiro
  const mes = nomeDoMes(p.hoje)
  const lista = []
  if (c) {
    lista.push(
      { chave: 'vendas', rotulo: `Vendas em ${mes}`, valor: moeda(c.vendas_mes.valor), delta: variacao(c.vendas_mes.valor, c.vendas_mes.anterior), sub: plural(c.vendas_mes.quantidade, 'venda', 'vendas'), destino: '/pagamentos' },
      { chave: 'ticket', rotulo: 'Ticket médio', valor: c.ticket_medio.valor == null ? '–' : moeda(c.ticket_medio.valor), delta: variacao(c.ticket_medio.valor, c.ticket_medio.anterior), sub: 'por venda, 90 dias', destino: '/pagamentos' },
      { chave: 'conversao', rotulo: 'Conversão', valor: c.conversao.valor == null ? '–' : porcento(c.conversao.valor), delta: variacao(c.conversao.valor, c.conversao.anterior, 'pp'), sub: 'propostas que viram venda, 90 dias', destino: '/negociacoes' },
    )
    if (c.margem) {
      const abaixo = c.margem.abaixo ? ` · ${plural(c.margem.abaixo, 'venda abaixo', 'vendas abaixo')}` : ''
      lista.push({ chave: 'margem', rotulo: 'Margem média', valor: c.margem.media == null ? '–' : `${Math.round(c.margem.media)}%`, delta: null, sub: `mínima ${Math.round(c.margem.minima)}%${abaixo}`, destino: '/orcamentos', alerta: c.margem.abaixo > 0 })
    }
    lista.push({ chave: 'negociacao', rotulo: 'Em negociação', valor: moeda(c.em_negociacao.valor), delta: null, sub: `${plural(c.em_negociacao.quantidade, 'negociação', 'negociações')} em andamento`, destino: '/negociacoes' })
  }
  if (f) {
    lista.push(
      { chave: 'recebido', rotulo: `Recebido em ${mes}`, valor: moeda(f.recebido_mes.valor), delta: variacao(f.recebido_mes.valor, f.recebido_mes.anterior), sub: 'até hoje', destino: '/pagamentos' },
      { chave: 'receber', rotulo: 'A receber em 30 dias', valor: moeda(f.a_receber_30.valor), delta: null, sub: plural(f.a_receber_30.quantidade, 'parcela', 'parcelas') + (f.atrasado.quantidade ? ` · ${moeda(f.atrasado.valor)} em atraso` : ''), destino: '/pagamentos', alerta: f.atrasado.quantidade > 0 },
    )
  }
  if (c) {
    const t = c.tempo_de_venda
    lista.push({ chave: 'tempo', rotulo: 'Tempo médio de venda', valor: t.valor == null ? '–' : plural(Math.round(t.valor), 'dia', 'dias'), delta: variacao(t.valor, t.anterior, 'dias', false), sub: 'do primeiro contato ao fechamento', destino: '/negociacoes' })
  }
  return lista
}

// Escala do gráfico em mil reais: topo redondo acima do maior mês.
export function escala(maximo) {
  const passos = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000]
  const mil = maximo / 1000
  const topo = passos.find((p) => p >= mil) ?? Math.ceil(mil / 1000) * 1000
  return [4, 3, 2, 1, 0].map((i) => (topo * i) / 4)
}

const mil = (v) => `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`

// Barras de vendas por mês: o mês atual vem mais claro porque ainda não terminou.
export function barrasDosMeses(meses, hoje) {
  const atual = data(hoje).getUTCMonth() + 1
  const ano = data(hoje).getUTCFullYear()
  const maior = Math.max(0, ...meses.map((m) => m.valor))
  const marcas = escala(maior || 1000)
  const topo = marcas[0] * 1000
  const total = meses.reduce((s, m) => s + m.valor, 0)
  return {
    marcas: marcas.map((m) => (m ? `${m.toLocaleString('pt-BR')} mil` : '0')),
    total: moeda(total),
    media: moeda(meses.length ? total / meses.length : 0),
    ano,
    barras: Array.from({ length: 12 }, (_, i) => {
      const m = meses.find((x) => x.mes === i + 1) ?? { mes: i + 1, valor: 0, quantidade: 0 }
      const futuro = i + 1 > atual
      return {
        mes: MESES[i],
        altura: `${(m.valor / topo) * 100}%`,
        parcial: i + 1 === atual,
        rotulo: m.valor && (m.valor === maior || i + 1 === atual) ? mil(m.valor) : '',
        dica: futuro ? `${MESES[i]}/${ano}: ainda não chegou` : `${MESES[i]}/${ano}: ${moeda(m.valor)} em ${plural(m.quantidade, 'venda', 'vendas')}${i + 1 === atual ? ' (mês em andamento)' : ''}`,
      }
    }),
  }
}

// Funil: quantas chegaram em cada etapa e quantas avançaram da anterior.
export function etapasDoFunil(funil) {
  const primeira = funil[0]?.quantidade || 0
  return funil.map((e, i) => {
    const antes = i ? funil[i - 1].quantidade : null
    return {
      nome: FUNIL[e.etapa] ?? e.etapa,
      quantidade: plural(e.quantidade, 'negociação', 'negociações'),
      largura: `${primeira && e.quantidade ? Math.max(3, (e.quantidade / primeira) * 100) : 0}%`,
      avancou: i && antes ? `${Math.round((e.quantidade / antes) * 100)}% avançaram` : i ? '–' : null,
    }
  })
}

export function conversaoTotal(funil) {
  const primeira = funil[0]?.quantidade || 0
  return primeira ? porcento(funil[funil.length - 1].quantidade / primeira) : '–'
}

export function barrasDeOrigem(origens) {
  const maior = origens[0]?.percentual || 1
  return origens.map((o) => ({ nome: ORIGEM[o.origem] ?? o.origem, percentual: porcento(o.percentual), largura: `${(o.percentual / maior) * 100}%` }))
}

export function semanas(lista) {
  const maior = Math.max(0, ...lista.map((s) => s.valor)) || 1
  return lista.map((s, i) => ({
    nome: i === 0 ? 'Esta semana' : `${diaMesCurto(s.inicio)} a ${diaMesCurto(s.fim)}`,
    valor: moeda(s.valor),
    largura: `${(s.valor / maior) * 100}%`,
  }))
}

const diaMesCurto = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

// Quando, na agenda: "Hoje", "Amanhã" ou "qui, 10/12".
export function diaDaAgenda(iso, hoje) {
  const dias = Math.round((data(iso) - data(hoje)) / 86400000)
  if (dias === 0) return 'Hoje'
  if (dias === 1) return 'Amanhã'
  return `${DIAS_CURTOS[data(iso).getUTCDay()]}, ${diaMesCurto(iso)}`
}

export const TAG_ALERTA = {
  atraso: { rotulo: 'Atraso', classe: 'tag er' },
  parada: { rotulo: 'Parada', classe: 'tag wn' },
  estoque: { rotulo: 'Estoque', classe: 'tag wn' },
  montagem: { rotulo: 'Montagem', classe: 'tag wn' },
  avaliacao: { rotulo: 'Avaliação', classe: 'tag ac' },
}

export const TIPO_AGENDA = { montagem: 'Montagem', retorno: 'Retorno' }

export { porcento, plural }
