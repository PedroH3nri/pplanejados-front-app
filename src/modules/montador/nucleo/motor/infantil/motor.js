// Motor de definição do quarto de solteiro/infantil (sem IA, das rodadas aprovadas): lê a planta (porta, janela, cortina e o
// degrau da janela), põe a cama de solteiro no canto com a bicama na frente, a mesa de estudo perpendicular à janela,
// o guarda-roupa e a estante de brinquedos, fecha a parede da mesa e o alto sobre a bicama até o teto,
// contorna os altos com testeira, procura a área de brincar, testa a circulação e aponta as falhas.
import { paredesDoComodo } from '../../gerador/espaco.js'
import { normalizar } from '../../planta.js'
import { areaDoComodo, caixaDoComodo, celulaDaPorta, centroDoComodo, noComodo, pessoaNoComodo, trechosLivres, vizinhaDe } from '../comum/comodo.js'
import { montarFicha } from '../comum/ficha.js'
import { REGRAS } from './regras.js'
import { acabamentoInf } from './estilos.js'
import { FORMATOS_CAMA, formatarCamas } from './formatosCama.js'
import { FORMATOS_GUARDA, formatarGuarda } from './formatosGuarda.js'
import { FORMATOS_ALTOS, formatarAltos } from './formatosAltos.js'
import { FORMATOS_ESTANTE, formatarEstante } from './formatosEstante.js'
import { fichasDaGuarda } from './fichaGuarda.js'

const E = 18
const PAINEL = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
const APARELHO = { tipo: 'aparelho', escuro: false, rot: 0 }
// cestos na cor de destaque (americano: azul-marinho)
const CESTO_DESTAQUE = { 'ap-cesto': '#2f3b50', 'ap-cesto2': '#263043' }
const GAV = { trilho: 'telescopico', n: 0 }
const METALON = { tipo: 'metalon', e: 18, tubo: 30, matPrat: 'mdf', fundoMet: false, portasMet: 0, rot: 0 }
const barra = (id, orient, x, y, z, L, tubo = 30) => ({ id, tipo: 'barra', orient, x, y, z, L, tubo, rot: 0 })
const pesPalito = (id, x, z, L, P, A) => ({ id, tipo: 'pes', x, y: 0, z, L, A, P, diam: 30, rot: 0 })

// ---------- geometria vista de cima ----------
export const ret = (p, s0, s1, d0, d1, nome) => {
  const pts = [p.mundo(s0, d0), p.mundo(s1, d0), p.mundo(s0, d1), p.mundo(s1, d1)]
  return { nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) }
}
export const cruza = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.z0 < b.z1 - 1 && b.z0 < a.z1 - 1
const dentro = noComodo
const mv = (nome, parede, inicio, largura, altura, prof, intencao, papel = 'apoio') => ({ nome, parede, inicio_mm: Math.round(inicio), largura_mm: Math.round(largura), altura_mm: Math.round(altura), profundidade_mm: Math.round(prof), altura_do_chao_mm: 0, intencao, porque: 'Motor sem IA (quarto infantil).', atende: [], papel })
const dirDe = (p) => { const a = p.mundo(0, 0), b = p.mundo(1, 0); return [b[0] - a[0], b[1] - a[1]] }
const perp = (p, q) => Math.abs(dirDe(p)[0] * dirDe(q)[0] + dirDe(p)[1] * dirDe(q)[1]) < 0.1
const vizinha = (L, p, k) => vizinhaDe(L.ps, p, k)

let A_ = acabamentoInf('claro'), RODADA = Infinity

/** A folha da porta varre um quarto de círculo: o retângulo entra nele? */
export function noGiro(r, q) {
  if (!cruza(r, q.r)) return false
  const c = q.circulo, px = Math.max(r.x0, Math.min(c.x, r.x1)), pz = Math.max(r.z0, Math.min(c.z, r.z1))
  return Math.hypot(px - c.x, pz - c.z) < c.raio - 1
}

/** 1. Leitura da planta: paredes, porta (giro e batente), janela, cortina e o degrau da janela. */
export function lerQuarto(planta) {
  const R = REGRAS, pl = normalizar(planta), ps = paredesDoComodo(pl)
  const caixa = caixaDoComodo(pl.cantos), area = areaDoComodo(caixa)
  const zonas = [], portas = []
  for (const o of pl.aberturas.filter((a) => a.tipo === 'porta')) {
    const p = ps[o.parede]
    if (o.abre === 'dentro') {
      const [hx, hz] = p.mundo(o.lado === 'dir' ? o.x + o.largura : o.x, 0)
      zonas.push({ tipo: 'giro', r: ret(p, o.x, o.x + o.largura, 0, o.largura, 'giro da porta'), circulo: { x: hx, z: hz, raio: o.largura } })
    }
    zonas.push({ tipo: 'batente', r: ret(p, o.x - R.porta.batente, o.x + o.largura + R.porta.batente, 0, 400, 'batente da porta') })
    portas.push({ p, s: o.x + o.largura / 2, s0: o.x, s1: o.x + o.largura })
  }
  const janelas = pl.aberturas.filter((o) => o.tipo === 'janela').map((o) => ({ p: ps[o.parede], s0: o.x, s1: o.x + o.largura, peitoril: o.peitoril, topo: o.peitoril + o.altura }))
  for (const j of janelas) {
    zonas.push({ tipo: 'cortina', r: ret(j.p, j.s0 - R.cortina.sobra, j.s1 + R.cortina.sobra, 0, R.cortina.P, 'cortina da janela') })
    zonas.push({ tipo: 'degrau', peitoril: j.peitoril, r: ret(j.p, j.s0 - R.degrau.lado, j.s1 + R.degrau.lado, 0, R.degrau.P, 'degrau até a janela'), frente: ret(j.p, j.s0, j.s1, 0, R.degrau.P, 'degrau até a janela') })
  }
  return { pl, ps, caixa, area, pe: pl.pe_direito, zonas, portas, janelas, pessoas: planta.pessoas || 1, beliche: !!planta.beliche, mesaFormato: FORMATOS_MESA.includes(planta.mesaFormato) ? planta.mesaFormato : null, camaFormato: FORMATOS_CAMA.includes(planta.camaFormato) ? planta.camaFormato : null, guardaFormato: FORMATOS_GUARDA.includes(planta.guardaFormato) ? planta.guardaFormato : null, estanteFormato: FORMATOS_ESTANTE.includes(planta.estanteFormato) ? planta.estanteFormato : null, altosFormato: FORMATOS_ALTOS.includes(planta.altosFormato) ? planta.altosFormato : null }
}

/**
 * O pé da peça (vista de cima) respeita o cômodo, as zonas e o que já foi posto? Devolve o motivo quando não.
 * k: 'baixo' (vale o degrau da janela), 'alto' (fechado até o teto: o degrau não vale), 'suspenso' (base ≥ 450: passa
 * sobre a bicama). occ: peças já postas ({ r, tipo: 'pe' | 'piso' | 'uso' }).
 */
function falhaNoPiso(L, r, k = 'baixo', occ = [], ignora = []) {
  if (!dentro(L.caixa, r)) return 'fora do cômodo'
  for (const q of L.zonas) {
    if (ignora.includes(q.tipo) || (q.tipo === 'degrau' && k === 'alto')) continue
    if (q.tipo === 'giro' ? noGiro(r, q) : cruza(r, q.r)) return q.r.nome
  }
  for (const o of occ) {
    if (o.tipo === 'piso' && k === 'suspenso') continue
    if (cruza(r, o.r)) return o.r.nome
  }
  return null
}
/** A área de uso (frente, cadeira) fica livre de pés de peças e das zonas da porta? */
export function usoLivre(L, r, occ, ignora = ['cortina', 'degrau', 'batente']) {
  if (!dentro(L.caixa, r)) return false
  for (const q of L.zonas) if (!ignora.includes(q.tipo) && (q.tipo === 'giro' ? noGiro(r, q) : cruza(r, q.r))) return false
  return !occ.some((o) => o.tipo === 'pe' && cruza(r, o.r))
}
export const janelaNa = (L, p, s0, s1, y1) => L.janelas.find((j) => j.p === p && s0 < j.s1 + REGRAS.cortina.sobra && s1 > j.s0 - REGRAS.cortina.sobra && y1 > j.peitoril)
const yTopo = (L) => L.pe - REGRAS.testeira.A
/** O armário alto da parede vizinha entra na frente da janela (tapa a luz mesmo sem encostar nela)? */
export const tapaJanela = (L, r) => L.zonas.some((q) => q.tipo === 'degrau' && cruza(r, q.frente))
/** Um alto (do chão ao teto, fundo P) cabe neste trecho da parede, com a frente de abrir (550) livre? */
export function altoLivre(L, p, s0, s1, P, occ, correr = false) {
  const F = ret(p, s0, s1, 0, P, 'x')
  if (falhaNoPiso(L, F, 'alto', occ) || janelaNa(L, p, s0, s1, L.pe) || tapaJanela(L, F)) return false
  if (correr) return true
  const fr = ret(p, s0, s1, P, P + REGRAS.frente, 'x')
  return !L.zonas.some((q) => q.tipo === 'giro' && noGiro(fr, q)) && !occ.some((o) => o.tipo === 'pe' && cruza(fr, o.r))
}
/** Trecho livre para altos dos dois lados de [s0, s1] na parede p. */
function trechoAltos(L, p, s0, s1, P, occ) {
  const st = REGRAS.passo
  let a = s0, b = s1
  while (a - st >= 0 && altoLivre(L, p, a - st, a, P, occ)) a -= st
  if (a > 0 && a < st && altoLivre(L, p, 0, a, P, occ)) a = 0
  while (b + st <= p.comprimento && altoLivre(L, p, b, b + st, P, occ)) b += st
  if (b < p.comprimento && p.comprimento - b < st && altoLivre(L, p, b, p.comprimento, P, occ)) b = p.comprimento
  // o passo de 50 não cai na ponta da peça vizinha: vai até ela (nunca vão entre armários)
  const pontas = occ.filter((o) => o.tipo === 'pe' && o.p === p)
  const ate = pontas.map((o) => o.s0).filter((v) => v > b && v - b < st)[0]
  if (ate != null && altoLivre(L, p, b, ate, P, occ)) b = ate
  const de = pontas.map((o) => o.s1).filter((v) => v < a && a - v < st)[0]
  if (de != null && altoLivre(L, p, de, a, P, occ)) a = de
  return [a, b]
}

// ---------- 2. a cama ----------
/**
 * Candidatas de cama: no canto, lado longo encostado na parede p, cabeceira na parede q do canto. A cama é um móvel
 * da parede q (a cabeceira), de 0 a 970 (ou do fim), com o painel de 30 na parede do lado. Nunca na parede da janela
 * nem com a cabeceira sob ela. Na frente do lado livre: bicama (900, zona morta de piso) ou o lado de arrumar (600).
 */
export function camas(L, bicama, occ = []) {
  const R = REGRAS.cama, pn = painelDaCama(), W = R.L + pn, N = bicama ? R.nicho.P : 0, C = R.C + pn + N, out = []
  for (const q of L.ps) for (const lado of ['ini', 'fim']) {
    const p = vizinha(L, q, lado === 'ini' ? -1 : 1)
    // o lado longo encosta na parede do canto: só em canto de esquadro
    if (!perp(p, q) || L.janelas.some((j) => j.p === p)) continue
    const s0 = lado === 'ini' ? 0 : q.comprimento - W, s1 = s0 + W
    if (L.janelas.some((j) => j.p === q && s0 < j.s1 + REGRAS.cortina.sobra && s1 > j.s0 - REGRAS.cortina.sobra)) continue
    const F = ret(q, s0, s1, 0, C, 'cama')
    if (falhaNoPiso(L, F, 'baixo', occ)) continue
    const fz = bicama ? R.bicama : R.lado
    const z0 = lado === 'ini' ? s1 : s0 - fz, Z = ret(q, z0, z0 + fz, R.painel, C, bicama ? 'bicama (900)' : 'lado da cama')
    if (bicama ? falhaNoPiso(L, Z, 'baixo', occ, ['cortina']) : !usoLivre(L, Z, occ)) continue
    // criado de chão no lado livre da cabeceira, com gavetas embaixo do nicho e nada de aéreo em cima (Pedro, 14/12);
    // com bicama não tem criado: quem deita na bicama aberta bateria a cabeça nele (Pedro, 21/12)
    const c0 = lado === 'ini' ? s1 : s0 - REGRAS.criado.L, CR = ret(q, c0, c0 + REGRAS.criado.L, 0, REGRAS.criado.P, 'criado')
    const criado = !bicama && !falhaNoPiso(L, CR, 'baixo', occ) && !janelaNa(L, q, c0, c0 + REGRAS.criado.L, 700)
    // parede do lado (p): trecho encostado na cama
    const pS0 = lado === 'ini' ? p.comprimento - C : 0
    const base = { q, p, lado, s0, s1, F, Z, bicama, nicho: N, pS0, pS1: pS0 + C }
    if (criado) out.push({ ...base, criado: { s0: c0, s1: c0 + REGRAS.criado.L, r: CR, chao: true }, nota: notaCama(L, q, s0, s1, C, true, bicama) })
    // sem criado (quando o criado tira a parede do guarda-roupa): a cabeceira ganha um nicho no lugar dele
    out.push({ ...base, criado: null, nota: notaCama(L, q, s0, s1, C, false, bicama) })
  }
  return out.sort((a, b) => b.nota - a.nota)
}

/**
 * Segunda cama do quarto de dois (Pedro, 21/12): além dos cantos, a cama com a cabeceira na parede e o lado longo
 * solto no quarto, com o lado de arrumar (600) e o criado de um dos lados. Nunca com a cabeceira sob a janela.
 */
export function camasSoltas(L, occ) {
  const R = REGRAS.cama, out = [], st = REGRAS.passo
  for (const q of L.ps) for (let s0 = 0; s0 + R.L <= q.comprimento; s0 += st) {
    const s1 = s0 + R.L
    if (L.janelas.some((j) => j.p === q && s0 < j.s1 + REGRAS.cortina.sobra && s1 > j.s0 - REGRAS.cortina.sobra)) continue
    const F = ret(q, s0, s1, 0, R.C, 'cama')
    if (falhaNoPiso(L, F, 'baixo', occ)) continue
    for (const lado of ['ini', 'fim']) {
      const z0 = lado === 'ini' ? s1 : s0 - R.lado
      if (z0 < 0 || z0 + R.lado > q.comprimento) continue
      const Z = ret(q, z0, z0 + R.lado, 0, R.C, 'lado da cama')
      if (!usoLivre(L, Z, occ)) continue
      const c0 = lado === 'ini' ? s1 : s0 - REGRAS.criado.L, CR = ret(q, c0, c0 + REGRAS.criado.L, 0, REGRAS.criado.P, 'criado')
      const criado = c0 >= 0 && c0 + REGRAS.criado.L <= q.comprimento && !falhaNoPiso(L, CR, 'baixo', occ) && !janelaNa(L, q, c0, c0 + REGRAS.criado.L, 700)
      const base = { q, p: null, solta: true, lado, s0, s1, F, Z, bicama: false, pS0: 0, pS1: 0 }
      // no canto a cama protege a parede do lado; solta vale menos e só entra quando o canto não cabe
      const nota = notaCama(L, q, s0, s1, R.C, criado, false) - 4
      if (criado) out.push({ ...base, criado: { s0: c0, s1: c0 + REGRAS.criado.L, r: CR, chao: true }, nota })
      out.push({ ...base, criado: null, nota: nota - 3 })
    }
  }
  return out
}
function notaCama(L, q, s0, s1, C, criado, bicama) {
  // cabeceira longe da porta (quem entra não dá de cara com a cama) e criado
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, 0), [hx, hz] = q.mundo((s0 + s1) / 2, 0)
  return Math.hypot(hx - px, hz - pz) / 300 + (criado ? 3 : 0) + (bicama ? 5 : 0)
}

