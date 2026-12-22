// Formato da escrivaninha do casal pela planta: depois do guarda-roupa, olha o que sobrou na parede da mesa
// e decide entre reta, junto do guarda-roupa, bancada corrida ou compacta suspensa (penteadeira só pelo pedido).
import { acessivel, compativeis, cortina, falhaNaPlanta, ret } from './motor.js'
import { crescer, semVaoMorto } from './formatosGuarda.js'
import { REGRAS } from './regras.js'

export const FORMATOS_MESA = ['reta', 'integrada', 'corrida', 'compacta', 'penteadeira']
export const NOME_FORMATO_MESA = { reta: 'escrivaninha reta', integrada: 'escrivaninha junto do guarda-roupa', corrida: 'bancada corrida', compacta: 'escrivaninha compacta', penteadeira: 'penteadeira' }

/** O que já ocupa o quarto além da mesa. */
function vizinhos(c, L) {
  const itens = [c.cama, c.tv, c.guarda].filter((o) => !o.ausente).concat(c.extras || []), ct = cortina(L, c.cama.ausente ? null : c.cama)
  if (!ct) return itens
  const p = L.ps.find((x) => x.letra === ct.mv.parede)
  return [...itens, { tipo: 'cortina', pe: [ret(p, ct.mv.inicio_mm, ct.mv.inicio_mm + ct.mv.largura_mm, 0, ct.mv.profundidade_mm, 'cortina')], usos: [] }]
}

/** Mesa no trecho [a, b] da parede dela, com o fundo dado e a área da cadeira na frente. */
const trecho = (m, a, b, prof = m.prof) => ({ ...m, s0: a, s1: b, L: b - a, prof, pe: [ret(m.p, a, b, 0, prof, 'mesa')], usos: [ret(m.p, a, b, prof, prof + REGRAS.frente.mesa, 'cadeira')] })

/** Mesa colada no guarda-roupa: fecha a folga entre os dois e continua o armário por cima, na mesma linha e fundo. */
function versaoIntegrada(c, L, viz) {
  const F = REGRAS.mesa.formatos, m = c.mesa, g = c.guarda
  if (g.ausente || ['tv', 'L'].includes(g.formato) || g.p !== m.p) return null
  const lado = m.s0 >= g.s1 - 1 ? 'esq' : 'dir', folga = lado === 'esq' ? m.s0 - g.s1 : g.s0 - m.s1
  if (folga < -1 || folga >= REGRAS.vaoMorto) return null
  const v = trecho(m, lado === 'esq' ? g.s1 : m.s0, lado === 'esq' ? m.s1 : g.s0, g.prof)
  // o conjunto é alto: a planta (janela, entrada) e os vizinhos precisam aceitar um móvel até em cima
  const alto = { ...v, tipo: 'guarda', topo: g.topo }
  if (falhaNaPlanta(L, alto) || !viz.every((o) => o === g || compativeis(o, alto))) return null
  return { ...v, integrada: { lado, topo: g.topo, base: F.baseAlto } }
}

/** Bancada que ocupa a parede livre, com o posto de trabalho do lado da janela e o armário baixo do outro. */
function versaoCorrida(c, L, viz) {
  const F = REGRAS.mesa.formatos, m = c.mesa
  if (m.p === c.tv.p) return null
  const [a, b] = semVaoMorto(m, m.p, crescer((x, y) => trecho(m, x, y), L, viz, m.p, m.s0, m.s1, { limite: F.maxCorrida }))
  if (b - a < F.minCorrida || b - a < m.L + F.ganhoCorrida) return null
  const v = trecho(m, a, b), dist = (s) => Math.min(...L.zonas.janelas.map((j) => { const [x, z] = m.p.mundo(s, 0); return Math.hypot(x - (j.r.x0 + j.r.x1) / 2, z - (j.r.z0 + j.r.z1) / 2) }))
  return { ...v, posto: L.zonas.janelas.length && dist(b) < dist(a) ? 'fim' : 'ini' }
}

/** As versões da mesa que cabem com o resto do quarto no lugar, por formato. */
export function versoesDaMesa(c, L, estilo = {}) {
  const m = c.mesa, F = REGRAS.mesa.formatos, viz = vizinhos(c, L), versoes = { reta: m, penteadeira: m }
  // o tijolinho afasta os móveis do canto: o conjunto com o guarda-roupa ficaria com fresta
  const integrada = estilo.paredeTv === 'tijolo' ? null : versaoIntegrada(c, L, viz), corrida = versaoCorrida(c, L, viz)
  if (integrada) versoes.integrada = integrada
  if (corrida) versoes.corrida = corrida
  if (m.L <= F.maxCompacta) versoes.compacta = trecho(m, m.s0, m.s1, F.profCompacta)
  return Object.fromEntries(Object.entries(versoes).filter(([k, v]) => v === m || acessivel({ ...c, mesa: v }, L).ok))
}

/** Formato que a planta pede: mesa ao lado do guarda-roupa vira um móvel só; parede livre, bancada; mesa curta, compacta. */
function formatoDaPlanta(c, versoes, temEstante) {
  if (versoes.integrada) return 'integrada'
  if (versoes.corrida) return 'corrida'
  return c.mesa.L <= REGRAS.mesa.formatos.curta && versoes.compacta && !temEstante ? 'compacta' : 'reta'
}

/** Quanto o arco do orgânico passa da mesa de cada lado: igual dos dois lados e sem entrar na parede, no vizinho ou na estante. */
export function sobraDoArco(c, L, sobras) {
  const m = c.mesa, S = REGRAS.mesa.sobraArco
  const viz = [...vizinhos(c, L), ...sobras.map((x) => ({ tipo: 'complemento', pe: x.pe, usos: [] }))].map((o) => ({ ...o, usos: [], pe: [...o.pe, ...(o.fino || [])] }))
  const cabe = (a, b) => a >= 0 && b <= m.p.comprimento && !falhaNaPlanta(L, { pe: [ret(m.p, a, b, 0, 30)], usos: [], prof: 30, topo: 2300 }) && viz.every((o) => compativeis(o, { tipo: 'arco', pe: [ret(m.p, a, b, 0, 30)], usos: [] }))
  return cabe(m.s0 - S, m.s0) && cabe(m.s1, m.s1 + S) ? S : 0
}

/** Troca a mesa da combinação pela versão pedida (ou a que a planta escolhe) e diz quando a pedida não coube. */
export function formatarMesa(c, L, estilo, sobras = []) {
  if (c.mesa.ausente || c.mesa.formato) return
  const temEstante = !!estilo.mesaEmbutida && sobras.some((x) => x.mv.nome.startsWith('Estante') && x.mv.parede === c.mesa.parede)
  const versoes = versoesDaMesa(c, L, estilo), pedido = L.mesaFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes, temEstante)
  if (pedido && !versoes[pedido]) c.mesaNaoCoube = `${NOME_FORMATO_MESA[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
  c.mesa = { ...versoes[formato], formato }
  if (formato === 'integrada') c.guarda = { ...c.guarda, sobreMesa: { x0: c.mesa.s0, x1: c.mesa.s1, base: c.mesa.integrada.base, lado: c.mesa.integrada.lado } }
}
