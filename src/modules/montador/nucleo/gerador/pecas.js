// Móveis prontos do gerador, montados no sistema da parede: x ao longo dela, z para dentro, y do chão.
// Cada função devolve elementos soltos; o "papel" diz como pintar (frente, interno ou preto) e sai
// antes de o projeto ir para o montador.
import { MEDIDAS_PADRAO } from '../aparelhos.js'
import { dobRecomendadas } from '../cozinha.js'
import { dimsEl } from '../edicao.js'

export const PALHINHA = 'palhinha'
const RIPA = 40
const VAO_RIPA = 20

/** Portas com lado de abertura e dobradiças pela altura (metade abre para cada lado). */
export const portas = (n, A, lado = null, extra = {}) =>
  Array.from({ length: n }, (_, i) => ({ lado: lado || (n === 1 ? 'direita' : i < n / 2 ? 'esquerda' : 'direita'), dob: lado === 'cima' ? 2 : dobRecomendadas(A), ...extra }))

/** Caixa em chapa com o puxador do estilo. */
export const caixa = (est, o) => ({ tipo: 'caixa', z: 0, e: 18, D: 0, N: 1, n: 0, R: 0, fundo: true, matCaixa: 'mdf', matPortas: 'mdf', puxModelo: est.puxador, ...o })

/** Gaveteiro com trilho telescópico e o puxador do estilo. */
export const gaveteiro = (est, o) => ({ tipo: 'gaveteiro', z: 0, e: 18, D: 0, N: 0, R: 0, G: 2, trilho: 'telescopico', fundo: true, matCaixa: 'mdf', matFrentes: 'mdf', puxModelo: est.puxador, ...o })

/** Nicho aberto. */
export const nicho = (o) => ({ tipo: 'nicho', z: 0, e: 18, D: 0, N: 0, n: 0, R: 0, raio: 0, fundo: true, matCaixa: 'mdf', ...o })

/** Chapa solta (painel de cabeceira, testeira, tampo de MDF). */
export const chapa = (o) => ({ tipo: 'painel', z: 0, raio: 0, cantos: 'todos', mat: 'mdf', e: 18, ...o })

/** Tampo de pedra com cuba opcional (centro da cuba em cubaX). */
export const pedra = (est, o) => ({ tipo: 'painel', z: 0, orient: 'horizontal', raio: 0, cantos: 'todos', mat: 'pedra', pedra: est.tampo, A: 600, e: 20, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', ...o })

/** Aparelho ou objeto da casa com as medidas padrão. */
export const objeto = (ap, o) => ({ tipo: 'aparelho', ap, z: 0, y: 0, ...MEDIDAS_PADRAO[ap], ...o })

/** Estante aberta de metalon com prateleiras de madeira. */
export const estanteMetalon = (o) => ({ tipo: 'metalon', z: 0, y: 0, L: 800, A: 1800, P: 350, e: 18, N: 4, tubo: 30, matPrat: 'mdf', ...o })

/** Base do estilo: pés palito (150), rodapé recuado (100) ou suspenso (só móvel baixo). */
export function base(est, alto) {
  if (est.base === 'pes') return { y: 150, R: 0, pes: true }
  if (est.base === 'suspenso' && !alto) return { y: 250, R: 0, pes: false }
  return { y: 0, R: 100, pes: false }
}

/** Pés palito embaixo do módulo. */
export const pes = (x, L, P) => ({ tipo: 'pes', x, y: 0, z: 0, L, A: 150, P, diam: 30 })

/** Painel ripado: fundo preto e ripas de 40 mm com 20 mm de vão, do x0 com largura L. */
export function ripado(x0, L, y, A) {
  const n = Math.max(1, Math.floor((L + VAO_RIPA) / (RIPA + VAO_RIPA)))
  const sobra = (L - (n * RIPA + (n - 1) * VAO_RIPA)) / 2
  const ripas = Array.from({ length: n }, (_, i) => ({ ...chapa({ orient: 'vertical', x: Math.round(x0 + sobra + i * (RIPA + VAO_RIPA)), y, z: 18, L: RIPA, A, P: 18 }), papel: 'frente' }))
  return [{ ...chapa({ orient: 'vertical', x: x0, y, L, A, P: 18 }), papel: 'preto' }, ...ripas]
}

/** Divide a largura em módulos de no máximo 'maximo' mm, iguais (arredondados). */
export function modulos(largura, maximo) {
  const n = Math.max(1, Math.ceil(largura / maximo))
  const w = Math.floor(largura / n)
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? largura - w * (n - 1) : w))
}

