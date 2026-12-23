// Guarda-roupa do casal: as colunas por dentro, as fichas de cada formato (reto, de abrir, em L e com a TV no meio) e a montagem das partes em peças do montador.
import { montarFicha } from '../comum/ficha.js'
import { REGRAS } from './regras.js'

const E = 18
const SEPARADOR = { tipo: 'prateleira_fixa', espessura: 18 }
const LED = { item: 'led', ferragem: 'led-fita-3000k' }

/** Uma coluna: roupa longa, gavetas com cabideiro curto, expositor (sapateira e prateleiras) ou a do casal (roupa longa sobre a sapateira), sempre com maleiro. */
function coluna(tipo, id, largura, uso) {
  const maleiro = { id: `${id}.m`, altura: 400, conteudo: [{ item: 'maleiro' }] }
  const linhas = (...filhos) => ({ id, uso, largura, divide: 'linhas', separador: SEPARADOR, filhos: [...filhos, maleiro] })
  if (tipo === 'longo') return linhas({ id: `${id}.1`, altura: 'resto', conteudo: [{ item: 'cabideiro', altura_do_chao_do_vao: 1700 }, { ...LED, sensor: 'sensor-porta' }] })
  if (tipo === 'gavetas') return linhas({ id: `${id}.1`, altura: 700, conteudo: [{ item: 'gavetas_internas', quantidade: 4, corredica: 'corredica-telesc-amort-450' }] }, { id: `${id}.2`, altura: 'resto', conteudo: [{ item: 'cabideiro', altura_do_chao_do_vao: 1000 }] })
  if (tipo === 'casal') return linhas({ id: `${id}.1`, altura: 330, conteudo: [{ item: 'sapateira', prateleiras: 1 }] }, { id: `${id}.2`, altura: 'resto', conteudo: [{ item: 'cabideiro', altura_do_chao_do_vao: 1600 }, { ...LED, sensor: 'sensor-porta' }] })
  return linhas({ id: `${id}.1`, altura: 700, conteudo: [{ item: 'sapateira', prateleiras: 4 }] }, { id: `${id}.2`, altura: 'resto', conteudo: [{ item: 'prateleiras', espaco_minimo: 300 }, { ...LED, onde: 'laterais' }] })
}

/** Chapas, rodapé e testeira iguais em todos os formatos; a testeira fecha as pontas que não encostam na parede. */
const estrutura = (estilo, pontas) => ({ chapa: { textura: 'carvalho-claro', espessura: 18 }, fundo: { textura: 'carvalho-claro', espessura: 6 }, base: { tipo: 'rodape', altura: 100, recuo: 50 }, topo: { tipo: 'tampo', folga_do_teto: REGRAS.guarda.folgaTeto, testeira: { altura: 50, recuo: 80, textura: estilo.testeira || 'grafite', pontas } } })

const divisorias = (filhos) => ({ id: 'v', divide: 'colunas', separador: { tipo: 'divisoria', espessura: 18 }, filhos })

/**
 * Colunas por quantidade, com um par de portas cada. De seis portas em diante (Pedro, 23/12) as duas pontas são de uso
 * pessoal e têm os mesmos módulos, uma para cada um; as do centro são do casal.
 */
const COLUNAS_DE_ABRIR = { 1: ['longo'], 2: ['longo', 'gavetas'], 3: ['gavetas', 'casal', 'gavetas'], 4: ['gavetas', 'longo', 'expositor', 'gavetas'] }

/**
 * Reto de correr: metade para cada um, espelhada, e no meio a coluna compartilhada, que é a que fica atrás da folha de
 * vidro. Com cinco colunas, cabideiro longo nas pontas e gavetas por dentro; com três, as pontas são iguais.
 */
function deCorrer(g, estilo) {
  const R = REGRAS.guarda, inner = g.L - 2 * E, Lv = g.L + (g.recuo || 0)
  // encolhido pelo tijolinho (15 mm) continua com as mesmas colunas
  const tipos = Lv >= R.casalCom5 ? ['longo', 'gavetas', 'expositor', 'gavetas', 'longo'] : Lv >= R.casalCom3 ? COLUNAS_DE_ABRIR[3] : ['longo', 'gavetas']
  const n = tipos.length, temMeio = n % 2 === 1, wMeio = temMeio ? R.larguraExpositor : 0
  const w = Math.floor((inner - (n - 1) * E - wMeio) / (n - (temMeio ? 1 : 0)))
  const filhos = tipos.map((t, i) => coluna(t, `v${i + 1}`, i === n - 1 ? 'resto' : temMeio && i === (n - 1) / 2 ? wMeio : w, !temMeio ? 'casal' : i < n / 2 - 0.5 ? 'lado_1' : i > n / 2 - 0.5 ? 'lado_2' : 'compartilhado'))
  const nf = g.L <= 2400 ? 2 : g.L <= 3600 ? 3 : 4
  const folhas = Array.from({ length: nf }, (_, i) => (estilo.guardaVidro !== false && nf === 3 && i === 1 ? { id: `f${i + 1}`, vidro: 'vidro-canelado-4mm' } : { id: `f${i + 1}`, textura: 'carvalho-claro', puxador: { modelo: estilo.puxGuarda } }))
  return { frente: { tipo: 'correr', folhas }, vao: divisorias(filhos) }
}

