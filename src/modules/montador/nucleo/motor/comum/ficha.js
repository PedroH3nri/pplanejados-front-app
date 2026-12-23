// Ficha do móvel: lê a árvore de vãos do móvel e devolve o arranjo e os elementos do
// montador, sem IA. Estrutura e vãos viram chapas; folhas de correr e de abrir usam a caixa.

import { pecasNoAmbiente } from '../../geometria.js'

const E = 18
const PAINEL = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
const RECUO = 20
/** Régua ao lado das gavetas de dentro (portas de abrir): passa do calço da dobradiça, que sai 24 mm da lateral. */
const REGUA_GAVETA = 45, FUNDO_DOBRADICA = 62

let seq = 0
const id = () => `m${++seq}`
const lateral = (x, y, z, A, P, cor = 'interno') => ({ ...PAINEL, id: id(), orient: 'lateral', x, y, z, L: E, A, P, e: E, cor })
const deitado = (x, y, z, L, P, cor = 'interno') => ({ ...PAINEL, id: id(), orient: 'horizontal', x, y, z, L, A: E, P, e: E, cor })
const empe = (x, y, z, L, A, cor = 'interno', e = E) => ({ ...PAINEL, id: id(), orient: 'vertical', x, y, z, L, A, P: e, e, cor })

/** Medidas dos filhos de uma divisão: números fixos e um "resto" com o que sobra. */
function medidas(filhos, total, campo) {
  const fixos = filhos.reduce((s, f) => s + (f[campo] === 'resto' ? 0 : f[campo]), 0)
  const resto = total - E * (filhos.length - 1) - fixos
  if (resto < 0) throw new Error(`os filhos não cabem: faltam ${-resto} mm`)
  return filhos.map((f) => (f[campo] === 'resto' ? resto : f[campo]))
}

/** Desce a árvore de vãos: divisórias, prateleiras fixas e o conteúdo de cada vão final. */
function vao(no, c, P, els) {
  if (no.divide === 'colunas') {
    let x = c.x0
    medidas(no.filhos, c.x1 - c.x0, 'largura').forEach((w, i) => {
      vao(no.filhos[i], { ...c, x0: x, x1: x + w }, P, els)
      x += w
      if (i < no.filhos.length - 1) { els.push(lateral(x, c.y0, 0, c.y1 - c.y0, P - RECUO)); x += E }
    })
    return
  }
  if (no.divide === 'linhas') {
    let y = c.y0
    medidas(no.filhos, c.y1 - c.y0, 'altura').forEach((h, i) => {
      vao(no.filhos[i], { ...c, y0: y, y1: y + h }, P, els)
      y += h
      if (i < no.filhos.length - 1) { els.push(deitado(c.x0, y, 0, c.x1 - c.x0, P - RECUO)); y += E }
    })
    return
  }
  for (const item of no.conteudo || []) conteudo(item, c, P, els)
}

/** Prateleiras iguais no vão. */
function prateleiras(c, P, n, els) {
  const gap = (c.y1 - c.y0 - n * E) / (n + 1)
  for (let k = 0; k < n; k++) els.push(deitado(c.x0 + 1, c.y0 + (k + 1) * gap + k * E, 0, c.x1 - c.x0 - 2, P - RECUO))
}

/** Cada item do vão final vira peça do montador. */
function conteudo(item, c, P, els) {
  const w = c.x1 - c.x0, h = c.y1 - c.y0
  if (item.item === 'cabideiro') {
    const y = Math.min(c.y0 + (item.altura_do_chao_do_vao ?? h - 80), c.y1 - 70)
    els.push({ id: id(), tipo: 'cabideiro', x: c.x0, y, z: 0, L: w, A: 42, P, rot: 0 })
  } else if (item.item === 'gavetas_internas') {
    // a régua de cada lado afasta a gaveta das dobradiças da porta e do que está na parede vizinha (painel da TV, cabeceira);
    // ela fica atrás das dobradiças, que ocupam os últimos 60 mm da lateral
    const r = item.regua ?? c.regua
    if (r) for (const x of [c.x0, c.x1 - r]) els.push(empe(x, c.y0, P - FUNDO_DOBRADICA - E, r, h))
    els.push({ ...CAIXA, id: id(), tipo: 'gaveteiro', x: c.x0 + r, y: c.y0, z: 0, L: w - 2 * r, A: h, P: P - RECUO - 30, R: 0, G: item.quantidade || 3, trilho: 'telescopico', puxModelo: item.puxador?.modelo || 'cava-reta', n: 0 })
  } else if (item.item === 'sapateira') {
    prateleiras(c, P, item.prateleiras || 3, els)
  } else if (item.item === 'prateleiras') {
    const n = item.quantidade ?? Math.max(0, Math.floor((h + E) / ((item.espaco_minimo || 250) + E)) - 1)
    prateleiras(c, P, n, els)
  }
}

