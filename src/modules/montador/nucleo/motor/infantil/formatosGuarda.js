// Formato do guarda-roupa do solteiro pela planta: depois do arranjo escolhido, olha a largura que coube, a sobra da
// parede e se a mesa ficou encostada nele, e decide entre correr, abrir, parede inteira ou com a mesa embutida.
import { altoLivre, cruza, noGiro, passagemLivre, ret, usoLivre } from './motor.js'
import { noComodo } from '../comum/comodo.js'
import { REGRAS } from './regras.js'

export const FORMATOS_GUARDA = ['reta', 'inteira', 'mesa', 'abrir']
export const NOME_FORMATO_GUARDA = { reta: 'guarda-roupa de correr', inteira: 'guarda-roupa até a parede', mesa: 'guarda-roupa com a mesa embutida', abrir: 'guarda-roupa com portas de abrir' }

/** O pé e a área de uso do guarda-roupa no trecho [s0, s1] da parede dele. */
const noTrecho = (g, s0, s1) => ({ s0, s1, w: s1 - s0, F: ret(g.p, s0, s1, 0, g.P, 'guarda-roupa'), U: ret(g.p, s0, s1, g.P, g.P + REGRAS.guarda.frente, 'frente do guarda-roupa') })

/** O guarda-roupa crescido dos dois lados até a parede ou o vizinho, ou null quando ganha pouco ou fecha a passagem da porta. */
function ateAParede(L, c, occ) {
  const g = c.guarda, F = REGRAS.guarda.formatos, { p } = g, outros = occ.filter((o) => o !== g.o && o.r !== g.U)
  const livre = (a, b) => a >= 0 && b <= p.comprimento && altoLivre(L, p, a, b, g.P, outros, true) && usoLivre(L, ret(p, a, b, g.P, g.P + REGRAS.guarda.frente, 'x'), outros)
  let a = g.s0, b = g.s1
  for (const n of [10, 1]) {
    while (b - a + n <= F.maxInteira && livre(a - n, a)) a -= n
    while (b - a + n <= F.maxInteira && livre(b, b + n)) b += n
  }
  const maior = noTrecho(g, a, b)
  return maior.w - g.w >= F.ganhoMin && passagemLivre(L, { ...c, guarda: { ...g, ...maior } }) ? maior : null
}

/** O armário que liga o guarda-roupa por cima da mesa encostada nele, ou null quando não há mesa ao lado ou algo alto no caminho. */
function sobreAMesa(L, c, occ) {
  const g = c.guarda, m = c.mesa, y0 = REGRAS.guarda.formatos.baseSobreMesa
  if (!m || m.p !== g.p || !(Math.abs(m.s0 - g.s1) < 1 || Math.abs(m.s1 - g.s0) < 1)) return null
  const r = ret(m.p, m.s0, m.s1, 0, g.P, 'armário sobre a mesa')
  const altos = [...occ.filter((o) => o.tipo === 'pe' && o.alto && o !== g.o).map((o) => o.r), ...c.aereos.map((o) => ret(o.p, o.s0, o.s1, 0, o.P, 'aéreo'))]
  if (!noComodo(L.caixa, r) || altos.some((o) => cruza(o, r)) || L.zonas.some((q) => (q.tipo === 'giro' ? noGiro(r, q) : q.tipo === 'cortina' && cruza(r, q.r)))) return null
  return { p: m.p, s0: m.s0, s1: m.s1, P: g.P, y0 }
}

/** Formato que a planta pede: mesa encostada vira um conjunto só; parede sobrando, até ela; vão curto abre em vez de correr. */
function formatoDaPlanta(versoes, g) {
  if (versoes.mesa) return 'mesa'
  if (versoes.inteira) return 'inteira'
  return g.w <= REGRAS.guarda.formatos.correrMin ? 'abrir' : 'reta'
}

/** Põe o formato no guarda-roupa (o pedido ou o que a planta escolhe) e diz quando o pedido não coube. */
export function formatarGuarda(L, c, occ) {
  const g = c.guarda, pedido = L.guardaFormato
  if (!g) return
  const inteira = ateAParede(L, c, occ), ponte = sobreAMesa(L, c, occ), curto = g.w <= REGRAS.guarda.formatos.correrMin
  const versoes = { reta: {}, abrir: { abre: true }, ...(inteira ? { inteira } : {}), ...(ponte ? { mesa: { ponte, abre: curto } } : {}) }
  const formato = versoes[pedido] ? pedido : formatoDaPlanta(versoes, g)
  if (pedido && !versoes[pedido]) c.guardaNaoCoube = `${NOME_FORMATO_GUARDA[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
  Object.assign(g, versoes[formato], { formato })
}
