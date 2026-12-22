// Formato da cama de solteiro pela planta: depois dos outros móveis, olha o que sobrou na parede ao longo da cama
// e decide entre painel com prateleira, painel na parede inteira, prateleira em L no canto ou nichos.
import { noComodo } from '../comum/comodo.js'
import { cruza, noGiro, ret } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_CAMA = ['reta', 'inteira', 'canto', 'nichos']
export const NOME_FORMATO_CAMA = { reta: 'painel com prateleira', inteira: 'painel na parede inteira', canto: 'prateleira em L no canto', nichos: 'nichos sobre a cama' }

/** Até onde o painel ao longo da cama cresce para o lado do pé, sem entrar em móvel, porta ou cortina. */
function faixaDoPainel(L, cm, pes) {
  const P = REGRAS.cama.painel, doPe = cm.lado === 'ini' ? cm.pS0 : cm.pS1, sinal = cm.lado === 'ini' ? -1 : 1
  const livre = (n) => {
    const s = doPe + sinal * n, r = ret(cm.p, Math.min(s, doPe), Math.max(s, doPe), 0, P, 'painel da cama')
    return s >= 0 && s <= cm.p.comprimento && noComodo(L.caixa, r) && !pes.some((o) => cruza(o, r))
      && !L.zonas.some((q) => (q.tipo === 'giro' ? noGiro(r, q) : q.tipo !== 'degrau' && cruza(r, q.r)))
  }
  let n = 0
  for (const passo of [10, 1]) while (livre(n + passo)) n += passo
  return { ganho: n, a: Math.min(doPe + sinal * n, cm.pS0), b: Math.max(doPe + sinal * n, cm.pS1) }
}

/** Os formatos que cabem nesta cama: solta não tem parede do lado, e no beliche nada fica na altura da cama de cima. */
function versoesDaCama(L, cm, pes) {
  if (cm.solta) return {}
  const faixa = faixaDoPainel(L, cm, pes), out = { reta: {} }
  if (faixa.ganho >= REGRAS.cama.formatos.ganhoParede) out.inteira = { faixa: { a: faixa.a, b: faixa.b } }
  return cm.beliche ? out : { ...out, canto: {}, nichos: {} }
}

/** Formato que a planta pede: sem estante de brinquedos, nichos; parede sobrando, painel inteiro; quarto pequeno, o canto. */
function formatoDaPlanta(L, c, versoes) {
  if (versoes.nichos && !c.estante) return 'nichos'
  if (versoes.inteira) return 'inteira'
  return versoes.canto && L.area <= REGRAS.cama.formatos.areaPequena ? 'canto' : 'reta'
}

/** Põe o formato em cada cama do quarto (o pedido ou o que a planta escolhe) e diz quando o pedido não coube. */
export function formatarCamas(L, c, pes) {
  const pedido = L.camaFormato
  c.camas = c.camas.map((cm) => {
    const versoes = versoesDaCama(L, cm, pes)
    if (!versoes.reta) return cm
    const formato = versoes[pedido] ? pedido : formatoDaPlanta(L, c, versoes)
    if (pedido && !versoes[pedido]) c.camaNaoCoube = `${NOME_FORMATO_CAMA[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
    return { ...cm, ...versoes[formato], formato }
  })
}
