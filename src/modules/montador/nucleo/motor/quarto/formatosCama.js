// Formato da cabeceira e dos criados pela planta: depois dos outros móveis, olha o que sobrou na parede da cama
// e decide entre cabeceira com dois criados, parede inteira, com cômoda, em ponte com armário ou com nicho.
import { acessivel, compativeis, falhaNaPlanta, ret } from './motor.js'
import { daSobra } from './formatosTv.js'
import { REGRAS } from './regras.js'

export const FORMATOS_CAMA = ['reta', 'inteira', 'comoda', 'ponte', 'nicho']
export const NOME_FORMATO_CAMA = { reta: 'cabeceira com dois criados', inteira: 'cabeceira na parede inteira', comoda: 'criado e cômoda', ponte: 'cama em ponte com armário', nicho: 'cabeceira com nicho' }

/** O que já ocupa o quarto além da cama, com as peças que fecham sobras e o arco da mesa. */
function vizinhos(c, L, sobras) {
  const m = c.mesa, itens = [c.tv, c.guarda, m].filter((o) => !o.ausente).concat(c.extras || [], sobras.map(daSobra(L)))
  return m.arco ? [...itens, { tipo: 'arco', pe: [ret(m.p, m.s0 - m.arco, m.s1 + m.arco, 0, 30, 'arco da mesa')], usos: [] }] : itens
}

/** Ponto que não pode ficar atrás da peça no trecho [a, b]: interruptor, quadro, ar (a tomada vira recorte). */
const cobrePonto = (L, p, a, b, topo) => L.pontos.some((o) => o.letra === p.letra && o.tipo !== 'tomada' && o.altura < topo + 100 && o.x > a - 100 && o.x < b + 100)

/** Até onde a peça que começa em s cresce para um lado (sinal -1 ou 1), de 10 em 10 mm e, na ponta, de 1 em 1. */
function alcance(livre, p, s, sinal, limite) {
  let n = 0
  for (const G of [10, 1]) while (n + G <= limite && s + sinal * (n + G) >= 0 && s + sinal * (n + G) <= p.comprimento && livre(n + G)) n += G
  return n
}

/** Painel baixo dos dois lados da cabeceira, até a parede ou o vizinho; os criados ficam na frente dele. */
function versaoInteira(k, L, viz) {
  const F = REGRAS.cama.formatos, fino = (a, b) => {
    const it = { tipo: 'cama', topo: k.topo, prof: F.painel, pe: [], fino: [ret(k.p, a, b, 0, F.painel, 'cabeceira')], usos: [] }
    return !cobrePonto(L, k.p, a, b, k.topo) && !falhaNaPlanta(L, it) && viz.every((o) => compativeis({ ...o, usos: [] }, it))
  }
  const a = k.s0 - alcance((n) => fino(k.s0 - n, k.s0), k.p, k.s0, -1, Infinity), b = k.s1 + alcance((n) => fino(k.s1, k.s1 + n), k.p, k.s1, 1, Infinity)
  return b - a >= k.s1 - k.s0 + F.ganhoParede ? { ...k, faixa: { a, b }, fino: [ret(k.p, a, b, 0, F.painel, 'cabeceira')] } : null
}

/** Um dos criados vira cômoda de gavetas, do lado que tem mais parede livre; o outro segue criado. */
function versaoComoda(k, L, viz) {
  const F = REGRAS.cama.formatos, P = REGRAS.cama.profCriado, meio = k.bw / 2
  if (!k.c) return null
  const lado = (sinal) => {
    const s = k.s + sinal * meio, faixa = (n) => (sinal > 0 ? [s, s + n] : [s - n, s])
    const peca = (n) => ({ tipo: 'cama', topo: F.alturaComoda, prof: P, pe: [ret(k.p, ...faixa(n), 0, P, 'cômoda')], usos: [ret(k.p, ...faixa(n), P, P + F.frenteComoda, 'frente da cômoda')] })
    const cabe = (n) => !cobrePonto(L, k.p, ...faixa(n), F.alturaComoda) && !falhaNaPlanta(L, peca(n)) && viz.every((o) => compativeis(o, peca(n)))
    if (!cabe(k.c)) return null
    const livre = alcance((n) => cabe(n), k.p, s, sinal, Infinity)
    // na ponta, encosta ou deixa espaço que ainda serve: nunca um vão morto
    const w = livre <= F.comoda[1] ? livre : Math.min(F.comoda[1], livre - REGRAS.vaoMorto)
    return w >= F.comoda[0] ? { w, sinal, livre, peca: peca(w) } : null
  }
  const v = [lado(-1), lado(1)].filter(Boolean).sort((a, b) => b.w - a.w || b.livre - a.livre)[0]
  if (!v) return null
  const pe = k.pe.map((r, i) => (i === (v.sinal < 0 ? 1 : 2) ? v.peca.pe[0] : r))
  return { ...k, comoda: { w: v.w, lado: v.sinal < 0 ? 'esq' : 'dir' }, pe, usos: [...k.usos, ...v.peca.usos] }
}