/** Larguras a tentar: as do pedido, as cedidas e, no quarto de dois (cede 2), as de uma criança (Pedro, 21/12: as duas camas vêm antes). */
function listaDoPedido(L, R, cede) {
  if (cede === 2) return [...R.uma, ...R.cede]
  return cede ? (L.pessoas > 1 ? R.cedeDuas : R.cede) : L.pessoas > 1 ? R.duas : R.uma
}

// ---------- 3. a mesa ----------
/** Candidatas de mesa: parede perpendicular a toda janela, tampo fora do degrau e cadeira (800) fora de qualquer pé. */
/** Formatos de mesa que o motor conhece (o pedido pode escolher um). */
export const FORMATOS_MESA = ['reta', 'L', 'corrida', 'compacta']

export function mesas(L, occ, cede = false) {
  const R = REGRAS.mesa, out = [], st = REGRAS.passo, FM = R.formatos
  // a segunda mesa (cede 2) e a mesa cedida ficam retas; os formatos são para a mesa principal
  const comFormatos = cede !== 2
  const larguras = [...listaDoPedido(L, R, cede).map((w) => [w, 'reta']), ...(comFormatos && !cede ? (L.pessoas > 1 ? FM.corrida.duas : FM.corrida.uma).map((w) => [w, 'corrida']) : [])]
  const fundos = (formato) => (formato === 'compacta' ? [FM.compacta.P] : R.P)
  const tenta = (p, s0, w, P, formato) => {
    const s1 = s0 + w, F = ret(p, s0, s1, 0, P, 'mesa'), Z = ret(p, s0, s1, P, P + REGRAS.cadeira, 'cadeira (800)')
    if (falhaNoPiso(L, F, 'baixo', occ) || !usoLivre(L, Z, occ)) return
    const nota = notaMesa(L, p, s0, s1, w, P) + (formato === 'reta' ? 0 : FM[formato].nota) - (formato === 'corrida' ? (w - R.uma[0]) / 150 : 0)
    out.push({ p, s0, s1, w, P, F, Z, formato, nota })
    if (formato === 'reta' && comFormatos && !cede && P === R.P[0]) out.push(...mesasEmL(L, occ, { p, s0, s1, w, P, F, Z, nota }))
  }
  for (const p of L.ps) {
    if (L.janelas.some((j) => j.p === p || !perp(p, j.p))) continue
    const lista = [...larguras, ...(comFormatos && L.pessoas === 1 ? FM.compacta.L.map((w) => [w, 'compacta']) : [])]
    for (const [w, formato] of lista) for (const P of fundos(formato)) {
      const pos = new Set()
      for (let s = 0; s + w <= p.comprimento; s += st) pos.add(s)
      if (p.comprimento >= w) pos.add(p.comprimento - w)
      for (const s0 of pos) tenta(p, s0, w, P, formato)
    }
  }
  out.sort((a, b) => b.nota - a.nota)
  if (!comFormatos) return out
  // formato escolhido no pedido: só ele (se não couber, nenhuma mesa e a escada de cessões segue)
  if (L.mesaFormato) return out.filter((m) => m.formato === L.mesaFormato).slice(0, 60)
  // as melhores de cada formato entram na combinação (senão a reta, que tem mais posições, ocupa a lista inteira)
  const por = {}
  for (const m of out) (por[m.formato] ||= []).push(m)
  return Object.values(por).flatMap((xs) => xs.slice(0, 40)).sort((a, b) => b.nota - a.nota)
}

/** Mesa reta encostada num canto vira L: braço de 500 na parede do canto, com a cadeira no ângulo de dentro. */
function mesasEmL(L, occ, m) {
  const FL = REGRAS.mesa.formatos.L, out = []
  for (const lado of ['ini', 'fim']) {
    if (lado === 'ini' ? m.s0 > 1 : m.s1 < m.p.comprimento - 1) continue
    const q = vizinhaDe(L.ps, m.p, lado === 'ini' ? -1 : 1)
    if (!perp(m.p, q) || L.janelas.some((j) => j.p === q)) continue
    const [b0, b1] = lado === 'ini' ? [m.s0, m.s0 + FL.P] : [m.s1 - FL.P, m.s1]
    for (const braco of FL.braco) {
      const B = ret(m.p, b0, b1, m.P, m.P + braco, 'braço da mesa'), Z = ret(m.p, lado === 'ini' ? b1 : m.s0, lado === 'ini' ? m.s1 : b0, m.P, m.P + REGRAS.cadeira, 'cadeira (800)')
      if (falhaNoPiso(L, B, 'baixo', occ) || !usoLivre(L, Z, occ)) continue
      out.push({ ...m, Z, formato: 'L', braco: { lado, s0: b0, s1: b1, L: braco, r: B }, nota: m.nota + FL.nota + braco / 300 })
      break
    }
  }
  return out
}

/** Lado de onde vem a luz da janela para quem senta de frente para a parede p no ponto s (+1 esquerda, −1 direita). */
function ladoDaLuz(L, p, s) {
  const j = L.janelas[0]
  if (!j) return 0
  const [cx, cz] = p.mundo(s, 600), [jx, jz] = j.p.mundo((j.s0 + j.s1) / 2, 0)
  const [ax, az] = [p.mundo(s, 0)[0] - cx, p.mundo(s, 0)[1] - cz], f = [ax / Math.hypot(ax, az), az / Math.hypot(ax, az)]
  const esq = [f[1], -f[0]]
  return Math.sign((jx - cx) * esq[0] + (jz - cz) * esq[1])
}
function notaMesa(L, p, s0, s1, w, P) {
  let n = w / 100 + (P === 600 ? 2 : 0)
  n += ladoDaLuz(L, p, (s0 + s1) / 2) > 0 ? 4 : -1
  // encostada num canto (o tampo apoia na parede) e perto da janela (luz no tampo)
  const canto = s0 < 1 || s1 > p.comprimento - 1
  n += canto ? 3 : 0
  const j = L.janelas[0]
  if (j) { const [jx, jz] = j.p.mundo((j.s0 + j.s1) / 2, 0), [mx, mz] = p.mundo((s0 + s1) / 2, 0); n -= Math.hypot(mx - jx, mz - jz) / 1000 }
  return n
}

// ---------- 4. guarda-roupa e estante de brinquedos ----------
/** Candidatos de guarda-roupa (600 de fundo, até o teto): pé livre, frente de 600 livre de pés e, se der, fora da frente da janela. */
export function guardaRoupas(L, occ, cede = false) {
  const R = REGRAS.guarda, out = [], st = REGRAS.passo
  const Ls = listaDoPedido(L, R, cede)
  for (const p of L.ps) for (const w of Ls) {
    const pos = new Set([0, p.comprimento - w])
    for (let s = 0; s + w <= p.comprimento; s += st) pos.add(s)
    for (const s0 of pos) {
      const s1 = s0 + w
      if (s0 < 0 || s1 > p.comprimento) continue
      const F = ret(p, s0, s1, 0, R.P, 'guarda-roupa'), U = ret(p, s0, s1, R.P, R.P + R.frente, 'frente do guarda-roupa')
      if (falhaNoPiso(L, F, 'alto', occ) || janelaNa(L, p, s0, s1, L.pe) || !usoLivre(L, U, occ)) continue
      const canto = s0 < 1 || s1 > p.comprimento - 1
      out.push({ p, s0, s1, w, P: R.P, F, U, nota: w / 100 + (canto ? 4 : 0), tapa: tapaJanela(L, F) })
    }
  }
  const livres = out.filter((g) => !g.tapa)
  // com lugares perdidos para a janela, as larguras menores também disputam: podem deixar a mesa e a estante melhores
  return (livres.length && livres.length < out.length ? livres.map((g) => ({ ...g, disputa: true })) : out).sort((a, b) => b.nota - a.nota)
}
/** Os lugares do guarda-roupa que entram na disputa: os 6 melhores (24 na planta apertada), ou 6 de cada largura quando a janela tirou lugares. */
function lugaresDaGuarda(lista, largo) {
  if (!lista[0]?.disputa) return lista.slice(0, largo ? 24 : 6)
  return [...new Set(lista.map((g) => g.w))].flatMap((w) => lista.filter((g) => g.w === w).slice(0, 6))
}
/** A estante cabe no trecho [s0, s1]: pé longe da janela, alto livre até o teto e a frente de uso sem pés. */
export function estanteCabe(L, p, s0, s1, occ) {
  const P = REGRAS.estante.P
  if (s0 < 0 || s1 > p.comprimento) return false
  return !falhaNoPiso(L, ret(p, s0, s1, 0, P, 'estante de brinquedos'), 'baixo', occ) && altoLivre(L, p, s0, s1, P, occ) && usoLivre(L, ret(p, s0, s1, P, P + REGRAS.pessoa, 'frente da estante'), occ)
}
/** Candidatas de estante de brinquedos (350, baixa com armário até o teto em cima): pé livre e longe da janela. */
export function estantes(L, occ) {
  const R = REGRAS.estante, out = [], st = REGRAS.passo
  for (const p of L.ps) for (const w of R.L) {
    const pos = new Set([0, p.comprimento - w])
    for (let s = 0; s + w <= p.comprimento; s += st) pos.add(s)
    for (const s0 of pos) {
      const s1 = s0 + w
      if (!estanteCabe(L, p, s0, s1, occ)) continue
      out.push({ p, s0, s1, w, P: R.P, F: ret(p, s0, s1, 0, R.P, 'estante de brinquedos'), U: ret(p, s0, s1, R.P, R.P + REGRAS.pessoa, 'frente da estante') })
    }
  }
  return out
}
/** Encosta a peça na vizinha (ou na parede) quando a sobra é de 1 a 449: nunca vão entre armários. */
function encostar(L, x, occ, max) {
  const R = REGRAS, viz = (s) => occ.filter((o) => o.tipo === 'pe' && o.p === x.p && o !== x.o).some((o) => Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1)
  for (const lado of ['ini', 'fim']) {
    const s = lado === 'ini' ? x.s0 : x.s1
    if (s < 1 || s > x.p.comprimento - 1 || viz(s)) continue
    // a peça mais próxima na mesma parede, ou a parede
    const outros = occ.filter((o) => o.tipo === 'pe' && o.p === x.p && o !== x && o !== x.o)
    const alvo = lado === 'ini' ? Math.max(0, ...outros.filter((o) => o.s1 <= x.s0 + 1).map((o) => o.s1)) : Math.min(x.p.comprimento, ...outros.filter((o) => o.s0 >= x.s1 - 1).map((o) => o.s0))
    const gap = Math.abs(s - alvo)
    if (gap < 1 || gap >= R.vaoMorto || x.s1 - x.s0 + gap > max) continue
    const [n0, n1] = lado === 'ini' ? [alvo, x.s0] : [x.s1, alvo]
    if (!altoLivre(L, x.p, n0, n1, x.P, occ.filter((o) => o !== x.o && !(o.tipo === 'uso' && o.r === x.U)), x.tipo === 'guarda')) continue
    if (lado === 'ini') x.s0 = alvo; else x.s1 = alvo
    x.w = x.s1 - x.s0
  }
}

// ---------- 5. a parede da mesa e o alto sobre a bicama ----------
/** Divide um trecho em colunas de até 900 (no máximo 2 portas por coluna); menos de 250 vira painel de fechamento. */
function colunas(s0, s1) {
  const w = s1 - s0, R = REGRAS.coluna
  if (w < 1) return []
  if (w < R.min) return [{ s0, s1, t: 'painel' }]
  const n = Math.ceil(w / R.max)
  return Array.from({ length: n }, (_, k) => ({ s0: s0 + (k * w) / n, s1: s0 + ((k + 1) * w) / n, t: 'coluna' }))
}
/** Altos da parede da mesa: colunas dos lados até o primeiro obstáculo e a peça sobre a mesa. */
function paredeDaMesa(L, m, occ) {
  const R = REGRAS, p = m.p, Pc = R.coluna.P
  const [a, b] = trechoAltos(L, p, m.s0, m.s1, Pc, occ)
  // a coluna de 450 bate antes da parede: o resto vira coluna rasa de 300
  const [a2, b2] = trechoAltos(L, p, a, b, R.sobre.P, occ)
  const rasa = (x0, x1) => colunas(x0, x1).map((c) => ({ ...c, P: R.sobre.P, rasa: true }))
  const todas = [...rasa(a2, a), ...colunas(a, m.s0), ...colunas(m.s1, b), ...rasa(b, b2)]
  // painel de fechamento só fecha entre a parede, um alto ou uma coluna: solto no meio do piso seria chapa solta (Pedro, 21/12)
  const apoia = (s) => s < 1 || s > p.comprimento - 1 || todas.some((c) => c.t === 'coluna' && (Math.abs(c.s0 - s) < 1 || Math.abs(c.s1 - s) < 1)) || occ.some((o) => o.tipo === 'pe' && o.p === p && o.alto && (Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1))
  const cols = todas.filter((c) => c.t !== 'painel' || apoia(c.s0) || apoia(c.s1)).map((c) => ({ ...c, p, tipo: c.t, P: c.P || Pc, y0: 0, y1: yTopo(L), desenho: A_.cols }))
  const sobre = { p, s0: m.s0, s1: m.s1, P: R.sobre.P, y0: R.sobre.y0, y1: yTopo(L), tipo: 'sobre', desenho: A_.sobre }
  return { cols, sobre }
}
/** O pé de um alto com as portas (a frente passa 25 da caixa). */
const comFrente = (r, f = 25) => ({ ...r, x0: r.x0 - f, x1: r.x1 + f, z0: r.z0 - f, z1: r.z1 + f })
/** Armário aéreo de 1.900 ao teto na parede da cabeceira, sobre a bicama (nunca sobre a cama). */
function aereoDaCama(L, cama, occ, cols) {
  const R = REGRAS.aereo, q = cama.q, st = REGRAS.passo
  if (!cama.bicama) return null
  // alto de outra parede no canto (estante, guarda-roupa) também barra o aéreo
  const noCanto = (s0, s1) => occ.some((o) => o.tipo === 'pe' && o.alto && o.p !== q && cruza(ret(q, s0, s1, 0, R.P, 'x'), comFrente(o.r)))
  const livre = (s0, s1) => s0 >= 0 && s1 <= q.comprimento && !janelaNa(L, q, s0, s1, L.pe) && !noCanto(s0, s1) && !occ.some((o) => o.tipo === 'pe' && o.p === q && o.s0 < s1 - 1 && o.s1 > s0 + 1 && o.alto) && !cols.some((c) => c.p === q && c.s0 < s1 - 1 && c.s1 > s0 + 1) && !L.zonas.some((z) => (z.tipo === 'batente' || z.tipo === 'cortina') && cruza(ret(q, s0, s1, 0, R.P, 'x'), z.r))
  let a = cama.lado === 'ini' ? cama.s1 : cama.s0, b = a
  if (cama.lado === 'ini') { while (livre(b, b + st)) b += st } else { while (livre(a - st, a)) a -= st }
  // encosta no alto da parede do canto (o passo de 50 deixaria uma fresta)
  for (const d of [10, 1]) {
    if (cama.lado === 'ini') { while (noCanto(b, b + st) && livre(b, b + d)) b += d } else { while (noCanto(a - st, a) && livre(a - d, a)) a -= d }
  }
  // sobra de menos de 450 até o próximo alto da parede: o aéreo vai até ele (nunca vão entre armários)
  const altos = [...occ.filter((o) => o.tipo === 'pe' && o.p === q && o.alto), ...cols.filter((c) => c.p === q)]
  if (cama.lado === 'ini') { const nx = Math.min(q.comprimento, ...altos.filter((o) => o.s0 >= b - 1).map((o) => o.s0)); if (nx - b < REGRAS.vaoMorto && !noCanto(b, nx)) b = nx }
  else { const nx = Math.max(0, ...altos.filter((o) => o.s1 <= a + 1).map((o) => o.s1)); if (a - nx < REGRAS.vaoMorto && !noCanto(nx, a)) a = nx }
  if (b - a < R.min) return null
  return { p: q, s0: a, s1: b, P: R.P, y0: R.y0, y1: yTopo(L), tipo: 'aereo' }
}

