// Formato do guarda-roupa do casal pela planta: depois do arranjo escolhido, olha o que sobrou na parede dele,
// na da TV e decide entre reto, parede inteira, de abrir ou com a TV no meio.
import { acessivel, compativeis, cortina, falhaNaPlanta, ret } from './motor.js'
import { fundoDoCorpo } from '../comum/ficha.js'
import { REGRAS } from './regras.js'

const E = 18

export const FORMATOS_GUARDA = ['reta', 'inteira', 'L', 'abrir', 'tv']
export const NOME_FORMATO_GUARDA = { reta: 'guarda-roupa reto de correr', inteira: 'guarda-roupa na parede inteira', L: 'guarda-roupa em L no canto', abrir: 'guarda-roupa com portas de abrir', tv: 'guarda-roupa com a TV no meio' }

/** O que já ocupa o quarto além do guarda-roupa; com a TV no meio dele, a TV também sai da lista. */
function vizinhos(c, L, estilo, semTv = false) {
  const m = c.mesa, itens = [c.cama, m, ...(semTv ? [] : [c.tv])].filter((o) => !o.ausente).concat(c.extras || [])
  if (estilo.arcoMesa && !m.ausente) itens.push({ tipo: 'arco', pe: [ret(m.p, m.s0 - 100, m.s1 + 100, 0, 30, 'arco da mesa')], usos: [] })
  const ct = cortina(L, c.cama.ausente ? null : c.cama)
  if (!ct) return itens
  const p = L.ps.find((x) => x.letra === ct.mv.parede)
  return [...itens, { tipo: 'cortina', pe: [ret(p, ct.mv.inicio_mm, ct.mv.inicio_mm + ct.mv.largura_mm, 0, ct.mv.profundidade_mm, 'cortina')], usos: [] }]
}

/** Peça alta no trecho [a, b] da parede, com a área livre das portas na frente. */
const trecho = (g, p, a, b) => ({ ...g, p, parede: p.letra, s0: a, s1: b, L: b - a, pe: [ret(p, a, b, 0, g.prof, 'guarda-roupa')], usos: [ret(p, a, b, g.prof, g.prof + REGRAS.frente.armario, 'frente do guarda-roupa')] })

/** Interruptor ou outro ponto que não pode ficar atrás do armário (tomada vira recorte no fundo). */
const cobrePonto = (L, p, a, b) => L.pontos.some((o) => o.letra === p.letra && o.tipo !== 'tomada' && o.x > a - 100 && o.x < b + 100)

/** Até onde [a, b] cresce na parede p respeitando planta e vizinhos: de 10 em 10 mm e, na ponta, de 1 em 1. */
export function crescer(peca, L, viz, p, a, b, { limite, esq = true, dir = true }) {
  const livre = (x, y) => {
    if (x < 0 || y > p.comprimento || cobrePonto(L, p, x, y)) return false
    const it = peca(x, y)
    return !falhaNaPlanta(L, it) && viz.every((o) => compativeis(o, it))
  }
  // o teste vai 1 mm além (as comparações toleram 1 mm): para exatamente encostado, sem entrar no vizinho
  for (const G of [10, 1]) {
    while (esq && b - a + G <= limite && a - G >= 0 && livre(Math.max(0, a - G - 1), a)) a -= G
    while (dir && b - a + G <= limite && b + G <= p.comprimento && livre(b, Math.min(p.comprimento, b + G + 1))) b += G
  }
  return [a, b]
}

/** Crescer só vale se encostar ou se continuar sobrando espaço útil: com sobra curta na ponta, fica onde estava (a sobra leva a coluna aberta). */
export function semVaoMorto(g, p, [a, b]) {
  const curta = (v) => v > 0 && v < REGRAS.vaoMorto
  return [curta(a) && !curta(g.s0) ? g.s0 : a, curta(p.comprimento - b) && !curta(p.comprimento - g.s1) ? g.s1 : b]
}

/** Paredes vizinhas em canto reto, com a posição do canto em cada uma ('ini' = o trecho começa no canto). */
function cantosRetos(L, p) {
  const n = L.ps.length, i = L.ps.indexOf(p), reto = (a, b) => { const [u, v] = [a, b].map((q) => { const [o, d] = [q.mundo(0, 0), q.mundo(1, 0)]; return [d[0] - o[0], d[1] - o[1]] }); return Math.abs(u[0] * v[0] + u[1] * v[1]) < 0.01 }
  const antes = L.ps[(i + n - 1) % n], depois = L.ps[(i + 1) % n]
  return [...(reto(antes, p) ? [{ q: antes, noInicio: true }] : []), ...(reto(p, depois) ? [{ q: depois, noInicio: false }] : [])]
}

