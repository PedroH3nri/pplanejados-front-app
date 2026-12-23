// Interno de cada coluna da caixa (guarda-roupa): cabideiros, gaveteiro interno, prateleiras e
// sapateira. Funções puras: recebem o vão da coluna e devolvem as peças, em mm, no sistema da caixa.

export const TIPOS_INTERNO = [
  ['cabideiro_longo', 'Cabideiro longo'],
  ['cabideiro_curto', 'Cabideiro curto'],
  ['cabideiro_duplo', 'Cabideiro duplo'],
  ['cabideiro_gaveteiro', 'Cabideiro com gaveteiro'],
  ['prateleiras', 'Prateleiras'],
  ['sapateira', 'Sapateira'],
]

/** Altura mínima do vão (mm) que cada tipo pede. */
export const MINIMO_INTERNO = { cabideiro_longo: 1600, cabideiro_curto: 1100, cabideiro_duplo: 1950, cabideiro_gaveteiro: 1800 }

/**
 * Calço ao lado da gaveta que fica atrás da porta: passa da dobradiça (25,5 mm da lateral) e termina antes
 * dela no fundo, porque a dobradiça ocupa os 62 mm da frente (Pedro, 23/12: nada bate na dobradiça).
 */
export const CALCO = 30, FUNDO_DOBRADICA = 62

const TUBO = 30, DO_TUBO = 60, RECUO = 20, ALTURA_GAVETA = 180, SAPATO = 180, BATENTE = 20
const PROF_CABIDE = 520, LARGURA_TUBO = 1000, GAVETA_MAX = 1500

/** Corrediça da gaveta interna: a maior que cabe atrás da frente rebaixada (0 se nenhuma). */
export const trilhoInterno = (P, e) => [250, 300, 350, 400, 450, 500, 550].filter((t) => t <= P - RECUO - e - 10).pop() || 0

/** Item de interno da coluna v, com o padrão das prateleiras da caixa quando não há interno. */
export function itemDaColuna(el, v) {
  return el.interno?.[v] || { tipo: 'prateleiras', n: el.N || 0 }
}

/** Nome curto do item para o mapa e o resumo. */
export function nomeDoItem(item) {
  const nome = TIPOS_INTERNO.find(([t]) => t === item.tipo)?.[1] || 'Prateleiras'
  if (item.tipo === 'cabideiro_gaveteiro') return `${nome} (${item.gavetas || 3})`
  if (item.tipo === 'prateleiras') return `${item.n ?? 0} prateleiras`
  return nome
}

/** Prateleiras iguais entre y0 e y1. */
function prateleirasEntre(add, c, y0, y1, n, e) {
  const gap = (y1 - y0 - n * e) / (n + 1)
  for (let k = 0; k < n; k++) {
    const y = y0 + (k + 1) * gap + k * e
    add('prateleira', c.x0 + 1, c.x1 - 1, y, y + e, c.z0 || 0, c.P - RECUO)
  }
}

/** Tubo oval de 30 × 15 mm com um suporte em cada ponta; h é a base do tubo. */
function tubo(add, c, h) {
  const zc = Math.min(c.P / 2, 300)
  add('tubo-cabide', c.x0 + 3, c.x1 - 3, h, h + TUBO, zc - 7.5, zc + 7.5)
  for (const x of [c.x0, c.x1 - 3]) add('suporte-cabide', x, x + 3, h - 6, h + TUBO + 6, zc - 20, zc + 20)
}

/** Cabideiro sob a prateleira de cima: devolve a altura de baixo do trecho de pendurar. */
function cabideNoTopo(add, c, topo, livre, e) {
  const cabe = topo - c.y0 >= livre + DO_TUBO + e + 300
  const prat = cabe ? topo - 300 - e : null
  if (prat != null) add('prateleira', c.x0 + 1, c.x1 - 1, prat, prat + e, c.z0 || 0, c.P - RECUO)
  const h = (prat ?? topo) - DO_TUBO
  tubo(add, c, h)
  return h - livre
}