// ---------- 6. área de brincar ----------
/** Um quadrado de 1.200 livre no piso: fora dos pés e das zonas da porta (pode cobrir a bicama fechada e a cadeira). */
function areaDeBrincar(L, occ) {
  const s = REGRAS.brincar.L, c = L.caixa, st = 50, [cx, cz] = centroDoComodo(c)
  let melhor = null
  for (let x = c.x0; x + s <= c.x1; x += st) for (let z = c.z0; z + s <= c.z1; z += st) {
    const r = { x0: x, x1: x + s, z0: z, z1: z + s, nome: 'área de brincar' }
    if (!dentro(c, r)) continue
    if (L.zonas.some((q) => (q.tipo === 'giro' ? noGiro(r, q) : q.tipo !== 'degrau' && cruza(r, q.r)))) continue
    if (occ.some((o) => o.tipo === 'pe' && cruza(r, o.r))) continue
    const d = Math.hypot(x + s / 2 - cx, z + s / 2 - cz)
    if (!melhor || d < melhor.d) melhor = { r, d }
  }
  return melhor?.r || null
}

// ---------- 7. testeiras ----------
const levaTesteira = (x) => ['coluna', 'painel', 'guarda', 'estante', 'aereo'].includes(x.tipo) || (x.tipo === 'sobre' && ['armario', 'prateleiras', 'tabuas', 'arco'].includes(x.desenho))
function testeiras(L, altos) {
  const out = []
  for (const p of L.ps) {
    const xs = altos.filter((x) => x.p === p && levaTesteira(x)).sort((u, v) => u.s0 - v.s0)
    for (const x of xs) {
      const viz = (s) => xs.find((o) => o !== x && (Math.abs(o.s1 - s) < 1 || Math.abs(o.s0 - s) < 1))
      const exposta = (s) => s > 1 && s < p.comprimento - 1 && (!viz(s) || viz(s).P < x.P - 1)
      out.push({ p, s0: x.s0, s1: x.s1, P: x.P, ini: exposta(x.s0), fim: exposta(x.s1) })
    }
  }
  const juntas = []
  for (const t of out) { const u = juntas[juntas.length - 1]; if (u && u.p === t.p && Math.abs(u.s1 - t.s0) < 1 && Math.abs(u.P - t.P) < 1 && !u.fim && !t.ini) { u.s1 = t.s1; u.fim = t.fim } else juntas.push({ ...t }) }
  return juntas
}

// ---------- 8. gerar ----------
const pe = (p, s0, s1, P, nome, extra = {}) => ({ tipo: 'pe', p, s0, s1, P, r: ret(p, s0, s1, 0, P, nome), ...extra })

/** Tenta montar o quarto com estas escolhas (bicama sim/não, cessões); devolve a melhor combinação ou null. */
/** O que o pedido quer no quarto (sem pedido, tudo): item tirado fica fora sem contar como cessão. */
export function querDoPedido(sol) {
  const tem = (id) => !sol?.funcoes || sol.funcoes.some((f) => f.id === id)
  const dormir = sol?.funcoes?.find((f) => f.id === 'dormir')
  return { cama: tem('dormir'), criado: dormir?.criado !== false, mesa: tem('estudar'), guarda: tem('guardar_roupa'), estante: tem('brinquedos'), brincar: tem('brincar') }
}

const TUDO = querDoPedido(null)

/**
 * Segunda cama do quarto de dois: no canto, como a primeira (a que couber primeiro); sem canto, até 6 camas soltas
 * (cabeceira na parede, lado longo no quarto), para a mesa e o guarda-roupa ainda caberem.
 */
function segundasCamas(L, c1, occ0) {
  const occC = occ0.map((o) => (o.criado ? { ...o, tipo: 'piso' } : o))
  const fora = (c) => !cruza(c.F, c1.F) && !cruza(c.Z, c1.F) && !cruza(c.F, c1.Z) && !(c.criado && cruza(c.criado.r, c1.Z))
  const canto = camas(L, false, occC).find(fora)
  if (canto) return [{ ...canto }]
  const soltas = camasSoltas(L, occC).filter(fora).sort((a, b) => b.nota - a.nota), out = []
  for (const c of soltas) if (out.length < 6 && !out.some((o) => o.q === c.q && Math.abs(o.s0 - c.s0) < 300)) out.push({ ...c })
  return out.length ? out : [null]
}

/** O que a segunda cama ocupa (cama, lado de arrumar e o criado, quando não bate na primeira). */
function ocupacaoDaSegunda(R, c1, c2, quer) {
  const occ = [{ tipo: 'pe', p: c2.q, s0: c2.s0, s1: c2.s1, P: R.cama.C + (c2.nicho || 0), r: c2.F, cama: true }, { tipo: 'uso', r: c2.Z }]
  if (!quer.criado || !c2.criado || cruza(c2.criado.r, c1.F)) c2.criado = null
  else occ.push({ tipo: 'pe', p: c2.q, s0: c2.criado.s0, s1: c2.criado.s1, P: R.criado.P, r: c2.criado.r, suspenso: !c2.criado.chao, criado: true })
  return occ
}

function combinar(L, bicama, cedeGuarda, cedeMesa, quer = TUDO, largo = false) {
  const R = REGRAS, best = []
  const listaCamas = quer.cama ? camas(L, bicama).slice(0, 12) : [null]
  for (const c0 of listaCamas) {
    const c1 = c0 && { ...c0, ...(quer.criado ? {} : { criado: null }), ...(L.beliche ? { beliche: true } : {}) }
    const occ0 = c1 ? [{ tipo: 'pe', p: c1.q, s0: c1.s0, s1: c1.s1, P: R.cama.C + (c1.nicho || 0), r: c1.F, cama: true }, { tipo: bicama ? 'piso' : 'uso', r: c1.Z }] : []
    if (c1?.criado) occ0.push({ tipo: 'pe', p: c1.q, s0: c1.criado.s0, s1: c1.criado.s1, P: R.criado.P, r: c1.criado.r, suspenso: !c1.criado.chao, criado: true })
    // com beliche as duas crianças dormem na mesma cama (Pedro, 21/12)
    const duas = L.pessoas > 1 && !bicama && !L.beliche
    for (const c2 of c1 && duas ? segundasCamas(L, c1, occ0) : [null]) {
      if (c1 && duas && !c2) continue
      const occ0b = c2 ? [...occ0, ...ocupacaoDaSegunda(R, c1, c2, quer)] : occ0, asCamas = c2 ? [c1, c2] : c1 ? [c1] : []
      for (const m of quer.mesa ? mesas(L, occ0b, cedeMesa).slice(0, c2?.solta ? 20 : 160) : [null]) {
        const occ1 = m ? [...occ0b, pe(m.p, m.s0, m.s1, m.P, 'mesa', { mesa: true }), ...pesDoBraco(m), { tipo: 'uso', r: m.Z }] : occ0b
        for (const g of quer.guarda ? lugaresDaGuarda(guardaRoupas(L, occ1, cedeGuarda), largo) : [null]) {
          const occ2 = g ? [...occ1, pe(g.p, g.s0, g.s1, g.P, 'guarda-roupa', { alto: true }), { tipo: 'uso', r: g.U }] : occ1
          const es = quer.estante ? estantes(L, occ2) : []
          // estante: a mais larga, de preferência encostada no guarda-roupa ou no canto
          const notaE = (e) => e.w / 100 + (g && e.p === g.p && (Math.abs(e.s0 - g.s1) < 1 || Math.abs(e.s1 - g.s0) < 1) ? 5 : 0) + (e.s0 < 1 || e.s1 > e.p.comprimento - 1 ? 2 : 0)
          const e = es.sort((u, v) => notaE(v) - notaE(u))[0] || null
          const occ3 = e ? [...occ2, pe(e.p, e.s0, e.s1, e.P, 'estante', { alto: true }), { tipo: 'uso', r: e.U }] : occ2
          const brincar = quer.brincar ? areaDeBrincar(L, occ3) : null
          const nota = (c1?.nota || 0) + (m?.nota || 0) + (g ? g.w / 100 : 0) + (e ? 6 + e.w / 200 : quer.estante ? -12 : 0) + (brincar ? 10 : quer.brincar ? -10 : 0)
          best.push({ camas: asCamas, mesa: m, guarda: g, estante: e, brincar, nota })
        }
      }
    }
  }
  best.sort((a, b) => b.nota - a.nota)
  // fora do retângulo (parede em diagonal, canto recortado) uma peça pode fechar o caminho da porta: vale a melhor que deixa passar
  // com cama solta também: ela fica no meio do quarto e pode fechar o caminho
  return (L.caixa.pol || best.some((x) => x.camas.some((c) => c.solta)) ? best.find((x) => passagemLivre(L, x)) : best[0]) || null
}

/** Obstáculos e destinos da circulação de uma combinação (os mesmos que o montar confere). */
function obstaculosEAlvos(L, c) {
  const m = c.mesa
  const m2 = c.segunda?.mesa
  const obst = [...c.camas.map((x) => x.F), ...(m ? [m.F, ...(m.braco ? [m.braco.r] : [])] : []), ...(m2 ? [m2.F] : []), ...(c.guarda ? [c.guarda.F] : []), ...(c.estante ? [c.estante.F] : []), ...(c.cols || []).map((x) => ret(x.p, x.s0, x.s1, 0, x.P, 'coluna')), ...L.zonas.filter((q) => q.tipo === 'cortina').map((q) => q.r)]
  const alvos = [...c.camas.map((x, k) => ({ ...x.Z, nome: c.camas.length > 1 ? `lado da cama ${k + 1}` : 'lado da cama' })), ...(m ? [{ ...m.Z, nome: 'cadeira' }] : []), ...(m2 ? [{ ...m2.Z, nome: 'cadeira da segunda mesa' }] : []), ...(c.guarda ? [{ ...c.guarda.U, nome: 'frente do guarda-roupa' }] : []), ...(c.estante ? [{ ...c.estante.U, nome: 'frente da estante' }] : []), ...(c.brincar ? [{ ...c.brincar, nome: 'área de brincar' }] : []),
    ...L.janelas.map((j) => ({ ...ret(j.p, j.s0, j.s1, REGRAS.cortina.P, REGRAS.cortina.P + 600, 'x'), nome: 'janela' }))]
  return { obst, alvos }
}
/** Da porta se chega à frente de cada peça com 600 livres? */
export function passagemLivre(L, c) {
  const { obst, alvos } = obstaculosEAlvos(L, c)
  return circulacao(L, obst, alvos).ok
}

const NOME_FORMATO = { reta: 'reta', L: 'em L', corrida: 'corrida', compacta: 'compacta' }
/** Gera o quarto; com o formato da mesa escolhido no pedido e sem lugar para ele, volta para o que a planta escolhe e avisa. */
export function gerar(planta, sol, estilo, rodada = Infinity) {
  if (!planta.mesaFormato) return gerarQuarto(planta, sol, estilo, rodada)
  const r = gerarQuarto(planta, sol, estilo, rodada)
  if (r.melhores[0]?.mesa?.formato === planta.mesaFormato) return r
  const { mesaFormato, ...resto } = planta, r2 = gerarQuarto(resto, sol, estilo, rodada)
  if (r2.melhores[0]) r2.cessoes.push(`mesa ${NOME_FORMATO[mesaFormato] || mesaFormato}: não coube nesta planta (ficou a que a planta escolheu)`)
  return r2
}

function gerarQuarto(planta, sol, estilo, rodada = Infinity) {
  A_ = { ...acabamentoInf(estilo, rodada), estilo }; RODADA = rodada
  const L = lerQuarto(planta), cessoes = [], recusas = {}, quer = querDoPedido(sol)
  // escada de cessões: bicama → guarda-roupa menor → mesa de 900
  // sem bicama pedida (planta.bicama === false), a escada começa na cama sem bicama e isso não é cessão
  const querBicama = quer.cama && L.pessoas === 1 && planta.bicama !== false && !L.beliche
  const tentativas = querBicama ? [[true, false, false], [false, false, false], [false, true, false], [false, true, true]] : [[false, false, false], [false, true, false], [false, true, true]]
  // quarto de dois: antes de desistir das duas camas, guarda-roupa e mesa do tamanho de uma criança
  if (L.pessoas > 1) tentativas.push([false, 2, true], [false, 2, 2])
  let b = null, t = null
  for (t of tentativas) { b = combinar(L, ...t, quer); if (b) break }
  // quarto de dois em planta apertada: os 6 melhores lugares do guarda-roupa fecham o caminho; procura em mais lugares
  if (!b && L.pessoas > 1) b = combinar(L, ...t, quer, true)
  // quarto de dois sem lugar para a mesa: uma cama com bicama (as duas crianças dormem) e a mesa (Pedro, 21/12)
  let comBicama = false
  if (!b && L.pessoas > 1 && quer.cama && quer.mesa && planta.bicama !== false && !L.beliche) {
    for (t of [[true, false, false], [true, true, false], [true, true, true], [true, 2, true], [true, 2, 2]]) { b = combinar(L, ...t, quer); if (b) break }
    comBicama = !!b
  }
  // e, sem bicama, as duas camas vêm antes da mesa de estudo
  let semMesa = false
  if (!b && L.pessoas > 1 && quer.mesa) { t = tentativas.at(-1); b = combinar(L, ...t, { ...quer, mesa: false }); semMesa = !!b }
  if (!b) return { L, melhores: [], cessoes, recusas: { cama: 'nenhuma combinação de cama, mesa e guarda-roupa cabe na planta' }, total: 0 }
  if (querBicama && !t[0]) cessoes.push('cama sem bicama (a frente de 900 não cabe)')
  if (comBicama) cessoes.push('uma cama com bicama no lugar de duas camas: assim a mesa de estudo cabe')
  if (t[1] && b.guarda) cessoes.push(`guarda-roupa de ${b.guarda.w} (pedido: ${L.pessoas > 1 ? 2000 : 1500})`)
  if (semMesa) cessoes.push(L.beliche ? 'sem mesa de estudo: não coube com o beliche' : 'sem mesa de estudo: as duas camas vêm antes')
  if (t[2] && b.mesa) cessoes.push(`mesa de ${b.mesa.w} (pedido: ${L.pessoas > 1 ? 2000 : 1000})`)
  if (!b.estante && quer.estante) recusas.estante = 'nenhuma parede livre de 800 longe da janela, da porta e das frentes'
  if (!b.brincar && quer.brincar) recusas.brincar = 'nenhum quadrado de 1.200 livre no piso'
  return { L, melhores: [{ ...completar(L, b, cessoes, recusas, quer), quer }], cessoes, recusas, total: 1 }
}

/** O braço da mesa em L ocupa o piso como uma peça. */
const pesDoBraco = (m) => (m.braco ? [{ tipo: 'pe', p: m.p, s0: m.braco.s0, s1: m.braco.s1, P: m.P + m.braco.L, r: m.braco.r, braco: true }] : [])
/** Trecho do tampo em que se senta: na mesa em L, fora do braço. */
const trechoDeSentar = (m) => (!m.braco ? [m.s0, m.s1] : m.braco.lado === 'ini' ? [m.braco.s1, m.s1] : [m.s0, m.braco.s0])
/** Os 800 da cadeira na frente do trecho de sentar. */
const zonaDaCadeira = (m) => { const [a, b] = trechoDeSentar(m); return ret(m.p, a, b, m.P, m.P + REGRAS.cadeira, 'cadeira (800)') }