/** Quanto as portas, os trilhos e os puxadores saem na frente do corpo da caixa. */
function frenteDaCaixa(el) {
  const P = 1000
  return Math.max(E, ...pecasNoAmbiente({ ...el, P }).map((q) => q.z1)) - P
}

/** Corpo com portas (caixa do montador) e a árvore de vãos por dentro. */
function corpo(ficha, parte, env) {
  const R = ficha.estrutura?.base?.altura ?? 100
  const correr = parte.frente?.tipo === 'correr'
  const folhas = parte.frente?.folhas || []
  const semP = {
    ...CAIXA, id: id(), tipo: 'caixa', x: 0, y: 0, z: 0, L: env.largura, A: env.altura, R,
    abertura: correr ? 'correr' : 'giro', n: folhas.length,
    puxModelo: folhas.find((f) => f.puxador)?.puxador.modelo || 'perfil-al',
    ...(correr ? { folhasCorrer: folhas.map((f) => (f.vidro ? 'vidro' : 'mdf')) } : { cfgPortas: folhas.map((f) => ({ lado: f.lado === 'esquerdo' ? 'esquerda' : 'direita', dob: f.dobradica?.quantidade || 4, tipoDob: 'reta', angulo: 110, amort: true })) }),
  }
  // o corpo é a profundidade da ficha menos o que fica na frente dele (trilho, folhas e puxador): o móvel inteiro
  // ocupa exatamente o que o motor reservou na planta
  const Pcorpo = env.profundidade - frenteDaCaixa(semP), caixa = { ...semP, P: Pcorpo }
  const els = [caixa]
  if (parte.vao) vao(parte.vao, { x0: E, x1: env.largura - E, y0: R + E, y1: env.altura - E, regua: correr ? 0 : REGUA_GAVETA }, Pcorpo, els)
  const t = ficha.estrutura?.topo?.testeira
  if (t) {
    // a testeira contorna o móvel: frente recuada e, em cada ponta exposta, a lateral até a parede (sem fresta para pó)
    const zt = Pcorpo - (t.recuo || 80)
    els.push(empe(0, env.altura, zt, env.largura, t.altura, 'contraste'))
    if (t.pontas?.ini) els.push(lateral(0, env.altura, 0, t.altura, zt, 'contraste'))
    if (t.pontas?.fim) els.push(lateral(env.largura - E, env.altura, 0, t.altura, zt, 'contraste'))
  }
  return els
}

/** Profundidade do corpo com portas de abrir: a do móvel menos as portas e os puxadores que ficam na frente. */
export const fundoDoCorpo = (profundidade, puxModelo = 'perfil-al') => profundidade - frenteDaCaixa({ ...CAIXA, id: 'x', tipo: 'caixa', x: 0, y: 0, z: 0, L: 1000, A: 2000, R: 0, abertura: 'giro', n: 2, puxModelo })

/**
 * Módulo de canto em L: base, tampo e maleiro numa peça só em L, uma lateral em cada ponta, cabideiro e uma porta
 * por braço na quina de dentro, no plano das portas das pernas e com a dobradiça longe do canto. Na quina, uma régua da
 * espessura da porta: as duas portas do canto começam depois dela e ficam com a mesma largura.
 */
