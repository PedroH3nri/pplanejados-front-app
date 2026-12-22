// Guarda-roupa da criança: as colunas por dentro e as fichas de cada formato (de correr, de abrir e com a mesa embutida).
import { REGRAS } from './regras.js'

const E = 18
const SEPARADOR = { tipo: 'prateleira_fixa', espessura: 18 }

/** Uma coluna: dois cabideiros na altura da criança (1.000 e 1.900) ou gavetas internas com prateleiras; sempre com maleiro. */
function coluna(tipo, id, largura) {
  const maleiro = { id: `${id}.m`, altura: 350, conteudo: [{ item: 'maleiro' }] }
  const linhas = (...filhos) => ({ id, largura, divide: 'linhas', separador: SEPARADOR, filhos: [...filhos, maleiro] })
  if (tipo === 'crianca') return linhas({ id: `${id}.1`, altura: 'resto', conteudo: [{ item: 'cabideiro', altura_do_chao_do_vao: 900 }] }, { id: `${id}.2`, altura: 750, conteudo: [{ item: 'cabideiro', altura_do_chao_do_vao: 650 }] })
  return linhas({ id: `${id}.1`, altura: 700, conteudo: [{ item: 'gavetas_internas', quantidade: 4, corredica: 'corredica-telesc-amort-450' }] }, { id: `${id}.2`, altura: 'resto', conteudo: [{ item: 'prateleiras', espaco_minimo: 280 }] })
}

/** Só o maleiro, para o armário que passa sobre a mesa. */
const maleiro = (id, largura) => ({ id, largura, conteudo: [{ item: 'maleiro' }] })

/** Colunas iguais lado a lado, com divisórias. */
function divisorias(tipos, L, uma = coluna) {
  const n = tipos.length, w = Math.floor((L - 2 * E - (n - 1) * E) / n)
  return { id: 'v', divide: 'colunas', separador: { tipo: 'divisoria', espessura: 18 }, filhos: tipos.map((t, i) => uma(t, `v${i + 1}`, i === n - 1 ? 'resto' : w)) }
}

/** Portas de correr: duas folhas até 1.600, três até 3.000 e quatro daí em diante. */
function deCorrer(L, puxador) {
  const tipos = L >= 2600 ? ['crianca', 'gavetas', 'gavetas', 'crianca'] : L >= 1800 ? ['crianca', 'gavetas', 'crianca'] : L >= 1300 ? ['crianca', 'gavetas'] : ['crianca']
  const nf = L <= 1600 ? 2 : L <= 3000 ? 3 : 4
  return { frente: { tipo: 'correr', folhas: Array.from({ length: nf }, (_, i) => ({ id: `f${i + 1}`, textura: 'carvalho-claro', puxador: { modelo: puxador } })) }, vao: divisorias(tipos, L) }
}

/** Folhas de abrir em pares, todas da mesma largura. */
const folhasDeAbrir = (n, puxador, dobradicas) => ({ tipo: 'giro', folhas: Array.from({ length: n }, (_, i) => ({ id: `f${i + 1}`, lado: i % 2 ? 'direito' : 'esquerdo', dobradica: { quantidade: dobradicas }, puxador: { modelo: puxador } })) })

/** Portas de abrir: um par de folhas de até 500 por coluna. */
function deAbrir(L, puxador) {
  const k = Math.min(4, Math.ceil(L / (2 * REGRAS.guarda.formatos.folha))), tipos = [['crianca'], ['crianca', 'gavetas'], ['crianca', 'gavetas', 'crianca'], ['crianca', 'gavetas', 'gavetas', 'crianca']][k - 1]
  return { frente: folhasDeAbrir(2 * k, puxador, 5), vao: divisorias(tipos, L) }
}

const estrutura = (base) => ({ chapa: { textura: 'carvalho-claro', espessura: 18 }, fundo: { textura: 'carvalho-claro', espessura: 6 }, base, topo: { tipo: 'tampo' } })

/** Fichas do guarda-roupa da combinação: o corpo e, com a mesa embutida, o armário que passa por cima dela. */
export function fichasDaGuarda(g, { topo, puxador }) {
  const L = Math.round(g.w), P = REGRAS.guarda.P
  const corpo = {
    versao: 2, id: 'gr-infantil', tipo: 'guarda_roupa', nome: g.abre ? 'Guarda-roupa de abrir' : 'Guarda-roupa de correr',
    lugar: { parede: g.p.letra, de: Math.round(g.s0), ate: Math.round(g.s1) },
    envelope: { largura: L, altura: topo, profundidade: P, do_chao: 0 },
    estrutura: estrutura({ tipo: 'rodape', altura: 100, recuo: 50 }), ...(g.abre ? deAbrir(L, puxador) : deCorrer(L, puxador)),
  }
  if (!g.ponte) return [corpo]
  const { s0, s1, y0 } = g.ponte, w = Math.round(s1 - s0), k = Math.ceil(w / (2 * REGRAS.guarda.formatos.folha))
  return [corpo, {
    ...corpo, id: 'gr-infantil-mesa', nome: 'Guarda-roupa: armário sobre a mesa', lugar: { parede: g.p.letra, de: Math.round(s0), ate: Math.round(s1) },
    envelope: { largura: w, altura: topo - y0, profundidade: P, do_chao: y0 }, estrutura: estrutura({ tipo: 'suspenso', altura: 0 }),
    frente: folhasDeAbrir(2 * k, puxador, 2), vao: divisorias(Array(k).fill('maleiro'), w, (_, id, largura) => maleiro(id, largura)),
  }]
}