/** Sobra de menos de 250 entre a mesa e a vizinha (ou a parede): o tampo vai até ela (nunca vão). */
function estenderMesa(L, m, om, occ) {
  const R = REGRAS
  for (const lado of ['ini', 'fim']) {
    const outros = occ.filter((o) => o.tipo === 'pe' && o.p === m.p && o !== om)
    const alvo = lado === 'ini' ? Math.max(0, ...outros.filter((o) => o.s1 <= m.s0 + 1).map((o) => o.s1)) : Math.min(m.p.comprimento, ...outros.filter((o) => o.s0 >= m.s1 - 1).map((o) => o.s0))
    const gap = lado === 'ini' ? m.s0 - alvo : alvo - m.s1
    if (gap < 1 || gap >= R.coluna.min) continue
    const [a, b] = lado === 'ini' ? [alvo, m.s1] : [m.s0, alvo]
    const F = ret(m.p, a, b, 0, m.P, 'mesa'), Z = zonaDaCadeira({ ...m, s0: a, s1: b }), resto = occ.filter((o) => o !== om && !o.braco && !(o.tipo === 'uso' && o.r === m.Z))
    if (falhaNoPiso(L, F, 'baixo', resto) || !usoLivre(L, Z, resto)) continue
    Object.assign(m, { s0: a, s1: b, w: b - a, F, Z }); Object.assign(om, { s0: a, s1: b, r: F })
  }
}

/**
 * Quarto de dois com mesa de um lugar: segunda mesa de estudo numa outra parede livre perpendicular à janela,
 * fora da área de brincar e sem fechar a passagem (Pedro, 21/12). Sem lugar longe da janela, ela pode ficar ao lado
 * dela, nunca na frente (Pedro, 21/12). Devolve a mesa, a parede dela e os lugares.
 */
function segundaMesa(L, b, m, occ, cols1, vizinhos) {
  if (L.pessoas < 2 || lugares(m, L).length > 1) return null
  const m1 = { mesa: m }, Llado = { ...L, zonas: L.zonas.map((q) => (q.tipo === 'degrau' ? { ...q, r: q.frente } : q)) }
  const longe = mesas(L, occ, 2), chaves = new Set(longe.map((c) => `${c.p.letra}${c.s0}/${c.w}/${c.P}`))
  const cands = [...longe, ...mesas(Llado, occ, 2).filter((c) => !chaves.has(`${c.p.letra}${c.s0}/${c.w}/${c.P}`)).map((c) => ({ ...c, aoLadoDaJanela: true }))]
  for (const c of cands) {
    if (c.p === m.p || (b.brincar && cruza(c.F, b.brincar))) continue
    const m2 = { ...c }, om = pe(m2.p, m2.s0, m2.s1, m2.P, 'mesa')
    estenderMesa(m2.aoLadoDaJanela ? Llado : L, m2, om, occ)
    const resto = [...occ, om, { tipo: 'uso', r: m2.Z }]
    const pm = paredeDaMesa(L, m2, occ)
    const s = { mesa: m2, sobre: pm.sobre, cols: pm.cols, lugares: lugares(m2, L), apoios: apoiosDaMesa(m2, pm.cols, vizinhos) }
    if (!passagemLivre(L, { ...b, ...m1, segunda: s, cols: [...cols1, ...pm.cols] })) continue
    for (const x of pm.cols) resto.push(pe(x.p, x.s0, x.s1, x.P, 'coluna', { alto: true }))
    occ.splice(0, occ.length, ...resto)
    return s
  }
  return null
}

/** Fecha a combinação: encosta as peças, fecha a parede da mesa e o alto sobre a bicama, testeiras e frentes. */
function completar(L, b, cessoes, recusas, quer = TUDO) {
  const R = REGRAS, m = b.mesa ? { ...b.mesa } : null, g = b.guarda ? { ...b.guarda, tipo: 'guarda', y0: 0, y1: yTopo(L) } : null, e = b.estante ? { ...b.estante, tipo: 'estante', y0: 0, y1: yTopo(L) } : null
  const occ = []
  for (const c of b.camas) {
    occ.push({ tipo: 'pe', p: c.q, s0: c.s0, s1: c.s1, P: R.cama.C + (c.nicho || 0), r: c.F }, { tipo: c.bicama ? 'piso' : 'uso', r: c.Z })
    if (c.criado) occ.push({ tipo: 'pe', p: c.q, s0: c.criado.s0, s1: c.criado.s1, P: R.criado.P, r: c.criado.r, suspenso: !c.criado.chao })
    // o painel ao longo da cama conta como peça da parede do lado (o guarda-roupa encosta nele, nunca vão)
    if (!c.solta) occ.push({ tipo: 'pe', p: c.p, s0: c.pS0, s1: c.pS1, P: painelDaCama(), r: ret(c.p, c.pS0, c.pS1, 0, painelDaCama(), 'painel da cama') })
  }
  const om = m ? pe(m.p, m.s0, m.s1, m.P, 'mesa') : null, og = g ? pe(g.p, g.s0, g.s1, g.P, 'guarda-roupa', { alto: true }) : null, oe = e ? pe(e.p, e.s0, e.s1, e.P, 'estante', { alto: true }) : null
  if (g) g.o = og
  if (e) e.o = oe
  occ.push(...(m ? [om, ...pesDoBraco(m), { tipo: 'uso', r: m.Z }] : []), ...(g ? [og, { tipo: 'uso', r: g.U }] : []), ...(oe ? [oe, { tipo: 'uso', r: e.U }] : []))
  // nunca vão entre armários: guarda-roupa e estante encostam na vizinha ou na parede quando sobra menos de 450
  if (g) {
    encostar(L, g, occ, R.guarda.max)
    Object.assign(og, { s0: g.s0, s1: g.s1, r: ret(g.p, g.s0, g.s1, 0, g.P, 'guarda-roupa') }); g.F = og.r; g.U = ret(g.p, g.s0, g.s1, g.P, g.P + R.guarda.frente, 'frente do guarda-roupa')
  }
  if (e) { encostar(L, e, occ, R.estante.max); Object.assign(oe, { s0: e.s0, s1: e.s1, r: ret(e.p, e.s0, e.s1, 0, e.P, 'estante') }); e.F = oe.r; e.U = ret(e.p, e.s0, e.s1, e.P, e.P + R.pessoa, 'frente da estante') }
  if (m) estenderMesa(L, m, om, occ)
  const pm = m ? paredeDaMesa(L, m, occ.filter((o) => o !== om)) : { cols: [], sobre: null }
  for (const c of pm.cols) occ.push(pe(c.p, c.s0, c.s1, c.P, 'coluna', { alto: true }))
  const segunda = m ? segundaMesa(L, b, m, occ, pm.cols, [...(g ? [g] : []), ...(e ? [e] : [])]) : null
  // com uma mesa para cada criança, a mesa de um lugar deixa de ser cessão
  if (segunda) cessoes.splice(0, cessoes.length, ...cessoes.filter((t) => !t.startsWith('mesa de ')))
  const sobres = [pm.sobre, segunda?.sobre].filter(Boolean), cols = [...pm.cols, ...(segunda?.cols || [])]
  // o aéreo da cama para na peça sobre a mesa (e encosta nela quando sobra pouco)
  const aereos = b.camas.map((c) => aereoDaCama(L, c, occ, [...cols, ...sobres])).filter(Boolean)
  const altos = [...cols, ...sobres, ...(g ? [g] : []), ...(e ? [e] : []), ...aereos]
  const c = { camas: b.camas, mesa: m, segunda, guarda: g, estante: e, cols, sobre: pm.sobre, aereos, altos, brincar: b.brincar, cessoes, recusas }
  const m2 = segunda?.mesa
  formatarCamas(L, c, [...occ.filter((o) => o.tipo === 'pe' && o.r.nome !== 'painel da cama').map((o) => o.r), ...(m2 ? [m2.F] : []), ...(segunda?.cols || []).map((o) => ret(o.p, o.s0, o.s1, 0, o.P, 'coluna'))])
  formatarGuarda(L, c, occ)
  // a mesa embutida: o armário do guarda-roupa passa por cima dela e a peça sobre a mesa para embaixo dele
  if (g?.ponte) {
    altos.splice(altos.indexOf(pm.sobre), 1, { ...g.ponte, tipo: 'guarda', y1: yTopo(L) })
    Object.assign(c.sobre, { y1: g.ponte.y0, embutida: true })
  }
  if (c.sobre) formatarAltos(L, c)
  formatarEstante(L, c, occ, { quer: quer.estante, topo: yTopo(L) })
  c.testeiras = testeiras(L, altos)
  c.lugares = m ? lugares(m, L) : []
  c.apoios = m ? apoiosDaMesa(m, pm.cols, [...(g ? [g] : []), ...(e ? [e] : [])]) : null
  c.nota = { total: Math.round(b.nota), parcelas: { mesa: m ? Math.round(m.w / 100) : 0, guarda: g ? Math.round(g.w / 100) : 0, estante: e ? Math.round(6 + e.w / 200) : -12, brincar: b.brincar ? 10 : -10, bicama: b.camas[0]?.bicama ? 5 : 0, cedeu: -15 * cessoes.length } }
  return c
}

/** Lugares de estudo: um por criança, com o espaço das pernas e o gaveteiro suspenso na ponta. */
function lugares(m, L) {
  const R = REGRAS.mesa, [t0, t1] = trechoDeSentar(m), w = t1 - t0, n = L.pessoas > 1 && w >= 1600 ? 2 : 1, out = []
  for (let k = 0; k < n; k++) {
    const s0 = t0 + (k * w) / n, s1 = t0 + ((k + 1) * w) / n
    const gav = s1 - s0 - R.gaveta.L >= R.pernas, lado = n === 2 ? (k === 0 ? 'ini' : 'fim') : 'ini'
    const g0 = lado === 'ini' ? s0 : s1 - R.gaveta.L
    const p0 = gav && lado === 'ini' ? g0 + R.gaveta.L : s0, p1 = gav && lado === 'fim' ? g0 : s1
    out.push({ s0, s1, gav: gav ? { s0: g0, s1: g0 + R.gaveta.L } : null, pernas: { s0: p0, s1: p1, L: Math.round(p1 - p0) }, centro: (p0 + p1) / 2 })
  }
  return out
}
/** Onde o tampo apoia em cada ponta: na parede do canto, na lateral de uma coluna, ou num pé do estilo. */
function apoiosDaMesa(m, cols, outros = []) {
  const encosta = (o, s) => o.p === m.p && (Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1)
  const ponta = (s) => (s < 1 || s > m.p.comprimento - 1 ? 'parede' : cols.some((o) => o.t === 'coluna' && encosta(o, s)) ? 'coluna' : outros.some((o) => encosta(o, s)) ? 'movel' : 'livre')
  return { ini: ponta(m.s0), fim: ponta(m.s1) }
}

export const resumo = (c) => ({
  camas: c.camas.map((x) => ({ parede: x.q.letra, lado: x.p?.letra || null, canto: x.solta ? null : x.lado, bicama: x.bicama, ...(x.beliche ? { beliche: true } : {}), criado: !!x.criado })),
  mesa: !c.mesa ? null : { parede: c.mesa.p.letra, de: Math.round(c.mesa.s0), L: Math.round(c.mesa.w), P: c.mesa.P, lugares: c.lugares.length, pernas: c.lugares.map((l) => l.pernas.L), apoios: c.apoios },
  segunda: !c.segunda ? null : { parede: c.segunda.mesa.p.letra, de: Math.round(c.segunda.mesa.s0), L: Math.round(c.segunda.mesa.w), P: c.segunda.mesa.P },
  guarda: !c.guarda ? null : { parede: c.guarda.p.letra, de: Math.round(c.guarda.s0), L: Math.round(c.guarda.w) },
  estante: c.estante ? { parede: c.estante.p.letra, de: Math.round(c.estante.s0), L: Math.round(c.estante.w) } : null,
  colunas: c.cols.map((x) => ({ t: x.t, L: Math.round(x.s1 - x.s0) })),
  aereos: c.aereos.map((x) => ({ parede: x.p.letra, L: Math.round(x.s1 - x.s0) })),
  sobre: c.sobre.desenho,
  brincar: !!c.brincar,
  nota: c.nota,
})

// ---------- 9. montagem no formato do montador ----------
const frente = () => (A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {})
const corPorta = () => (A_.cols === 'destaque' ? 'destaque-frente' : undefined)
const portas = (w) => (w > REGRAS.porMax ? 2 : 1)
const raioQuina = { raio: REGRAS.seguranca.raio, cantos: 'frente' }

