// Estilo da cozinha como dado. As cores vêm do estilo calibrado no quarto (mesma casa, mesma paleta);
// aqui entra o que é da cozinha: o ARRANJO (tipologia), aéreos, coifa, pedra, aparelhos, ilha e peças.
//   tipologias: em ordem de preferência; o motor tenta a primeira e só cai para a próxima se não couber.
//     'colunas+ilha' bancada na parede da água + paredão de colunas ao lado + ilha
//     'linha+ilha'   bancada única com as colunas nas pontas + ilha
//     'L+ilha'       bancada em L + ilha;   'L+peninsula' bancada em L + península encostada
//     'L+mesa'       bancada em L + mesa de refeição;  'U+mesa' bancada em U + mesa;  'paralela' bancada + paredão em frente (mais mesa)
//   aereos: 'fechados' | 'metalon' (prateleiras suspensas) | 'prateleira' (uma tábua) | 'simetricos' (vidro dos dois lados da coifa) | 'abertos' (tábuas)
//   coifa: 'slim' | 'chamine' | 'caixa' (coifa escondida numa caixa de MDF, estilo americano)
import { acabamento } from '../comum/estilos.js'

export const BASE_COZINHA = { tipologias: ['colunas+ilha', 'linha+ilha', 'L+ilha'], aereos: 'fechados', vidro: true, coifa: 'slim', cuba: 'simples', pedra: 'branco-dallas', escuro: false, base: 'rodape', ilha: { cor: 'frente', forma: 'reta' }, pendentes: 'domo', vinhos: true, cafe: false, barra: true, parede: null, testeira: 'contraste' }

export const ESTILOS_COZINHA = {
  claro: { tipologias: ['colunas+ilha', 'linha+ilha', 'L+ilha'], pedra: 'branco-dallas', base: 'pes' },
  industrial: { tipologias: ['linha+ilha', 'colunas+ilha', 'L+ilha'], aereos: 'metalon', vidro: false, coifa: 'chamine', pedra: 'quartzo-cinza', escuro: true, ilha: { cor: 'frente', forma: 'metalon' }, parede: 'cimento' },
  americano: { tipologias: ['L+ilha', 'colunas+ilha'], aereos: 'simetricos', coifa: 'caixa', pedra: 'carrara', ilha: { cor: 'destaque', forma: 'reta' }, pendentes: 'lanterna', cuba: 'dupla', cozinhaNaLateral: true },
  japandi: { tipologias: ['paralela', 'linha+ilha'], aereos: 'prateleira', vidro: false, pedra: 'quartzo', ilha: { cor: 'madeira', forma: 'mesa' }, pendentes: 'lanterna', vinhos: false, cafe: true },
  organico: { tipologias: ['L+peninsula', 'L+ilha'], aereos: 'fechados', pedra: 'carrara', ilha: { cor: 'madeira', forma: 'curva' }, pendentes: 'domo' },
  midcentury: { tipologias: ['L+mesa', 'L+ilha'], aereos: 'fechados', pedra: 'branco-dallas', base: 'pes', ilha: { cor: 'madeira', forma: 'mesa' }, pendentes: 'cone' },
  rustico: { tipologias: ['U+mesa', 'L+mesa'], aereos: 'abertos', vidro: false, coifa: 'chamine', pedra: 'sao-gabriel', cuba: 'dupla', ilha: { cor: 'madeira', forma: 'mesa' }, pendentes: 'domo' },
}

// O que cada rodada de auto ajuste mudou no estilo (rodada 2 em diante, cumulativo).
export const PASSOS_COZINHA = {
  claro: [/* 2 */ {}, /* 3 */ { pux: 'perfil-al', puxPorta: 'perfil-al' }],
  industrial: [/* 2 */ {}, /* 3 */ { testeiraCor: 'concreto' }, /* 4 */ {}, /* 5 */ {}, /* 6 */ {}, /* 7 */ {}, /* 8 */ {}, /* 9 */ {}, /* 10 */ {}, /* 11 */ {}, /* 12 */ { suspensaIlha: true, torreMetalon: true }],
  americano: [/* 2 */ {}, /* 3 */ { coifaFunda: true }, /* 4 */ {}, /* 5 */ {}, /* 6 */ {}, /* 7 */ { cooktopNoEixo: true }],
  japandi: [/* 2 */ { coifa: 'painel' }, /* 3 */ { mesaTabua: true }, /* 4 */ {}, /* 5 */ {}, /* 6 */ {}, /* 7 */ {}, /* 8 */ { coifa: 'slim' }, /* 9 */ {}, /* 10 */ {}, /* 11 */ {}, /* 12 */ {}, /* 13 */ {}, /* 14 */ {}, /* 15 */ {}, /* 16 */ {}, /* 17 */ {}, /* 18 */ {}, /* 19 */ {}, /* 20 */ { ripado: true, banco: true }],
  organico: [/* 2 */ { molSoBaixos: true }, /* 3 */ { pendentes: 'lanterna' }, /* 4 */ {}, /* 5 */ {}, /* 6 */ { corredor: 1200 }, /* 7 */ { cubaNoEixoJanela: true, colunasJuntas: true, cozinhaNaLateral: true }],
  midcentury: [/* 2 */ {}, /* 3 */ { mesaPes: true }, /* 4 */ {}, /* 5 */ {}, /* 6 */ {}, /* 7 */ { colunasJuntas: true }, /* 8 */ {}, /* 9 */ {}, /* 10 */ {}, /* 11 */ { cooktopComCuba: true }],
  rustico: [/* 2 */ { mesaTabua: true, coifa: 'caixa' }, /* 3 */ {}],
}

/** Acabamento da cozinha no estilo e na rodada n: as cores e puxadores do quarto calibrado + a tabela da cozinha. */
export function acabamentoCozinha(id, n = Infinity) {
  const q = acabamento(id)
  const passos = (PASSOS_COZINHA[id] || []).slice(0, Math.max(0, n - 1))
  return Object.assign({ cores: q.cores, pux: q.puxGav || q.pux, puxPorta: q.pux, mol: q.mol || null, testeiraCor: q.testeira || null, tecidos: q.tecidos || null, lanterna: q.lanterna, cone: q.cone }, BASE_COZINHA, ESTILOS_COZINHA[id] || {}, ...passos)
}