/**
 * Largura única das portas do L (Pedro, 22/12: todas do mesmo tamanho; a do canto só fica maior se o cliente pedir). O braço
 * da parede dele fica inteiro e o outro encurta até fechar numa conta exata de portas, sem deixar sobra curta até a parede.
 */
function portasDoL(A, B, parede, fixo, maior) {
  const F = REGRAS.guarda.formatos, [min, boa, max] = F.portaL, extra = maior ? F.portaMaior : 0, noCanto = maior ? 0 : 1, sai = []
  for (let n = 1; n <= F.maxPortas; n++) {
    const w = (A - fixo - extra) / (n + noCanto)
    if (w < min || w > max) continue
    for (let m = 1; m <= F.maxPortas; m++) {
      const b = fixo + extra + (m + noCanto) * w, sobra = parede - b
      if (b <= B + 0.5) sai.push({ w, n, m, b, C: fixo + (maior ? extra : w), nota: Math.abs(w - boa) - m * w / 2 + (sobra > 1 && sobra < REGRAS.vaoMorto ? 1000 : 0) })
    }
  }
  return sai.sort((x, y) => x.nota - y.nota)[0] || null
}

/** Guarda-roupa em L num dos cantos da parede dele, ou null quando um dos braços não passa do canto com pelo menos uma porta inteira. */
function versaoEmL(g, L, viz, canto, estilo) {
  const F = REGRAS.guarda.formatos, { q, noInicio } = canto, p = g.p
  const [a, b] = semVaoMorto(g, p, crescer((x, y) => trecho(g, p, x, y), L, viz, p, g.s0, g.s1, { limite: F.maxInteira }))
  // a parede dele precisa chegar ao canto
  if (noInicio ? a > 0 : b < p.comprimento) return null
  // na outra parede cresce a partir do canto
  const [qa, qb] = noInicio ? crescer((x, y) => trecho(g, q, x, y), L, viz, q, q.comprimento, q.comprimento, { limite: F.maxPerna, dir: false }) : crescer((x, y) => trecho(g, q, x, y), L, viz, q, 0, 0, { limite: F.maxPerna, esq: false })
  const portas = portasDoL(b - a, qb - qa, q.comprimento, fundoDoCorpo(g.prof, estilo.puxGuarda) + E, L.portaCantoMaior)
  if (!portas) return null
  const { C, n, m, b: w } = portas, perna = (ini, fim, par, qtd) => ({ parede: par.letra, p: par, s0: ini, s1: fim, n: qtd, pontas: { ini: ini > 0 && ini !== C, fim: fim < par.comprimento && fim !== par.comprimento - C } })
  const sq = noInicio ? [q.comprimento - w, q.comprimento] : [0, w]
  const pernaP = noInicio ? perna(C, b, p, n) : perna(a, p.comprimento - C, p, n)
  const pernaQ = noInicio ? perna(sq[0], q.comprimento - C, q, m) : perna(C, sq[1], q, m)
  const v = trecho(g, p, a, b), o = trecho(g, q, ...sq)
  // a área das portas começa depois da quina: antes dela está a outra perna
  const usos = [pernaP, pernaQ].map((x) => ret(x.p, x.s0, x.s1, g.prof, g.prof + REGRAS.frente.armario, 'frente do guarda-roupa'))
  return { ...v, formato: 'L', pe: [...v.pe, ...o.pe], usos, linear: b - a + w - g.prof, emL: { canto: noInicio ? `${q.letra}-${p.letra}` : `${p.letra}-${q.letra}`, C, porta: portas.w, pernas: [pernaP, pernaQ] } }
}