/** Testeira: frente recuada 80 e laterais nas pontas expostas, na cor de contraste do estilo. */
function testeiraEls(id, L, y, A, P, pontas) {
  const R = REGRAS.testeira, els = [{ ...PAINEL, id, orient: 'vertical', x: 0, y, z: P - R.recuo - E, L, A, P: E, e: E, cor: 'contraste' }]
  if (pontas.ini) els.push({ ...PAINEL, id: id + 'a', orient: 'lateral', x: 0, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  if (pontas.fim) els.push({ ...PAINEL, id: id + 'b', orient: 'lateral', x: L - E, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  return els
}

/** Quanto o painel de parede de cada tipo sai da parede (o ripado leva as ripas sobre a base de 15). */
const espessuraPainel = (tipo) => ({ liso: 30, arco: 30, batten: 30, tabuas: 25 })[tipo] ?? 15 + PAINEL.ripaP

/** Quanto a cama fica da parede por causa do painel: o ripado sai 40, os outros até 30. */
const painelDaCama = () => Math.max(REGRAS.cama.painel, espessuraPainel(A_.cab))

/** Painel de parede no desenho do estilo (cabeceira e painel ao longo da cama). */
function painelParede(pre, tipo, L, A, cor) {
  const P0 = { ...PAINEL, orient: 'vertical', y: 0, z: 0, cor }
  if (tipo === 'liso') return [{ ...P0, id: pre, x: 0, L, A, P: 30, e: 30 }]
  if (tipo === 'arco') return [{ ...P0, id: pre, x: 0, L, A, P: 30, e: 30, raio: Math.min(300, L / 2 - 1, A / 2 - 1), cantos: 'frente', cor: 'destaque' }]
  if (tipo === 'batten') {
    // board and batten: chapa lisa com réguas de 60 a cada ~400 e travessa no alto
    const n = Math.max(2, Math.round(L / 400)), passo = (L - 60) / n
    return [{ ...P0, id: pre, x: 0, L, A, P: 12, e: 12 }, ...Array.from({ length: n + 1 }, (_, i) => ({ ...P0, id: `${pre}r${i}`, x: i * passo, z: 12, L: 60, A: A - 90, P: 18, e: 18 })), { ...P0, id: `${pre}t`, x: 0, y: A - 90, z: 12, L, A: 90, P: 18, e: 18 }]
  }
  if (tipo === 'tabuas') {
    const n = Math.max(1, Math.round(A / 200)), hh = A / n
    return Array.from({ length: n }, (_, i) => ({ ...P0, id: `${pre}b${i}`, x: 0, y: i * hh, L, A: hh - 6, P: 25, e: 25 }))
  }
  return [{ ...P0, id: pre, x: 0, L, A, P: 30, e: 30, ripado: true, ripaL: A_.ripaL, ripaV: A_.ripaV }]
}

/**
 * Cama com bicama de marcenaria: a cama de cima é uma caixa de MDF (lateral da parede, peseira, travessa do lado livre
 * e estrado de 15) com o colchão em cima; embaixo, a bicama é uma caixa sobre rodízios (frente com cava, traseira,
 * laterais e estrado) com o colchão auxiliar, que sai pelo lado livre por baixo da travessa.
 */
function camaComBicama(k, c, bx, bw, z0) {
  const R = REGRAS.cama, B = R.estrutura, C = R.C, cor = 'frente'
  const livre = c.lado === 'ini' ? bx + bw - E : bx, parede = c.lado === 'ini' ? bx : bx + bw - E
  const zP = z0 + C - E, xi = bx + E, wi = bw - 2 * E
  const els = [
    { ...PAINEL, id: `cbl${k}`, orient: 'lateral', x: parede, y: 0, z: z0, L: E, A: B.A, P: C - E, e: E, cor },
    { ...PAINEL, id: `cbh${k}`, orient: 'vertical', x: xi, y: 0, z: z0, L: wi, A: B.A - B.estrado, P: E, e: E },
    { ...PAINEL, id: `cbp${k}`, orient: 'vertical', x: bx, y: 0, z: zP, L: bw, A: B.A, P: E, e: E, cor, ...raioQuina },
    { ...PAINEL, id: `cbt${k}`, orient: 'lateral', x: livre, y: B.A - B.travessa, z: z0, L: E, A: B.travessa, P: C - E, e: E, cor },
    { ...PAINEL, id: `cbe${k}`, orient: 'horizontal', x: xi, y: B.A - B.estrado, z: z0, L: wi, A: B.estrado, P: C - E, e: B.estrado },
    { ...APARELHO, id: `cm${k}`, ap: 'cama', x: bx + 10, y: B.A, z: z0 + 10, L: bw - 20, A: R.topo - B.A, P: C - 20 },
  ]
  // bicama: folga de 20 em volta e 10 sob a travessa; a frente fica no plano da travessa, do lado livre
  const Bi = R.auxiliar, ya = Bi.rodizio, za = z0 + E + 20, Pa = zP - 20 - za, A = B.A - B.travessa - 10 - ya
  const [ax0, ax1] = c.lado === 'ini' ? [bx + E + 20, bx + bw] : [bx, bx + bw - E - 20]
  const trasX = c.lado === 'ini' ? ax0 : ax1 - E, frenteX = c.lado === 'ini' ? ax1 - E : ax0
  // as peças da bicama sabem para que lado saem: o botão Abrir bicama do montador as puxa (Pedro, 21/12)
  const sai = { bicama: c.lado === 'ini' ? 1 : -1 }
  els.push(
    { id: `cbr${k}`, tipo: 'pes', x: ax0 + 40, y: 0, z: za + 60, L: ax1 - ax0 - 80, A: ya, P: Pa - 120, diam: 40, rot: 0, ...sai },
    { ...PAINEL, id: `cbf${k}`, orient: 'lateral', x: frenteX, y: ya, z: za, L: E, A, P: Pa, e: E, cor, ...raioQuina, ...sai },
    { ...PAINEL, id: `cbb${k}`, orient: 'lateral', x: trasX, y: ya, z: za + E, L: E, A: A - 40, P: Pa - 2 * E, e: E, ...sai },
    { ...PAINEL, id: `cbi${k}`, orient: 'vertical', x: ax0 + E, y: ya, z: za, L: ax1 - ax0 - 2 * E, A: A - 40, P: E, e: E, ...sai },
    { ...PAINEL, id: `cbj${k}`, orient: 'vertical', x: ax0 + E, y: ya, z: za + Pa - E, L: ax1 - ax0 - 2 * E, A: A - 40, P: E, e: E, ...sai },
    { ...PAINEL, id: `cbk${k}`, orient: 'horizontal', x: ax0 + E, y: ya, z: za + E, L: ax1 - ax0 - 2 * E, A: B.estrado, P: Pa - 2 * E, e: B.estrado, ...sai },
    { ...APARELHO, id: `cx${k}`, ap: 'cama', x: ax0 + E + 10, y: ya + B.estrado, z: za + E + 10, L: ax1 - ax0 - 2 * E - 20, A: Bi.colchao, P: Pa - 2 * E - 20, ...sai },
  )
  return els
}

/**
 * Cama de solteiro com bicama (ou sem) e a cabeceira. Sem bicama, o criado de chão com luminária; com bicama, a
 * cabeceira sai 150 da parede e o vão atrás dela vira um criado estreito com tampo e LED.
 */
function montarCama(L, c, k) {
  const R = REGRAS.cama, RC = REGRAS.criado, N = c.nicho || 0, cor = A_.corCab || 'frente'
  const P0 = painelDaCama() + N
  const x0 = Math.min(c.s0, c.criado ? c.criado.s0 : c.s0), x1 = Math.max(c.s1, c.criado ? c.criado.s1 : c.s1), x = (s) => s - x0
  // a cama começa depois do painel da parede do lado
  const bx = c.lado === 'ini' && !c.solta ? x(c.s0) + P0 - N : x(c.s0), bw = R.L
  const els = []
  // cabeceira na parede do canto, da cama até o fim do criado; no canto ela para no painel da parede do lado
  const t = espessuraPainel(A_.cab === 'arco' ? 'liso' : A_.cab), dx = c.lado === 'ini' && !c.solta ? t : 0, w = x1 - x0 - (c.solta ? 0 : t)
  els.push(...painelParede(`cb${k}`, A_.cab, w, N ? R.nicho.A : R.cabeceira, cor).map((e) => ({ ...e, x: e.x + dx, z: e.z + N })))
  if (N) els.push(...criadoAtrasDaCabeceira(k, dx, w, N))
  // cama comprada (estrado e colchão); com bicama, a marcenaria faz as duas em MDF (Pedro, 21/12)
  // beliche comprado pronto (madeira ou metal, não é MDF): mesmo lugar da cama (Pedro, 21/12)
  if (c.bicama) els.push(...camaComBicama(k, c, bx, bw, P0))
  else els.push({ ...APARELHO, id: `cm${k}`, ap: c.beliche ? 'beliche' : 'cama', x: bx + 10, y: 0, z: P0 + 10, L: bw - 20, A: c.beliche ? REGRAS.beliche.A : R.topo, P: R.C - 20 })
  if (c.criado) {
    // criado de chão: duas gavetas embaixo e o nicho aberto em cima, topo a 650
    const cx = x(c.criado.s0)
    els.push({ ...CAIXA, ...GAV, ...frente(), id: `cr${k}`, tipo: 'gaveteiro', x: cx, y: 0, z: P0, L: RC.L, A: RC.chao.gav, P: RC.P - P0, R: 80, G: 2, puxModelo: A_.pux, cor: corPorta() })
    els.push({ ...CAIXA, id: `crn${k}`, tipo: 'caixa', x: cx, y: RC.chao.gav, z: P0, L: RC.L, A: RC.chao.topo - RC.chao.gav, P: RC.P - P0, R: 0, n: 0, N: 0 })
    const yl = RC.chao.topo
    els.push({ ...APARELHO, id: `lu${k}`, ap: 'abajur', x: cx + (RC.L - 260) / 2, y: yl, z: P0 + 20, L: 260, A: 420, P: 260 })
  }
  // cama, bicama e criado atrás da cabeceira são peças fechadas: o mapa dos vãos não monta nelas (Pedro, 21/12)
  if (c.bicama) for (const e of els) if (e.tipo === 'painel') e.semVao = true
  const nome = c.bicama ? 'Cama com bicama' : c.beliche ? 'Beliche' : 'Cama de solteiro'
  const uso = c.bicama ? 'Dormir e receber um amigo: a auxiliar puxa pela frente' : c.beliche ? 'As duas crianças dormem no lugar de uma cama (beliche comprado pronto)' : 'Dormir'
  return { mv: mv(nome, c.q.letra, x0, x1 - x0, c.beliche ? REGRAS.beliche.A : N ? R.nicho.A : R.cabeceira, R.C + N, uso, 'focal'), els }
}
/** Criado estreito no vão atrás da cabeceira: duas laterais, tampo de 25 (quina reta: encosta na cabeceira) e LED junto à parede. */
function criadoAtrasDaCabeceira(k, x0, w, N) {
  const R = REGRAS.cama.nicho, y = R.A - R.tampo
  return [
    { ...PAINEL, id: `cnl${k}`, orient: 'lateral', x: x0, y: 0, z: 0, L: E, A: y, P: N, e: E },
    { ...PAINEL, id: `cnr${k}`, orient: 'lateral', x: x0 + w - E, y: 0, z: 0, L: E, A: y, P: N, e: E },
    { ...PAINEL, id: `cnt${k}`, orient: 'horizontal', x: x0, y, z: 0, L: w, A: R.tampo, P: N, e: R.tampo, cor: 'madeira' },
    { ...APARELHO, id: `cnz${k}`, ap: 'ledbarra', x: x0 + 40, y: R.A, z: 10, L: w - 80, A: 6, P: 30 },
  ]
}
/** Nichos rasos sobre a cama, do canto até a ponta do painel: duas fileiras, a de cima mais curta e do lado da cabeceira. */
function nichosDaCama(k, w, noFim) {
  const F = REGRAS.cama.formatos.nichos, P = REGRAS.sobreCama.P, m = w / F.colunas, alto = m * (F.colunas - 1), xa = noFim ? w - alto : 0
  const raio = A_.cab === 'arco' ? { raio: 140 } : {}, linha = (id, x, y, n) => Array.from({ length: n }, (_, i) => ({ ...CAIXA, id: `${id}${k}${i}`, tipo: 'caixa', x: x + i * m, y, z: 0, L: m, A: F.A, P, R: 0, n: 0, ...raio }))
  // industrial: uma estrutura de duas fileiras e outra de uma ao lado, com a prateleira do meio no mesmo nível
  if (A_.sobre === 'metalon') return [{ ...METALON, id: `pm${k}`, x: xa, y: F.y0, z: 0, L: alto, A: 2 * F.A, P, N: 1 }, { ...METALON, id: `pn${k}`, x: noFim ? 0 : alto, y: F.y0, z: 0, L: m, A: F.A + (METALON.tubo + METALON.e) / 2, P, N: 0 }]
  return [...linha('pn', 0, F.y0, F.colunas), ...linha('pm', xa, F.y0 + F.A, F.colunas - 1)]
}

/** Prateleira em L no canto: a continuação da prateleira de livros por cima da cabeceira. */
function montarCantoDaCama(c, k) {
  const S = REGRAS.sobreCama, y = S.canto, [a, b] = c.lado === 'ini' ? [S.P, c.s1] : [c.s0, c.q.comprimento - S.P], w = b - a
  const els = [
    { ...PAINEL, id: `pq${k}`, orient: 'horizontal', x: 0, y, z: 0, L: w, A: 25, P: S.P, e: 25, cor: 'madeira' },
    { ...APARELHO, id: `pw${k}`, ap: 'ledbarra', x: 60, y: y - 6, z: S.P - 50, L: w - 120, A: 6, P: 30 },
  ]
  return { mv: mv('Prateleira de canto sobre a cabeceira', c.q.letra, a, w, y + 25, S.P, 'Continua a prateleira de livros por cima da cabeceira, em L'), els }
}

/** Painel ao longo da cama (protege a parede), que pode seguir até o móvel vizinho, e a prateleira rasa a 1.450 ou os nichos a 1.500. */
function montarLadoDaCama(L, c, k) {
  const R = REGRAS.cama, S = REGRAS.sobreCama, w = c.pS1 - c.pS0, cor = A_.corCab || 'frente', noFim = c.lado === 'ini'
  const { a, b } = c.faixa || { a: c.pS0, b: c.pS1 }, dx = c.pS0 - a, desenho = A_.cab === 'arco' ? 'liso' : A_.cab, tom = cor === 'destaque' ? 'frente' : cor
  const els = painelParede(`pl${k}`, desenho, w, R.lateral, tom).map((e) => ({ ...e, x: e.x + dx }))
  // o resto da parede em panos que cabem na chapa
  if (c.faixa) {
    const resto = b - a - w, n = Math.ceil(resto / R.formatos.chapa), x0 = noFim ? 0 : w
    for (let i = 0; i < n; i++) els.push(...painelParede(`pf${k}${i}`, desenho, resto / n, R.lateral, tom).map((e) => ({ ...e, x: e.x + x0 + (i * resto) / n })))
  }
  const movel = (nome, altura, porque) => ({ mv: mv(nome, c.p.letra, a, b - a, altura, S.P, porque), els })
  // no beliche a cama de cima fica na altura da prateleira: só o painel
  if (c.beliche) return { mv: mv('Painel ao longo do beliche', c.p.letra, a, b - a, R.lateral, E, 'Protege a parede ao lado da cama de baixo'), els }
  if (c.formato === 'nichos') {
    els.push(...nichosDaCama(k, w, noFim))
    return movel('Painel e nichos ao longo da cama', R.formatos.nichos.y0 + 2 * R.formatos.nichos.A, 'Protege a parede e guarda livros e brinquedos (rasos, a partir de 1.500)')
  }
  // em L, a prateleira vai até o canto e encontra a da cabeceira
  const canto = c.formato === 'canto', y = canto ? S.canto : S.y0, px = dx + (canto && !noFim ? 0 : 100), pw = w - (canto ? 100 : 200)
  els.push({ ...PAINEL, id: `ps${k}`, orient: 'horizontal', x: px, y, z: 0, L: pw, A: 25, P: S.P, e: 25, cor: 'madeira', ...(canto ? {} : raioQuina) })
  els.push({ ...APARELHO, id: `pz${k}`, ap: 'ledbarra', x: px + 60, y: y - 6, z: S.P - 50, L: pw - 120, A: 6, P: 30 })
  return movel('Painel e prateleira de livros ao longo da cama', y + 25, 'Protege a parede e guarda os livros da noite (rasa, a 1.450)')
}

/** Nichos baixos da estante (até 900), com cestos no vão de baixo e tampo de cantos redondos, em x0 com largura L. */
function nichosBaixos(x0, L, P, n) {
  const R = REGRAS.estante, d = A_.estante, w = L / n, els = []
  const tampoA = d === 'tabua' ? 40 : 25, hB = R.A - tampoA, yBase = d === 'pes' ? 150 : 0
  for (let k = 0; k < n; k++) {
    const x = x0 + k * w
    // industrial: quadro de metalon no chão com prateleiras de freijó; cestos no vão de baixo
    if (d === 'metalon') els.push({ ...METALON, id: `em${k}`, x, y: 0, z: 0, L: w, A: hB, P, N: 1, tubo: 30, prats: 1 })
    else els.push({ ...CAIXA, id: `en${k}`, tipo: 'caixa', x, y: yBase, z: 0, L: w, A: hB - yBase, P, R: d === 'pes' ? 0 : 80, n: 0, N: 1, ...(d === 'redondos' ? { raio: Math.min(140, w / 2 - 20) } : {}) })
    // cestos de tecido no vão de baixo (dois; na torre estreita, um): objeto, fora do corte e do preço
    const yc = d === 'metalon' ? 60 : yBase + (d === 'pes' ? 0 : 80) + E, nc = w < 500 ? 1 : 2, cw = (w - (nc + 1) * 30) / nc
    for (let i = 0; i < nc; i++) els.push({ ...APARELHO, id: `ec${k}${i}`, ap: 'cesto', x: x + 30 + i * (cw + 30), y: yc, z: 30, L: cw, A: 280, P: P - 60 })
  }
  if (d === 'pes') els.push(pesPalito('ep', x0, 0, L, P, yBase))
  // tampo inteiro com cantos redondos na frente (quina na altura da cabeça da criança)
  els.push({ ...PAINEL, id: 'et', orient: 'horizontal', x: x0, y: hB, z: 0, L, A: tampoA, P: P + 10, e: tampoA, cor: d === 'tabua' || d === 'metalon' ? 'madeira' : 'frente', ...raioQuina })
  return els
}

/** Banco de leitura: gavetão de brinquedos embaixo, assento de cantos redondos e encosto no painel do estilo até o armário. */
function bancoDeLeitura(x0, L, P) {
  const R = REGRAS.estante, B = R.formatos.banco, encosto = painelParede('eb', A_.cab === 'arco' ? 'liso' : A_.cab, L, R.alto - B.A, A_.corCab || 'frente')
  return [
    { ...CAIXA, ...GAV, ...frente(), id: 'eg', tipo: 'gaveteiro', x: x0, y: 0, z: 0, L, A: B.A - B.assento, P, R: 80, G: 1, puxModelo: A_.pux, cor: corPorta() },
    { ...PAINEL, id: 'ea', orient: 'horizontal', x: x0, y: B.A - B.assento, z: 0, L, A: B.assento, P: P + 10, e: B.assento, cor: A_.estante === 'metalon' ? 'madeira' : 'frente', ...raioQuina },
    ...encosto.map((e) => ({ ...e, x: e.x + x0, y: e.y + B.A })),
  ]
}

const INTENCAO_ESTANTE = {
  reta: 'Brinquedos ao alcance da criança (cestos e nichos até 900), armário do adulto de 1.500 ao teto',
  banco: 'Banco de leitura com gavetão de brinquedos, nichos ao alcance da criança e armário do adulto de 1.500 ao teto',
  torre: 'Torre estreita no canto que sobrou: cesto e nichos para a criança, armário do adulto de 1.500 ao teto',
  baixa: 'Brinquedos ao alcance da criança (cestos e nichos até 900), parede livre em cima',
}

/** Estante de brinquedos no formato da planta: parte da criança embaixo e armário do adulto de 1.500 ao teto. */
function montarEstante(L, e) {
  const R = REGRAS.estante, P = e.P, yT = yTopo(L), torre = e.formato === 'torre', els = []
  if (e.banco) {
    const wB = Math.max(R.formatos.banco.min, Math.round(e.w * R.formatos.banco.parte)), wN = e.w - wB, ini = e.banco === 'ini'
    els.push(...bancoDeLeitura(ini ? 0 : wN, wB, P), ...nichosBaixos(ini ? wB : 0, wN, P, Math.ceil(wN / R.modulo)))
  } else els.push(...nichosBaixos(0, e.w, P, torre ? 1 : Math.ceil(e.w / R.modulo)))
  // torre: os livros ficam nos nichos de 900 a 1.500, que na estante larga é parede livre
  if (torre) els.push({ ...CAIXA, id: 'em', tipo: 'caixa', x: 0, y: R.A, z: 0, L: e.w, A: R.alto - R.A, P, R: 0, n: 0, N: 1 })
  const nome = torre ? 'Torre de brinquedos' : e.banco ? 'Estante de brinquedos com banco' : 'Estante de brinquedos'
  const pronta = (altura) => [{ mv: mv(nome, e.p.letra, e.s0, e.w, altura, P, INTENCAO_ESTANTE[e.formato]), els }]
  if (e.formato === 'baixa') return pronta(R.A)
  // armário de 1.500 ao teto (portas começam a 1.500; vidro só aqui em cima, no claro)
  const nA = Math.ceil(e.w / REGRAS.coluna.max), wA = e.w / nA
  for (let k = 0; k < nA; k++) {
    const ar = { ...CAIXA, ...frente(), id: `ea${k}`, tipo: 'caixa', x: k * wA, y: R.alto, z: 0, L: wA, A: yT - R.alto, P, R: 0, n: portas(wA), N: 1, puxModelo: A_.puxPorta, cor: corPorta() }
    if (A_.vidroAlto) ar.cfgPortas = ar.n === 2 ? [{ lado: 'esquerda', folha: 'vidro' }, { lado: 'direita', folha: 'vidro' }] : [{ lado: 'esquerda', folha: 'vidro' }]
    els.push(ar)
  }
  els.push({ ...APARELHO, id: 'el', ap: 'ledbarra', x: 60, y: R.alto - 6, z: P - 60, L: e.w - 120, A: 6, P: 30 })
  return pronta(L.pe)
}

/** Nichos abertos entre y0 e y1 (uma prateleira, ou dois nichos arredondados no orgânico), com LED. */
function nichos(id, x, w, y0, y1, P, desenho) {
  const els = []
  if (desenho === 'arco') {
    const h = (y1 - y0) / 2
    for (const k of [0, 1]) els.push({ ...CAIXA, id: `${id}a${k}`, tipo: 'caixa', x, y: y0 + k * h, z: 0, L: w, A: h, P, R: 0, n: 0, N: 0, raio: 140 })
  } else els.push({ ...CAIXA, id: `${id}n`, tipo: 'caixa', x, y: y0, z: 0, L: w, A: y1 - y0, P, R: 0, n: 0, N: 1 })
  els.push({ ...APARELHO, id: `${id}l`, ap: 'ledbarra', x: x + 40, y: y1 - E - 8, z: 20, L: w - 80, A: 6, P: P - 40 })
  return els
}
/** Coluna ao lado da mesa: porta inteira do rodapé ao teto (maleiro por dentro), ou painel de fechamento. */
function moduloAlto(id, m, L) {
  const w = m.s1 - m.s0, P = m.P, yT = m.y1
  if (m.t === 'painel') return [{ ...PAINEL, id: `${id}p`, orient: 'vertical', x: 0, y: 0, z: P - E, L: w, A: yT, P: E, e: E, cor: 'frente' }]
  return [{ ...CAIXA, ...frente(), id: `${id}f`, tipo: 'caixa', x: 0, y: 0, z: 0, L: w, A: yT, P, R: 100, n: portas(w), N: 4, puxModelo: A_.puxPorta, cor: corPorta() }]
}

/** Peça sobre a mesa do estilo, de 1.450 ao teto (x relativo à mesa). */
function sobreMesa(L, m, s) {
  const R = REGRAS, w = m.w, yT = s.embutida ? s.y1 : yTopo(L), teto = s.embutida ? s.y1 : L.pe, P = R.sobre.P, d = s.desenho, els = [], F = frente()
  const n = Math.ceil(w / R.coluna.max), seg = (k) => [(k * w) / n, ((k + 1) * w) / n]
  // com a mesa embutida, o armário fechado de cima é o do guarda-roupa
  const armario = (y0, cor) => s.embutida ? [] : Array.from({ length: n }, (_, k) => ({ ...CAIXA, ...F, id: `sa${k}`, tipo: 'caixa', x: seg(k)[0], y: y0, z: 0, L: seg(k)[1] - seg(k)[0], A: yT - y0, P, R: 0, n: portas(seg(k)[1] - seg(k)[0]), N: 0, puxModelo: A_.puxPorta, cor }))
  const prateleira = (id, y, Pp = 250, A = 30) => ({ ...PAINEL, id, orient: 'horizontal', x: 0, y, z: 0, L: w, A, P: Pp, e: A, cor: 'madeira' })
  const led = (id, y, Pp) => ({ ...APARELHO, id, ap: 'ledbarra', x: 60, y: y - 6, z: Pp - 60, L: w - 120, A: 6, P: 30 })
  if (d === 'armario') {
    for (let k = 0; k < n; k++) els.push(...nichos(`sn${k}`, seg(k)[0], seg(k)[1] - seg(k)[0], R.sobre.y0, s.embutida ? yT : R.sobre.y0 + R.sobre.nicho, P, 'aberto'))
    const ar = armario(R.sobre.y0 + R.sobre.nicho, corPorta())
    // claro: vidro em sequência só no alto (acima de 1.500)
    if (A_.vidroAlto) for (const e of ar) e.cfgPortas = e.n === 2 ? [{ lado: 'esquerda', folha: 'vidro' }, { lado: 'direita', folha: 'vidro' }] : [{ lado: 'esquerda', folha: 'vidro' }]
    els.push(...ar)
  } else if (d === 'tabuas') {
    els.push(prateleira('sp', R.sobre.y0, 280, 40), led('spl', R.sobre.y0, 280), ...armario(1800, corPorta()))
  } else if (d === 'prateleiras') {
    els.push(prateleira('sp1', R.sobre.y0), prateleira('sp2', R.sobre.y0 + 330), led('spl', R.sobre.y0, 250), ...armario(1900, 'destaque-frente'))
  } else if (d === 'metalon') {
    els.push({ ...METALON, id: 'sm', suspenso: true, x: 0, y: R.sobre.y0, z: 0, L: w, A: teto - R.sobre.y0, P, prats: s.embutida ? 1 : 3, vaoPrat: 330 })
  } else if (d === 'ripado') {
    // japandi: ripado de carvalho do mural ao teto, prateleira com LED
    els.push({ ...PAINEL, id: 'sr', orient: 'vertical', x: 0, y: R.mural.y1, z: 0, L: w, A: teto - R.mural.y1, P: 25, e: 25, ripado: true, ripaL: 30, ripaV: 15, cor: 'madeira' })
    els.push({ ...prateleira('sp', R.sobre.y0 + 150, 250), z: 25 }, { ...led('spl', R.sobre.y0 + 150, 275) })
  } else if (d === 'arco') {
    // orgânico: arco terracota atrás da mesa com prateleira reta dentro, e armário até o teto
    const r = Math.min(400, w / 2 - 1)
    els.push({ ...PAINEL, id: 'sx', orient: 'vertical', x: 0, y: REGRAS.mesa.topo, z: 0, L: w, A: 1880 - REGRAS.mesa.topo, P: 12, e: 12, raio: r, cantos: 'frente', cor: 'destaque' })
    els.push({ ...prateleira('sxn', R.sobre.y0, 250), x: 150, L: w - 300, z: 12 }, { ...led('sxl', R.sobre.y0, 262), x: 210, L: w - 420 })
    els.push(...armario(1900, corPorta()))
  }
  return els
}

/** Mesa de estudo: tampo de cantos redondos, apoio do estilo, reforço de aço sob o tampo, mural, cadeira, luminária. */
function mesaEls(L, c) {
  const R = REGRAS.mesa, m = c.mesa, P = m.P, TP = ['tabua', 'flutuante', 'lateral'].includes(A_.mesa) ? 40 : R.tampo, H = R.topo - TP, els = [], x = (s) => s - m.s0
  els.push({ ...PAINEL, id: 'tp', orient: 'horizontal', x: 0, y: H, z: 0, L: m.w, A: TP, P, e: TP, cor: 'frente', ...raioQuina })
  const quadro = (k, xx) => [barra(`q${k}1`, 'vertical', xx, 0, 0, H), barra(`q${k}2`, 'vertical', xx, 0, P - 30, H), barra(`q${k}3`, 'profundidade', xx, 0, 30, P - 60), barra(`q${k}4`, 'profundidade', xx, H - 30, 30, P - 60)]
  // cada ponta: na parede (sarrafo), na coluna (parafusada na lateral) ou livre (pé do estilo: chapa, quadro, lateral, pés)
  const livre = ['ini', 'fim'].filter((k) => c.apoios[k] === 'livre')
  const pX = (k, Lp) => (k === 'ini' ? 0 : m.w - Lp)
  if (m.braco) els.push(...bracoEls(m, P, H, TP, x))
  // mesa compacta: suspensa, presa na parede por mão francesa (o piso fica livre para brincar)
  if (m.formato === 'compacta') {
    const MF = REGRAS.mesa.formatos.compacta.maoFrancesa
    for (const xx of [60, m.w - 90]) els.push({ ...PAINEL, id: `mf${xx < 100 ? 'i' : 'f'}`, orient: 'lateral', x: xx, y: H - MF, z: 0, L: 30, A: MF, P: P - 100, e: 30, cor: 'frente' })
  }
  for (const k of m.formato === 'compacta' ? [] : livre) {
    if (A_.mesa === 'metalon') els.push(...quadro(k, pX(k, 30)))
    // os pés palito abrem 10 para fora: entram 10 para não raspar no móvel vizinho
    else if (A_.mesa === 'pes') els.push({ id: `pp${k}`, tipo: 'pes', x: pX(k, 60) + (pX(k, 60) < 1 ? 10 : -10), y: 0, z: 0, L: 60, A: H, P, diam: 30, rot: 0 })
    else els.push({ ...PAINEL, id: `pc${k}`, orient: 'lateral', x: pX(k, 30), y: 0, z: 0, L: 30, A: H, P, e: 30, cor: 'frente' })
  }
  // sarrafo de 40 × 40 na parede sob o fundo do tampo e reforço de aço 30 × 30 sob a borda da frente (lição do home office:
  // tampo apoiado nas pontas, nada até o chão no meio das pernas)
  // o gaveteiro fica parafusado sob o tampo: sarrafo e reforço param nele (o reforço na frente travaria a gaveta)
  const gavX = (l) => x(l.gav.s0) + (c.apoios.ini === 'livre' && x(l.gav.s0) < 1 ? 30 : 0)
  const pontas = A_.mesa === 'pes' ? [] : livre.map((k) => [pX(k, 30), pX(k, 30) + 30])
  const gavs = [...pontas, ...c.lugares.filter((l) => l.gav).map((l) => [gavX(l), gavX(l) + R.gaveta.L - 30])]
  trechosLivres(0, m.w, gavs).forEach(([a, b], i) => els.push({ ...PAINEL, id: i ? `sf${i}` : 'sf', orient: 'horizontal', x: a, y: H - 40, z: 0, L: b - a, A: 40, P: 40, e: 40, cor: 'frente' }))
  if (m.w > R.apoio || A_.mesa === 'flutuante' || A_.mesa === 'tabua') trechosLivres(0, m.w, gavs).forEach(([a, b], i) => els.push(barra(i ? `rf${i}` : 'rf', 'horizontal', a, H - 30, P - 60, b - a)))
  for (const [k, l] of c.lugares.entries()) {
    if (l.gav) els.push({ ...CAIXA, ...GAV, ...frente(), id: `gv${k}`, tipo: 'gaveteiro', x: gavX(l), y: H - R.gaveta.A, z: 0, L: R.gaveta.L - 30, A: R.gaveta.A, P: P - 60, R: 0, G: 1, puxModelo: A_.pux, cor: corPorta() })
    const cx = x(l.centro)
    els.push({ ...APARELHO, id: `ap${k}`, ap: 'apoiomesa', x: cx - 150, y: R.topo, z: 60, L: 300, A: 100, P: 290 })
    els.push({ ...APARELHO, id: `cd${k}`, ap: 'cadeirahome', x: cx - 280, y: 0, z: P - 100, L: 560, A: 950, P: 560, rot: 180 })
    els.push({ ...APARELHO, id: `lm${k}`, ap: 'luminariamesa', x: Math.max(20, Math.min(m.w - 200, x(l.pernas.s1) - 220)), y: R.topo, z: 30, L: 160, A: 480, P: 380 })
  }
  // mural da criança (feltro na cor de destaque) de 900 a 1.400, com cantos redondos
  if (A_.sobre !== 'arco') els.push({ ...PAINEL, id: 'mu', orient: 'vertical', x: 60, y: REGRAS.mural.y0, z: 0, L: m.w - 120, A: REGRAS.mural.y1 - REGRAS.mural.y0, P: 12, e: 12, raio: 40, cantos: 'frente', cor: 'destaque' })
  return els
}

const INTENCAO_MESA = {
  reta: 'Estudar com luz de lado; cadeira regulável e apoio de pés (a mesa serve até a adolescência)',
  L: 'Mesa em L no canto: estudo de um lado, computador do outro, sem perder a parede',
  corrida: 'Bancada de estudo corrida na parede livre: espaço para estudar, desenhar e o computador',
  compacta: 'Mesa compacta suspensa: estuda sem tirar a área de brincar do quarto pequeno',
}
/** Nome do móvel da mesa pelo formato. */
function nomeDaMesa(c) {
  const f = c.mesa.formato, dois = c.lugares.length > 1 ? ' para dois' : ''
  return f === 'L' ? `Mesa de estudo em L${dois}` : f === 'corrida' ? `Bancada de estudo${dois}` : f === 'compacta' ? 'Mesa de estudo compacta' : `Mesa de estudo${dois}`
}
/** Braço da mesa em L: tampo de 500 na parede do canto, com o pé do estilo na ponta livre. */
function bracoEls(m, P, H, TP, x) {
  const b = m.braco, x0 = x(b.s0), w = b.s1 - b.s0, zf = P + b.L
  const els = [{ ...PAINEL, id: 'tb', orient: 'horizontal', x: x0, y: H, z: P, L: w, A: TP, P: b.L, e: TP, cor: 'frente', ...raioQuina }]
  if (A_.mesa === 'metalon') els.push(barra('bq1', 'vertical', x0, 0, zf - 30, H), barra('bq2', 'vertical', x0 + w - 30, 0, zf - 30, H), barra('bq3', 'horizontal', x0 + 30, 0, zf - 30, w - 60), barra('bq4', 'horizontal', x0 + 30, H - 30, zf - 30, w - 60))
  else if (A_.mesa === 'pes') els.push({ id: 'bpe', tipo: 'pes', x: x0, y: 0, z: zf - 60, L: w, A: H, P: 60, diam: 30, rot: 0 })
  else els.push({ ...PAINEL, id: 'bpc', orient: 'vertical', x: x0, y: 0, z: zf - 30, L: w, A: H, P: 30, e: 30, cor: 'frente' })
  // sarrafo na parede do canto sob o braço
  els.push({ ...PAINEL, id: 'bsf', orient: 'lateral', x: b.lado === 'ini' ? x0 : x0 + w - 40, y: H - 40, z: P, L: 40, A: 40, P: b.L - 30, e: 40, cor: 'frente' })
  return els
}

function montarParedeMesa(L, c) {
  const m = c.mesa, out = []
  if (!m) return out
  out.push({ mv: mv(nomeDaMesa(c), m.p.letra, m.s0, m.w, REGRAS.mesa.topo, m.P, INTENCAO_MESA[m.formato] || INTENCAO_MESA.reta), els: mesaEls(L, c) })
  const se = sobreMesa(L, m, c.sobre)
  if (se.length) out.push({ mv: mv('Sobre a mesa', m.p.letra, m.s0, m.w, c.sobre.embutida ? c.sobre.y1 : L.pe, REGRAS.sobre.P, 'Mural no alcance da criança; guardar no alto, nada abaixo de 1.450'), els: se })
  const cols = c.cols.filter((x) => c.segunda?.mesa === m || !c.segunda?.cols.includes(x))
  for (const [k, x] of cols.entries()) out.push({ mv: mv(x.t === 'painel' ? 'Painel de fechamento' : 'Coluna até o teto', x.p.letra, x.s0, x.s1 - x.s0, L.pe, x.P, 'Guardar até o teto'), els: moduloAlto(`c${k}`, x, L) })
  return out
}
const NOME_AEREO = {
  guarda: ['Armário em ponte sobre a bicama', 'Continua o guarda-roupa por cima da bicama, com as portas no mesmo plano'],
  mesa: ['Armário em ponte sobre a bicama e a mesa', 'Uma linha só de armários até o teto, da bicama até o fim da mesa'],
}
/** Prateleiras sobre o braço da mesa em L, na altura das da mesa (nada fechado: a porta do canto não abriria). */
function montarPrateleirasDoCanto(c) {
  const k = c.prateleiraCanto
  if (!k) return []
  const { alturas, A } = REGRAS.sobre.canto, w = k.s1 - k.s0
  const els = alturas.map((y, i) => ({ ...PAINEL, id: `pk${i}`, orient: 'horizontal', x: 0, y, z: 0, L: w, A, P: k.P, e: A, cor: 'madeira' }))
  els.push({ ...APARELHO, id: 'pkl', ap: 'ledbarra', x: 60, y: alturas[0] - 6, z: k.P - 60, L: w - 120, A: 6, P: 30 })
  return [{ mv: mv('Prateleiras no canto da mesa', k.p.letra, k.s0, w, alturas.at(-1) + A, k.P, 'Continuam as prateleiras da mesa por cima do braço, em L'), els }]
}
function montarAereos(L, c) {
  return c.aereos.map((a, k) => {
    const w = a.s1 - a.s0, n = Math.ceil(w / REGRAS.coluna.max), els = []
    for (let i = 0; i < n; i++) els.push({ ...CAIXA, ...frente(), id: `aa${k}${i}`, tipo: 'caixa', x: (i * w) / n, y: a.y0, z: 0, L: w / n, A: a.y1 - a.y0, P: a.P, R: 0, n: portas(w / n), N: 0, puxModelo: A_.puxPorta, cor: corPorta() })
    const [nome, porque] = NOME_AEREO[a.ponte] || ['Armário sobre a bicama', 'Aproveitar até o teto sobre a bicama (nunca sobre a cama)']
    return { mv: mv(nome, a.p.letra, a.s0, w, L.pe, a.P, porque), els }
  })
}
function montarTesteiras(L, c) {
  return c.testeiras.map((t, k) => ({ mv: mv('Testeira', t.p.letra, t.s0, t.s1 - t.s0, L.pe, t.P, 'Acabamento até o teto, contornando as pontas'), els: testeiraEls(`t${k}`, t.s1 - t.s0, yTopo(L), L.pe - yTopo(L), t.P, t) }))
}
function montarCortina(L) {
  return L.janelas.map((j, k) => {
    const s0 = Math.max(0, j.s0 - REGRAS.cortina.sobra), s1 = Math.min(j.p.comprimento, j.s1 + REGRAS.cortina.sobra), A = L.pe - 20
    return { mv: mv('Cortina', j.p.letra, s0, s1 - s0, A, 100, 'Cortina blackout da janela'), els: [{ ...APARELHO, id: `ct${k}`, ap: 'cortina', x: 0, y: 0, z: 0, L: s1 - s0, A, P: 100 }] }
  })
}
/** Tapete da área de brincar (móvel da parede A, com o recuo dela). */
function montarBrincar(L, c) {
  if (!c.brincar) return []
  const A = L.ps[0], [s0, d0] = A.local([c.brincar.x0, c.brincar.z0]), [s1, d1] = A.local([c.brincar.x1, c.brincar.z1])
  const a = Math.min(s0, s1), b = Math.max(s0, s1), z = Math.min(d0, d1), P = Math.abs(d1 - d0)
  return [{ mv: mv('Área de brincar', A.letra, a, b - a, 12, z + P, 'Piso livre de 1,2 × 1,2 m com tapete'), els: [{ ...APARELHO, id: 'tb', ap: 'tapete', x: 0, y: 0, z, L: b - a, A: 12, P }] }]
}

/** Pontos elétricos que o quarto da criança pede (tomadas com protetor). */
function pontos(L, c) {
  const novos = [], m = c.mesa
  for (const cm of c.camas) if (cm.criado) { const s = (cm.criado.s0 + cm.criado.s1) / 2; novos.push({ tipo: 'tomada', para: 'luminária do criado (com protetor de tomada)', parede: cm.q.letra, x: Math.round(s), altura: 750, xz: cm.q.mundo(s, 0) }) }
  for (const cm of c.camas) if (cm.nicho) { const s = (cm.s0 + cm.s1) / 2; novos.push({ tipo: 'tomada', para: 'tomada USB no tampo atrás da cabeceira (carregar o celular)', parede: cm.q.letra, x: Math.round(s), altura: 800, xz: cm.q.mundo(s, 0) }) }
  for (const [me, ls] of [[m, c.lugares], [c.segunda?.mesa, c.segunda?.lugares || []]]) for (const l of ls) novos.push({ tipo: 'tomada', para: 'luminária da mesa e carregador (acima do tampo, fora do alcance do chão)', parede: me.p.letra, x: Math.round(l.centro), altura: 900, xz: me.p.mundo(l.centro, 0) })
  if (c.camas[0]) novos.push({ tipo: 'tomada', para: 'LED da prateleira sobre a cama e dos nichos', parede: c.camas[0].p.letra, x: Math.round((c.camas[0].pS0 + c.camas[0].pS1) / 2), altura: 1600, xz: c.camas[0].p.mundo((c.camas[0].pS0 + c.camas[0].pS1) / 2, 0) })
  return { novos, atendidos: [], existentes: [] }
}

function ocupacao(L, c) {
  const out = []
  for (const cm of c.camas) {
    out.push({ tipo: 'cama', zona: 'cama', pe: [cm.F], usos: [cm.Z], abert: [] })
    if (cm.criado) out.push({ tipo: 'criado', zona: 'alto', pe: [cm.criado.r], usos: [], abert: [] })
  }
  for (const me of [c.mesa, c.segunda?.mesa].filter(Boolean)) out.push({ tipo: 'mesa', zona: 'mesa', pe: [me.F, ...(me.braco ? [me.braco.r] : [])], usos: [me.Z], abert: [] })
  if (c.guarda) out.push({ tipo: 'guarda', zona: 'guardar', pe: [c.guarda.F], usos: [], abert: [c.guarda.U] })
  if (c.estante) out.push({ tipo: 'estante', zona: 'estante', pe: [c.estante.F], usos: [], abert: [c.estante.U] })
  for (const x of c.cols) out.push({ tipo: x.t, zona: 'guardar', pe: [ret(x.p, x.s0, x.s1, 0, x.P, x.t)], usos: [], abert: x.t === 'coluna' ? [ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + REGRAS.frente, 'x')] : [] })
  for (const a of c.aereos) out.push({ tipo: 'aereo', zona: 'alto', pe: [ret(a.p, a.s0, a.s1, 0, a.P, 'aereo')], usos: [], abert: [] })
  for (const me of [c.mesa, c.segunda?.mesa].filter(Boolean)) out.push({ tipo: 'sobre', zona: 'alto', pe: [ret(me.p, me.s0, me.s1, 0, REGRAS.sobre.P, 'sobre')], usos: [], abert: [] })
  if (c.brincar) out.push({ tipo: 'brincar', zona: 'brincar', pe: [c.brincar], usos: [], abert: [] })
  return out
}

// ---------- 10. circulação ----------
export function circulacao(L, obst, alvos) {
  const g = 50, c = L.caixa, nx = Math.round((c.x1 - c.x0) / g), nz = Math.round((c.z1 - c.z0) / g)
  const pessoa = REGRAS.pessoa, meia = pessoa / 2 - 50
  const livre = new Uint8Array(nx * nz)
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = c.x0 + (i + 0.5) * g, z = c.z0 + (k + 0.5) * g
    const q = { x0: x - meia, x1: x + meia, z0: z - meia, z1: z + meia }
    livre[i * nz + k] = pessoaNoComodo(c, q) && !obst.some((o) => cruza(o, q)) ? 1 : 0
  }
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, pessoa / 2)
  const i0 = Math.floor((px - c.x0) / g), k0 = Math.floor((pz - c.z0) / g)
  const visto = new Uint8Array(nx * nz), fila = []
  const ini = celulaDaPorta(c, livre, nx, nz, i0, k0)
  if (ini) { visto[ini[0] * nz + ini[1]] = 1; fila.push(ini) }
  while (fila.length) {
    const [i, k] = fila.pop()
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = k + dk
      if (a < 0 || b < 0 || a >= nx || b >= nz || !livre[a * nz + b] || visto[a * nz + b]) continue
      visto[a * nz + b] = 1; fila.push([a, b])
    }
  }
  const chega = (r) => { for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (visto[i * nz + k]) { const x = c.x0 + (i + 0.5) * g, z = c.z0 + (k + 0.5) * g; if (x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1) return true } return false }
  const falta = alvos.filter((a) => !chega(a)).map((a) => a.nome)
  const celulas = []
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (visto[i * nz + k]) celulas.push([c.x0 + i * g, c.z0 + k * g])
  return { ok: !falta.length, falta, celulas, g, pessoa }
}

