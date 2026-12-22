// Cotas em cadeia: onde o móvel muda (divisa de módulo, porta, prateleira) vira um corte, e a cadeia mostra cada
// trecho e o total. Números puros em mm; o 3D e a folha da proposta só desenham.

/** Trecho mais curto que ganha número próprio; divisa mais perto que isso de outra fica de fora. */
const TRECHO_MIN = 10
/** Bordas a até esta distância são a mesma divisa (folga entre portas, por exemplo). */
const MESMA_DIVISA = 8
/** Peça até esta espessura (chapa em pé, prateleira) marca a divisa pelo meio dela. */
const CHAPA = 40
/** Móvel com a base a partir desta altura é aéreo e tem cadeia própria, em cima. */
export const ALTURA_AEREO = 1000

/** Caixa que envolve todas as caixas. */
export function envolver(caixas) {
  const c = {}
  for (const k of ['x', 'y', 'z']) {
    c[`${k}0`] = Math.min(...caixas.map((b) => b[`${k}0`]))
    c[`${k}1`] = Math.max(...caixas.map((b) => b[`${k}1`]))
  }
  return c
}

/**
 * Cortes da cadeia no eixo k: as pontas do conjunto e as divisas, das peças maiores para as menores, sem
 * trecho menor que o mínimo e com no máximo `max` trechos. A soma dos trechos sempre dá o total.
 */
export function cortes(caixas, k, max = 12) {
  if (!caixas.length) return []
  const a = `${k}0`, b = `${k}1`, ini = Math.min(...caixas.map((c) => c[a])), fim = Math.max(...caixas.map((c) => c[b]))
  const grupos = []
  const bordas = caixas.flatMap((c) => {
    const grossura = c[b] - c[a]
    if (grossura > CHAPA) return [c[a], c[b]].map((v) => ({ v, peso: grossura }))
    return [{ v: (c[a] + c[b]) / 2, peso: grossura }]
  }).sort((p, q) => p.v - q.v)
  for (const { v, peso } of bordas) {
    const g = grupos.at(-1)
    if (g && v - g.min <= MESMA_DIVISA) Object.assign(g, { max: v, peso: Math.max(g.peso, peso) })
    else grupos.push({ min: v, max: v, peso })
  }
  const lista = [ini, fim]
  for (const g of grupos.sort((p, q) => q.peso - p.peso)) {
    const v = Math.round((g.min + g.max) / 2)
    if (lista.length <= max && lista.every((c) => Math.abs(c - v) >= TRECHO_MIN)) lista.push(v)
  }
  return lista.sort((p, q) => p - q)
}

/** Distância entre o fundo de um móvel e a frente do que está atrás para ele ser outra fileira (ilha). */
const VAO_DA_FILEIRA = 400

/** Separa os itens em fileiras de trás para a frente: a parede primeiro, depois a ilha. `caixa` devolve a caixa vista de frente. */
export function fileiras(itens, caixa) {
  const saida = []
  for (const i of [...itens].sort((a, b) => caixa(a).z0 - caixa(b).z0)) {
    const c = caixa(i), atual = saida.at(-1)
    if (!atual || c.z0 > atual.frente + VAO_DA_FILEIRA) saida.push({ itens: [i], frente: c.z1 })
    else Object.assign(atual, { itens: [...atual.itens, i], frente: Math.max(atual.frente, c.z1) })
  }
  return saida.map((f) => f.itens)
}

/** Caixa do ambiente vista de frente para o giro: x para a direita de quem olha, y para cima e z para perto. */
export function deFrente(c, rot) {
  if (rot === 90) return { x0: -c.z1, x1: -c.z0, y0: c.y0, y1: c.y1, z0: c.x0, z1: c.x1 }
  if (rot === 180) return { x0: -c.x1, x1: -c.x0, y0: c.y0, y1: c.y1, z0: -c.z1, z1: -c.z0 }
  if (rot === 270) return { x0: c.z0, x1: c.z1, y0: c.y0, y1: c.y1, z0: -c.x1, z1: -c.x0 }
  return { x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, z0: c.z0, z1: c.z1 }
}

/** Peças que marcam as divisas de um elemento sozinho: as frentes; sem frentes, as chapas de dentro. */
function divisasDe(pecas) {
  const frentes = pecas.filter((p) => p.g === 'porta' || p.g === 'frente')
  return frentes.length ? frentes : pecas.filter((p) => ['prateleira', 'divisoria', 'prat-met', 'montante'].includes(p.g))
}

/** Cadeia pronta para desenhar: trechos perto do móvel e o total mais longe (só o total, se não há divisa). */
function cadeia(eixo, lista, base, para, fora, passo) {
  const total = [lista[0], lista.at(-1)]
  if (total[1] - total[0] < 1) return []
  if (lista.length < 3) return [{ eixo, base, para, fora, cortes: total }]
  return [{ eixo, base, para, fora, cortes: lista }, { eixo, base, para, fora: fora + passo, cortes: total }]
}

/** Fileiras no eixo x (de lado = false) ou z: parede e ilha separadas, com o lado para onde cada uma olha. */
function fileirasDoEixo(itens, deLado) {
  const doEixo = itens.filter((i) => ((i.rot || 0) % 180 !== 0) === deLado), rot = deLado ? 90 : 0
  return fileiras(doEixo, (i) => deFrente(i.caixa, rot)).map((fila) => ({
    deLado,
    sinal: fila.every((i) => i.rot >= 180) ? -1 : 1,
    caixas: fila.map((i) => i.caixa),
    c: envolver(fila.map((i) => i.caixa)),
  }))
}

