// Formato da bancada baixa da sala pela planta: depois do arranjo escolhido, olha em que parede ela ficou e o que sobrou em
// volta e decide entre correr pela parede, virar banco com assento, dobrar o canto em L, ir para baixo da janela ou subir a
// aparador (atrás do sofá ninguém senta nela).
import { algum, circulacao, contaLugares, falhaNaPlanta, pecaNaParede, ret, vaosMortos } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_BANCADA = ['reta', 'corrida', 'banco', 'canto', 'janela', 'aparador']
export const NOME_FORMATO_BANCADA = { reta: 'bancada reta', corrida: 'bancada corrida', banco: 'banco com gavetas', canto: 'banco em L no canto', janela: 'banco sob a janela', aparador: 'aparador' }

/** A bancada que muda de formato: a mais comprida das baixas. */
const principal = (c) => c.extras.filter((x) => x.tipo === 'bancada' && !x.alto && !x.janela).sort((a, b) => b.L - a.L)[0]

/** Peça na parede p com a frente livre de abertura (a perna do L soma o próprio retângulo). */
function pecaEm(p, s0, s1, P, topo) {
  return { tipo: 'bancada', p, parede: p.letra, s0, s1, L: s1 - s0, P, topo, pe: [ret(p, s0, s1, 0, P, 'bancada')], usos: [ret(p, s0, s1, P, P + REGRAS.abertura.bancada, 'frente: bancada')] }
}

/** A sala continua boa com a peça nova no lugar da velha: sem colisão, sem vão morto novo, com passagem e com os lugares. */
export function cabe(c, L, velha, nova, planta = L) {
  const outros = c.extras.filter((x) => x !== velha), extras = [...outros, nova], antes = { ...c }, depois = { ...c, extras }
  const pecas = [...c.corpo, ...c.tv.pe, ...outros.flatMap((x) => x.pe)], frentes = [...c.tv.usos, ...(c.aparador?.usos || []), ...outros.flatMap((x) => x.usos)]
  if (falhaNaPlanta(planta, nova.pe, nova.topo) || algum(nova.pe, pecas) || algum(nova.usos, pecas) || algum(nova.pe, frentes)) return false
  const vaos = (o) => L.ps.reduce((n, p) => n + vaosMortos(o, L, p).length, 0)
  return contaLugares(depois) >= Math.min(REGRAS.bancada.lugares, contaLugares(antes)) && vaos(depois) <= vaos(antes) && circulacao(depois, L).ok
}

/** A mesma parede de ponta a ponta do trecho livre, no comprimento que a passagem deixar. */
function corrida(c, L, x) {
  const F = REGRAS.bancada.formatos, sem = { ...c, extras: c.extras.filter((o) => o !== x) }
  for (let max = F.maxCorrida; max >= x.L + F.ganho; max -= 200) {
    const n = pecaNaParede(L, sem, 'bancada', { Lmin: x.L + F.ganho, Lmax: max, P: x.P, topo: x.topo, frente: REGRAS.abertura.bancada, paredes: [x.p] })
    if (n && cabe(c, L, x, n)) return n
  }
  return null
}