function canto(ficha, c) {
  const R = ficha.estrutura?.base?.altura ?? 100, L = c.envelope.largura, A = c.envelope.altura
  const dentro = L - E
  const pux = ficha.pernas[0].frente.folhas.find((f) => f.puxador)?.puxador.modelo || 'perfil-al'
  const P = fundoDoCorpo(ficha.pernas[0].envelope.profundidade, pux)
  const emL = (y, recuo = 0) => ({ ...deitado(0, y, 0, dentro, P - recuo), formaL: { lado: 'ini', w: P - recuo, p: dentro } })
  const porta = (x, z, w, rot, lado) => ({ id: id(), tipo: 'porta', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', frente: 'lisa', x, y: R + 2, z, L: w, A: A - R - 4, P: E, e: E, n: 1, R: 0, puxModelo: pux, cfgPortas: [{ lado, dob: 5, tipoDob: 'reta' }], rot })
  const els = [
    emL(R), emL(A - E), emL(A - E - 400 - E, RECUO),
    empe(6, R, 0, dentro - 6, A - R, 'interno', 6), lateral(0, R, 0, A - R, dentro),
    lateral(dentro, 0, 0, A, P), empe(0, 0, dentro, P, A),
    empe(P - 50 - E, 0, P - 50 - E, dentro - P + 50 + E, R), lateral(P - 50 - E, 0, P - 50, R, dentro - P + 50),
    { id: id(), tipo: 'cabideiro', x: E, y: R + E + 1700, z: 0, L: dentro - E, A: 42, P, rot: 0 },
    { ...empe(P, R, P, E, A - R, 'frente') }, porta(P + E + 2, P, L - P - E - 4, 0, 'direita'), porta(P, P + E + 2, L - P - E - 4, 90, 'esquerda'),
  ]
  const t = ficha.estrutura?.topo?.testeira
  if (t) {
    const r = P - (t.recuo || 80)
    els.push(empe(r, A, r, L - r, t.altura, 'contraste'), lateral(r, A, r + E, t.altura, L - r - E, 'contraste'))
    // ponta sem perna: a testeira volta até a parede
    if (c.soltas?.x) els.push(lateral(dentro, A, 0, t.altura, r, 'contraste'))
    if (c.soltas?.z) els.push(empe(0, A, dentro, r, t.altura, 'contraste'))
  }
  return els
}

/** Estrutura da perna com a testeira fechando só a ponta livre dela. */
const comPontas = (est, pontas) => (est.topo?.testeira ? { ...est, topo: { ...est.topo, testeira: { ...est.topo.testeira, pontas } } } : est)

/** Ficha → arranjo e elementos (um móvel do arranjo por parte: reto, ou canto + pernas). */
export function montarFicha(ficha) {
  seq = 0
  const moveis = [], elementos = []
  const pôr = (nome, parede, inicio, env, els, prof = env.profundidade) => {
    moveis.push({ nome, parede, inicio_mm: inicio, largura_mm: env.largura, altura_mm: env.altura, profundidade_mm: prof, altura_do_chao_mm: env.do_chao || 0, intencao: nome, porque: 'Definido pela ficha.', atende: [], papel: 'apoio' })
    elementos.push(els)
  }
  if (ficha.forma === 'em_l') {
    const b = ficha.canto.lugar.canto.split('-')[1]
    // o canto encosta nas duas paredes; no arranjo ele vai na segunda parede do canto, a partir do início
    pôr('Guarda-roupa em L · canto', b, 0, { ...ficha.canto.envelope, profundidade: ficha.canto.envelope.largura }, canto(ficha, ficha.canto), 290)
    for (const p of ficha.pernas) pôr(`Guarda-roupa em L · perna ${p.lugar.parede}`, p.lugar.parede, p.lugar.de, p.envelope, corpo(p.testeira ? { ...ficha, estrutura: comPontas(ficha.estrutura, p.testeira) } : ficha, p, p.envelope))
  } else {
    pôr(ficha.nome, ficha.lugar.parede, ficha.lugar.de, ficha.envelope, corpo(ficha, ficha, ficha.envelope))
  }
  return { arranjo: { resumo: ficha.nome, moveis }, moveis: elementos }
}
