// "Montar móvel" (tecla A): a partir de uma chapa (ou do nada), monta o móvel inteiro peça por peça,
// nas medidas e com a construção pedidas. Lê o pedido escrito ("balcão 120x82x56 com 2 portas e 3 gavetas")
// e usa o mesmo "Montar no vão" do painel para fundo, divisórias, prateleiras, portas e gavetas.
import { caixaDe, noGiro, proximoId, TIPOS } from './edicao.js'
import { montarVao, vaoDe } from './vaos.js'
import { itemDaColuna, nomeDoItem } from './interno.js'
import { corpoDe } from './geometria.js'
import { emModulosPeloTamanho } from './modulos.js'

/** Copia profunda de dados JSON do projeto. */
const clonar = (o) => JSON.parse(JSON.stringify(o))

/** Tipos de móvel com a construção típica de cada um (o pedido escrito ou o formulário mudam depois). */
export const MODELOS = {
  balcao: { nome: 'Balcão', A: 820, P: 560, L: 800, portas: 2, gavetas: 0, prateleiras: 1, divisorias: 0, base: 'rodape', fundo: true },
  aereo: { nome: 'Aéreo', A: 700, P: 350, L: 800, portas: 2, gavetas: 0, prateleiras: 1, divisorias: 0, base: 'nenhuma', fundo: true, y: 1450 },
  gaveteiro: { nome: 'Gaveteiro', A: 820, P: 560, L: 500, portas: 0, gavetas: 4, prateleiras: 0, divisorias: 0, base: 'rodape', fundo: true },
  roupeiro: { nome: 'Guarda-roupa', A: 2400, P: 600, L: 1600, portas: 'vao', gavetas: 0, prateleiras: 2, divisorias: 1, base: 'rodape', fundo: true },
  estante: { nome: 'Estante', A: 1800, P: 350, L: 900, portas: 0, gavetas: 0, prateleiras: 4, divisorias: 0, base: 'nenhuma', fundo: true },
}
export const BASES = [['rodape', 'Rodapé'], ['pes', 'Pés palito'], ['nenhuma', 'Sem base']]
const ALTURA_BASE = { rodape: 100, pes: 150, nenhuma: 0 }
const RECUO_RODAPE = 50
/** Espessura das portas e frentes de gaveta, que ficam na frente do corpo. */
const FRENTE = 18

/** O pedido tem portas ou gavetas na frente do corpo? */
const temFrente = (p) => p.portas === 'vao' || Number(p.portas) > 0 || Number(p.gavetas) > 0

/** Profundidade do corpo: a pedida é a TOTAL do móvel (corpo, fundo no canal e portas). */
export const profundidadeDoCorpo = (p) => p.Pcorpo ?? p.P - (temFrente(p) ? FRENTE : 0)

const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 }
const CONTAGENS = {
  portas: /(\d+|uma?|dois|duas|tres|quatro|cinco|seis)\s*portas?\b/,
  gavetas: /(\d+|uma?|dois|duas|tres|quatro|cinco|seis)\s*gavetas?\b/,
  prateleiras: /(\d+|uma?|dois|duas|tres|quatro|cinco|seis)\s*prateleiras?\b/,
  divisorias: /(\d+|uma?|dois|duas|tres|quatro|cinco|seis)\s*divis\w*/,
}
const PALAVRAS = [
  ['aereo', /\b(aereo|armario de cima|suspenso)\b/], ['gaveteiro', /\bgaveteiro\b/],
  ['roupeiro', /\b(guarda[- ]?roupas?|roupeiro|closet)\b/], ['estante', /\b(estante|livreiro|nicho)\b/],
  ['balcao', /\b(balcao|pia|gabinete|inferior|armario)\b/],
]

