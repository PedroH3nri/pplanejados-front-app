// Vista de frente do móvel com cotas em cadeia, para a folha da proposta: um desenho por parede (giro).
// Só geometria e tipo de traço; as cores do traço ficam no CSS.
import { ALTURA_AEREO, cortes, deFrente, entraNaCadeia, envolver, fileiras } from './cotas.js'
import { caixaDe } from './edicao.js'
import { pecasDoProjeto } from './pecasDoProjeto.js'

/** Peças pequenas ou de dentro que só sujariam o desenho. */
const FORA = new Set(['dobradica', 'suporte-cabide', 'tubo-cabide', 'led', 'pistao', 'recorte', 'trilho', 'trilho-correr', 'queimador', 'cooktop', 'cuba', 'gav-lateral', 'gav-traseira', 'gav-fundo'])
/** Aparelhos que aparecem dentro ou acima do móvel, sem cota própria. */
const EMBUTIDOS = new Set(['forno', 'micro', 'coifa', 'vinhos', 'cuba', 'cubadupla'])
const NOMES = { 0: 'Vista de frente', 90: 'Vista da parede esquerda', 180: 'Vista de trás', 270: 'Vista da parede direita' }

/** Uma vista: retângulos de trás para a frente e as cadeias de largura (chão e aéreo) e de altura. */
function vista(elementos, pecas, rot) {
  const ids = new Set(elementos.map((el) => el.id))
  const rects = pecas.filter((p) => ids.has(p.el) && !FORA.has(p.g)).map((p) => ({ ...deFrente(p, rot), cor: p.cor, tipo: p.porta || p.gaveta ? 'frente' : p.aparelho ? 'aparelho' : 'chapa' })).sort((a, b) => a.z1 - b.z1)
  const contam = elementos.filter(entraNaCadeia)
  const caixas = (contam.length ? contam : elementos).map((el) => deFrente(caixaDe(el), rot))
  const frentes = pecas.filter((p) => ids.has(p.el) && (p.g === 'porta' || p.g === 'frente')).map((p) => deFrente(p, rot))
  const tudo = envolver([...caixas, ...rects]), noChao = (b) => b.y0 < ALTURA_AEREO
  const passo = Math.max(110, (tudo.x1 - tudo.x0) * 0.045), cotas = []
  const cadeia = (eixo, lista, fixo, sinal) => {
    if (lista.length < 2 || lista.at(-1) - lista[0] < 1) return
    if (lista.length > 2) cotas.push({ eixo, cortes: lista, em: fixo + sinal * passo })
    cotas.push({ eixo, cortes: [lista[0], lista.at(-1)], em: fixo + sinal * passo * (lista.length > 2 ? 2 : 1) })
  }
  const uma = elementos.length === 1 ? frentes : []
  cadeia('x', cortes([...caixas, ...uma].filter(noChao), 'x'), tudo.y0, -1)
  cadeia('x', cortes([...caixas, ...uma].filter((b) => !noChao(b)), 'x'), tudo.y1, 1)
  cadeia('y', cortes([...caixas, ...uma], 'y', 6), tudo.x1, 1)
  return { rot, rects, cotas, limites: tudo, passo }
}

/** Vistas do projeto, uma por parede que tem móvel e uma por ilha na frente dela; o SVG usa y para baixo. */
export function vistasDoProjeto(projeto) {
  const pecas = pecasDoProjeto(projeto)
  return [0, 90, 180, 270].flatMap((rot) => {
    // enfeite e item solto não entram: esconderiam o móvel
    const daParede = projeto.elementos.filter((el) => (el.rot || 0) === rot && (entraNaCadeia(el) || EMBUTIDOS.has(el.ap)))
    return fileiras(daParede, (el) => deFrente(caixaDe(el), rot))
      .filter((fila) => fila.some(entraNaCadeia))
      .map((fila, i) => ({ ...vista(fila, pecas, rot), nome: i ? `${NOMES[rot]}, ilha` : NOMES[rot], fileira: i }))
  })
}
