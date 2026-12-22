// Formato da estante de brinquedos pela planta: depois dos outros móveis, olha a largura que sobrou na parede e decide
// entre a estante com armário em cima, com banco de leitura, ou a torre estreita quando só há um canto. Só a parte
// baixa, sem armário, fica para o pedido: a regra é aproveitar até o teto.
import { cruza, estanteCabe, passagemLivre, ret } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_ESTANTE = ['reta', 'banco', 'torre', 'baixa']
export const NOME_FORMATO_ESTANTE = { reta: 'estante com armário em cima', banco: 'estante com banco de leitura', torre: 'torre estreita de brinquedos', baixa: 'estante baixa' }

/** O pé e a frente de uso da estante no trecho [s0, s1] da parede. */
const noTrecho = (p, s0, s1) => {
  const P = REGRAS.estante.P
  return { p, s0, s1, w: s1 - s0, P, F: ret(p, s0, s1, 0, P, 'estante'), U: ret(p, s0, s1, P, P + REGRAS.pessoa, 'frente da estante') }
}

/** Tudo o que já ocupa o quarto depois de o guarda-roupa e a cama ganharem o formato deles (sem a própria estante). */
function ocupado(c, occ) {
  const g = c.guarda, e = c.estante
  const base = occ.filter((o) => o !== g?.o && o !== e?.o && !(o.tipo === 'uso' && (o.r === g?.U || o.r === e?.U)))
  const pe = (p, s0, s1, P, nome, r) => ({ tipo: 'pe', alto: true, p, s0, s1, P, r: r || ret(p, s0, s1, 0, P, nome) })
  return [...base, ...(g ? [pe(g.p, g.s0, g.s1, g.P, 'guarda-roupa', g.F), { tipo: 'uso', r: g.U }] : []),
    ...c.aereos.map((a) => pe(a.p, a.s0, a.s1, a.P, 'aéreo')), ...(g?.ponte ? [pe(g.ponte.p, g.ponte.s0, g.ponte.s1, g.ponte.P, 'armário sobre a mesa')] : []),
    ...c.camas.filter((cm) => cm.faixa).map((cm) => pe(cm.p, cm.faixa.a, cm.faixa.b, REGRAS.cama.painel, 'painel da cama'))]
}

/** Sobra entre a torre e o vizinho (ou a parede) que viraria vão de limpar: de 1 a 449. */
function vaoMorto(p, s0, s1, occ) {
  const pes = occ.filter((o) => o.tipo === 'pe' && o.p === p && !o.suspenso)
  const antes = s0 - Math.max(0, ...pes.filter((o) => o.s1 <= s0 + 1).map((o) => o.s1))
  const depois = Math.min(p.comprimento, ...pes.filter((o) => o.s0 >= s1 - 1).map((o) => o.s0)) - s1
  return [antes, depois].some((v) => v > 1 && v < REGRAS.vaoMorto)
}

/** A torre mais larga que cabe encostada num canto ou num móvel, sem tirar a área de brincar nem fechar a passagem. */
function torreNoCanto(L, c, occ) {
  for (const w of REGRAS.estante.formatos.torre) for (const p of L.ps) {
    const pontas = occ.filter((o) => o.tipo === 'pe' && o.p === p).flatMap((o) => [o.s1, o.s0 - w])
    for (const s0 of [...new Set([0, p.comprimento - w, ...pontas])]) {
      const t = noTrecho(p, s0, s0 + w)
      if (!estanteCabe(L, p, t.s0, t.s1, occ) || vaoMorto(p, t.s0, t.s1, occ)) continue
      if (c.brincar && cruza(t.F, c.brincar)) continue
      if (passagemLivre(L, { ...c, estante: t })) return t
    }
  }
  return null
}

/** Lado do banco: o que encosta na parede do canto (dá para recostar); sem canto, o início. */
const ladoDoBanco = (e) => (e.s0 >= 1 && e.s1 > e.p.comprimento - 1 ? 'fim' : 'ini')

/** Os formatos que cabem na estante escolhida: o banco precisa de largura; só a parte baixa cabe sempre. */
const versoesDaEstante = (e) => ({ reta: {}, baixa: { y1: REGRAS.estante.A }, ...(e.w >= REGRAS.estante.formatos.bancoMin ? { banco: { banco: ladoDoBanco(e) } } : {}) })

/** Põe o formato na estante (o pedido ou o que a planta escolhe), ou a torre quando nenhuma parede tinha 800 livres. */
export function formatarEstante(L, c, occ, { quer, topo }) {
  if (!quer) return
  const pedido = L.estanteFormato, tiraDosAltos = () => c.altos.splice(c.altos.indexOf(c.estante), 1)
  if (!c.estante || pedido === 'torre') {
    const torre = torreNoCanto(L, { ...c, estante: null }, ocupado(c, occ))
    if (torre) {
      if (c.estante) tiraDosAltos()
      c.estante = { ...torre, tipo: 'estante', y0: 0, y1: topo, formato: 'torre' }
      c.altos.push(c.estante)
    }
  }
  if (c.estante && c.estante.formato !== 'torre') {
    const versoes = versoesDaEstante(c.estante), formato = versoes[pedido] ? pedido : versoes.banco ? 'banco' : 'reta'
    if (formato === 'baixa') tiraDosAltos()
    Object.assign(c.estante, versoes[formato], { formato })
  }
  if (pedido && c.estante?.formato !== pedido) c.estanteNaoCoube = `${NOME_FORMATO_ESTANTE[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
}