const QTD = '\\b([1-9]|uma?|dois|duas|tres|quatro)'
const CABIDE = 'cabide(?:iro)?s?'
/** Interno escrito no pedido, na ordem de prioridade da leitura (o gaveteiro antes do cabide solto). */
const INTERNOS_DO_TEXTO = [
  ['cabideiro_gaveteiro', new RegExp(`(?:${QTD}\\s+)?(?:${CABIDE}\\s+(?:com\\s+)?gaveteiros?(?:\\s+internos?)?|gaveteiros?\\s+internos?)(?:\\s+(?:com|de)\\s+${QTD}\\s+gavetas?)?`, 'g')],
  ['cabideiro_gaveteiro', new RegExp(`()${QTD}\\s+gavetas?\\s+internas?`, 'g')],
  ['cabideiro_duplo', new RegExp(`(?:${QTD}\\s+)?${CABIDE}\\s+duplos?`, 'g')],
  ['cabideiro_curto', new RegExp(`(?:${QTD}\\s+)?${CABIDE}\\s+curtos?`, 'g')],
  ['cabideiro_longo', new RegExp(`(?:${QTD}\\s+)?${CABIDE}(?:\\s+longos?)?`, 'g')],
  ['sapateira', new RegExp(`(?:${QTD}\\s+)?sapateiras?`, 'g')],
]
const MAX_COLUNAS = 11

/** Número escrito em algarismo ou por extenso. */
const numero = (v) => Number(NUMEROS[v] ?? v)

/**
 * Tira do texto o interno citado (cabideiros, gaveteiro interno, sapateira) e devolve os itens, uma coluna
 * cada, na ordem em que aparecem; o resto do texto volta sem eles para não virar gaveta ou tipo de móvel.
 */
function lerInterno(texto) {
  let t = texto
  const achados = []
  for (const [tipo, re] of INTERNOS_DO_TEXTO) {
    t = t.replace(re, (trecho, ...args) => {
      const i = args[args.length - 2]
      const [qtd, gav] = args.slice(0, -2)
      const item = { tipo }
      if (tipo === 'cabideiro_gaveteiro') item.gavetas = Math.min(4, Math.max(1, gav ? numero(gav) : 3))
      const vezes = Math.min(MAX_COLUNAS, qtd ? numero(qtd) : 1)
      for (let k = 0; k < vezes; k++) achados.push({ i: i + k / 100, item })
      return ' '.repeat(trecho.length)
    })
  }
  const interno = achados.sort((a, b) => a.i - b.i).map((a) => ({ ...a.item })).slice(0, MAX_COLUNAS)
  return { interno, resto: t }
}

/** Tira acentos e deixa minúsculo, para ler o pedido. */
const simples = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Converte um número do pedido para mm: até 10 é metro, até 300 é centímetro, acima já é mm. */
function emMm(v, unidade) {
  const n = Number(String(v).replace(',', '.'))
  if (unidade === 'mm') return Math.round(n)
  if (unidade === 'cm') return Math.round(n * 10)
  if (unidade === 'm') return Math.round(n * 1000)
  return Math.round(n <= 10 ? n * 1000 : n <= 300 ? n * 10 : n)
}