/** Há outra fileira (ilha) logo à frente? A cadeia do chão passaria por dentro dela. */
function tapada(f, filas) {
  const [k0, k1] = f.deLado ? ['x0', 'x1'] : ['z0', 'z1'], [u0, u1] = f.deLado ? ['z0', 'z1'] : ['x0', 'x1']
  return filas.some((o) => {
    if (o === f || o.c[u1] <= f.c[u0] || o.c[u0] >= f.c[u1]) return false
    const vao = f.sinal > 0 ? o.c[k0] - f.c[k1] : f.c[k0] - o.c[k1]
    return vao > 0 && vao < 1500
  })
}

/**
 * Cadeias do conjunto no 3D. Itens: { caixa, rot }. Cada parede e cada ilha tem a sua largura: embaixo a dos
 * móveis de chão, em cima a dos aéreos. A altura e a profundidade saem do lado direito da fileira mais alta.
 */
export function cadeiasDoConjunto(itens) {
  if (!itens.length) return []
  const filas = [false, true].flatMap((deLado) => fileirasDoEixo(itens, deLado)), saida = []
  const maior = filas.reduce((m, f) => (f.c.y1 - f.c.y0 > m.c.y1 - m.c.y0 ? f : m)), t = envolver(itens.map((i) => i.caixa))
  const passo = Math.max(60, Math.min(420, Math.max(t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0) * 0.065)), fora = passo * 0.8
  for (const f of filas) {
    const { deLado, sinal, caixas, c } = f, k = deLado ? 'z' : 'x', face = c[`${deLado ? 'x' : 'z'}${sinal > 0 ? 1 : 0}`]
    const ponto = (y) => (deLado ? [face, y, 0] : [0, y, face])
    const chao = caixas.filter((b) => b.y0 < ALTURA_AEREO), aereos = caixas.filter((b) => b.y0 >= ALTURA_AEREO)
    if (chao.length && !(aereos.length && tapada(f, filas))) saida.push(...cadeia(k, cortes(chao, k), ponto(2), deLado ? [sinal, 0, 0] : [0, 0, sinal], fora, passo * 1.7))
    if (aereos.length) saida.push(...cadeia(k, cortes(aereos, k), ponto(c.y1), [0, 1, 0], fora, passo))
  }
  const { c, caixas, deLado } = maior, para = deLado ? [0, 0, 1] : [1, 0, 0], outro = deLado ? 'x' : 'z'
  saida.push(...cadeia('y', cortes(caixas, 'y', 6), [c.x1, 0, c.z1], para, fora, passo))
  saida.push(...cadeia(outro, [c[`${outro}0`], c[`${outro}1`]], deLado ? [0, 2, c.z1] : [c.x1, 2, 0], para, fora + passo * 2, passo))
  return saida
}

/** Cadeias de um elemento selecionado, pelas frentes ou prateleiras dele, junto da própria caixa. */
export function cadeiasDoElemento(caixa, pecas, rot = 0) {
  const div = divisasDe(pecas), k = rot % 180 ? 'z' : 'x', outro = k === 'x' ? 'z' : 'x'
  const passo = Math.max(45, Math.min(110, (caixa.y1 - caixa.y0) * 0.12)), fora = passo * 0.8
  const fy = caixa.y0 >= ALTURA_AEREO ? caixa.y0 : caixa.y1
  const emX = k === 'x' ? [0, fy, caixa.z1] : [caixa.x1, fy, 0], paraX = [0, caixa.y0 >= ALTURA_AEREO ? -1 : 1, 0]
  const ladoY = k === 'x' ? [caixa.x0, 0, caixa.z1] : [caixa.x1, 0, caixa.z1], paraY = k === 'x' ? [-1, 0, 0] : [0, 0, 1]
  const emZ = k === 'x' ? [caixa.x0, fy, 0] : [0, fy, caixa.z1]
  const comPontas = (e) => cortes([...div, caixa], e, 8)
  return [
    ...cadeia(k, comPontas(k), emX, paraX, fora, passo),
    ...cadeia('y', comPontas('y'), ladoY, paraY, fora, passo),
    ...cadeia(outro, [caixa[`${outro}0`], caixa[`${outro}1`]], emZ, paraX, fora, passo),
  ]
}

/** Segmentos e números da cadeia no ambiente: linha, riscos nas divisas, chamadas e o meio de cada trecho. */
export function tracosDaCadeia({ eixo, cortes: lista, base, para, fora }) {
  const i = { x: 0, y: 1, z: 2 }[eixo]
  const em = (v, f) => base.map((b, j) => (j === i ? v : b) + para[j] * f)
  return {
    linha: [em(lista[0], fora), em(lista.at(-1), fora)],
    marcas: lista.map((v) => em(v, fora)),
    chamadas: lista.map((v) => [em(v, fora * 0.15), em(v, fora * 1.12)]),
    trechos: lista.slice(1).map((v, n) => ({ a: em(lista[n], fora), b: em(v, fora), mm: Math.round(v - lista[n]) })),
  }
}

/** Aparelhos que ocupam lugar na marcenaria e entram na cadeia (o resto é enfeite ou fica dentro do móvel). */
const NA_CADEIA = new Set(['geladeira', 'fogao', 'lavalouca', 'lavadora', 'secadora', 'adega', 'frigobar'])

/** O elemento entra nas cotas do conjunto? */
export const entraNaCadeia = (el) => el.tipo !== 'aparelho' || NA_CADEIA.has(el.ap)
