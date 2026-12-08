import { calcular } from '../nucleo/custo.js'
import { CODIGO_ORCAMENTO, linhasMudadas, materiais, medidasTotais } from '../nucleo/orcamento.js'

// Orçamento e biblioteca do montador. Enquanto as rotas /api/montador/ não existem (dependem da
// autenticação), guarda no navegador com o mesmo contrato do back (services/orcamento.py e
// services/biblioteca.py). Trocar por chamadas à API não muda quem usa estas funções.

const CHAVE_RETRATOS = 'pplanejados-montador-retratos-v1'
const CHAVE_MOVEIS = 'pplanejados-montador-moveis-v1'
const CHAVE_FOTOS = 'pplanejados-montador-fotos-obra-v1'
const LEGENDA = /^[^<>\u0000-\u001f]{0,120}$/
const FOTO = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/
const NOME = /^[^<>\u0000-\u001f]{1,80}$/

/** Lê uma lista guardada (vazia se não houver ou estiver corrompida). */
function ler(chave) {
  try {
    const v = JSON.parse(localStorage.getItem(chave) || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** Grava a lista; sem espaço no navegador, avisa em vez de perder em silêncio. */
function gravar(chave, lista) {
  try {
    localStorage.setItem(chave, JSON.stringify(lista))
  } catch {
    throw new Error('Sem espaço para guardar no navegador. Apague versões antigas ou salve com o sistema conectado.')
  }
}

/** Confere o pedido como o back confere (código, nome, quantidade, foto). */
function validar({ orcamento, nome, quantidade, foto }) {
  if (!CODIGO_ORCAMENTO.test(orcamento || '')) throw new Error('Código do orçamento no formato ORC-2026-061.')
  if (!NOME.test(nome || '')) throw new Error('Dê um nome ao item (até 80 letras, sem < ou >).')
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 50) throw new Error('Quantidade de 1 a 50.')
  if (foto && (!FOTO.test(foto) || foto.length > 2_000_000)) throw new Error('Foto inválida ou grande demais.')
}

/** Retrato guardado no formato de saída do back (com totais pela quantidade). */
function saida(r) {
  const { calculo, pedido, ...resto } = r
  const p = calculo.preco
  return {
    ...resto,
    preco_unitario: r.preco_unitario,
    preco_total: Math.round(r.preco_unitario * r.quantidade * 100) / 100,
    custo_total: Math.round(r.custo_unitario * r.quantidade * 100) / 100,
    abaixo_minima: p.abaixo_minima,
    materiais: materiais(calculo, r.quantidade),
  }
}

const r2 = (v) => Math.round(v * 100) / 100

/** Congela o móvel no orçamento: item novo ou a versão seguinte do item (as antigas não mudam). */
export function salvarNoOrcamento({ orcamento, item = null, nome, ambiente = 'Cozinha', quantidade = 1, foto = null, projeto, estoque, usarEstoque, parametros }, autor = 'eu') {
  validar({ orcamento, nome, quantidade, foto })
  const lista = ler(CHAVE_RETRATOS)
  const doOrc = lista.filter((r) => r.orcamento === orcamento)
  const it = item || doOrc.reduce((m, r) => Math.max(m, r.item), 0) + 1
  const versao = doOrc.filter((r) => r.item === it).reduce((m, r) => Math.max(m, r.versao), 0) + 1
  const pedido = JSON.parse(JSON.stringify({ projeto, estoque, usarEstoque, parametros }))
  const calculo = calcular(pedido.projeto, { estoque: pedido.estoque, usarEstoque: pedido.usarEstoque, parametros: pedido.parametros })
  const r = {
    id: lista.reduce((m, x) => Math.max(m, x.id), 0) + 1,
    orcamento, item: it, versao, nome, ambiente, quantidade,
    medidas: medidasTotais(projeto),
    pedido, calculo,
    preco_unitario: r2(calculo.preco.preco), custo_unitario: r2(calculo.preco.custo), margem_final: r2(calculo.preco.margem_final),
    foto, autor, criado_em: new Date().toISOString(),
  }
  gravar(CHAVE_RETRATOS, [...lista, r])
  return saida(r)
}

/** Versões de um item do orçamento, da primeira à última. */
export function versoes(orcamento, item) {
  return ler(CHAVE_RETRATOS).filter((r) => r.orcamento === orcamento && r.item === item).sort((a, b) => a.versao - b.versao).map(saida)
}

/** Recalcula com os preços de hoje e devolve a diferença; o retrato não muda. */
export function recalcular(id) {
  const r = ler(CHAVE_RETRATOS).find((x) => x.id === id)
  if (!r) throw new Error('Versão não encontrada.')
  const p = r.pedido
  const agora = calcular(p.projeto, { estoque: p.estoque, usarEstoque: p.usarEstoque, parametros: p.parametros })
  const congelado = r.preco_unitario * r.quantidade, atual = r2(agora.preco.preco) * r.quantidade
  return { retrato: r.id, versao: r.versao, preco_congelado: congelado, preco_atual: atual, diferenca: r2(atual - congelado), linhas: linhasMudadas(r.calculo, agora) }
}

/** Projeto congelado de uma versão (para abrir de novo no montador). */
export function projetoDaVersao(id) {
  const r = ler(CHAVE_RETRATOS).find((x) => x.id === id)
  return r ? JSON.parse(JSON.stringify(r.pedido.projeto)) : null
}

/** Guarda o móvel na biblioteca (cópia; editar depois não muda o salvo). */
export function salvarMovel({ nome, projeto, orcamento = null }, autor = 'eu') {
  if (!NOME.test(nome || '')) throw new Error('Dê um nome ao móvel (até 80 letras, sem < ou >).')
  if (orcamento && !CODIGO_ORCAMENTO.test(orcamento)) throw new Error('Código do orçamento no formato ORC-2026-061.')
  const lista = ler(CHAVE_MOVEIS)
  const m = { id: lista.reduce((n, x) => Math.max(n, x.id), 0) + 1, nome, orcamento, dados: JSON.parse(JSON.stringify(projeto)), elementos: projeto.elementos.length, autor, criado_em: new Date().toISOString() }
  gravar(CHAVE_MOVEIS, [...lista, m])
  const { dados, ...resto } = m
  return resto
}

/** Móveis salvos, mais novos primeiro; a busca olha o nome e o orçamento. */
export function listarMoveis(busca = '') {
  const termo = busca.trim().toLowerCase().slice(0, 80)
  return ler(CHAVE_MOVEIS).filter((m) => !termo || `${m.nome} ${m.orcamento || ''}`.toLowerCase().includes(termo)).sort((a, b) => b.id - a.id).map(({ dados, ...resto }) => resto)
}

/** Projeto do móvel salvo. */
export function abrirMovel(id) {
  const m = ler(CHAVE_MOVEIS).find((x) => x.id === id)
  return m ? JSON.parse(JSON.stringify(m.dados)) : null
}

/** Guarda a foto da obra no item do orçamento (foto da câmera, sem edição por IA). */
export function salvarFotoObra({ orcamento, item, foto, legenda = '' }, autor = 'eu') {
  if (!CODIGO_ORCAMENTO.test(orcamento || '') || !Number.isInteger(item) || item < 1) throw new Error('Salve o móvel num orçamento antes da foto da obra.')
  if (!foto || !FOTO.test(foto) || foto.length > 2_000_000) throw new Error('Foto inválida ou grande demais.')
  if (!LEGENDA.test(legenda)) throw new Error('Legenda até 120 letras, sem < ou >.')
  if (!ler(CHAVE_RETRATOS).some((r) => r.orcamento === orcamento && r.item === item)) throw new Error(`Item ${item} do ${orcamento} não encontrado.`)
  const lista = ler(CHAVE_FOTOS)
  const f = { id: lista.reduce((n, x) => Math.max(n, x.id), 0) + 1, orcamento, item, legenda, foto, autor, criado_em: new Date().toISOString() }
  gravar(CHAVE_FOTOS, [...lista, f])
  return f
}

/** Fotos da obra do item, da mais antiga à mais nova. */
export function fotosObra(orcamento, item) {
  return ler(CHAVE_FOTOS).filter((f) => f.orcamento === orcamento && f.item === item).sort((a, b) => a.id - b.id)
}