/** Lê o pedido escrito e devolve o que entendeu (só os campos citados) e as frases para mostrar. */
export function interpretar(texto) {
  const { interno, resto: t } = lerInterno(simples(texto || ''))
  const r = {}, entendi = []
  const tipo = PALAVRAS.find(([, re]) => re.test(t))?.[0] || (interno.length ? 'roupeiro' : undefined)
  if (tipo) {
    r.tipo = tipo
    entendi.push(MODELOS[tipo].nome)
  }
  const unidade = /\bmm\b/.test(t) ? 'mm' : /\bcm\b/.test(t) ? 'cm' : null
  const tres = /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?:\s*[x×]\s*(\d+(?:[.,]\d+)?))?/.exec(t)
  if (tres) {
    r.L = emMm(tres[1], unidade)
    r.A = emMm(tres[2], unidade)
    if (tres[3]) r.P = emMm(tres[3], unidade)
  }
  for (const [campo, re] of [['L', /largura\s*(?:de)?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/], ['A', /altura\s*(?:de)?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/], ['P', /profund\w*\s*(?:de)?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/]]) {
    const m = re.exec(t)
    if (m) r[campo] = emMm(m[1], m[2] || unidade)
  }
  if (r.L || r.A || r.P) entendi.push([r.L, r.A, r.P].map((v) => v ?? '?').join(' × ') + ' mm')
  const contar = (campo) => {
    const m = CONTAGENS[campo].exec(t)
    return m ? Number(NUMEROS[m[1]] ?? m[1]) : null
  }
  if (/portas? por vao|uma porta (em )?cada vao/.test(t)) r.portas = 'vao'
  else {
    const n = contar('portas')
    if (n !== null) r.portas = n
    else if (/\bsem portas?\b|\baberto\b/.test(t)) r.portas = 0
  }
  for (const [campo, nome] of [['gavetas', 'gaveta'], ['prateleiras', 'prateleira'], ['divisorias', 'divisória']]) {
    const n = contar(campo)
    if (n !== null) {
      r[campo] = n
      entendi.push(`${n} ${n === 1 ? nome : `${nome}s`}`)
    }
  }
  if (r.portas !== undefined) entendi.splice(tipo ? 1 : 0, 0, r.portas === 'vao' ? 'porta por vão' : r.portas ? `${r.portas} ${r.portas === 1 ? 'porta' : 'portas'}` : 'sem portas')
  if (/sem fundo/.test(t)) {
    r.fundo = false
    entendi.push('sem fundo')
  }
  if (/\bpes?\b|palito/.test(t)) r.base = 'pes'
  else if (/sem rodape|suspens|sem base/.test(t)) r.base = 'nenhuma'
  else if (/rodape/.test(t)) r.base = 'rodape'
  if (r.base) entendi.push(BASES.find(([k]) => k === r.base)[1].toLowerCase())
  if (interno.length) {
    r.interno = interno
    entendi.push(`interno: ${interno.map((it) => nomeDoItem(it).toLowerCase()).join(', ')}`)
  }
  return { pedido: r, entendi }
}

/** Pedido completo: modelo do tipo, medidas da chapa (quando houver) e o que foi escrito por cima. */
export function pedidoInicial(chapa, tipo = 'balcao') {
  const m = MODELOS[tipo] || MODELOS.balcao
  const p = { tipo, ...m }
  delete p.nome
  if (chapa?.tipo === 'painel') {
    const c = caixaDe(chapa)
    const total = Math.round(c.z1 - c.z0) + (temFrente(p) ? FRENTE : 0)
    if (chapa.orient === 'lateral') Object.assign(p, { A: Math.round(c.y1 - c.y0) + (chapa.y > 0 ? 0 : ALTURA_BASE[p.base]), P: total })
    else if (chapa.orient === 'horizontal') Object.assign(p, { L: Math.round(c.x1 - c.x0), P: total })
    else Object.assign(p, { L: Math.round(c.x1 - c.x0), A: Math.round(c.y1 - c.y0) })
  }
  return p
}

/** Prateleiras só nos vãos sem gavetas (quando o móvel tem portas e gavetas lado a lado). */
function prateleirasNasPortas(projeto, ref, n, ate) {
  const v = vaoDe(projeto.elementos, ref)
  if (!v || !n) return projeto
  const novo = clonar(projeto)
  let prox = Number(proximoId(novo).slice(1))
  for (const [a, b] of v.vaos.slice(0, ate)) {
    const sp = (v.V.y1 - v.V.y0 - n * v.e) / (n + 1)
    for (let j = 0; j < n; j++) novo.elementos.push({ ...TIPOS.painel.novo, tipo: 'painel', papel: 'prateleira', orient: 'horizontal', mat: ref.mat || 'mdf', raio: 0, movel: ref.movel, rot: 0, ...(ref.bloco ? { bloco: ref.bloco } : {}), id: `e${prox++}`, e: v.e, x: Math.round(a + 1), L: Math.round(b - a - 2), y: Math.round(v.V.y0 + sp * (j + 1) + v.e * j), z: Math.round(v.V.z0), P: Math.round(v.V.z1 - v.V.z0 - 20) })
  }
  return novo
}

/**
 * Monta o móvel: a chapa escolhida vira a lateral esquerda (ou o móvel nasce à direita do que existe),
 * depois laterais, base e tampo, e o "Montar no vão" põe fundo, divisórias, prateleiras, portas e gavetas.
 * Devolve { projeto, ids, msg } ou { erro }.
 */