export function montar(c, L, estilo, rodada = Infinity) {
  A_ = { ...acabamentoInf(estilo, rodada), estilo }; RODADA = rodada
  const fichas = c.guarda ? fichasDaGuarda(c.guarda, { topo: yTopo(L), puxador: c.guarda.abre ? A_.puxPorta : A_.puxGuarda }) : []
  // aqui a altura de toda peça conta do piso, também a do armário suspenso
  const guarda = fichas.map(montarFicha).map(({ arranjo: { moveis: [m] }, moveis: [els] }) => ({ mv: { ...m, altura_mm: m.altura_mm + m.altura_do_chao_mm, altura_do_chao_mm: 0 }, els: els.map((e) => ({ ...e, y: (e.y || 0) + m.altura_do_chao_mm })) }))
  if (A_.mol) for (const { els } of guarda) for (const e of els) if (e.abertura === 'correr') Object.assign(e, { frente: 'shaker', molModelo: A_.mol })
  // claro: o vidro do alto passa para o armário sobre a mesa embutida
  if (A_.vidroAlto && c.guarda?.ponte) for (const e of guarda[1].els) if (e.cfgPortas) e.cfgPortas = e.cfgPortas.map((q) => ({ ...q, folha: 'vidro' }))
  const partes = [...c.camas.flatMap((cm, k) => [montarCama(L, cm, k), ...(cm.solta ? [] : [montarLadoDaCama(L, cm, k)]), ...(cm.formato === 'canto' ? [montarCantoDaCama(cm, k)] : [])]), ...guarda, ...(c.estante ? montarEstante(L, c.estante) : []), ...montarParedeMesa(L, c), ...(c.segunda ? montarParedeMesa(L, { ...c, ...c.segunda }) : []), ...montarAereos(L, c), ...montarPrateleirasDoCanto(c), ...montarTesteiras(L, c), ...montarCortina(L), ...montarBrincar(L, c)]
  // moldura do estilo em todas as frentes de caixa e gaveteiro
  if (A_.mol) for (const p of partes) for (const e of p.els) if ((e.tipo === 'caixa' && e.n > 0) || e.tipo === 'gaveteiro') Object.assign(e, { frente: 'shaker', molModelo: A_.mol })
  c.eletrica = pontos(L, c)
  const { obst, alvos } = obstaculosEAlvos(L, c)
  const circ = circulacao(L, obst, alvos)
  // câmera: da porta, olhando o canto oposto
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, 0), [cx, cz] = centroDoComodo(L.caixa)
  const bruto = ((Math.atan2(px - cx, pz - cz) * 180) / Math.PI + 360) % 360
  return {
    camera: { yaw: Math.round((bruto + 355) % 360), pitch: 28 },
    cores: { id: estilo, ...A_.cores, ...(A_.testeiraCor ? { contraste: A_.testeiraCor } : {}), ...(A_.tecidos || A_.destaqueCestos ? { tecidos: { ...A_.tecidos, ...(A_.destaqueCestos ? CESTO_DESTAQUE : {}) } } : {}) },
    ...(fichas.length ? { ficha_guarda_roupa: fichas[0] } : {}),
    arranjo: { resumo: 'Motor sem IA (quarto infantil)', moveis: partes.map((x) => x.mv) },
    moveis: partes.map((x) => x.els),
    ocupacao: ocupacao(L, c),
    circulacao: { ok: circ.ok, falta: circ.falta, celulas: circ.celulas, g: circ.g, pessoa: circ.pessoa },
    zonas: L.zonas.map((q) => ({ tipo: q.tipo, ...q.r })),
  }
}

