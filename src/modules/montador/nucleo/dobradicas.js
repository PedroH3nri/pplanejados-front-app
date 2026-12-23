// Espaço das dobradiças (Pedro, 23/12): toda dobradiça tem lugar livre na lateral para ser parafusada, e nenhuma
// gaveta de dentro bate nela ao abrir. Vale para todo móvel com porta de giro.
import { configs, pecasNoAmbiente } from './geometria.js'

/** Metade do calço da dobradiça e a folga para a chave, acima e abaixo dele. */
const CALCO = 18, FOLGA = 20
/** Distância mínima da dobradiça à ponta da porta e entre duas, e o quanto ela pode sair do lugar padrão. */
const PONTA = 60, ENTRE = 90, DESVIO = 260
/** Peças que não disputam o lugar: a própria porta, a ferragem, a luz e a lateral onde a dobradiça é parafusada. */
const FORA = new Set(['porta', 'quadro-porta', 'perfil-porta', 'puxador', 'dobradica', 'pistao', 'led', 'lateral', 'divisoria', 'tubo-cabide', 'suporte-cabide'])

const cruza = (a, b, k, min = 1) => Math.min(a[`${k}1`], b[`${k}1`]) - Math.max(a[`${k}0`], b[`${k}0`]) > min

/** Caixa que a peça ocupa, contando a corrida da gaveta. */
function ocupada(p) {
  const c = { x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, z0: p.z0, z1: p.z1 }
  if (p.abre?.tipo !== 'desliza') return c
  for (const [k, d] of [['x', p.abre.d[0]], ['z', p.abre.d[2]]]) if (d > 0) c[`${k}1`] += d; else c[`${k}0`] += d
  return c
}

/** Peças de cada elemento, uma vez só por conta. */
function pecasDe(elementos, catalogo) {
  const feitas = new Map()
  return (el) => { if (!feitas.has(el)) feitas.set(el, pecasNoAmbiente(el, catalogo)); return feitas.get(el) }
}

const temPortaDeGiro = (el) => el.tipo === 'porta' || (el.tipo === 'caixa' && (el.n || 0) > 0 && (el.abertura || 'giro') === 'giro' && !el.embutido)
/** Só chapas do mesmo móvel ficam por dentro das portas; os outros móveis e os aparelhos não entram na conta. */
const podeDisputar = (el, dono) => el === dono || ((el.movel || '') === (dono.movel || '') && !['aparelho', 'metalon', 'barra', 'pes', 'cabideiro'].includes(el.tipo) && !(el.tipo === 'painel' && el.orient === 'lateral'))

/** O que disputa a coluna da dobradiça (mesma largura e fundo dela), com a faixa de altura que cada peça ocupa. */
function vizinhasDa(dob, dono, elementos, pecas) {
  return elementos.filter((el) => podeDisputar(el, dono)).flatMap((el) => pecas(el).filter((p) => !FORA.has(p.g)).map((p) => ({ el, p, c: ocupada(p) }))).filter(({ c }) => cruza(dob, c, 'x') && cruza(dob, c, 'z'))
}

/** Folga que a dobradiça precisa até a peça: a gaveta só não pode bater; a chapa deixa lugar para o calço e a chave. */
const faixa = ({ p, c }) => { const f = p.abre ? CALCO + 8 : CALCO + FOLGA; return [c.y0 - f, c.y1 + f] }
const livre = (y, faixas) => faixas.every(([a, b]) => y <= a || y >= b)

/** Dobradiças de porta de giro sem lugar, com o que atrapalha cada uma: chapa perto demais ou gaveta que bate nela. */
export function dobradicasSemEspaco(projeto, catalogo) {
  const pecas = pecasDe(projeto.elementos, catalogo)
  return projeto.elementos.filter(temPortaDeGiro).flatMap((el) => {
    const cfgs = configs(el.cfgPortas, el.tipo === 'porta' ? 1 : el.n, el)
    return pecas(el).filter((p) => p.g === 'dobradica' && cfgs[p.porta - 1]?.lado !== 'cima').flatMap((p) => {
      const y = (p.y0 + p.y1) / 2, o = vizinhasDa(p, el, projeto.elementos, pecas).find((v) => !livre(y, [faixa(v)]))
      return o ? [{ el, porta: p.porta, y, por: o.p.abre ? 'gaveta' : 'chapa', em: o.el }] : []
    })
  })
}

/** Alturas novas para as dobradiças de uma porta (da base dela): cada uma vai para o lugar livre mais perto, ou null se alguma não tem. */
function alturasLivres(ys, py0, py1, faixas) {
  const [de, ate] = [py0 + PONTA, py1 - PONTA], bordas = faixas.flat().filter((y) => y >= de && y <= ate), novas = []
  for (const y of ys) {
    const min = novas.length ? novas.at(-1) + ENTRE : de
    const vaga = [y, ...bordas, min].filter((q) => q >= min && q <= ate && Math.abs(q - y) <= DESVIO && livre(q, faixas)).sort((a, b) => Math.abs(a - y) - Math.abs(b - y))[0]
    if (vaga === undefined) return null
    novas.push(vaga)
  }
  return novas.map((y) => Math.round(y - py0))
}

/**
 * Projeto com as dobradiças onde há lugar: a que cairia numa prateleira, na base ou no tampo anda até o espaço livre mais
 * perto. Refaz a conta a cada mudança; a porta que não precisa volta para a distribuição padrão.
 */
export function acertarDobradicas(projeto, catalogo) {
  let mudou = false
  const limpos = projeto.elementos.map((el) => (el.cfgPortas?.some((c) => c?.alturasDob) ? { ...el, cfgPortas: el.cfgPortas.map(({ alturasDob: _, ...c }) => c) } : el))
  const pecas = pecasDe(limpos, catalogo)
  const elementos = limpos.map((el, i) => {
    if (!temPortaDeGiro(el)) return el
    const n = el.tipo === 'porta' ? 1 : el.n, cfgs = configs(el.cfgPortas, n, el), novas = {}
    for (let k = 0; k < n; k++) {
      const dobs = cfgs[k].lado === 'cima' ? [] : pecas(el).filter((p) => p.g === 'dobradica' && p.porta === k + 1)
      if (!dobs.length) continue
      const faixas = vizinhasDa(dobs[0], el, limpos, pecas).map(faixa), ys = dobs.map((p) => (p.y0 + p.y1) / 2)
      if (ys.every((y) => livre(y, faixas))) continue
      const folga = el.tipo === 'porta' ? 0 : 2, py0 = (el.y || 0) + (el.tipo === 'porta' ? 0 : el.R || 0) + folga, py1 = (el.y || 0) + el.A - folga, alturas = alturasLivres(ys, py0, py1, faixas)
      if (alturas) novas[k] = alturas
    }
    const novo = Object.keys(novas).length ? { ...el, cfgPortas: Array.from({ length: n }, (_, k) => ({ ...(el.cfgPortas?.[k] || {}), ...(novas[k] ? { alturasDob: novas[k] } : {}) })) } : el
    if (JSON.stringify(novo.cfgPortas) === JSON.stringify(projeto.elementos[i].cfgPortas)) return projeto.elementos[i]
    mudou = true
    return novo
  })
  return mudou ? { ...projeto, elementos } : projeto
}