/** Guarda-roupa na parede da TV: uma torre de cada lado, a TV no meio e armário por cima. Devolve também a TV no nicho. */
function versaoComTv(c, L, viz) {
  const F = REGRAS.guarda.formatos, t = c.tv, g = c.guarda
  if (t.ausente || t.formato) return null
  const eixo = (t.s0 + t.s1) / 2, W = t.tvL + 2 * F.folgaTv, x0 = Math.round(eixo - W / 2), x1 = x0 + W
  const a = crescer((x, y) => trecho(g, t.p, x, y), L, viz, t.p, x0, x0, { limite: F.maxTorre, dir: false })[0], b = crescer((x, y) => trecho(g, t.p, x, y), L, viz, t.p, x1, x1, { limite: F.maxTorre, esq: false })[1]
  if (x0 - a < F.torreMin || b - x1 < F.torreMin) return null
  const v = trecho(g, t.p, a, b), base = F.baseSobreTv
  const pe = [ret(t.p, a, x0, 0, g.prof, 'guarda-roupa'), ret(t.p, x1, b, 0, g.prof, 'guarda-roupa')]
  const usos = [ret(t.p, a, x0, g.prof, g.prof + REGRAS.frente.armario, 'frente do guarda-roupa'), ret(t.p, x1, b, g.prof, g.prof + REGRAS.frente.armario, 'frente do guarda-roupa')]
  const tv = { ...t, formato: 'nicho', eixo, s0: x0, s1: x1, L: W, painel: { x: 0, L: W }, rackX: 0, rack: W, torre: null, topoDoPainel: base, pe: [ret(t.p, x0, x1, 0, t.prof, 'rack da TV')], fino: [ret(t.p, x0, x1, 0, REGRAS.tv.painel, 'painel da TV')] }
  return { ...v, formato: 'tv', pe, usos, linear: b - a - W, nicho: { x0, x1, base }, tv }
}

/** As versões do guarda-roupa que cabem com o resto do quarto no lugar, por formato. */
export function versoesDaGuarda(c, L, estilo = {}) {
  const g = c.guarda, F = REGRAS.guarda.formatos, viz = vizinhos(c, L, estilo), versoes = { reta: { ...g, linear: g.L } }
  const [a, b] = semVaoMorto(g, g.p, crescer((x, y) => trecho(g, g.p, x, y), L, viz, g.p, g.s0, g.s1, { limite: F.maxInteira }))
  if (b - a >= g.L + F.ganhoMin) versoes.inteira = { ...trecho(g, g.p, a, b), linear: b - a }
  versoes.abrir = { ...(versoes.inteira || versoes.reta) }
  // o tijolinho cobre a parede da TV inteira: sem armário em volta da TV sobre ele
  const comTv = estilo.paredeTv === 'tijolo' ? null : versaoComTv(c, L, vizinhos(c, L, estilo, true))
  if (comTv) versoes.tv = comTv
  // em L só com dois braços de verdade, e só quando o cliente pede: um braço curto esconde uma porta estreita no canto e aperta a passagem (Pedro, 22/12)
  if (estilo.paredeTv !== 'tijolo') {
    const ls = cantosRetos(L, g.p).map((k) => versaoEmL(g, L, viz, k, estilo)).filter(Boolean).sort((x, y) => y.linear - x.linear)
    if (ls.length) versoes.L = ls[0]
  }
  const chega = (v) => acessivel({ ...c, guarda: v, ...(v.tv ? { tv: v.tv } : {}) }, L).ok
  return Object.fromEntries(Object.entries(versoes).filter(([k, v]) => k === 'reta' || chega(v)))
}

/** Formato que a planta pede: com pouco armário, a TV no meio; vão curto abre em vez de correr; senão, até a parede. */
function formatoDaPlanta(versoes, L) {
  const F = REGRAS.guarda.formatos, melhor = versoes.inteira || versoes.reta
  if (!L.guardaCompacta && !L.tvFormato && melhor.linear < F.curto && versoes.tv?.linear >= melhor.linear + F.ganhoForma) return 'tv'
  const reto = L.guardaCompacta ? versoes.reta : melhor
  if (reto.linear <= F.correrMin && versoes.abrir) return 'abrir'
  return reto === versoes.inteira ? 'inteira' : 'reta'
}

/** Troca o guarda-roupa da combinação pela versão pedida (ou a que a planta escolhe) e diz quando a pedida não coube. */
export function formatarGuarda(c, L, estilo) {
  if (c.guarda.ausente || c.guarda.formato) return
  const versoes = versoesDaGuarda(c, L, estilo), pedido = L.guardaFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(versoes, L)
  if (pedido && !versoes[pedido]) c.guardaNaoCoube = `${NOME_FORMATO_GUARDA[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
  const { tv, ...g } = versoes[formato]
  c.guarda = { ...g, formato }
  if (tv) c.tv = tv
}