export function montarMovel(projeto, chapaId, pedido) {
  const { L, A } = pedido
  const P = profundidadeDoCorpo(pedido)
  const e = 18
  const hBase = pedido.hBase ?? ALTURA_BASE[pedido.base] ?? 0
  const Ac = A - hBase
  if (L < 2 * e + 50 || Ac < 2 * e + 50 || P < 60) return { erro: 'Medidas pequenas demais para montar o móvel.' }
  if (pedido.interno?.length) return montarComInterno(projeto, chapaId, pedido, hBase)
  let novo = clonar(projeto)
  const chapa = novo.elementos.find((o) => o.id === chapaId && o.tipo === 'painel')
  const c0 = chapa ? caixaDe(chapa) : null
  const x0 = c0 ? Math.round(c0.x0) : novo.elementos.reduce((m, o) => Math.max(m, caixaDe(o).x1), 0)
  const y0 = c0 ? Math.max(0, Math.round(c0.y0) - (chapa.orient === 'lateral' ? hBase : 0)) : pedido.y || 0
  const z0 = c0 ? Math.round(c0.z0) : 0
  const yb = y0 + hBase
  // Com rodapé as laterais descem até o chão, como na caixa inteira; o rodapé fica recuado entre elas.
  const yl = pedido.base === 'rodape' ? y0 : yb, Al = pedido.base === 'rodape' ? A : Ac
  const movel = chapa?.movel || 'm1'
  const antes = new Set(projeto.elementos.map((o) => o.id))
  let prox = Number(proximoId(novo).slice(1))
  // Bloco: as chapas deste móvel formam um conjunto só delas no "Montar no vão", mesmo encostadas em outras.
  const bloco = `b${chapa?.id || `e${prox}`}`
  const pc = (o) => ({ ...TIPOS.painel.novo, tipo: 'painel', mat: chapa?.mat || 'mdf', raio: 0, rot: 0, movel, e, bloco, ...o, id: o.id || `e${prox++}` })
  const esq = pc({ id: chapa?.id, papel: 'lateral', orient: 'lateral', x: x0, y: yl, z: z0, A: Al, P, e: chapa?.e || e })
  if (chapa) novo.elementos = novo.elementos.filter((o) => o.id !== chapa.id)
  novo.elementos.push(
    esq,
    pc({ papel: 'lateral', orient: 'lateral', x: x0 + L - e, y: yl, z: z0, A: Al, P }),
    pc({ papel: 'base', orient: 'horizontal', x: x0 + e, y: yb, z: z0, L: L - 2 * e, P }),
    pc({ papel: 'tampo', orient: 'horizontal', x: x0 + e, y: yb + Ac - e, z: z0, L: L - 2 * e, P }),
  )
  // O vão é montado só com as peças novas (chapas vizinhas não entram no conjunto);
  // o marcador guarda o maior id para não repetir ids do projeto.
  const fora = novo.elementos.filter((o) => antes.has(o.id) && o.id !== chapa?.id)
  const marcador = { id: proximoId({ elementos: fora.concat(novo.elementos) }), tipo: 'marcador' }
  novo = { ...novo, elementos: [marcador, ...novo.elementos.filter((o) => !fora.includes(o))] }
  const passo = (oque, n, cel) => {
    const r = montarVao(novo, novo.elementos.find((o) => o.id === esq.id), oque, n, cel)
    if (!r.erro) novo = r.projeto
  }
  const { gavetas = 0, prateleiras = 0, fundo = true } = pedido
  let { portas = 0, divisorias = 0 } = pedido
  const ambos = gavetas > 0 && portas
  if (ambos && !divisorias) divisorias = 1
  if (fundo) passo('fundo', 1)
  if (divisorias) passo('div', divisorias)
  if (prateleiras && !gavetas) passo('prat', prateleiras)
  const v = vaoDe(novo.elementos, esq)
  if (v && gavetas && !portas) passo('regiao', { modo: 'gav', G: gavetas }, v.celulas.map((_, i) => i))
  else if (v && ambos) {
    const ultima = Math.max(...v.celulas.map((r) => r.coluna))
    passo('regiao', { modo: 'gav', G: gavetas }, v.celulas.findIndex((r) => r.coluna === ultima))
    const larg = (r) => r.b - r.a
    for (const r of vaoDe(novo.elementos, esq).celulas.filter((q) => q.coluna < ultima)) {
      const i = vaoDe(novo.elementos, esq).celulas.findIndex((q) => q.a === r.a && q.c === r.c)
      passo('regiao', { modo: larg(r) > 550 ? 'p2' : 'pd' }, i)
    }
    novo = prateleirasNasPortas(novo, novo.elementos.find((o) => o.id === esq.id), prateleiras, ultima)
  } else if (portas) passo('porta', portas)
  novo = { ...novo, elementos: [...fora, ...novo.elementos.filter((o) => o !== marcador && o.id !== marcador.id)] }
  prox = Number(proximoId(novo).slice(1))
  if (pedido.base === 'rodape') novo.elementos.push(pc({ papel: 'rodape', orient: 'vertical', x: x0 + e, y: y0, z: z0 + P - RECUO_RODAPE - e, L: L - 2 * e, A: hBase }))
  if (pedido.base === 'pes') novo.elementos.push({ ...TIPOS.pes.novo, id: `e${prox++}`, tipo: 'pes', movel, rot: 0, x: x0, y: y0, z: z0, L, A: hBase, P })
  const ids = novo.elementos.filter((o) => !antes.has(o.id) || o.id === chapa?.id).map((o) => o.id)
  for (const o of novo.elementos) if (ids.includes(o.id)) o.movel = movel
  const nome = MODELOS[pedido.tipo]?.nome || 'Móvel'
  return { projeto: novo, ids, msg: `${nome} de ${L} × ${A} × ${pedido.P} mm (total) montado com ${ids.length} peças${chapa ? ' (a chapa virou a lateral esquerda)' : ''}` }
}