/** A bancada que chega ao canto dobra para a parede vizinha com um banco aberto. */
function noCanto(c, L, x) {
  const F = REGRAS.bancada.formatos, p = x.p, perto = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 5
  for (const fim of [false, true]) {
    if (fim ? x.s1 < p.comprimento - 1 : x.s0 > 1) continue
    const canto = p.mundo(fim ? p.comprimento : 0, 0), q = L.ps.find((o) => o !== p && (perto(o.mundo(0, 0), canto) || perto(o.mundo(o.comprimento, 0), canto)))
    // só no canto reto e nunca na parede da TV
    if (!q || q === c.T || x.L < F.perna + F.moduloMin) continue
    const dir = p.local(q.mundo(q.comprimento / 2, 0))
    if (Math.abs(dir[0] - (fim ? p.comprimento : 0)) > 5) continue
    for (let l = F.pernaMax; l >= F.pernaMin; l -= 100) {
      const [a, b] = fim ? [x.s1 - F.perna, x.s1] : [x.s0, x.s0 + F.perna], [u0, u1] = fim ? [a - REGRAS.abertura.bancada, a] : [b, b + REGRAS.abertura.bancada]
      const [m0, m1] = fim ? [x.s0, a] : [b, x.s1]
      const n = { ...x, canto: fim ? 'dir' : 'esq', perna: l, pe: [x.pe[0], ret(p, a, b, x.P, x.P + l, 'bancada')], usos: [ret(p, m0, m1, x.P, x.P + REGRAS.abertura.bancada, 'frente: bancada'), ret(p, u0, u1, x.P, x.P + l, 'frente: bancada')] }
      if (cabe(c, L, x, n)) return n
    }
  }
  return null
}

/** Banco na largura da janela, encostado na parede: a cortina desce só até o assento. */
function sobJanela(c, L, x) {
  const j = L.pl.aberturas.find((o) => o.tipo === 'janela'), p = j && L.ps[j.parede]
  if (!p || p === c.T || j.peitoril < x.topo + 50) return null
  const s0 = Math.max(0, j.x - REGRAS.cortina.sobra), s1 = Math.min(p.comprimento, j.x + j.largura + REGRAS.cortina.sobra)
  if (s1 - s0 < REGRAS.bancada.formatos.bancoMin) return null
  const n = { ...pecaEm(p, s0, s1, REGRAS.bancada.P, x.topo), janela: true }
  const semCortina = { ...L, zonas: { ...L.zonas, proibido: L.zonas.proibido.filter((z) => z.nome !== 'cortina') } }
  return cabe(c, L, x, n, semCortina) ? n : null
}

/** Móvel de 75 cm e mais raso, para apoiar atrás do sofá. */
function aparador(c, L, x) {
  const n = { ...pecaEm(x.p, x.s0, x.s1, REGRAS.aparador.P, REGRAS.aparador.A), alto: true }
  return cabe(c, L, x, n) ? n : null
}

/** As versões da bancada que cabem com o resto da sala no lugar, por formato. */
export function versoesDaBancada(c, L, estilo) {
  const x = principal(c)
  if (!x) return null
  // atrás do sofá solto ninguém senta: lá o banco com assento não entra
  const atras = x.p === c.T.oposta, so = estilo.sobra === 'nenhuma'
  const v = { reta: x, corrida: corrida(c, L, x), banco: !atras && x.L >= REGRAS.bancada.formatos.bancoMin ? x : null, canto: so ? null : noCanto(c, L, x), janela: sobJanela(c, L, x), aparador: so ? null : aparador(c, L, x) }
  return Object.fromEntries(Object.entries(v).filter(([, n]) => n))
}

/** Formato que a planta pede: atrás do sofá, apoio; ao lado dele, assento. */
function formatoDaPlanta(c, versoes) {
  const atras = versoes.reta.p === c.T.oposta, ordem = atras ? [...(c.aparador ? [] : ['aparador']), 'canto', 'corrida'] : ['canto', 'banco', 'corrida']
  return ordem.find((f) => versoes[f]) || 'reta'
}

/** Põe o formato na bancada (o pedido ou o que a planta escolhe) e diz quando o pedido não coube. */
export function formatarBancada(c, L, estilo) {
  if (c.bancadaFormato) return
  const versoes = versoesDaBancada(c, L, estilo)
  if (!versoes) return
  const pedido = L.bancadaFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes)
  if (pedido && !versoes[pedido]) c.bancadaNaoCoube = `${NOME_FORMATO_BANCADA[pedido]}: não coube nesta planta ou não combina com o estilo (ficou o que a planta escolheu)`
  c.extras = c.extras.map((x) => (x === versoes.reta ? { ...versoes[formato], formato } : x))
  c.bancadaFormato = formato
}
