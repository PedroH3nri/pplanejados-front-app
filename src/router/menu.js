import { RELATORIOS } from '@/modules/relatorios/services/relatorios'

// Itens da barra lateral, na ordem do protótipo aprovado (sidebar agrupada):
// Painel, Clientes, Vendas, Montagens, Fábrica, Inventário, Relatórios, Ajustes.
// Cada tela entra aqui na fase em que é implementada, com a ação que o back exige.
// Grupo sem nenhum filho liberado some. Filho com `secao` abre uma seção no painel (separada por linha).
export const MENU = [
  { chave: 'painel', rotulo: 'Painel', rota: '/painel' },
  { chave: 'clientes', rotulo: 'Clientes', rota: '/clientes', acao: 'ver_clientes' },
  { chave: 'agenda', rotulo: 'Agenda da equipe', curto: 'Agenda', rota: '/agenda', acao: 'ver_agenda' },
  {
    chave: 'vendas',
    rotulo: 'Vendas',
    filhos: [
      { chave: 'negociacoes', rotulo: 'Negociação', rota: '/negociacoes', acao: 'negociar', secao: 'Comercial' },
      { chave: 'orcamentos', rotulo: 'Orçamentos', rota: '/orcamentos', acao: 'ver_orcamentos', secao: 'Comercial' },
      { chave: 'pagamentos', rotulo: 'Pagamentos', rota: '/pagamentos', acao: 'ver_pagamentos', secao: 'Financeiro' },
    ],
  },
  {
    chave: 'montagens',
    rotulo: 'Montagens',
    filhos: [
      { chave: 'obras', rotulo: 'Montagens', rota: '/montagens', acao: 'ver_montagens', secao: 'Obras' },
      { chave: 'avaliacoes', rotulo: 'Avaliações', rota: '/avaliacoes', acao: 'ver_site', secao: 'Pós-venda e site' },
      { chave: 'portfolio', rotulo: 'Portfólio do site', rota: '/portfolio', acao: 'ver_site', secao: 'Pós-venda e site' },
    ],
  },
  {
    chave: 'fabrica',
    rotulo: 'Fábrica',
    filhos: [
      { chave: 'producao', rotulo: 'Produção', rota: '/producao', acao: 'ver_producao', secao: 'Produção' },
      { chave: 'moveis', rotulo: 'Móveis salvos', rota: '/moveis', acao: 'usar_montador', secao: 'Montador' },
      { chave: 'ambientes', rotulo: 'Ambientes salvos', rota: '/ambientes', acao: 'usar_montador', secao: 'Montador' },
      { chave: 'estilos', rotulo: 'Estilos', rota: '/estilos', acao: 'usar_montador', secao: 'Montador' },
      { chave: 'cadastros', rotulo: 'Cadastros do montador', rota: '/cadastros-montador', acao: 'usar_montador', secao: 'Montador' },
    ],
  },
  {
    chave: 'inventario',
    rotulo: 'Inventário',
    filhos: [
      { chave: 'produtos', rotulo: 'Produtos', rota: '/produtos', acao: 'ver_inventario', secao: 'Cadastro' },
      { chave: 'categorias', rotulo: 'Categorias', rota: '/categorias', acao: 'ver_inventario', secao: 'Cadastro' },
      { chave: 'fornecedores', rotulo: 'Fornecedores', rota: '/fornecedores', acao: 'ver_inventario', secao: 'Cadastro' },
      { chave: 'estoque', rotulo: 'Estoque', rota: '/estoque', acao: 'ver_inventario', secao: 'Estoque' },
      { chave: 'sugestoes', rotulo: 'Sugestões de compra', rota: '/compras/sugestoes', acao: 'ver_inventario', secao: 'Compras' },
      { chave: 'compras', rotulo: 'Pedidos de compra', rota: '/compras', acao: 'ver_inventario', secao: 'Compras' },
    ],
  },
  {
    chave: 'relatorios',
    rotulo: 'Relatórios',
    filhos: RELATORIOS.map((r) => ({ chave: `rel-${r.chave}`, rotulo: r.titulo, rota: `/relatorios/${r.chave}`, acoes: r.acoes, secao: r.grupo })),
  },
  { chave: 'ajustes', rotulo: 'Ajustes', rota: '/ajustes', acao: 'editar_formas_pagamento' },
]

// Item com `acao` exige essa ação; com `acoes`, exige todas.
const liberado = (item, acoes) => (!item.acao || acoes.includes(item.acao)) && (item.acoes ?? []).every((a) => acoes.includes(a))

// Menu que o usuário enxerga: filhos filtrados e grupos vazios fora.
export function menuDasAcoes(itens, acoes) {
  return itens
    .filter((item) => liberado(item, acoes))
    .map((item) => (item.filhos ? { ...item, filhos: item.filhos.filter((f) => liberado(f, acoes)) } : item))
    .filter((item) => !item.filhos || item.filhos.length)
}

// Todas as telas do menu, com os filhos dos grupos no lugar do grupo.
export const telasDasAcoes = (itens, acoes) => menuDasAcoes(itens, acoes).flatMap((item) => item.filhos ?? [item])

// Barra do celular: três telas principais por perfil (completa com as próximas do menu) e o resto em "Mais".
const PRINCIPAIS = { marceneiro: ['painel', 'producao', 'obras'] }
const PRINCIPAIS_PADRAO = ['painel', 'clientes', 'agenda']

export function atalhosDoCelular(itens, acoes, perfil) {
  const telas = telasDasAcoes(itens, acoes)
  const preferidas = (PRINCIPAIS[perfil] ?? PRINCIPAIS_PADRAO).map((chave) => telas.find((t) => t.chave === chave)).filter(Boolean)
  return [...preferidas, ...telas.filter((t) => !preferidas.includes(t))].slice(0, 3)
}

// Menu do "Mais": o mesmo menu agrupado, sem os atalhos; grupo que esvazia some.
export function menuDoMais(itens, acoes, atalhos) {
  const fora = new Set(atalhos.map((a) => a.chave))
  return menuDasAcoes(itens, acoes)
    .filter((item) => !fora.has(item.chave))
    .map((item) => (item.filhos ? { ...item, filhos: item.filhos.filter((f) => !fora.has(f.chave)) } : item))
    .filter((item) => !item.filhos || item.filhos.length)
}

// Painel de um grupo com os títulos de seção no lugar: [{ secao, primeira }, filho, ...].
export function itensDoPainel(filhos) {
  const itens = []
  let atual = null
  for (const filho of filhos) {
    if (filho.secao && filho.secao !== atual) {
      itens.push({ secao: filho.secao, primeira: atual === null, chave: `secao-${filho.secao}` })
      atual = filho.secao
    }
    itens.push(filho)
  }
  return itens
}
