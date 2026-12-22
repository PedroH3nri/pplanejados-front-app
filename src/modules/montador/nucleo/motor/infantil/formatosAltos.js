// Formato dos armários altos do solteiro pela planta: depois do guarda-roupa, olha o que ficou ao lado do armário
// sobre a bicama e se a mesa é em L, e decide se os altos viram uma ponte só ou se as prateleiras dobram o canto.
import { cruza, janelaNa, noGiro, ret, tapaJanela } from './motor.js'
import { noComodo, vizinhaDe } from '../comum/comodo.js'
import { REGRAS } from './regras.js'

export const FORMATOS_ALTOS = ['reta', 'ponte', 'canto']
export const NOME_FORMATO_ALTOS = { reta: 'armários altos separados', ponte: 'armários altos em ponte', canto: 'prateleiras em L sobre a mesa' }

const encosta = (a, b) => a.p === b.p && (Math.abs(a.s1 - b.s0) < 1 || Math.abs(a.s0 - b.s1) < 1)

/** O trecho alto [s0, s1] × fundo P da parede está livre de porta, cortina, janela e das peças altas de `outros`? */
function altoVago(L, p, s0, s1, P, outros) {
  const r = ret(p, s0, s1, 0, P, 'alto')
  return noComodo(L.caixa, r) && !janelaNa(L, p, s0, s1, L.pe) && !tapaJanela(L, r) && !outros.some((o) => cruza(o, r))
    && !L.zonas.some((q) => (q.tipo === 'giro' ? noGiro(r, q) : q.tipo !== 'degrau' && cruza(r, q.r)))
}

/** Vista de cima das peças altas do quarto, menos as que vão mudar. */
const pesAltos = (c, menos) => c.altos.filter((x) => !menos.includes(x)).map((x) => ret(x.p, x.s0, x.s1, 0, x.P, x.tipo))

/** O armário sobre a bicama no fundo do guarda-roupa vizinho (frentes no mesmo plano), ou null. */
function ateOGuardaRoupa(L, c) {
  const g = c.guarda, a = g && c.aereos.find((x) => encosta(x, g))
  return a && altoVago(L, a.p, a.s0, a.s1, g.P, pesAltos(c, [a])) ? { aereo: a, P: g.P } : null
}

/** O armário sobre a bicama seguindo por cima da mesa vizinha, ou null. */
function ateAMesa(L, c) {
  const m = c.mesa, a = m && !c.sobre.embutida && c.aereos.find((x) => encosta(x, m))
  if (!a || !altoVago(L, a.p, m.s0, m.s1, a.P, pesAltos(c, [a, c.sobre]))) return null
  return { aereo: a, s0: Math.min(a.s0, m.s0), s1: Math.max(a.s1, m.s1), mesa: true }
}

/** Prateleiras sobre o braço da mesa em L: seguem as da mesa pela parede do canto, ou null sem parede livre. */
function sobreOBraco(L, c) {
  const m = c.mesa
  if (!m?.braco) return null
  const { P } = REGRAS.sobre.canto, fim = m.P + m.braco.L, ini = m.braco.lado === 'ini'
  const p = vizinhaDe(L.ps, m.p, ini ? -1 : 1), [s0, s1] = ini ? [p.comprimento - fim, p.comprimento - REGRAS.sobre.P] : [REGRAS.sobre.P, fim]
  return altoVago(L, p, s0, s1, P, pesAltos(c, [])) ? { p, s0, s1, P } : null
}

/** O que a planta permite ligar entre os formatos pedidos. */
const ligacoes = (L, c, quais) => ({ ponte: quais.includes('ponte') ? ateOGuardaRoupa(L, c) || ateAMesa(L, c) : null, canto: quais.includes('canto') ? sobreOBraco(L, c) : null })

/** Liga os altos (o pedido ou tudo o que a planta permite) e diz quando o pedido não coube. */
export function formatarAltos(L, c) {
  const pedido = L.altosFormato, pedidas = pedido ? ligacoes(L, c, [pedido]) : null
  const coube = pedido === 'reta' || pedidas?.ponte || pedidas?.canto, { ponte, canto } = coube ? pedidas : ligacoes(L, c, FORMATOS_ALTOS)
  if (ponte) {
    const { aereo, mesa, ...medidas } = ponte
    Object.assign(aereo, medidas, { ponte: mesa ? 'mesa' : 'guarda' })
    // o armário da ponte passa por cima da mesa: a peça do estilo para embaixo dele
    if (mesa) {
      c.altos.splice(c.altos.indexOf(c.sobre), 1)
      Object.assign(c.sobre, { y1: aereo.y0, embutida: true })
    }
  }
  if (canto) c.prateleiraCanto = canto
  c.altosFormatos = [ponte && 'ponte', canto && 'canto'].filter(Boolean)
  if (pedido && !coube) c.altosNaoCouberam = `${NOME_FORMATO_ALTOS[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
}