/**
 * Fundo da gaveta pelo peso (Pedro, 19/12): HDF 3 mm para coisa leve (roupa íntima, talheres), MDF 6 mm
 * para panelas (padrão) e MDF 15 mm para gavetão muito pesado. O de 3 e o de 6 entram num canal de 8 mm
 * feito a 10 mm da base nas laterais, na traseira e na contrafrente (nada de prego); o de 15 vai entre
 * as laterais, rente à base, parafusado. Fundo e altura do canal vêm da gaveta (canalProf, canalAlt),
 * com o padrão dos Ajustes da empresa quando ela é criada.
 */
export const FUNDOS_GAVETA = { hdf3: { esp: 3, canal: 8, base: 10 }, mdf6: { esp: 6, canal: 8, base: 10 }, mdf15: { esp: 15, canal: 0, base: 0 } }

export const CANAL_LIMITES = { canalProf: [4, 10], canalAlt: [5, 30] }

/** Medida do canal em mm inteiro, dentro da faixa aceita (fundo 4 a 10, altura 5 a 30). */
export function canalNoLimite(campo, v) {
  const [a, b] = CANAL_LIMITES[campo]
  return Math.min(b, Math.max(a, Math.round(Number(v) || a)))
}

/** Gaveta nova com o canal dos Ajustes da empresa, quando ele não é o padrão (8 mm a 10 mm). */
export function comCanalDaEmpresa(el, prof = 8, alt = 10) {
  if ((el.tipo !== 'gaveteiro' && el.tipo !== 'gavetas') || (prof === 8 && alt === 10)) return el
  return { ...el, canalProf: el.canalProf ?? canalNoLimite('canalProf', prof), canalAlt: el.canalAlt ?? canalNoLimite('canalAlt', alt) }
}

/** Medidas do fundo da gaveta escolhido (mdf6 quando não diz), com o canal da gaveta. */
export function fundoGaveta(tipo, canal, altura) {
  const f = FUNDOS_GAVETA[tipo] || FUNDOS_GAVETA.mdf6
  return f.canal ? { ...f, canal: canal || f.canal, base: altura || f.base } : f
}

/** Fundo da gaveta do gaveteiro ou das gavetas no vão (o interno do roupeiro usa HDF 3). */
export const fundoDoElemento = (el) => (el.tipo === 'gaveteiro' || el.tipo === 'gavetas' ? fundoGaveta(el.fundoGav, el.canalProf, el.canalAlt) : fundoGaveta('hdf3'))

/**
 * Chapa da gaveta como uma peça só com o rasgo usinado: perfil (u = espessura, y) com o canal
 * no lado alto de u, extrudado de w0 a w1. As tampas saem em 3 faces convexas, cada leque começando num canto que
 * não fica na linha dos outros (sem triângulo achatado, que desenharia uma emenda).
 */
function chapaComRasgo(u0, u1, y0, y1, w0, w1, c0, c1, k) {
  const r = u1 - k
  const perfil = [[u0, y0], [u1, y0], [u1, c0], [r, c0], [r, c1], [u1, c1], [u1, y1], [u0, y1]]
  const tampas = [[[u0, y0], [u1, y0], [u1, c0], [r, c0], [u0, c0]], [[u0, c0], [r, c0], [r, c1], [u0, c1]], [[u1, y1], [u0, y1], [u0, c1], [r, c1], [u1, c1]]]
  const faces = perfil.map((q, i) => {
    const n = perfil[(i + 1) % perfil.length]
    return [[q[0], q[1], w0], [n[0], n[1], w0], [n[0], n[1], w1], [q[0], q[1], w1]]
  })
  for (const w of [w0, w1]) for (const t of tampas) faces.push(t.map((q) => [q[0], q[1], w]))
  return faces
}

/**
 * Lateral, traseira ou contrafrente da gaveta com o rasgo do canal da base na face de dentro
 * ('+x', '-x', '+z' ou '-z'), desenhado em sólido só na prévia; a caixa da peça não muda.
 */