/** Torres no lugar dos criados e armário por cima da cama, até o teto: só sem janela na parede da cama. */
function versaoPonte(k, L, viz) {
  const F = REGRAS.cama.formatos, topo = L.pe - REGRAS.guarda.folgaTeto
  if (k.c < F.minTorre || k.cabeceiraBaixa) return null
  const alto = { tipo: 'cama', topo, prof: F.profPonte, pe: [ret(k.p, k.s0, k.s1, 0, F.profPonte, 'ponte')], usos: [] }
  const frente = [[k.s0, k.s0 + k.c], [k.s1 - k.c, k.s1]].map(([a, b]) => ret(k.p, a, b, F.profPonte, F.profPonte + REGRAS.frente.abrir, 'frente da torre'))
  if (cobrePonto(L, k.p, k.s0, k.s1, topo) || falhaNaPlanta(L, alto) || !viz.every((o) => compativeis(o, { ...alto, usos: frente }))) return null
  return { ...k, ponte: { topo } }
}

/** Cabeceira com um apoio de 150 mm atrás no lugar dos criados: a cama anda para a frente e os lados ficam livres. */
function versaoNicho(k, L, viz) {
  const F = REGRAS.cama.formatos, N = F.nicho, c = Math.min(k.c || N.lado, N.lado), prof = k.prof + N.P, s0 = k.s - k.bw / 2 - c, s1 = k.s + k.bw / 2 + c
  const [b0, b1] = [k.s - k.bw / 2, k.s + k.bw / 2], lado = REGRAS.cama.lado
  const v = {
    ...k, c, s0, s1, prof, recuo: N.P, topo: Math.min(k.topo, N.A), nicho: true,
    pe: [ret(k.p, b0, b1, 0, prof, 'cama'), ret(k.p, s0, s1, 0, N.P + REGRAS.cama.cabeceira, 'nicho')],
    usos: [ret(k.p, b0 - lado, b0, REGRAS.cama.profCriado, prof, 'lado da cama'), ret(k.p, b1, b1 + lado, REGRAS.cama.profCriado, prof, 'lado da cama'), ret(k.p, b0, b1, prof, prof + REGRAS.cama.pe, 'pé da cama')],
  }
  return s0 >= 0 && s1 <= k.p.comprimento && !falhaNaPlanta(L, v) && viz.every((o) => compativeis(o, v)) ? v : null
}

/** As versões da cama que cabem com o resto do quarto no lugar, por formato. */
export function versoesDaCama(c, L, sobras = []) {
  const k = c.cama, viz = vizinhos(c, L, sobras)
  const versoes = { reta: k, inteira: versaoInteira(k, L, viz), comoda: versaoComoda(k, L, viz), ponte: versaoPonte(k, L, viz), nicho: versaoNicho(k, L, viz) }
  return Object.fromEntries(Object.entries(versoes).filter(([f, v]) => v && (f === 'reta' || acessivel({ ...c, cama: v }, L).ok)))
}

/** Formato que a planta pede: criado apertado vira nicho; com pouco armário, ponte ou cômoda; com folga, a parede inteira. */
function formatoDaPlanta(c, versoes) {
  const F = REGRAS.cama.formatos, poucoArmario = !c.guarda.naoPedida && c.guarda.L <= F.guardaCurto
  if (c.cama.c && c.cama.c < REGRAS.cama.criadoBom && versoes.nicho) return 'nicho'
  if (poucoArmario && versoes.ponte) return 'ponte'
  if (poucoArmario && versoes.comoda) return 'comoda'
  return versoes.inteira ? 'inteira' : 'reta'
}

/** Troca a cama da combinação pela versão pedida (ou a que a planta escolhe) e diz quando a pedida não coube. */
export function formatarCama(c, L, sobras = []) {
  if (c.cama.ausente || c.cama.formato) return
  const versoes = versoesDaCama(c, L, sobras), pedido = L.camaFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes)
  if (pedido && !versoes[pedido]) c.camaNaoCoube = `${NOME_FORMATO_CAMA[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
  c.cama = { ...versoes[formato], formato }
}