/** Portas da caixa com interno: o número pedido, ou uma por coluna (duas quando a coluna passa de 600 mm). */
function portasDoInterno(portas, L, D, e) {
  if (portas !== 'vao') return Math.max(0, Number(portas) || 0)
  const coluna = (L - 2 * e - D * e) / (D + 1)
  return (D + 1) * (coluna > 600 ? 2 : 1)
}

/**
 * Móvel com interno (cabideiro, gaveteiro interno, sapateira): nasce como uma caixa inteira, uma coluna
 * por item, porque o interno é da caixa; depois se troca coluna por coluna no grupo Interno.
 */
function montarComInterno(projeto, chapaId, pedido, hBase) {
  const { L, A, P, fundo = true } = pedido
  const e = 18
  const novo = clonar(projeto)
  const chapa = novo.elementos.find((o) => o.id === chapaId && o.tipo === 'painel')
  const c0 = chapa ? caixaDe(chapa) : null
  const x = c0 ? Math.round(c0.x0) : novo.elementos.reduce((m, o) => Math.max(m, caixaDe(o).x1), 0)
  const y = c0 ? Math.max(0, Math.round(c0.y0) - (chapa.orient === 'lateral' ? hBase : 0)) : pedido.y || 0
  const z = c0 ? Math.round(c0.z0) : 0
  const movel = chapa?.movel || 'm1'
  const D = Math.min(MAX_COLUNAS - 1, Math.max(pedido.divisorias || 0, pedido.interno.length - 1))
  if ((L - 2 * e - D * e) / (D + 1) < 150) return { erro: 'Colunas estreitas demais para esse interno: aumente a largura ou tire itens.' }
  if (chapa) novo.elementos = novo.elementos.filter((o) => o.id !== chapa.id)
  let prox = Number(proximoId(novo).slice(1))
  const pes = pedido.base === 'pes'
  const caixa = {
    ...TIPOS.caixa.novo, id: chapa?.id || `e${prox++}`, tipo: 'caixa', movel, rot: 0, matCaixa: chapa?.mat || 'mdf',
    x, y: pes ? y + hBase : y, z, L, A: pes ? A - hBase : A, P, e, R: pes ? 0 : hBase, D, N: pedido.prateleiras || 0,
    n: portasDoInterno(pedido.portas, L, D, e), fundo, interno: pedido.interno.slice(0, D + 1).map((it) => ({ ...it })),
  }
  // Pelo tamanho (regra do dono): o fundo cabe numa chapa = corpo único; senão, um módulo por coluna.
  const modulos = emModulosPeloTamanho(caixa, () => `e${prox++}`)
  novo.elementos.push(...modulos)
  const ids = modulos.map((m) => m.id)
  if (pes) {
    const id = `e${prox++}`
    novo.elementos.push({ ...TIPOS.pes.novo, id, tipo: 'pes', movel, rot: 0, x, y, z, L, A: hBase, P })
    ids.push(id)
  }
  const nome = MODELOS[pedido.tipo]?.nome || 'Móvel'
  return { projeto: novo, ids, msg: `${nome} de ${L} × ${A} × ${P} mm (total) ${modulos.length > 1 ? `montado em ${modulos.length} módulos (o fundo não cabe numa chapa)` : `montado em corpo único com ${D + 1} ${D ? 'colunas' : 'coluna'}`}${chapa ? ' (no lugar da chapa)' : ''}` }
}

