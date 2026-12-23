// Formato da estante que fecha a sobra ao lado da mesa do casal: até o teto, com as prateleiras correndo por cima da
// mesa, a peça do estilo ou um banco baixo. A planta escolhe (olha a mesa e o guarda-roupa) e o pedido pode trocar.
import { fundoDoCorpo } from '../comum/ficha.js'
import { CAIXA, PAINEL, compativeis, falhaNaPlanta, ret } from './motor.js'
import { REGRAS } from './regras.js'

const E = 18

export const FORMATOS_ESTANTE = ['reta', 'torre', 'prateleiras', 'baixa']
export const NOME_FORMATO_ESTANTE = { reta: 'estante de nichos', torre: 'estante até o teto', prateleiras: 'prateleiras por cima da mesa', baixa: 'banco baixo' }

/** Topo da estante até o teto: o do guarda-roupa quando a mesa continua nele, senão a folga do teto. */
const topoDaTorre = (c, L) => c.mesa.integrada?.topo || L.pe - REGRAS.guarda.folgaTeto

/** As prateleiras correm da estante até a outra ponta da mesa: só com a parede livre em cima e numa chapa só. */
function prateleirasCabem(c, L, estilo, [s0, s1]) {
  const m = c.mesa, F = REGRAS.complemento.formatos, a = Math.min(s0, m.s0), b = Math.max(s1, m.s1)
  if (estilo.arcoMesa || !['reta', 'compacta', undefined].includes(m.formato) || b - a > REGRAS.mesa.formatos.chapa) return false
  const alto = { tipo: 'complemento', pe: [ret(m.p, a, b, 0, F.prateleira)], usos: [], prof: F.prateleira, topo: F.sobreArmario.at(-1) + 25 }
  return !falhaNaPlanta(L, alto) && [c.cama, c.tv, c.guarda].every((o) => o.ausente || compativeis({ ...o, usos: [] }, alto))
}

/** Formato da estante da sobra [s0, s1]: o pedido quando cabe, senão o que a mesa e o estilo pedem. */
export function formatoDaEstante(c, L, estilo, trecho) {
  const cabem = prateleirasCabem(c, L, estilo, trecho), pedido = L.estanteFormato
  if (pedido && (pedido !== 'prateleiras' || cabem)) return pedido
  if (c.mesa.formato === 'integrada') return 'torre'
  if (c.mesa.formato === 'compacta' && cabem) return 'prateleiras'
  // a mesa solta mantém a peça leve dos estilos que têm uma (banco, prateleiras de parede, tábuas)
  return estilo.compBaixo || estilo.compParede || estilo.compTabuas ? 'reta' : 'torre'
}

/** Altura do volume e fundos a tentar de cada formato (a torre junto do guarda-roupa segue o fundo dele). */
export function medidasDaEstante(formato, c, L, estilo) {
  const R = REGRAS.complemento
  if (formato === 'torre') return { A: topoDaTorre(c, L), fundos: c.mesa.integrada ? [c.mesa.prof, R.prof] : [R.prof] }
  if (formato === 'prateleiras') return { A: REGRAS.mesa.topo, fundos: [R.prof] }
  return { A: formato === 'baixa' || estilo.compBaixo ? R.formatos.banco : R.alturaMesa, fundos: [R.prof] }
}

/** Armário com portas da largura da sobra. */
const armario = (id, x, y, L, A, P, resto) => ({ ...CAIXA, id, tipo: 'caixa', x, y, z: 0, L, A, P, R: 0, N: 1, n: L > REGRAS.complemento.portaMax ? 2 : 1, ...resto })

/** Régua no canto da parede: afasta a porta do painel, do puxador ou da parede do lado, para ela abrir inteira. */
export function comRegua(els, w, canto) {
  const F = REGRAS.complemento.formatos
  return els.flatMap((e) => {
    const d = e.tipo !== 'caixa' ? 0 : canto === 'ini' ? F.regua - e.x : F.regua - (w - e.x - e.L)
    if (d <= 0) return [e]
    const caixa = { ...e, L: e.L - d, x: canto === 'ini' ? e.x + d : e.x }
    return [caixa, { ...PAINEL, id: `rg${e.id}`, orient: 'vertical', x: canto === 'ini' ? e.x : e.x + e.L - d, y: e.y + (e.R || 0), z: e.z + e.P - E, L: d, A: e.A - (e.R || 0), P: E, e: E, ...(e.cor ? { cor: e.cor } : {}) }]
  })
}

