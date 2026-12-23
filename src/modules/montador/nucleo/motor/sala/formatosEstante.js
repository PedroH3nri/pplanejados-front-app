// Formato da estante solta da sala pela planta: depois do arranjo escolhido, decide se ela corre até o fim da parede, ganha
// um nicho de leitura (só na sala de estar), um bar numa coluna ou dobra o canto em L.
import { cabe } from './formatosBancada.js'
import { pecaNaParede, ret } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_ESTANTE_SALA = ['reta', 'inteira', 'nicho', 'bar', 'canto']
export const NOME_FORMATO_ESTANTE_SALA = { reta: 'estante reta', inteira: 'estante na parede inteira', nicho: 'estante com nicho de leitura', bar: 'estante com bar', canto: 'estante em L no canto' }

/** A estante que muda de formato: a mais larga fora do painel da TV (com a janela como foco não há painel). */
const principal = (c) => c.extras.filter((x) => x.tipo === 'estante' && (c.tv.semFoco || !(x.p === c.T && x.lado))).sort((a, b) => b.L - a.L)[0]

/** Trecho de parede para uma estante, longe da parede da TV. */
function naParede(c, L, x, Lmin, Lmax, paredes) {
  const R = REGRAS.estante, sem = { ...c, extras: c.extras.filter((o) => o !== x) }
  return pecaNaParede(L, sem, 'estante', { Lmin, Lmax, P: R.P, topo: x?.topo || L.pe - R.topoFolga, frente: REGRAS.abertura.estante, paredes: paredes || L.ps.filter((p) => p !== c.T) })
}

/** A mesma parede, até onde o trecho livre e a passagem deixarem. */
function inteira(c, L, x) {
  const F = REGRAS.estante.formatos
  for (let max = F.maxInteira; max >= x.L + F.ganho; max -= 200) {
    const n = naParede(c, L, x, x.L + F.ganho, max, [x.p])
    if (n && cabe(c, L, x, n)) return { ...n, bar: x.bar }
  }
  return null
}

/** Assento entre as colunas, mais fundo que a estante: soma o avanço dele à planta. */
function comNicho(c, L, x) {
  const F = REGRAS.estante.formatos
  if (!c.semTv || x.L < F.nichoMin) return null
  const livre = x.L - F.assentoMin, duas = livre >= 2 * F.coluna[0], col = Math.round(Math.min(F.coluna[1], duas ? livre / 2 : livre))
  // com uma coluna só, o assento fica do lado mais perto da janela
  const j = L.zonas.janelas[0]?.r, d = (s) => { const [a, b] = x.p.mundo(s, 0); return j ? Math.hypot(a - (j.x0 + j.x1) / 2, b - (j.z0 + j.z1) / 2) : 0 }
  const lado = duas ? 'meio' : d(x.s0) <= d(x.s1) ? 'esq' : 'dir'
  const a = x.s0 + (lado === 'esq' ? 0 : col), b = x.s1 - (lado === 'dir' ? 0 : col)
  // o assento avança o que a passagem deixar; a estante baixa do orgânico sobe até o teto para levar as colunas
  for (const P of F.assentoP) {
    const n = { ...x, topo: Math.max(x.topo, L.pe - REGRAS.estante.topoFolga), assento: [a - x.s0, b - x.s0], assentoP: P, pe: [x.pe[0], ret(x.p, a, b, x.P, P, 'estante')], usos: [...x.usos, ret(x.p, a, b, x.P, P + REGRAS.abertura.estante, 'frente: estante')] }
    if (cabe(c, L, x, n)) return n
  }
  return null
}

/** A estante que chega ao canto dobra para a parede vizinha com prateleiras abertas. */
function noCanto(c, L, x) {
  const F = REGRAS.estante.formatos, p = x.p, perto = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 5
  if (x.L < F.canto) return null
  for (const fim of [false, true]) {
    if (fim ? x.s1 < p.comprimento - 1 : x.s0 > 1) continue
    const canto = p.mundo(fim ? p.comprimento : 0, 0), q = L.ps.find((o) => o !== p && (perto(o.mundo(0, 0), canto) || perto(o.mundo(o.comprimento, 0), canto)))
    if (!q || q === c.T || Math.abs(p.local(q.mundo(q.comprimento / 2, 0))[0] - (fim ? p.comprimento : 0)) > 5) continue
    for (let l = F.pernaMax; l >= F.pernaMin; l -= 100) {
      const [a, b] = fim ? [x.s1 - x.P, x.s1] : [x.s0, x.s0 + x.P], [m0, m1] = fim ? [x.s0, a] : [b, x.s1]
      const n = { ...x, canto: fim ? 'dir' : 'esq', perna: l, pe: [ret(p, x.s0, x.s1, 0, x.P, 'estante'), ret(p, a, b, x.P, x.P + l, 'estante')], usos: [ret(p, m0, m1, x.P, x.P + REGRAS.abertura.estante, 'frente: estante')] }
      if (cabe(c, L, x, n)) return n
    }
  }
  return null
}

/** As versões da estante que cabem com o resto da sala no lugar, por formato. */
export function versoesDaEstante(c, L, estilo) {
  const F = REGRAS.estante.formatos, x = principal(c)
  if (!x) return {}
  const v = { reta: x, inteira: inteira(c, L, x), nicho: comNicho(c, L, x), bar: x.L >= F.bar[0] && estilo.estanteTipo !== 'curva' ? { ...x, bar: true } : null, canto: noCanto(c, L, x) }
  return Object.fromEntries(Object.entries(v).filter(([, n]) => n))
}

/** Formato que a planta pede: bar nos estilos que têm um, leitura na sala de estar, senão a parede inteira. */
function formatoDaPlanta(c, versoes, estilo) {
  const ordem = estilo.extra === 'bar' ? ['bar'] : c.semTv ? ['nicho', 'inteira'] : estilo.tvLeve ? [] : ['inteira']
  return ordem.find((f) => versoes[f]) || 'reta'
}

/** Sala sem estante e o cliente pediu uma: procura um trecho de parede para ela. */
function estanteNova(c, L, pedido, estilo) {
  const F = REGRAS.estante.formatos, [min, max] = pedido === 'bar' ? F.bar : [pedido === 'nicho' ? F.nichoMin : REGRAS.estante.Lmin, REGRAS.estante.Lmax]
  for (let m = max; m >= min; m -= 200) {
    const n = naParede(c, L, estilo.estanteTipo === 'curva' ? { topo: REGRAS.estante.curva } : null, min, m)
    if (n && cabe(c, L, null, n)) return n
  }
  return null
}

/** Põe o formato na estante (o pedido ou o que a planta escolhe) e diz quando o pedido não coube. */
export function formatarEstanteDaSala(c, L, estilo) {
  if (c.estanteFormato) return
  const pedido = L.estanteFormato
  if (pedido && !principal(c)) { const n = estanteNova(c, L, pedido, estilo); if (n) c.extras = [...c.extras, n] }
  const versoes = versoesDaEstante(c, L, estilo)
  if (pedido && !versoes[pedido]) c.estanteNaoCoube = `${NOME_FORMATO_ESTANTE_SALA[pedido]}: não coube nesta planta ou não combina com o estilo (ficou o que a planta escolheu)`
  if (!versoes.reta) return
  const formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes, estilo)
  c.extras = c.extras.map((x) => (x === versoes.reta ? { ...versoes[formato], formato } : x))
  c.estanteFormato = formato
}