/** Colunas da perna do L, do canto para a ponta livre: a ponta é a pessoal, igual nas duas pernas; as do lado do canto são do casal. */
const COLUNAS_DA_PERNA = { 1: ['gavetas'], 2: ['longo', 'gavetas'], 3: ['expositor', 'longo', 'gavetas'], 4: ['gavetas', 'expositor', 'longo', 'gavetas'] }

/** Perna do L: portas da largura exata do conjunto; cada coluna leva um par e, com número ímpar, a última fica com uma porta só. */
function portasDaPerna(L, n, estilo, { inverte, cantoNoFim }) {
  const k = Math.ceil(n / 2), porta = L / n, impar = n % 2 === 1, soUma = (i) => impar && i === (inverte ? 0 : n - 1)
  const tipos = cantoNoFim ? [...COLUNAS_DA_PERNA[k]].reverse() : COLUNAS_DA_PERNA[k]
  const larg = (i) => Math.round((impar && i === (inverte ? 0 : k - 1) ? 1 : 2) * porta - (i === 0 || i === k - 1 ? 1.5 : 1) * E)
  const lado = (i) => { const j = i - (impar && inverte ? 1 : 0); return soUma(i) ? (inverte ? 'esquerdo' : 'direito') : j % 2 ? 'direito' : 'esquerdo' }
  const folhas = Array.from({ length: n }, (_, i) => ({ id: `f${i + 1}`, lado: lado(i), dobradica: { quantidade: 5 }, puxador: { modelo: estilo.puxGuarda } }))
  return { frente: { tipo: 'giro', folhas }, vao: divisorias(tipos.map((t, i) => coluna(t, `v${i + 1}`, i === k - 1 ? 'resto' : larg(i), 'casal'))) }
}

/** Portas de abrir: um par de folhas de cerca de 500 mm por coluna, no máximo 4 colunas (uma folha só na parte estreita). */
function deAbrir(L, estilo, { ladoSo = 'esquerdo', tipos: pedidos = null } = {}) {
  const F = REGRAS.guarda.formatos, k = Math.min(F.maxColunas, Math.max(1, Math.ceil(L / (2 * F.folha)))), n = L <= F.umaFolha ? 1 : 2 * k
  const tipos = pedidos || COLUNAS_DE_ABRIR[k]
  const w = Math.floor((L - 2 * E - (k - 1) * E) / k)
  const folhas = Array.from({ length: n }, (_, i) => ({ id: `f${i + 1}`, lado: n === 1 ? ladoSo : i % 2 ? 'direito' : 'esquerdo', dobradica: { quantidade: 5 }, puxador: { modelo: estilo.puxGuarda } }))
  return { frente: { tipo: 'giro', folhas }, vao: divisorias(tipos.map((t, i) => coluna(t, `v${i + 1}`, i === k - 1 ? 'resto' : w, 'casal'))) }
}

/** Ficha de um trecho reto [s0, s1] da parede, com as portas e colunas dadas. */
const reto = (g, nome, s0, s1, partes, estilo, pontas) => ({
  versao: 2, id: 'gr-casal', tipo: 'guarda_roupa', nome, lugar: { parede: g.parede, de: s0, ate: s1 },
  envelope: { largura: s1 - s0, altura: g.topo, profundidade: g.prof, do_chao: 0 }, estrutura: estrutura(estilo, pontas), ...partes,
})

/** Ficha em L: o módulo do canto e as pernas nas duas paredes, tudo com portas de abrir. */
function emL(g, estilo) {
  const { canto, C, pernas } = g.emL, env = (largura) => ({ largura, altura: g.topo, profundidade: g.prof, do_chao: 0 })
  return {
    versao: 2, id: 'gr-casal', tipo: 'guarda_roupa', nome: 'Guarda-roupa em L', forma: 'em_l', estrutura: estrutura(estilo, null),
    canto: { lugar: { canto }, envelope: env(C), soltas: { x: !pernas.some((p) => p.parede === canto.split('-')[1]), z: !pernas.some((p) => p.parede === canto.split('-')[0]) } },
    // cada perna fecha a própria ponta livre; a outra encosta no módulo do canto
    pernas: pernas.map((p, i) => ({ lugar: { parede: p.parede, de: p.s0 }, envelope: env(p.s1 - p.s0), testeira: p.pontas, ...portasDaPerna(p.s1 - p.s0, p.n, estilo, { inverte: i === 1, cantoNoFim: p.parede === canto.split('-')[0] }) })),
  }
}