/** Fechamento até o teto, recuado, com a volta até a parede na ponta que fica à vista. */
function testeira(w, y, P, H, ladoSolto) {
  const z = P - 80, cor = 'contraste', A = H - y
  return [
    { ...PAINEL, id: 'ts', orient: 'vertical', x: 0, y, z, L: w, A, P: E, e: E, cor },
    ...(ladoSolto ? [{ ...PAINEL, id: 'tl', orient: 'lateral', x: ladoSolto === 'ini' ? 0 : w - E, y, z: 0, L: E, A, P: z, e: E, cor }] : []),
  ]
}

/** Estante até o teto: portas embaixo, nichos na altura da mão e armário fechado em cima (na linha do que passa sobre a mesa, quando há). */
export function pecasDaTorre(w, { A, P, pe, estilo, integrada = null, ladoSolto }, { estanteAberta, estanteMetalon }) {
  const pux = estilo.pux, corpoP = integrada ? Math.floor(fundoDoCorpo(P, estilo.puxGuarda || pux)) : P
  if (estilo.comp === 'metalon' && !integrada) {
    const base = REGRAS.complemento.alturaMesa
    return [...estanteMetalon(w, base, P, 4, true), armario('ea', 0, base, w, A - base, P, { puxModelo: pux }), ...testeira(w, A, P, pe, ladoSolto)]
  }
  const n = Math.round(A / 380) - 1, vao = (A - 100 - E) / (n + 1), y0 = integrada ? integrada.base - E : 100 + (n - 1) * vao, coroa = estilo.estanteClassica ? 30 : 0
  const els = estanteAberta(w, A, corpoP, n, 2).filter((e) => !(e.orient === 'horizontal' && e.y > y0 - 200 && e.y < A - E - 1))
  els.push({ ...els.find((e) => e.orient === 'horizontal'), id: 'hf', y: y0 })
  for (const e of els) if (e.id === 'fd') e.A = y0 - e.y
  // junto do guarda-roupa, as portas levam a cor e o puxador dele: o conjunto lê como um móvel só
  const frente = integrada ? { puxModelo: estilo.puxGuarda || pux, cor: undefined } : { puxModelo: pux, cor: estilo.caixa }
  for (const e of els) if (e.tipo === 'caixa') Object.assign(e, frente)
  return [...els, armario('ea', E, y0 + E, w - 2 * E, A - E - y0 - E, corpoP, frente), ...testeira(w, A + coroa, corpoP, pe, ladoSolto)]
}

/** Armário baixo na altura da mesa; as prateleiras de cima vêm com a mesa e correm até o fim dele. */
export function pecasDoArmarioBaixo(w, P, estilo, corTampo) {
  const TP = estilo.tampoE || 30, A = REGRAS.mesa.topo - TP
  return [
    { ...armario('ab', 0, 0, w, A, P, { puxModelo: estilo.puxGav || estilo.pux, cor: estilo.caixa }), R: REGRAS.estilo.rodape },
    { ...PAINEL, id: 'tp', orient: 'horizontal', x: 0, y: A, z: 0, L: w, A: TP, P, e: TP, cor: corTampo },
  ]
}

/** Quanto as prateleiras da mesa avançam para cada lado, sobre os armários baixos das sobras. */
export function avancoDasPrateleiras(c, sobras) {
  const s = sobras.filter((x) => x.formato === 'prateleiras')
  if (!s.length) return null
  const soma = (antes) => s.filter((x) => x.mv.inicio_mm < c.mesa.s0 === antes).reduce((n, x) => n + x.mv.largura_mm, 0)
  return { ini: soma(true), fim: soma(false) }
}

/** Diz quando o formato pedido não coube (ou quando não sobrou lugar ao lado da mesa). */
export function avisarEstante(c, L, sobras) {
  if (sobras.some((x) => x.formato === L.estanteFormato)) return
  c.estanteNaoCoube = `${NOME_FORMATO_ESTANTE[L.estanteFormato]}: não coube nesta planta (ficou o que a planta escolheu)`
}
