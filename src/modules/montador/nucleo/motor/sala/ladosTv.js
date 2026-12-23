// Os dois lados da TV com a mesma largura (Pedro, 23/12): a TV e a roda de conversa andam juntas até as laterais empatarem,
// e a largura para no que o estilo pede. O que sobra é parede livre de verdade, nunca um vão morto.
import { algum, circulacao, falhaNaPlanta, ret, vaosMortos } from './motor.js'
import { REGRAS } from './regras.js'

const ALTURA_DO_SOFA = 850, PASSO = 25, LARGURA_MINIMA = 400

/** A peça (ou o arranjo) andando d milímetros ao longo da parede da TV. */
function andar(o, d, dx, dz) {
  const anda = (rs) => rs?.map((r) => ({ ...r, x0: r.x0 + dx, x1: r.x1 + dx, z0: r.z0 + dz, z1: r.z1 + dz }))
  const n = { ...o }
  for (const k of ['s', 's0', 's1']) if (typeof o[k] === 'number') n[k] = o[k] + d
  if (o.assento) n.assento = o.assento.map((s) => s + d)
  if (o.pe) n.pe = anda(o.pe)
  if (o.usos) n.usos = anda(o.usos)
  return n
}

/** Acompanha o sofá (pufe, balcão e luminária da roda), em vez de ficar encostado numa parede. */
const daRoda = (x, T) => x.p === T && (x.tipo === 'pufe' || x.tipo === 'balcao' || !!x.integrada)

/** O arranjo inteiro (TV, sofá, mesa, laterais, poltronas) andando d ao longo da parede da TV. */
function andarArranjo(c, d) {
  if (!d) return { ...c }
  const T = c.T, [ax, az] = T.mundo(0, 0), [bx, bz] = T.mundo(d, 0), m = (o) => o && andar(o, d, bx - ax, bz - az)
  return {
    ...c, s: c.s + d, tv: m(c.tv), sofa: m(c.sofa), mesa: m(c.mesa), aparador: m(c.aparador), laterais: c.laterais.map(m), poltronas: c.poltronas.map(m),
    corpo: andar({ pe: c.corpo }, d, bx - ax, bz - az).pe, extras: c.extras.map((x) => (daRoda(x, T) ? m(x) : x)),
  }
}

/** A lateral com a largura w, encostada no painel. */
export function lateral(x, tv, w) {
  const [s0, s1] = x.lado === 'esq' ? [tv.s - tv.W / 2 - w, tv.s - tv.W / 2] : [tv.s + tv.W / 2, tv.s + tv.W / 2 + w], frente = x.usos[0], fundo = x.p.local([(frente.x0 + frente.x1) / 2, (frente.z0 + frente.z1) / 2])[1]
  return { ...x, s0, s1, L: w, pe: [ret(x.p, s0, s1, 0, x.P, x.pe[0].nome)], usos: [ret(x.p, s0, s1, x.P, 2 * fundo - x.P, frente.nome)] }
}

/** A sala continua de pé com o arranjo nesta posição: nada na porta, nada batendo, sem vão morto novo e com passagem. */
function continuaBoa(n, antes, L) {
  const pecas = n.extras.flatMap((x) => x.pe), presas = n.extras.filter((x) => !daRoda(x, n.T))
  const [x, y] = [n.s - n.tv.W / 2, n.s + n.tv.W / 2]
  if (x < -1 || y > n.T.comprimento + 1 || falhaNaPlanta(L, n.tv.pe, L.pl.pe_direito - 200)) return false
  if (n.s !== antes.s && falhaNaPlanta(L, n.corpo, ALTURA_DO_SOFA) && !falhaNaPlanta(L, antes.corpo, ALTURA_DO_SOFA)) return false
  if (n.s !== antes.s && (algum(n.corpo, presas.flatMap((e) => e.pe)) || algum(n.corpo, presas.flatMap((e) => e.usos)) || algum(n.corpo, n.faixasLivres || []))) return false
  if (algum(n.tv.pe, pecas)) return false
  const vaos = (q) => L.ps.reduce((k, p) => k + vaosMortos(q, L, p).length, 0)
  return vaos(n) <= vaos(antes) && circulacao(n, L).ok
}

/** As duas laterais da TV com a mesma largura (até `teto`), ou null quando a planta não deixa. */
export function igualarLados(c, L, teto = Infinity) {
  const T = c.T, par = c.extras.filter((x) => x.p === T && (x.tipo === 'estante' || x.tipo === 'rackLado') && x.lado)
  if (par.length !== 2) return null
  const [e, d] = ['esq', 'dir'].map((k) => par.find((x) => x.lado === k)), meio = (d.L - e.L) / 2
  const passos = [0, meio]
  for (let q = PASSO; q < Math.abs(meio); q += PASSO) passos.push(Math.sign(meio) * q)
  const opcoes = passos.flatMap((q) => {
    const cabe = Math.min(e.L + q, d.L - q), max = Math.max(e.L + q, d.L - q)
    return [...new Set([cabe, teto, cabe - REGRAS.vaoMorto, max - REGRAS.vaoMorto])].filter((w) => w >= LARGURA_MINIMA && w <= cabe + 0.1 && w <= teto).map((w) => ({ q, w }))
  }).sort((a, b) => b.w - a.w || Math.abs(a.q) - Math.abs(b.q))
  for (const { q, w } of opcoes) {
    const base = andarArranjo(c, q), n = { ...base, extras: base.extras.map((x) => (x.lado && par.some((o) => o.lado === x.lado && o.tipo === x.tipo && x.p === T) ? lateral(x, base.tv, w) : x)) }
    if (continuaBoa(n, c, L)) return n
  }
  return null
}