/** Armário suspenso com portas de abrir na linha do guarda-roupa: liga as torres por cima da TV ou continua o armário sobre a mesa. */
function porCima(g, estilo, onde, { x0, x1, base }, pontas = null) {
  const L = x1 - x0, A = g.topo - base, n = Math.max(2, Math.round(L / REGRAS.guarda.formatos.folha))
  const f = reto(g, `Guarda-roupa do casal: ${onde}`, x0, x1, { frente: { tipo: 'giro', folhas: Array.from({ length: n }, (_, i) => ({ id: `f${i + 1}`, lado: i % 2 ? 'direito' : 'esquerdo', dobradica: { quantidade: 2 }, puxador: { modelo: estilo.puxGuarda } })) } }, estilo, pontas)
  f.envelope = { ...f.envelope, altura: A, do_chao: base }
  f.estrutura.base = { tipo: 'suspenso', altura: 0 }
  return f
}

/** De correr, com as pontas pessoais encostadas na parede: as gavetas das duas ganham uma régua de cada lado, para passarem do painel ou da cabeceira da parede vizinha. */
function comRegua(ficha, g) {
  const cs = ficha.vao.filhos
  if (cs.length < 3 || (g.s0 > 0 && g.s1 < g.p.comprimento)) return ficha
  for (const c of [cs[0], cs.at(-1)]) for (const f of c.filhos) for (const x of f.conteudo) if (x.item === 'gavetas_internas') x.regua = REGRAS.guarda.regua
  return ficha
}

/** Fichas do guarda-roupa da combinação, uma por móvel. */
export function fichasDaGuarda(g, estilo) {
  if (g.sobreMesa) {
    const { x0, x1, base, lado } = g.sobreMesa, esq = lado === 'esq', { sobreMesa: _, ...so } = g, [f] = fichasDaGuarda(so, estilo)
    const pt = f.estrutura.topo.testeira.pontas
    f.estrutura.topo.testeira.pontas = { ...pt, [esq ? 'fim' : 'ini']: false }
    // a lateral da ponta da mesa sobe até o alto: o armário de cima encosta nela
    const cima = porCima(g, estilo, 'sobre a mesa', esq ? { x0, x1: x1 - E, base } : { x0: x0 + E, x1, base }, esq ? { ini: false, fim: x1 < g.p.comprimento } : { ini: x0 > 0, fim: false })
    return [f, cima]
  }
  const pontas = { ini: g.s0 > 0 && !g.tijolo?.ini, fim: g.s1 < g.p.comprimento && !g.tijolo?.fim }, nome = 'Guarda-roupa do casal'
  if (g.formato === 'L') return [emL(g, estilo)]
  if (g.formato === 'abrir') return [reto(g, nome, g.s0, g.s1, deAbrir(g.L, estilo), estilo, pontas)]
  if (g.formato === 'tv') {
    // com seis portas ou mais nas torres, a coluna de fora de cada uma é a pessoal, igual dos dois lados
    const colunas = (L) => (L <= REGRAS.guarda.formatos.umaFolha ? 1 : Math.ceil(L / (2 * REGRAS.guarda.formatos.folha))), [ke, kd] = [colunas(g.nicho.x0 - g.s0), colunas(g.s1 - g.nicho.x1)]
    const torres = ke + kd >= 3 && ke <= 2 && kd <= 2 ? [['gavetas', 'longo'].slice(0, ke), ['longo', 'gavetas'].slice(-kd)] : [null, kd === 1 ? ['gavetas'] : null]
    return [
      reto(g, `${nome}: torre à esquerda da TV`, g.s0, g.nicho.x0, deAbrir(g.nicho.x0 - g.s0, estilo, { tipos: torres[0] }), estilo, { ini: pontas.ini, fim: false }),
      reto(g, `${nome}: torre à direita da TV`, g.nicho.x1, g.s1, deAbrir(g.s1 - g.nicho.x1, estilo, { ladoSo: 'direito', tipos: torres[1] }), estilo, { ini: false, fim: pontas.fim }),
      porCima(g, estilo, 'sobre a TV', g.nicho),
    ]
  }
  return [comRegua(reto(g, nome, g.s0, g.s1, deCorrer(g, estilo), estilo, pontas), g)]
}

/** Peças de todas as partes do guarda-roupa, com o móvel do arranjo de cada uma. */
export function montarGuarda(fichas) {
  const ms = fichas.map(montarFicha)
  return { arranjo: { moveis: ms.flatMap((m) => m.arranjo.moveis) }, moveis: ms.flatMap((m) => m.moveis) }
}