/** Interno das colunas do guarda-roupa, na ordem: gaveteiro com cabide, cabide longo, prateleiras e cabide curto. */
const INTERNOS = [{ tipo: 'cabideiro_gaveteiro', gavetas: 3 }, { tipo: 'cabideiro_longo' }, { tipo: 'prateleiras', n: 4 }, { tipo: 'cabideiro_curto' }]

/**
 * Guarda-roupa até perto do teto com portas inteiras (puxador sempre ao alcance: nada de porta de
 * maleiro começando acima de 1.900 mm); o maleiro fica por dentro, numa prateleira atrás da porta.
 * Portas de giro em módulos de até 900 mm, ou de correr em módulos de até 1.800 mm.
 */
export function guardaRoupa(est, largura, alturaLivre, { correr = false, prof = 600, vidro = false, palhinha = false } = {}) {
  const b = base(est, true), topo = alturaLivre - 30, total = topo - b.y
  const corpo = total
  const els = []
  let x = 0
  const ws = modulos(largura, correr ? 1800 : 900)
  ws.forEach((w, i) => {
    const ultimo = i === ws.length - 1 && ws.length > 1
    const n = correr ? 2 : w >= 700 ? 2 : 1
    const folha = !correr && vidro && ultimo ? { folha: 'vidro' } : {}
    const extra = !correr && palhinha && ultimo ? { frente: 'shaker', molMiolo: PALHINHA } : {}
    if (b.pes) els.push(pes(x, w, prof))
    const interno = correr ? [INTERNOS[(2 * i) % 4], INTERNOS[(2 * i + 1) % 4]] : [INTERNOS[i % 4]]
    els.push(caixa(est, { x, y: b.y, L: w, A: corpo, P: prof, R: b.R, N: 2, n, D: correr ? 1 : 0, interno, ...(correr ? { abertura: 'correr' } : { cfgPortas: portas(n, corpo, null, folha) }), ...extra }))
    x += w
  })
  return els
}

/** Cama de casal (ou de solteiro) com criados e cabeceira; ripada quando o estilo pede. */
export function camaComCriados(est, largura, { solteiro = false, ripada = false, nichos = false } = {}) {
  const cama = solteiro ? { L: 880, P: 1880 } : { L: 1580, P: 1980 }
  const criado = Math.min(500, Math.max(0, Math.floor((largura - cama.L) / 2)))
  const temCriado = criado >= 300, total = cama.L + (temCriado ? 2 * criado : 0)
  const els = ripada ? ripado(0, total, 0, 1200) : [{ ...chapa({ orient: 'vertical', x: 0, y: 0, L: total, A: 1100, P: 18 }), papel: 'frente' }]
  const z = ripada ? 36 : 18
  els.push(objeto('cama', { x: temCriado ? criado : 0, z, L: cama.L, P: cama.P }))
  if (temCriado) {
    for (const x of [0, criado + cama.L]) {
      const b = base(est, false)
      if (b.pes) els.push({ ...pes(x, criado, 400), z })
      els.push(gaveteiro(est, { x, y: b.y, z, L: criado, A: b.pes ? 400 : 450, P: 400, R: b.R, G: 2 }))
      if (nichos) els.push(nicho({ x, y: 1300, z: 0, L: criado, A: 300, P: 220 }))
    }
  }
  return els
}

/** Escrivaninha: tampo de 750 mm de altura, gaveteiro embaixo e nichos em cima. */
export function escrivaninha(est, largura, { nichos = true } = {}) {
  const els = [{ ...chapa({ orient: 'horizontal', x: 0, y: 725, L: largura, A: 600, P: 550, e: 25 }), papel: 'frente' }]
  els.push(gaveteiro(est, { x: largura - 400, y: 0, L: 400, A: 700, P: 500, G: 3 }))
  if (nichos) els.push(nicho({ x: 0, y: 1250, L: largura, A: 350, P: 250, D: Math.max(0, Math.round(largura / 450) - 1) }))
  return els
}

/** Parede da TV: painel (ripado ou liso) até perto do teto, rack suspenso e a TV. */
export function paredeDaTv(est, largura, alturaLivre, { ripada = false, palhinha = false } = {}) {
  const A = Math.min(2600, alturaLivre - 30)
  const els = ripada ? ripado(0, largura, 0, A) : [{ ...chapa({ orient: 'vertical', x: 0, y: 0, L: largura, A, P: 18 }), papel: 'frente' }]
  const z = ripada ? 36 : 18, rack = Math.min(largura, 2200), x = Math.round((largura - rack) / 2)
  const n = Math.max(2, Math.ceil(rack / 700))
  els.push(caixa(est, { x, y: 350, z, L: rack, A: 450, P: 450, N: 0, n, cfgPortas: portas(n, 450, 'cima'), ...(palhinha ? { frente: 'shaker', molMiolo: PALHINHA } : {}) }))
  els.push(objeto('tv', { x: Math.round((largura - 1450) / 2), y: 1050, z }))
  return els
}