export function ladoDaGaveta(add, g, [x0, x1, y0, y1, z0, z1], dentro, f, yb, sai) {
  if (!f.canal || !dentro) return add(g, x0, x1, y0, y1, z0, z1, sai)
  const c0 = yb + f.base, c1 = c0 + f.esp, emX = dentro[1] === 'x', alto = dentro[0] === '+'
  const [u0, u1, w0, w1] = emX ? [x0, x1, z0, z1] : [z0, z1, x0, x1]
  const espelho = (u) => (alto ? u : u0 + u1 - u)
  const faces = chapaComRasgo(u0, u1, y0, y1, w0, w1, c0, c1, f.canal).map((fc) => fc.map(([u, y, w]) => (emX ? [espelho(u), y, w] : [w, y, espelho(u)])))
  add(g, x0, x1, y0, y1, z0, z1, { ...sai, solidos: [faces] })
}

/**
 * Fundo da gaveta entre as faces internas [x0, x1] × [z0, z1], com a base da caixa em yb.
 * lados diz em quais bordas há parede com canal: [esquerda, direita, trás, frente].
 */
export function fundoDaGaveta(add, f, x0, x1, z0, z1, yb, sai, lados = [1, 1, 1, 1]) {
  const [e, d, t, fr] = lados.map((l) => (l ? f.canal : 0))
  add('gav-fundo', x0 - e, x1 + d, yb + f.base, yb + f.base + f.esp, z0 - t, z1 + fr, sai)
}

/** Gavetas internas com frente lisa 20 mm atrás da porta e calço nas laterais, atrás da dobradiça (fundo de HDF 3 mm: roupa). */
function gavetasInternas(add, c, G, e, k0) {
  const f = fundoGaveta('hdf3')
  const x0 = c.x0 + CALCO, x1 = c.x1 - CALCO, zf = c.P - RECUO
  const tl = trilhoInterno(c.P, e)
  const topo = c.y0 + G * ALTURA_GAVETA + (G - 1) * 3
  add('calco', c.x0, x0, c.y0, topo, c.z0 || 0, c.P - FUNDO_DOBRADICA)
  add('calco', x1, c.x1, c.y0, topo, c.z0 || 0, c.P - FUNDO_DOBRADICA)
  for (let k = 0; k < G; k++) {
    const y0 = c.y0 + k * (ALTURA_GAVETA + 3), y1 = y0 + ALTURA_GAVETA
    const sai = { gaveta: k0 + k + 1, interna: true, abre: { tipo: 'desliza', d: [0, 0, Math.max(0, tl - 30)] } }
    ladoDaGaveta(add, 'gav-frente', [x0 + 2, x1 - 2, y0, y1, zf - e, zf], tl ? '-z' : null, f, y0 + 12, sai)
    add('recorte', (x0 + x1) / 2 - 60, (x0 + x1) / 2 + 60, y1 - 30, y1, zf - 1, zf + 0.5, sai)
    if (!tl) continue
    const xb0 = x0 + 12.5, xb1 = x1 - 12.5, yb = y0 + 12, ya = yb + ALTURA_GAVETA - 40, z0 = zf - e - tl, t = 15
    ladoDaGaveta(add, 'gav-lateral', [xb0, xb0 + t, yb, ya, z0, zf - e], '+x', f, yb, sai)
    ladoDaGaveta(add, 'gav-lateral', [xb1 - t, xb1, yb, ya, z0, zf - e], '-x', f, yb, sai)
    ladoDaGaveta(add, 'gav-traseira', [xb0 + t, xb1 - t, yb, ya, z0, z0 + t], '+z', f, yb, sai)
    fundoDaGaveta(add, f, xb0 + t, xb1 - t, z0 + t, zf - e, yb, sai)
    for (const [a0, a1] of [[x0, xb0], [xb1, x1]]) add('trilho', a0, a1, y0 + 37 - 22.5, y0 + 37 + 22.5, z0, zf - e, { gaveta: k0 + k + 1 })
  }
  add('prateleira', c.x0 + 1, c.x1 - 1, topo + 3, topo + 3 + e, c.z0 || 0, c.P - RECUO)
  return topo + 3 + e
}

/**
 * Peças do interno de uma coluna. c = { x0, x1, y0, y1, P } é o vão livre (entre laterais ou
 * divisórias, base e tampo). k0 numera as gavetas internas depois das das outras colunas.
 */
