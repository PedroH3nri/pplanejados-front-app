// Estilo do home office como dado. Puxadores e molduras vêm do estilo calibrado no quarto (mesma casa); as cores
// são próprias daqui: UM tom de MDF por estilo (interno, nichos e prateleiras no tom do interno; regra firme do Pedro),
// o contraste só na testeira e na cor de destaque.
//   tip: 'canto' (mesa no canto da janela, altos no resto da parede) | 'embutida' (mesa entre dois altos, ponte em cima)
//   mesa: 'chapa' | 'metalon' | 'embutida' | 'flutuante' | 'lateral' | 'pes' | 'tabua'
//   sobre: 'armario' | 'metalon' | 'ponte' | 'ripado' | 'arco' | 'prateleiras' | 'tabuas'
//   cols / fundo: desenho dos altos da parede da mesa e da estante de fundo
//   assinatura: o que o verificador cobra do estilo
import { acabamento } from '../comum/estilos.js'

export const BASE_HOME = { tip: 'canto', mesa: 'chapa', sobre: 'armario', cols: 'portas', fundo: 'aberta', raio: 0, escuro: false, parede: null, assinatura: [] }

export const ESTILOS_HOME = {
  claro: { cores: { frente: 'carvalho-claro', interno: 'carvalho-claro', madeira: 'carvalho-claro', destaque: 'off-white', metalon: false }, mesa: 'chapa', sobre: 'armario', cols: 'portas', fundo: 'vidro', assinatura: ['vidro'] },
  industrial: { cores: { frente: 'grafite', interno: 'freijo', madeira: 'freijo', destaque: 'grafite', metalon: true }, mesa: 'metalon', sobre: 'metalon', cols: 'portas', fundo: 'metalon', parede: 'cimento', escuro: true, assinatura: ['metalon'] },
  americano: { cores: { frente: 'branco-tx', interno: 'branco-tx', madeira: 'branco-tx', destaque: 'azul-marinho', metalon: false }, testeira: 'azul-marinho', tip: 'embutida', mesa: 'embutida', sobre: 'ponte', cols: 'classica', fundo: 'classica', assinatura: ['shaker', 'embutida'] },
  japandi: { cores: { frente: 'carvalho-claro', interno: 'carvalho-claro', madeira: 'carvalho-claro', destaque: 'linho', metalon: false }, mesa: 'flutuante', sobre: 'ripado', cols: 'ripado', fundo: 'ripado', assinatura: ['ripado'] },
  organico: { cores: { frente: 'areia', interno: 'areia', madeira: 'areia', destaque: 'terracota', tecido: 'linho', metalon: false }, testeira: 'terracota', mesa: 'lateral', sobre: 'arco', cols: 'arco', fundo: 'arco', raio: 200, assinatura: ['arco'] },
  midcentury: { cores: { frente: 'nogueira', interno: 'nogueira', madeira: 'nogueira', destaque: 'mostarda', metalon: false }, mesa: 'pes', sobre: 'prateleiras', cols: 'destaque', fundo: 'destaque', assinatura: ['destaque'] },
  rustico: { cores: { frente: 'cumaru', interno: 'cumaru', madeira: 'cumaru', destaque: 'verde-salvia', metalon: false }, testeira: 'verde-salvia', tip: 'embutida', mesa: 'tabua', sobre: 'tabuas', cols: 'shaker', fundo: 'shaker', assinatura: ['shaker', 'tabua'] },
}

// O que cada rodada de auto ajuste mudou no estilo (rodada 2 em diante, cumulativo): PASSOS_HOME[id][n - 2].
export const PASSOS_HOME = {
  // r2: nichos empilhados com canto 140 (com 200 o par de nichos parecia um barril)
  organico: [{ raioNicho: 140 }],
}

/** Acabamento do home office no estilo e na rodada n: puxadores e moldura do quarto + a tabela do home office. */
export function acabamentoHome(id, n = Infinity) {
  const q = acabamento(id)
  const passos = (PASSOS_HOME[id] || []).slice(0, Math.max(0, n - 1))
  const e = ESTILOS_HOME[id] || ESTILOS_HOME.claro
  return Object.assign({ pux: q.puxGav || q.pux, puxPorta: q.pux, mol: q.mol || null, tecidos: q.tecidos || null, ripaL: q.ripaL, ripaV: q.ripaV }, BASE_HOME, e, { testeiraCor: e.testeira || null }, ...passos)
}
