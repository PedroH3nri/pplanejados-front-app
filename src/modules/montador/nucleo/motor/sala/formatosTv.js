// Formato da parede da TV da sala pela planta: depois do arranjo escolhido, olha o comprimento da parede e o que sobrou de
// cada lado do painel e decide entre estantes dos dois lados, em ponte sobre a TV, de um lado só, rack corrido ou só o painel.
import { circulacao, colide, ladosDoPainel, ret, vaosMortos } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_TV_SALA = ['parede', 'ponte', 'lado', 'baixa', 'compacta']
export const NOME_FORMATO_TV_SALA = { parede: 'estantes dos dois lados da TV', ponte: 'armário em ponte sobre a TV', lado: 'estante de um lado só', baixa: 'rack corrido na parede', compacta: 'só painel e rack' }

/** Estilos cuja parede da TV leva estantes altas; os outros são de rack baixo. */
const COM_ESTANTE = ['paredao', 'metalon', 'builtins', 'tabuas']

/** Pedaço de rack baixo que continua o do painel até o fim do trecho livre (no máximo o que o formato pede). */
function rackAoLado(T, { lado, s0, s1 }, max) {
  const F = REGRAS.tv.formatos, L = s1 - s0
  // para antes do fim só quando sobra espaço de verdade; senão encosta e não deixa vão
  const curto = L - max >= REGRAS.vaoMorto
  const [a, b] = !curto ? [s0, s1] : lado === 'esq' ? [s1 - max, s1] : [s0, s0 + max]
  return { tipo: 'rackLado', lado, p: T, parede: T.letra, s0: a, s1: b, L: b - a, P: F.prof, topo: F.topo, pe: [ret(T, a, b, 0, F.prof, 'rack')], usos: [ret(T, a, b, F.prof, F.prof + REGRAS.abertura.rack, 'frente do rack')] }
}

/** Lado que fica baixo na estante de um lado só: o da janela, para a luz entrar; sem janela, o mais curto. */
function ladoBaixo(L, T, altos) {
  const centro = (o) => T.local(L.ps[o.parede].mundo(o.x + o.largura / 2, 0))[0], j = L.pl.aberturas.find((o) => o.tipo === 'janela')
  if (j) return centro(j) < T.comprimento / 2 ? 'esq' : 'dir'
  return altos.length === 2 && altos[0].L > altos[1].L ? 'dir' : 'esq'
}

/** As versões da parede da TV que cabem com o resto da sala no lugar, por formato. */
export function versoesDaTvSala(c, L, estilo) {
  const T = c.T, F = REGRAS.tv.formatos, resto = c.extras.filter((x) => !(x.tipo === 'estante' && x.p === T))
  const altos = c.extras.filter((x) => x.tipo === 'estante' && x.p === T && x.lado), baixos = ladosDoPainel(L, c, { topo: F.topo, P: F.prof, frente: REGRAS.abertura.rack })
  const versoes = { compacta: { extras: resto } }
  if (altos.length === 2) Object.assign(versoes, { parede: { extras: c.extras }, ponte: { extras: c.extras } })
  const baixo = ladoBaixo(L, T, altos), alto = altos.find((x) => x.lado !== baixo) || altos[0], rack = alto && baixos.find((x) => x.lado !== alto.lado)
  if (alto && rack) versoes.lado = { extras: [...resto, { ...alto, bar: altos.some((x) => x.bar) }, rackAoLado(T, rack, F.maxLado)] }
  if (baixos.length) versoes.baixa = { extras: [...resto, ...baixos.map((x) => rackAoLado(T, x, (F.maxRack - c.tv.W) / 2))] }
  if (!COM_ESTANTE.includes(estilo.tvParede)) for (const k of ['parede', 'ponte', 'lado']) delete versoes[k]
  const livre = (v) => v.extras.filter((x) => x.tipo === 'rackLado').every((x) => !colide(c, v.extras, x))
  const vaos = (extras) => L.ps.reduce((n, p) => n + vaosMortos({ ...c, extras }, L, p).length, 0), antes = vaos(c.extras)
  return Object.fromEntries(Object.entries(versoes).filter(([, v]) => v.extras === c.extras || (livre(v) && vaos(v.extras) <= antes && circulacao({ ...c, extras: v.extras }, L).ok)))
}

/** Formato que a planta pede: colunas estreitas se ligam por cima da TV; parede longa fica leve de um lado; rack curto acompanha a parede. */
function formatoDaPlanta(c, versoes, estilo) {
  const F = REGRAS.tv.formatos, altos = c.extras.filter((x) => x.tipo === 'estante' && x.p === c.T && x.lado), comp = c.T.comprimento
  if (!COM_ESTANTE.includes(estilo.tvParede)) return versoes.baixa && comp >= F.paredeRack ? 'baixa' : 'compacta'
  if (versoes.ponte && altos.every((x) => x.L <= F.estreita)) return 'ponte'
  if (versoes.lado && comp >= F.paredeLonga) return 'lado'
  return versoes.parede ? 'parede' : altos.length ? null : 'compacta'
}

/** Põe o formato na parede da TV (o pedido ou o que a planta escolhe) e diz quando o pedido não coube. */
export function formatarTvDaSala(c, L, estilo) {
  if (c.semTv || c.tv.formato) return
  const versoes = versoesDaTvSala(c, L, estilo), pedido = L.tvFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes, estilo)
  if (pedido && !versoes[pedido]) c.formatoNaoCoube = `${NOME_FORMATO_TV_SALA[pedido]}: não coube nesta planta ou não combina com o estilo (ficou o que a planta escolheu)`
  if (versoes[formato]) c.extras = versoes[formato].extras
  c.tv = { ...c.tv, formato }
}
