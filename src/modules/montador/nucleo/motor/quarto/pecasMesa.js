// Peças da escrivaninha do casal nos formatos escolhidos pela planta; a reta é montada no motor.
import { fundoDoCorpo } from '../comum/ficha.js'
import { APARELHO, CAIXA, PAINEL } from './motor.js'
import { REGRAS } from './regras.js'

const E = 18
const GAVETAS = { tipo: 'gaveteiro', trilho: 'telescopico', n: 0 }

/** Prateleira de parede com fita de LED embaixo. */
const prateleiraComLed = (id, cor, x, y, L, P, z = 0) => [
  { ...PAINEL, id, orient: 'horizontal', x, y, z, L, A: 25, P, e: 25, cor },
  { ...APARELHO, id: `${id}l`, ap: 'ledbarra', x: x + 40, y: y - 6, z: z + P - 50, L: L - 80, A: 6, P: 30 },
]

/**
 * Junto do guarda-roupa: o tampo encosta na lateral dele, a lateral da outra ponta sobe até o alto e o armário
 * de cima (que vem na ficha do guarda-roupa) fecha o nicho. Fundo de madeira e prateleira com luz para a mesa.
 */
function integrada(m, { A_, corTampo, corGaveta }, H) {
  const R = REGRAS.mesa, { lado, topo, base } = m.integrada, esq = lado === 'esq', xl = esq ? m.L - E : 0, x0 = esq ? 0 : E, w = m.L - E
  const RG = R.gavetaSuspensa, comGaveta = w - RG.L >= R.pernasLivres, xg = esq ? xl - RG.L : E
  return { els: [
    { ...PAINEL, id: 'lt', orient: 'lateral', x: xl, y: 0, z: 0, L: E, A: topo, P: m.prof, e: E, cor: 'frente' },
    { ...PAINEL, id: 'fn', orient: 'vertical', x: x0, y: R.topo, z: 0, L: w, A: base - R.topo, P: 6, e: 6, cor: A_.nicho || 'madeira' },
    ...prateleiraComLed('pi', corTampo, x0, R.formatos.prateleiraJunto, w, 250, 6),
    { ...PAINEL, id: 'sr', orient: 'horizontal', x: x0, y: H - 40, z: 0, L: comGaveta ? w - RG.L : w, A: 40, P: 40, e: 40, cor: corTampo, ...(comGaveta && !esq ? { x: E + RG.L } : {}) },
    ...(comGaveta ? [{ ...CAIXA, ...GAVETAS, id: 'gv', x: xg, y: H - RG.A, z: 0, L: RG.L, A: RG.A, P: m.prof - 50, R: 0, G: 2, puxModelo: A_.puxGav || A_.pux, cor: corGaveta }] : []),
  ], tampo: [x0, w], livre: comGaveta ? (esq ? [0, xg] : [E + RG.L, m.L]) : [x0, x0 + w] }
}

/** Bancada corrida (tampo maior que a chapa emenda em cima do gaveteiro): posto de trabalho perto da janela, gaveteiro que apoia o tampo e armário baixo, com prateleiras em cima deles. */
function corrida(m, { A_, corTampo, corGaveta, pe }, H) {
  const F = REGRAS.mesa.formatos, wg = F.gaveteiro, resto = m.L - wg, posto = resto - F.armario[0] >= F.posto ? Math.max(F.posto, resto - F.armario[1]) : resto
  const wa = resto - posto, ini = m.posto === 'ini', espelha = (x, w) => (ini ? x : m.L - x - w), R = REGRAS.estilo.rodape, pux = A_.puxGav || A_.pux, P = Math.floor(fundoDoCorpo(m.prof, pux))
  const baixo = { y: 0, z: 0, A: H, P, R, puxModelo: pux, cor: corGaveta }, xs = espelha(posto, wg + wa)
  return { els: [
    ...pe(ini ? 0 : null),
    { ...CAIXA, ...GAVETAS, id: 'gv', x: espelha(posto, wg), L: wg, G: 3, ...baixo },
    ...(wa ? [{ ...CAIXA, id: 'ab', tipo: 'caixa', x: espelha(posto + wg, wa), L: wa, ...baixo, N: 1, n: wa > REGRAS.complemento.portaMax ? 2 : 1 }] : []),
    ...prateleiraComLed('pa', corTampo, xs, F.prateleira - 200, wg + wa, 250), ...prateleiraComLed('pb', corTampo, xs, F.prateleira + 150, wg + wa, 250),
  ], tampo: [0, m.L], emenda: m.L > F.chapa ? espelha(posto + wg / 2, 0) : null, livre: ini ? [30, posto] : [m.L - posto, m.L - 30], posto: [espelha(0, posto), posto] }
}

/** Duas prateleiras com luz por cima da mesa, que correm sobre os armários baixos das sobras quando há. */
export function prateleirasDaMesa(m, cor, z = 0) {
  const { ini = 0, fim = 0 } = m.avanco || {}, F = REGRAS.complemento.formatos
  return (m.avanco ? F.sobreArmario : F.alturas).flatMap((y, i) => prateleiraComLed(i ? 'pb' : 'pa', cor, -ini, y, m.L + ini + fim, F.prateleira, z))
}

/** Compacta: tampo raso preso na parede por mão francesa, chão livre, gaveta rasa e duas prateleiras. */
function compacta(m, { A_, corTampo, corGaveta }, H, z) {
  const F = REGRAS.mesa.formatos, h = F.maoFrancesa, wg = REGRAS.mesa.gavetaSuspensa.L, comGaveta = m.L - 180 - wg >= 600
  const mao = (id, x) => ({ ...PAINEL, id, orient: 'lateral', x, y: H - h, z: 0, L: 30, A: h, P: m.prof - 100, e: 30, cor: corTampo })
  return { els: [
    mao('mfi', 60), mao('mff', m.L - 90),
    ...(comGaveta ? [{ ...CAIXA, ...GAVETAS, id: 'gv', x: m.L - 90 - wg, y: H - 120, z: 0, L: wg, A: 120, P: m.prof - 40, R: 0, G: 1, puxModelo: A_.puxGav || A_.pux, cor: corGaveta }] : []),
    ...prateleirasDaMesa(m, corTampo, z),
  ], tampo: [0, m.L], livre: comGaveta ? [90, m.L - 90 - wg] : [90, m.L - 90] }
}

/** Espelho com luz da penteadeira, no eixo da cadeira. */
export function espelhoDaPenteadeira(A_, eixo, z) {
  const L = 700
  return { ...APARELHO, id: 'esp', ap: 'espelhobanho', x: Math.round(eixo - L / 2), y: 850, z, L, A: 900, P: 25, formato: A_.arcoMesa ? 'arco' : A_.metalon ? 'retangular' : 'redondo', moldura: A_.metalon ? 'preta' : 'madeira', led: true }
}

/** Estrutura da mesa no formato escolhido (null na reta e na penteadeira, que usam a estrutura do estilo). */
export function estruturaDoFormato(m, acab, H, z = 0) {
  return { integrada, corrida, compacta }[m.formato]?.(m, acab, H, z) || null
}