// ---------- 11. verificador de falhas: o que um projetista apontaria ----------
export function falhas(c, L, m) {
  const R = REGRAS, S = R.seguranca, out = [], limites = [], me = c.mesa
  const zonaHit = (r, ignora = []) => L.zonas.filter((q) => !ignora.includes(q.tipo) && (q.tipo === 'giro' ? noGiro(r, q) : cruza(r, q.r))).map((q) => q.r.nome)
  // cama: canto, lado na parede, longe da janela, bicama livre
  for (const cm of c.camas) {
    if (L.janelas.some((j) => j.p === cm.p)) out.push('cama encostada na parede da janela')
    if (L.janelas.some((j) => j.p === cm.q && cm.s0 < j.s1 + R.cortina.sobra && cm.s1 > j.s0 - R.cortina.sobra)) out.push('cabeceira sob a janela')
    for (const n of zonaHit(cm.F)) out.push(`cama em ${n}`)
    for (const n of zonaHit(cm.Z, cm.bicama ? ['cortina'] : ['cortina', 'degrau', 'batente'])) out.push(`${cm.bicama ? 'bicama' : 'lado da cama'} em ${n}`)
    const fixos = [...(me ? [me.F] : []), ...(c.segunda ? [c.segunda.mesa.F] : []), ...(c.guarda ? [c.guarda.F] : []), ...(c.estante ? [c.estante.F] : []), ...c.cols.map((x) => ret(x.p, x.s0, x.s1, 0, x.P, 'x')), ...c.camas.filter((o) => o !== cm).map((o) => o.F)]
    if (fixos.some((r) => cruza(r, cm.Z))) out.push(`${cm.bicama ? 'a bicama não abre: móvel fixo nos 900 da frente' : 'móvel no lado de arrumar a cama'}`)
    if (cm.criado && cm.bicama) out.push('criado sobre a bicama: quem deita nela bate a cabeça')
    if (!cm.criado && !cm.bicama && c.quer?.criado !== false) limites.push('cama sem criado (o lado da cabeceira não comporta)')
  }
  // sobre a cama: só prateleira rasa a partir de 1.400
  for (const [k, els] of m.moveis.entries()) {
    const nome = m.arranjo.moveis[k].nome
    if (/^(Painel e|Prateleira de canto)/.test(nome)) for (const e of els) if ((e.orient === 'horizontal' || ['caixa', 'metalon'].includes(e.tipo)) && (e.P > R.sobreCama.Pmax || e.y < R.sobreCama.min)) out.push('peça funda ou baixa sobre a cama')
  }
  for (const a of c.aereos) for (const cm of c.camas) if (cruza(ret(a.p, a.s0, a.s1, 0, a.P, 'x'), cm.F)) out.push('armário aéreo sobre a cama')
  for (const a of c.aereos) for (const cm of c.camas) if (cm.criado?.chao && cruza(ret(a.p, a.s0, a.s1, 0, a.P, 'x'), cm.criado.r)) out.push('armário aéreo sobre o criado sem bicama (as gavetas vão embaixo do nicho)')
  // mesa: tamanho, janela, cadeira, pernas, apoio
  // com segunda mesa, cada criança tem a sua: cada uma de 1.000 no mínimo
  const minL = L.pessoas > 1 && !c.segunda ? 2000 : 1000
  const kms = m.arranjo.moveis.flatMap((x, k) => (/^(Mesa|Bancada) de estudo/.test(x.nome) ? [k] : []))
  for (const [i, [me, lugs, apoios]] of [[c.mesa, c.lugares, c.apoios], [c.segunda?.mesa, c.segunda?.lugares, c.segunda?.apoios]].entries()) {
  if (!me) continue
  if (me.w < minL || me.P < (me.formato === 'compacta' ? REGRAS.mesa.formatos.compacta.P : 550)) (c.cessoes.length ? limites : out).push(`mesa de ${me.w} × ${me.P} (mínimo ${minL} × 550)`)
  for (const j of L.janelas) if (j.p === me.p || !perp(j.p, me.p)) out.push('mesa de frente ou de costas para a janela')
  if (L.janelas.length && ladoDaLuz(L, me.p, (me.s0 + me.s1) / 2) < 0) limites.push('luz da janela pela direita (melhor pela esquerda para destro)')
  for (const n of zonaHit(me.F, me.aoLadoDaJanela ? ['degrau'] : [])) out.push(`mesa em ${n}`)
  for (const n of zonaHit(me.Z, ['cortina', 'degrau'])) out.push(`cadeira em ${n}`)
  if (!dentro(L.caixa, me.Z)) out.push('cadeira sem os 800 livres (sai do cômodo)')
  for (const l of lugs) if (l.pernas.L < R.mesa.pernas) out.push(`pernas livres de ${l.pernas.L} (mínimo 700)`)
  const km = kms[i] ?? -1
  if (km >= 0) {
    const els = m.moveis[km], H = R.mesa.topo - 60
    for (const k of ['ini', 'fim']) {
      if (apoios[k] !== 'livre' || me.formato === 'compacta') continue
      const fx = k === 'ini' ? 0 : me.w, perto = (e) => Math.min(Math.abs(e.x - fx), Math.abs(e.x + (e.tipo === 'barra' ? 30 : e.L || 0) - fx)) < 60
      if (!els.some((e) => (e.y || 0) < 1 && perto(e) && ['painel', 'barra', 'pes'].includes(e.tipo))) out.push(`tampo em balanço: ponta ${k === 'ini' ? 'de início' : 'do fim'} sem apoio`)
    }
    for (const l of lugs) {
      const a = l.pernas.s0 - me.s0 + 80, b = l.pernas.s1 - me.s0 - 80
      if (els.some((e) => (e.y || 0) < 1 && ['painel', 'barra', 'pes', 'gaveteiro', 'caixa'].includes(e.tipo) && (e.tipo !== 'barra' || e.orient === 'vertical') && e.x < b && e.x + (e.tipo === 'barra' ? 30 : e.L || 0) > a)) out.push('peça até o chão no meio das pernas')
    }
    if ((me.w > R.mesa.apoio || ['flutuante', 'tabua'].includes(A_.mesa)) && !els.some((e) => e.tipo === 'barra' && e.orient === 'horizontal' && e.y > H - 60)) out.push('tampo comprido sem reforço de aço sob a borda (empena com o peso)')
  }
  }
  // guarda-roupa, estante e colunas: zonas, frentes, janela
  for (const [nome, r, U] of [...(c.guarda ? [['guarda-roupa', c.guarda.F, c.guarda.U]] : []), ...(c.estante ? [['estante', c.estante.F, c.estante.U]] : [])]) {
    for (const n of zonaHit(r, nome === 'guarda-roupa' ? ['degrau'] : [])) out.push(`${nome} em ${n}`)
    if ([...c.camas.map((x) => x.F), ...(me ? [me.F] : []), ...(c.segunda ? [c.segunda.mesa.F] : [])].some((o) => cruza(o, U))) out.push(`frente do ${nome} bloqueada`)
    for (const cm of c.camas) if (cm.bicama && cruza(r, cm.Z)) out.push(`${nome} na frente da bicama`)
  }
  if (c.guarda && tapaJanela(L, c.guarda.F)) limites.push('guarda-roupa na frente de parte da janela (nenhuma outra parede comporta)')
  if (c.guarda && c.guarda.w < (L.pessoas > 1 ? 2000 : 1500)) (c.cessoes.length ? limites : out).push(`guarda-roupa de ${c.guarda.w}`)
  if (!c.estante && c.quer?.estante !== false) limites.push(`sem estante de brinquedos: ${c.recusas.estante}`)
  if (!c.brincar && c.quer?.brincar !== false) limites.push(`sem área de brincar: ${c.recusas.brincar}`)
  for (const x of c.cols) for (const n of zonaHit(ret(x.p, x.s0, x.s1, 0, x.P, 'x'), ['degrau'])) out.push(`coluna em ${n}`)
  // degrau até a janela: nada com topo entre 300 e o peitoril perto da janela
  const baixos = [...c.camas.map((x) => ['cama', x.F]), ...(me ? [['mesa', me.F]] : []),  ...(c.estante ? [['estante de brinquedos', c.estante.F]] : []), ...c.camas.filter((x) => x.criado).map((x) => ['criado', x.criado.r])]
  for (const [n, r] of baixos) for (const q of L.zonas) if (q.tipo === 'degrau' && cruza(r, q.r)) out.push(`${n} vira degrau até a janela`)
  // a segunda mesa pode ficar ao lado da janela, nunca na frente dela
  const m2 = c.segunda?.mesa
  if (m2) for (const q of L.zonas) if (q.tipo === 'degrau' && cruza(m2.F, m2.aoLadoDaJanela ? q.frente : q.r)) out.push('segunda mesa vira degrau até a janela')
  // altos: janela, até o teto
  for (const x of c.altos) {
    if (janelaNa(L, x.p, x.s0, x.s1, x.y1)) out.push(`${x.tipo} na frente da janela`)
    if (L.pe - x.y1 > R.testeira.max) out.push(`${x.tipo} para a ${L.pe - x.y1} do teto (testeira > 150)`)
  }
  // peça por peça: ergonomia e segurança da criança
  for (const [k, els] of m.moveis.entries()) {
    const nome = m.arranjo.moveis[k].nome
    for (const e of els) {
      const y = e.y || 0
      if (e.tipo === 'gaveteiro' && y + e.A > R.ergonomia.gavetaTopo) out.push(`gaveta acima de 1.500 (${nome})`)
      if (e.tipo === 'caixa' && e.n > 0 && y > R.ergonomia.portaInicio) out.push(`porta começando a ${y} (${nome})`)
      const cols = 1 + els.filter((o) => o.orient === 'lateral' && o.A > e.A / 2).length
      if (e.tipo === 'caixa' && e.n > 2 * cols && e.abertura !== 'correr') out.push(`mais de 2 portas na mesma coluna (${nome})`)
      if ((e.cfgPortas?.some((f) => f.folha === 'vidro') || e.folhasCorrer?.includes('vidro')) && y < S.vidro) out.push(`vidro abaixo de 1.500 (${nome})`)
      if (/^alca/.test(e.puxModelo || '') && y < S.alca && (e.n > 0 || e.tipo === 'gaveteiro' || e.abertura === 'correr')) out.push(`puxador de ponta abaixo de 1.300 (${nome})`)
      if (e.tipo === 'painel' && e.orient === 'horizontal' && y < S.quina && !e.raio && ['tp', 'et', 'ea', 'sxn', 'sp'].includes(e.id)) out.push(`quina viva a ${y} (${nome})`)
    }
  }
  // testeira: lateral nas pontas expostas e frente inteira em cima de cada alto
  for (const p of L.ps) {
    const xs = c.altos.filter((x) => x.p === p && levaTesteira(x))
    for (const x of xs) for (const s of [x.s0, x.s1]) {
      if (s < 1 || s > p.comprimento - 1) continue
      const viz = xs.find((o) => o !== x && (Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1))
      if (viz && viz.P >= x.P - 1) continue
      if (!c.testeiras.find((t) => t.p === p && ((Math.abs(t.s0 - s) < 1 && t.ini) || (Math.abs(t.s1 - s) < 1 && t.fim)))) out.push(`testeira sem lateral na ponta exposta (parede ${p.letra}, ${Math.round(s)})`)
    }
  }
  for (const x of c.altos) {
    if (!levaTesteira(x)) continue
    const cobre = c.testeiras.filter((t) => t.p === x.p && t.s0 < x.s1 - 1 && t.s1 > x.s0 + 1).reduce((v, t) => v + Math.min(t.s1, x.s1) - Math.max(t.s0, x.s0), 0)
    if (cobre < x.s1 - x.s0 - 2) out.push(`${x.tipo} sem testeira em cima (parede ${x.p.letra})`)
  }
  // vão entre armários e até a parede: nada de 1 a 449 sem motivo (porta, cortina, bicama, cama)
  const motivo = (p, a, b) => {
    const r = ret(p, a + 1, b - 1, 0, R.coluna.P, 'x')
    return L.zonas.some((q) => q.tipo !== 'degrau' && (q.tipo === 'giro' ? noGiro(r, q) : cruza(r, q.r))) || c.camas.some((cm) => cruza(r, cm.F) || (cm.bicama && cruza(r, cm.Z)) || (cm.criado && cruza(r, cm.criado.r)))
  }
  for (const p of L.ps) {
    const pecas = [...c.altos.filter((x) => x.p === p && x.tipo !== 'sobre' && x.tipo !== 'aereo'), ...[me, c.segunda?.mesa].filter((x) => x && x.p === p).map((x) => ({ s0: x.s0, s1: x.s1 })), ...c.camas.filter((cm) => cm.p === p).map((cm) => ({ s0: cm.pS0, s1: cm.pS1 })), ...c.camas.filter((cm) => cm.q === p).map((cm) => ({ s0: cm.s0, s1: cm.s1 }))].sort((u, v) => u.s0 - v.s0)
    if (!pecas.length) continue
    const gaps = [[0, pecas[0].s0], ...pecas.slice(1).map((x, k) => [pecas[k].s1, x.s0]), [pecas[pecas.length - 1].s1, p.comprimento]]
    for (const [a, b] of gaps) if (b - a > 1 && b - a < R.vaoMorto && !motivo(p, a, b)) out.push(`vão de ${Math.round(b - a)} na parede ${p.letra}`)
  }
  // circulação
  if (!m.circulacao.ok) out.push(`sem passagem de 600 até: ${m.circulacao.falta.join(', ')}`)
  // estilo: assinatura e um tom de MDF
  const tudo = m.moveis.flat()
  // sem nenhum móvel de marcenaria (o cliente tirou tudo), não há assinatura do estilo a conferir
  const marcenaria = c.camas.length || c.mesa || c.guarda || c.estante
  for (const a of marcenaria ? A_.assinatura : []) {
    const tem = a === 'vidro' ? tudo.some((e) => e.cfgPortas?.some((f) => f.folha === 'vidro'))
      : a === 'metalon' ? tudo.some((e) => e.tipo === 'metalon')
        : a === 'shaker' ? !!A_.mol : a === 'batten' ? A_.cab === 'batten'
          : a === 'ripado' ? tudo.some((e) => e.ripado) : a === 'arco' ? tudo.some((e) => e.raio >= 100)
            : a === 'destaque' ? tudo.some((e) => e.cor === 'destaque-frente') : a === 'tabua' ? tudo.some((e) => e.tipo === 'painel' && e.orient === 'horizontal' && e.A >= 40) : true
    if (!tem) out.push(`estilo sem a assinatura: ${a}`)
  }
  if (A_.estilo !== 'industrial' && A_.cores.madeira !== A_.cores.interno) out.push('mais de um tom de MDF (madeira diferente do interno)')
  // colisão no 3D (pé + altura)
  const vol = [...c.camas.map((x) => ({ n: x.beliche ? 'beliche' : 'cama', r: x.F, y0: 0, y1: x.beliche ? R.beliche.A : R.cama.topo })), ...c.camas.filter((x) => x.criado).map((x) => ({ n: 'criado', r: x.criado.r, y0: x.criado.chao ? 0 : R.criado.base, y1: x.criado.chao ? R.criado.chao.topo : R.criado.base + R.criado.A })), ...[me, c.segunda?.mesa].filter(Boolean).map((x) => ({ n: 'mesa', r: x.F, y0: R.mesa.topo - 40, y1: R.mesa.topo })), ...(c.guarda ? [{ n: 'guarda-roupa', r: c.guarda.F, y0: 0, y1: c.guarda.y1 }] : []), ...(c.estante ? [{ n: 'estante', r: c.estante.F, y0: 0, y1: c.estante.y1 }] : []), ...c.cols.map((x) => ({ n: 'coluna', r: ret(x.p, x.s0, x.s1, 0, x.P, 'x'), y0: 0, y1: x.y1 })), ...[[me, c.sobre], [c.segunda?.mesa, c.segunda?.sobre]].filter(([x, so]) => x && so).map(([x, so]) => ({ n: 'sobre a mesa', r: ret(x.p, x.s0, x.s1, 0, R.sobre.P, 'x'), y0: so.y0, y1: so.y1 })), ...c.aereos.map((a) => ({ n: 'aéreo', r: ret(a.p, a.s0, a.s1, 0, a.P, 'x'), y0: a.y0, y1: a.y1 }))]
  for (let i = 0; i < vol.length; i++) for (let k = i + 1; k < vol.length; k++) if (cruza(vol[i].r, vol[k].r) && vol[i].y0 < vol[k].y1 - 1 && vol[k].y0 < vol[i].y1 - 1) out.push(`${vol[i].n} cruza ${vol[k].n} no 3D`)
  for (const t of c.cessoes) if (!limites.includes(t)) limites.push(t)
  return { falhas: [...new Set(out)], limites: [...new Set(limites)] }
}