export function pecasDoInterno(add, c, item, e, k0 = 0) {
  const h = c.y1 - c.y0
  const tipo = h >= (MINIMO_INTERNO[item.tipo] || 0) ? item.tipo : 'prateleiras'
  if (tipo === 'cabideiro_longo') {
    const fim = cabideNoTopo(add, c, c.y1, h >= 1500 + DO_TUBO + e + 300 ? 1500 : h - DO_TUBO, e)
    if (fim - c.y0 > 400) prateleirasEntre(add, c, c.y0, fim, 1, e)
    return 0
  }
  if (tipo === 'cabideiro_curto') {
    const fim = cabideNoTopo(add, c, c.y1, 1000, e)
    if (fim - c.y0 > 2 * e) {
      add('prateleira', c.x0 + 1, c.x1 - 1, fim - e, fim, c.z0 || 0, c.P - RECUO)
      prateleirasEntre(add, c, c.y0, fim - e, Math.max(0, Math.round((fim - e - c.y0) / 350) - 1), e)
    }
    return 0
  }
  if (tipo === 'cabideiro_duplo') {
    const meio = cabideNoTopo(add, c, c.y1, 950, e)
    tubo(add, c, Math.max(c.y0 + 950, meio - TUBO - 10))
    return 0
  }
  if (tipo === 'cabideiro_gaveteiro') {
    const G = Math.min(4, Math.max(1, item.gavetas || 3))
    const base = gavetasInternas(add, c, G, e, k0)
    const sub = { ...c, y0: base }
    cabideNoTopo(add, sub, c.y1, Math.min(1000, c.y1 - base - DO_TUBO), e)
    return G
  }
  if (tipo === 'sapateira') {
    const n = Math.max(1, Math.floor(h / (SAPATO + e)) - 1)
    const passo = (h - n * e) / (n + 1)
    for (let k = 0; k < n; k++) {
      const y = c.y0 + (k + 1) * passo + k * e
      add('prateleira', c.x0 + 1, c.x1 - 1, y, y + e, c.z0 || 0, c.P - RECUO)
      add('batente', c.x0 + 1, c.x1 - 1, y + e, y + e + BATENTE, c.P - RECUO - e, c.P - RECUO)
    }
    return 0
  }
  prateleirasEntre(add, c, c.y0, c.y1, item.n ?? 0, e)
  return 0
}

/** Avisos do interno da caixa: vão baixo para o tipo, pouca profundidade, tubo largo e gaveta alta. */
export function avisosDoInterno(el) {
  if (!el?.interno?.length) return []
  const { L, A, P, e } = el, D = el.D || 0, R = el.R || 0
  const lv = (L - 2 * e - D * e) / (D + 1), h = A - R - 2 * e
  const avisos = []
  el.interno.slice(0, D + 1).forEach((item, v) => {
    const col = D ? `Coluna ${v + 1}: ` : ''
    const cabide = item.tipo.startsWith('cabideiro')
    if (MINIMO_INTERNO[item.tipo] && h < MINIMO_INTERNO[item.tipo]) avisos.push(`${col}o vão tem ${Math.round(h)} mm de altura e ${nomeDoItem(item).toLowerCase()} pede ${MINIMO_INTERNO[item.tipo]} mm; ficou com prateleiras.`)
    else if (cabide && P - RECUO < PROF_CABIDE) avisos.push(`${col}cabide de frente pede ${PROF_CABIDE} mm por dentro e a caixa tem ${P - RECUO} mm; use cabideiro de puxar (deslizante).`)
    if (cabide && lv > LARGURA_TUBO) avisos.push(`${col}tubo de ${Math.round(lv)} mm enverga sem apoio no meio; divida a coluna.`)
    if (item.tipo === 'cabideiro_gaveteiro' && (el.y || 0) + R + e + (item.gavetas || 3) * (ALTURA_GAVETA + 3) > GAVETA_MAX) avisos.push(`${col}gaveta acima de ${GAVETA_MAX} mm do chão fica fora do alcance.`)
  })
  return avisos
}
