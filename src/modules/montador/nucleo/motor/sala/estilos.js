// Estilo da sala como dado. As cores e puxadores vêm do estilo calibrado no quarto (mesma casa, mesma paleta);
// aqui entra o que é da sala: o ARRANJO de sentar, a parede da TV e as peças.
//   tipologias (em ordem de preferência; o motor só cai para a próxima se a primeira não couber):
//     'reto+aparador' sofá reto solto da parede com aparador encostado no encosto (passagem atrás)
//     'L'             sofá com chaise
//     'U'             sofá + duas poltronas frente a frente (conversa), mesa de centro no meio
//     'reto'          sofá reto (solto ou encostado) + mesa de centro
//   tvParede: 'paredao' painel com nichos e estantes encostadas até a parede | 'metalon' cimento + ripado + estantes de metalon
//     | 'builtins' estantes clássicas dos dois lados com armário embaixo | 'rackLongo' rack baixo flutuante, sem painel
//     | 'arco' painel liso com arco | 'credenza' aparador longo de pés palito | 'tabuas' painel de tábuas e rack no chão
//   bancada: onde fica a bancada comprida e baixa: 'atras' (aparador) | 'janela' (banco sob a janela) | 'parede' (na parede livre)
//   mesaPar: false deixa uma mesa de centro só (o par é pelo pedido)
//   extra: ponto de personalidade: 'leitura' | 'bar' | 'livros'
import { acabamento } from '../comum/estilos.js'

export const BASE_SALA = { sobra: 'bancada', tipologias: ['reto+aparador', 'L', 'reto'], tvParede: 'paredao', bancada: 'atras', extra: 'leitura', sofa: { couro: false }, mesaCentro: 'madeira', luz: 'luminaria', tapete: true, cortina: true }

// ladoTv: até quanto de estante o estilo leva de cada lado da TV (sem ele, vai até o fim da parede, como nos embutidos do
// americano); tvLeve: poucas peças e parede à mostra (Pedro, 23/12: o industrial não pode poluir o cômodo).
export const ESTILOS_SALA = {
  claro: { tipologias: ['reto+aparador', 'L', 'reto'], tvParede: 'paredao', ladoTv: 1400, bancada: 'atras', extra: 'leitura' },
  industrial: { tipologias: ['L', 'reto+aparador', 'reto'], tvParede: 'metalon', ladoTv: 900, tvLeve: true, bancada: 'parede', extra: 'bar', sofa: { couro: true }, mesaCentro: 'metalon', mesaPar: false, luz: 'luminaria' },
  americano: { tipologias: ['U', 'reto'], tvParede: 'builtins', bancada: 'atras', extra: 'livros', luz: 'abajur' },
  japandi: { tipologias: ['reto', 'L'], tvParede: 'rackLongo', bancada: 'janela', extra: 'leitura', luz: 'lanterna' },
  organico: { tipologias: ['L', 'reto+aparador'], tvParede: 'arco', bancada: 'atras', extra: 'leitura', mesaCentro: 'redonda' },
  midcentury: { tipologias: ['U', 'reto'], tvParede: 'credenza', bancada: 'parede', extra: 'bar', mesaCentro: 'pes', luz: 'cone' },
  rustico: { tipologias: ['reto+aparador', 'U', 'reto'], tvParede: 'tabuas', ladoTv: 1400, bancada: 'atras', extra: 'livros', mesaCentro: 'tabua', mesaPar: false },
}

// O que cada rodada de auto ajuste mudou no estilo (rodada 2 em diante, cumulativo).
export const PASSOS_SALA = {
  claro: [/* 2 */ { tecidos: { 'ap-tecido': '#d9d2c5', 'ap-tapete': '#cfc6b6', 'ap-tapete2': '#e2dbcf' } }],
  industrial: [/* 2 */ {}, /* 3 */ {}, /* 4 */ { tecidos: { 'ap-tapete': '#5a534b', 'ap-tapete2': '#6b645b' } }],
  americano: [/* 2 */ {}, /* 3 */ {}, /* 4 */ { tipologias: ['U', 'reto+aparador', 'reto'], tecidos: { 'ap-tecido': '#c9bda6', 'ap-tapete': '#2f3c55', 'ap-tapete2': '#c9bda6' } }, /* 5 */ {}, /* 6 */ {}, /* 7 */ {}, /* 8 */ { tipologias: ['U', 'reto', 'reto+aparador'] }],
  japandi: [/* 2 */ {}, /* 3 */ { estante: false, bancada: 'parede' }],
  organico: [/* 2 */ {}, /* 3 */ {}, /* 4 */ {}, /* 5 */ {}, /* 6 */ {}, /* 7 */ {}, /* 8 */ {}, /* 9 */ { tipologias: ['L', 'U', 'reto+aparador'] }],
  midcentury: [/* 2 */ {}, /* 3 */ {}, /* 4 */ {}, /* 5 */ {}, /* 6 */ { tecidos: { 'ap-tecido': '#6f7f5a', 'ap-cone': '#c79a3b', 'ap-tapete': '#b9a98d', 'ap-tapete2': '#d8ccb4' } }, /* 7 */ {}, /* 8 */ {}, /* 9 */ {}, /* 10 */ { tipologias: ['U', 'reto+aparador', 'reto'] }],
  rustico: [],
}

// r11 (Pedro: "orgânico, mid-century e rústico estão todos com os mesmos móveis, só muda a cor"; japandi quebrado):
// cada estilo ganha sofá, estante e bancada próprios.
const R11 = {
  japandi: { sofaModelo: 'baixo', bancadaTipo: 'banco' },
  organico: { sofaModelo: 'curvo', estanteTipo: 'curva', bancadaTipo: 'curva' },
  midcentury: { sofaModelo: 'palito', estanteTipo: 'string', bancadaTipo: 'pes' },
  rustico: { sofaModelo: 'moldura', estanteTipo: 'prateleiras', bancadaTipo: 'tabua' },
}
// r12 (Pedro): mesa do americano branca; japandi sem a peça de sobra ao lado do rack; orgânico só com nichos curvos empilhados
const R12 = { americano: { mesaCor: 'frente' }, japandi: { sobra: 'nenhuma' } }
for (const [k, v] of Object.entries(R12)) { const a = PASSOS_SALA[k]; while (a.length < 11) a.push({}); a[10] = { ...a[10], ...v } }
for (const [k, v] of Object.entries(R11)) { const a = PASSOS_SALA[k]; while (a.length < 10) a.push({}); a[9] = { ...a[9], ...v } }

/** Acabamento da sala no estilo e na rodada n: cores e puxadores do quarto calibrado + a tabela da sala. */
export function acabamentoSala(id, n = Infinity) {
  const q = acabamento(id)
  const passos = (PASSOS_SALA[id] || []).slice(0, Math.max(0, n - 1))
  return Object.assign({ cores: q.cores, pux: q.puxGav || q.pux, puxPorta: q.pux, mol: q.mol || null, testeiraCor: q.testeira || null, tecidos: q.tecidos || null, ripaL: q.ripaL, ripaV: q.ripaV, nicho: q.nicho, caixa: q.caixa, painel: q.painel, metalon: q.metalon }, BASE_SALA, ESTILOS_SALA[id] || {}, ...passos)
}
