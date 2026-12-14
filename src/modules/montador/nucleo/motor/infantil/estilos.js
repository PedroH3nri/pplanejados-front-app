// Estilo do quarto infantil como dado. Cores e molduras vêm do estilo da casa (quarto do casal e home office); aqui
// entram as peças próprias do quarto da criança. UM tom de MDF por estilo (regra firme do Pedro); contraste só na
// testeira e na cor de destaque. Puxador abaixo de 1.300 só cava, embutido, botão ou meia-lua (segurança).
//   cab: desenho da cabeceira e do painel ao longo da cama ('ripado' | 'liso' | 'batten' | 'tabuas' | 'arco')
//   estante: estante de brinquedos ('nichos' | 'metalon' | 'shaker' | 'pes' | 'redondos' | 'tabua')
//   mesa: 'chapa' | 'metalon' | 'lateral' | 'pes' | 'flutuante' | 'tabua'
//   sobre: peça sobre a mesa ('armario' | 'metalon' | 'ripado' | 'arco' | 'prateleiras' | 'tabuas')
//   assinatura: o que o verificador cobra do estilo
import { acabamento } from '../comum/estilos.js'
import { ESTILOS_HOME } from '../home_office/estilos.js'

export const BASE_INF = { cab: 'ripado', estante: 'nichos', mesa: 'chapa', sobre: 'armario', cols: 'portas', raio: 0, escuro: false, vidroAlto: false, assinatura: [] }

// puxador seguro para cada puxador de ponta (alça) do estilo da casa
const SEGURO = { 'alca-128': 'embutido-120', 'alca-160': 'embutido-120' }

export const ESTILOS_INF = {
  claro: { cab: 'ripado', estante: 'nichos', vidroAlto: true, mesa: 'chapa', sobre: 'armario', assinatura: ['vidro'] },
  industrial: { cab: 'liso', corCab: 'madeira', estante: 'metalon', mesa: 'metalon', sobre: 'metalon', escuro: true, assinatura: ['metalon'], pux: 'embutido-120', puxPorta: 'embutido-120' },
  americano: { cab: 'batten', estante: 'shaker', mesa: 'chapa', sobre: 'armario', testeira: 'azul-marinho', destaqueCestos: true, assinatura: ['shaker', 'batten'] },
  japandi: { cab: 'ripado', estante: 'nichos', mesa: 'flutuante', sobre: 'ripado', assinatura: ['ripado'] },
  organico: { cab: 'arco', estante: 'redondos', mesa: 'lateral', sobre: 'arco', raio: 200, testeira: 'terracota', assinatura: ['arco'] },
  midcentury: { cab: 'liso', corCab: 'madeira', estante: 'pes', mesa: 'pes', sobre: 'prateleiras', cols: 'destaque', assinatura: ['destaque'] },
  rustico: { cab: 'tabuas', estante: 'tabua', mesa: 'tabua', sobre: 'tabuas', testeira: 'verde-salvia', assinatura: ['shaker', 'tabua'], pux: 'botao-30', puxPorta: 'botao-30' },
}

// O que cada rodada de auto ajuste mudou no estilo (rodada 2 em diante, cumulativo): PASSOS_INF[id][n - 2].
export const PASSOS_INF = {}

/** Acabamento do quarto infantil no estilo e na rodada n. */
export function acabamentoInf(id, n = Infinity) {
  const q = acabamento(id), h = ESTILOS_HOME[id] || ESTILOS_HOME.claro, e = ESTILOS_INF[id] || ESTILOS_INF.claro
  const passos = (PASSOS_INF[id] || []).slice(0, Math.max(0, n - 1))
  const seguro = (p) => SEGURO[p] || p
  return Object.assign({ pux: seguro(q.puxGav || q.pux), puxPorta: seguro(q.pux), puxGuarda: seguro(q.puxGuarda), mol: q.mol || null, tecidos: q.tecidos || null, ripaL: q.ripaL, ripaV: q.ripaV, cores: h.cores }, BASE_INF, e, { testeiraCor: e.testeira || h.testeira || null }, ...passos)
}