/** Campos da caixa que valem para as portas (puxador, frente lisa ou com moldura, miolo e furos). */
const CAMPOS_DA_FRENTE = ['frente', 'puxModelo', 'molLarg', 'molMiolo', 'molPerfil', 'molProf', 'furoD', 'furoPasso', 'matFrentes']
/** Peça da caixa que dá a textura para cada papel de chapa. */
const PECA_DO_PAPEL = { lateral: 'lateral-1', base: 'basetampo-1', tampo: 'basetampo-2', divisoria: 'divisoria-1', prateleira: 'prateleira-1', fundo: 'fundo-1', rodape: 'rodape-1' }

/** A caixa pronta pode virar chapas soltas? (não com curva nos cantos nem portas de correr; o giro não importa) */
export function podeSepararCaixa(el) {
  if (!el || !['caixa', 'nicho'].includes(el.tipo)) return 'Só caixa em chapa e nicho.'
  if (el.embutido) return 'O vão é da lava-louças: não tem divisória nem prateleira.'
  if (el.raio > 0) return 'Caixa com cantos curvos continua inteira.'
  if (el.abertura === 'correr') return 'Caixa com portas de correr continua inteira.'
  return ''
}

/**
 * Separa a caixa pronta em chapas (laterais, base, tampo, divisórias, prateleiras, fundo, rodapé e portas),
 * no mesmo lugar e com as mesmas texturas, para configurar cada coluna e módulo no "Montar no vão".
 * Devolve { projeto, lateral, ids, msg } ou { erro }.
 */
export function separarCaixa(projeto, caixaId) {
  const cx = projeto.elementos.find((o) => o.id === caixaId)
  const motivo = podeSepararCaixa(cx)
  if (motivo) return { erro: motivo }
  return noGiro(projeto, cx.rot, (p) => separarAZero(p, caixaId))
}

/**
 * Prévia do mapa dos vãos da caixa: a caixa separada em chapas só na memória (o projeto não muda).
 * Devolve { projeto, el, v } ou null quando a caixa não pode virar chapas.
 */
export function previaDoVao(projeto, caixaId) {
  const r = separarCaixa(projeto, caixaId)
  if (r.erro) return null
  const el = r.projeto.elementos.find((o) => o.id === r.lateral)
  const v = el && vaoDe(r.projeto.elementos, el)
  return v ? { projeto: r.projeto, el, v } : null
}