/** Gabinete suspenso com tampo de pedra, cuba e espelheira. */
export function gabinete(est, largura) {
  const n = largura >= 700 ? 2 : 1
  return [
    caixa(est, { x: 0, y: 350, L: largura, A: 500, P: 480, N: 0, n, cfgPortas: portas(n, 500) }),
    pedra(est, { x: 0, y: 850, L: largura, A: 600, P: 500, cuba: 'simples', cubaX: Math.round(largura / 2) }),
    caixa(est, { x: 0, y: 1150, L: largura, A: 700, P: 150, N: 1, n, cfgPortas: portas(n, 700, null, { folha: 'espelho' }) }),
  ]
}

/** Lavanderia: balcão do tanque com pedra, aéreo em cima e armário de vassouras na ponta. */
export function lavanderia(est, largura, alturaLivre) {
  const torre = largura >= 1500 ? 500 : 0, balcao = largura - torre, b = base(est, true), n = balcao >= 700 ? 2 : 1
  const els = []
  if (b.pes) els.push(pes(0, balcao, 550))
  els.push(caixa(est, { x: 0, y: b.y, L: balcao, A: 850 - b.y, P: 550, R: b.R, N: 1, n, cfgPortas: portas(n, 850 - b.y) }))
  els.push(pedra(est, { x: 0, y: 850, L: balcao, P: 580, cuba: 'simples', cubaX: Math.round(balcao / 2) }))
  els.push(caixa(est, { x: 0, y: 1550, L: balcao, A: Math.min(800, alturaLivre - 1580), P: 350, N: 1, n, cfgPortas: portas(n, 700) }))
  if (torre) {
    if (b.pes) els.push(pes(balcao, torre, 550))
    const A = alturaLivre - 30 - b.y
    els.push(caixa(est, { x: balcao, y: b.y, L: torre, A, P: 550, R: b.R, N: 1, n: 1, cfgPortas: portas(1, A, 'direita') }))
  }
  return els
}

/** Closet aberto: módulos sem porta com prateleiras e um gaveteiro no meio. */
export function closet(est, largura, alturaLivre) {
  const b = base(est, true), A = alturaLivre - 30 - b.y, els = []
  const ws = modulos(largura, 800), meio = Math.floor(ws.length / 2)
  let x = 0
  ws.forEach((w, i) => {
    if (b.pes) els.push(pes(x, w, 550))
    if (i === meio) {
      els.push(gaveteiro(est, { x, y: b.y, L: w, A: 850 - b.y, P: 550, R: b.R, G: 4 }))
      els.push(nicho({ x, y: 850, L: w, A: A + b.y - 850, P: 550, N: 3 }))
    } else els.push(nicho({ x, y: b.y, L: w, A, P: 550, N: i % 2 ? 1 : 5, R: b.R }))
    x += w
  })
  return els
}

/** Estante alta: nicho com prateleiras, ou de vidro (caixa com portas de vidro). */
export function estante(est, largura, alturaLivre, { vidro = false } = {}) {
  const A = alturaLivre - 30
  if (vidro) return [caixa(est, { x: 0, y: 0, L: largura, A, P: 400, N: 4, R: 100, n: largura >= 700 ? 2 : 1, cfgPortas: portas(largura >= 700 ? 2 : 1, A, null, { folha: 'vidro' }), led: 'prateleiras', ledCor: 'quente', ledAcion: 'sensor' })]
  return [nicho({ x: 0, y: 0, L: largura, A, P: 350, N: 5, D: largura > 700 ? 1 : 0, R: 100 })]
}

/** Nome e intenção do móvel em minúsculas e sem acento, para reconhecer o que ele é. */
export const semAcento = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Se todos os elementos cabem no volume pedido (x, y e z a partir de 0). */
function cabe(els, L, A, P) {
  return els.length > 0 && els.every((el) => {
    const [l, a, p] = dimsEl(el), y = el.y || 0, z = el.z || 0
    return el.x >= 0 && y >= 0 && z >= 0 && el.x + l <= L + 1 && y + a <= A + 1 && z + p <= P + 1
  })
}

/**
 * Peças prontas que combinam com o nome e a intenção do móvel, da mais completa para a mais
 * simples. A primeira que couber no volume é usada; nenhuma cabendo, vale a regra pelo volume.
 */