/** Separa a caixa em chapas com o móvel a 0°. */
function separarAZero(projeto, caixaId) {
  const cx = projeto.elementos.find((o) => o.id === caixaId)
  const e = cx.e || 18
  const hBase = cx.R || 0
  const temporaria = { ...TIPOS.painel.novo, id: cx.id, tipo: 'painel', orient: 'lateral', papel: 'lateral', mat: cx.matCaixa || 'mdf', movel: cx.movel, rot: 0, x: cx.x || 0, y: (cx.y || 0) + hBase, z: cx.z || 0, A: cx.A - hBase, P: corpoDe(cx), e, L: e }
  const base = { ...projeto, elementos: projeto.elementos.map((o) => (o.id === cx.id ? temporaria : o)) }
  const pedido = { tipo: 'balcao', L: cx.L, A: cx.A, P: cx.P, Pcorpo: corpoDe(cx), hBase, base: hBase ? 'rodape' : 'nenhuma', portas: cx.tipo === 'caixa' ? cx.n || 0 : 0, gavetas: 0, prateleiras: cx.interno?.length ? 0 : cx.N || 0, divisorias: cx.D || 0, fundo: cx.fundo ?? true }
  const r = montarMovel(base, cx.id, pedido)
  if (r.erro) return r
  const novo = r.projeto
  const ovAntes = projeto.ov || {}
  const ov = Object.fromEntries(Object.entries(ovAntes).filter(([k]) => !k.startsWith(`${cx.id}/`)))
  const frente = Object.fromEntries(CAMPOS_DA_FRENTE.filter((k) => cx[k] !== undefined).map((k) => [k, cx[k]]))
  for (const o of novo.elementos.filter((q) => r.ids.includes(q.id))) {
    if (o.tipo === 'porta') Object.assign(o, frente)
    if (cx.comp) delete o.comp
    const tex = ovAntes[`${cx.id}/${o.tipo === 'porta' ? 'porta-1' : PECA_DO_PAPEL[o.papel] || 'lateral-1'}`]
    if (tex) ov[`${o.id}/${o.tipo === 'porta' ? 'porta-1' : 'painel-1'}`] = tex
  }
  const nome = cx.nome ? ` "${cx.nome}"` : ''
  if (cx.interno?.length) {
    const p = internoNoMapa({ ...novo, ov }, cx)
    // Gaveta interna leva a textura da caixa (por dentro), não fica cinza.
    const tex = ovAntes[`${cx.id}/lateral-1`]
    if (tex) for (const g of p.elementos.filter((o) => o.interna)) for (let k = 1; k <= g.G; k++) p.ov[`${g.id}/frente-${k}`] = tex
    return { projeto: p, lateral: cx.id, ids: r.ids, msg: `Caixa${nome} separada em chapas, com o interno de cada coluna dentro dos módulos do mapa` }
  }
  return { projeto: { ...novo, ov }, lateral: cx.id, ids: r.ids, msg: `Caixa${nome} separada em ${r.ids.length} chapas: escolha a coluna e o módulo no mapa do vão` }
}

/**
 * Passa o interno da caixa (um item por coluna) para os módulos do mapa: prateleiras soltas,
 * cabideiro com a altura, gavetas internas e, no cabideiro duplo, dois módulos com um tubo cada.
 */
function internoNoMapa(projeto, cx) {
  let p = projeto
  const lat = () => p.elementos.find((o) => o.id === cx.id)
  const D = cx.D || 0
  for (let k = 0; k <= D; k++) {
    const item = itemDaColuna(cx, k)
    const col = () => vaoDe(p.elementos, lat()).vaos[k]
    const celulas = () => vaoDe(p.elementos, lat()).celulas.map((r, i) => ({ r, i })).filter(({ r }) => r.a > col()[0] - 1 && r.b < col()[1] + 1)
    const aplica = (oque, n, i) => {
      const m = montarVao(p, lat(), oque, n, i)
      if (!m.erro) p = m.projeto
    }
    const [{ r, i }] = celulas()
    const alto = r.d - r.c >= 1900
    const topo = (q) => Math.round(q.d - (alto ? 380 : 80))
    if (item.tipo === 'cabideiro_duplo') {
      aplica('regiao', { modo: 'mod', N: 2 }, i)
      for (const c of celulas()) aplica('dentro', { cabide: Math.round(c.r.d - 80) }, c.i)
    } else if (item.tipo === 'cabideiro_gaveteiro') aplica('dentro', { gavInt: Math.min(4, Math.max(1, item.gavetas || 3)), cabide: topo(r), N: alto ? 1 : 0 }, i)
    else if (item.tipo.startsWith('cabideiro')) aplica('dentro', { cabide: topo(r), N: alto ? 1 : 0 }, i)
    else if (item.tipo === 'sapateira') aplica('dentro', { espMin: 180 }, i)
    else if (item.n) aplica('dentro', { N: item.n }, i)
  }
  return p
}