function candidatas(est, { nome, intencao }, L, A, P) {
  const t = semAcento(`${nome} ${intencao}`), tem = (re) => re.test(t)
  const ripada = est.personalidade === 'ripado', palhinha = est.personalidade === 'palhinha'
  const painel = (rip) => (rip ? ripado(0, L, 0, A) : [{ ...chapa({ orient: 'vertical', x: 0, y: 0, L, A, P: 18 }), papel: 'frente' }])
  if (tem(/\bcama|cabeceira|criado/)) {
    const solteiro = tem(/solteiro|infantil|crianca/) || L < 1300
    return [() => camaComCriados(est, L, { solteiro, ripada, nichos: est.personalidade === 'nicho' }), () => camaComCriados(est, L, { solteiro }), () => camaComCriados(est, L, { solteiro: true }), () => painel(ripada), () => painel(false)]
  }
  if (tem(/\btv\b|televis|home theater|\brack\b/)) return [() => paredeDaTv(est, L, A + 30, { ripada, palhinha }), () => paredeDaTv(est, L, A + 30), () => painel(ripada), () => painel(false)]
  if (tem(/painel|ripad|testeira|revestimento/)) return [() => painel(ripada || tem(/ripad/)), () => painel(false)]
  if (tem(/escrivaninha|bancada de estudo|home office|mesa/)) return [() => escrivaninha(est, L), () => escrivaninha(est, L, { nichos: false })]
  if (tem(/gabinete|cuba|espelheira|banheiro/)) return [() => gabinete(est, L)]
  if (tem(/lavanderia|tanque/)) return [() => lavanderia(est, L, A + 30)]
  if (tem(/closet/)) return [() => closet(est, L, A + 30)]
  if (tem(/guarda.?roupa|roupeiro|armario/) && A >= 1800) return [() => guardaRoupa({ ...est, base: 'rodape' }, L, A + 30, { prof: P, vidro: est.personalidade === 'vidro', palhinha })]
  if (tem(/estante|cristaleira|adega|livros/) && A >= 1200) return [() => estante(est, L, A + 30, { vidro: est.personalidade === 'vidro' || tem(/cristaleira|vidro/) })]
  return []
}

/** Porta ou basculante só começando até 1.900 mm do chão: acima disso não se alcança o puxador. */
export const ALCANCE_DA_PORTA = 1900

/**
 * Móvel pelo gerador de regras dentro do volume que a IA pediu (quando a IA não conseguiu montá-lo).
 * Primeiro pelo que o móvel é (cama, painel de TV, escrivaninha...), com a peça pronta que couber;
 * senão pelo volume: alto e fundo vira guarda-roupa, alto e raso vira estante, suspenso vira aéreo
 * de portas (ou nicho aberto acima de 1.900 mm) e baixo vira balcão de gaveteiro e portas.
 */
export function movelPorRegras(est, mv) {
  const { largura_mm: L, altura_mm: A, profundidade_mm: P, altura_do_chao_mm: chao = 0 } = mv
  if (!chao) {
    for (const fazer of candidatas(est, mv, L, A, P)) {
      const els = fazer()
      if (cabe(els, L, A, P)) return els
    }
  }
  const ws = modulos(L, 900)
  const em = (fazer) => ws.map((w, i) => fazer(w, ws.slice(0, i).reduce((s, v) => s + v, 0), i))
  if (chao > ALCANCE_DA_PORTA) return em((w, x) => nicho({ x, y: 0, L: w, A, P, N: A > 500 ? 1 : 0 }))
  if (chao > 0) {
    const cima = A <= 450 ? 'cima' : null
    return em((w, x) => caixa(est, { x, y: 0, L: w, A, P, N: cima ? 0 : 1, n: cima || w < 600 ? 1 : 2, cfgPortas: portas(cima || w < 600 ? 1 : 2, A, cima) }))
  }
  if (A >= 1800 && P >= 500) return guardaRoupa({ ...est, base: 'rodape' }, L, A + 30, { prof: P })
  if (A >= 1500) return em((w, x) => nicho({ x, y: 0, L: w, A, P, N: Math.max(1, Math.floor(A / 380) - 1), R: 100 }))
  const R = A > 300 ? 100 : 0
  return em((w, x, i) => (i % 2 === 0 ? gaveteiro(est, { x, y: 0, L: w, A, P, R, G: Math.min(4, Math.max(1, Math.floor((A - R) / 180))) }) : caixa(est, { x, y: 0, L: w, A, P, R, N: 1, n: w < 600 ? 1 : 2, cfgPortas: portas(w < 600 ? 1 : 2, A - R) })))
}
