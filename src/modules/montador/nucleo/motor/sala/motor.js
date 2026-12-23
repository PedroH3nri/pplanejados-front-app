// Motor da sala de estar e TV (sem IA, das rodadas aprovadas): lê a planta, marca as zonas, escolhe a parede
// da TV, põe o sofá no eixo dela na distância certa, monta o arranjo de sentar do estilo, encaixa as peças de
// parede (estantes, bar, bancada baixa, canto de leitura) e testa a circulação de porta a porta.
import { areaDoComodo, celulaDaPorta, centroDoComodo, mascaraDoComodo, noComodo } from '../comum/comodo.js'
import { lerPlanta } from '../quarto/motor.js'
import { REGRAS } from './regras.js'
import { acabamentoSala } from './estilos.js'
import { bancadaComAssento, emChapas } from './bancadaMovel.js'
import { FORMATOS_BANCADA, formatarBancada } from './formatosBancada.js'
import { FORMATOS_ESTANTE_SALA, formatarEstanteDaSala } from './formatosEstante.js'
import { estanteComFormato } from './estanteMovelSala.js'
import { liberarFrentes } from './frentesSala.js'
import { FORMATOS_TV_SALA, formatarTvDaSala } from './formatosTv.js'

const E = 18
const PAINEL = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
const APARELHO = { tipo: 'aparelho', escuro: false, chamine: false, domo: false, cols: 5, rows: 3, vazias: [], chaise: 'nenhuma', couro: false, rev: 'tijolo', rot: 0 }
const METALON = { tipo: 'metalon', e: 18, tubo: 30, matPrat: 'mdf', fundoMet: false, portasMet: 0, rot: 0 }
const GAV = { trilho: 'telescopico', n: 0 }
const pesPalito = (id, x, z, L, P, A) => ({ id, tipo: 'pes', x, y: 0, z, L, A, P, diam: 30, rot: 0 })
const barra = (id, orient, x, y, z, L, tubo = 30) => ({ id, tipo: 'barra', orient, x, y, z, L, tubo, rot: 0 })

// ---------- geometria vista de cima ----------
export const ret = (p, s0, s1, d0, d1, nome) => {
  const pts = [p.mundo(s0, d0), p.mundo(s1, d0), p.mundo(s0, d1), p.mundo(s1, d1)]
  return { nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) }
}
const cruza = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.z0 < b.z1 - 1 && b.z0 < a.z1 - 1
export const algum = (as, bs) => as.some((a) => bs.some((b) => cruza(a, b)))
const dentro = noComodo
const normal = (p) => { const [a, b] = [p.mundo(0, 0), p.mundo(0, 1)]; return [b[0] - a[0], b[1] - a[1]] }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
const arred = (v, q = 50) => Math.round(v / q) * q
let A_ = acabamentoSala('claro'), RODADA = Infinity
// Sala de estar (Pedro, 12/12 19:09): não tem TV; o intuito é conversa e conforto. A parede da TV vira a parede de foco
// (painel, quadro, peça de destaque do estilo) e os lugares ficam frente a frente.
let SEM_TV = false
let POL_PEDIDA = 65
/** Pé-direito da planta que está sendo montada: os móveis altos vão até ele. */
let PE = REGRAS.pe

/** 1. Leitura da planta: a do quarto (giro, batente, entrada, janela) + a profundidade de cada parede. */
export function lerSala(planta) {
  const L = lerPlanta(planta, REGRAS)
  PE = L.pe
  L.tvFormato = FORMATOS_TV_SALA.includes(planta.tvFormato) ? planta.tvFormato : null
  L.estanteFormato = FORMATOS_ESTANTE_SALA.includes(planta.estanteFormato) ? planta.estanteFormato : null
  L.bancadaFormato = FORMATOS_BANCADA.includes(planta.bancadaFormato) ? planta.bancadaFormato : null
  for (const p of L.ps) {
    const oposta = L.ps.find((q) => dot(normal(q), normal(p)) < -0.9)
    p.fundo = oposta ? Math.abs(p.local(oposta.mundo(0, 0))[1]) : 0
    p.oposta = oposta
    p.janela = L.zonas.janelas.find((j) => j.parede === p.letra) || null
  }
  // r2: a cortina fica na frente da janela (150 para cada lado, 120 de fundo); nada encosta nela
  for (const o of L.pl.aberturas.filter((x) => x.tipo === 'janela')) {
    const p = L.ps[o.parede], C = REGRAS.cortina
    L.zonas.proibido.push(ret(p, Math.max(0, o.x - C.sobra), Math.min(p.comprimento, o.x + o.largura + C.sobra), 0, C.P, 'cortina'))
  }
  return L
}

/** O retângulo respeita o cômodo e as zonas da planta? Devolve o motivo quando não. */
export function falhaNaPlanta(L, rs, topo) {
  if (!rs.every((r) => dentro(L.caixa, r))) return 'fora do cômodo'
  for (const z of L.zonas.proibido) if (algum(rs, [z])) return z.nome
  if (topo > REGRAS.baixoAte) for (const z of L.zonas.soBaixo) if (algum(rs, [z])) return z.nome
  for (const j of L.zonas.janelas) if (topo > j.peitoril && algum(rs, [j.r])) return 'janela'
  return null
}

const portaNa = (L, p) => L.pl.aberturas.some((o) => o.tipo === 'porta' && L.ps[o.parede] === p)
const tvMedidas = (pol) => ({ tvL: Math.round(pol * 22.14 + 10), tvA: Math.round(pol * 12.45 + 30) })

// ---------- 2. o núcleo: TV + arranjo de sentar ----------
/**
 * Núcleos possíveis na parede T: a TV no eixo s, o sofá no mesmo eixo (TV no eixo do sofá, sempre), na
 * distância boa ou encostado na parede de trás, com a mesa de centro, as laterais e (conforme a tipologia)
 * chaise, poltronas frente a frente ou aparador encostado no encosto. Sobra atrás do sofá: 0 (encostado)
 * ou passagem de verdade; nunca um vão morto.
 */
function nucleos(L, T, tip, sol, opc, recusas) {
  const R = REGRAS, S = R.sofa, f = sol.funcoes.find((x) => x.id === 'sentar'), pol = opc.polegadas
  const { tvL, tvA } = tvMedidas(pol), W = tvL + 2 * R.tv.sobraPainel, out = []
  const nega = (m) => { recusas[`${tip}: ${m}`] = (recusas[`${tip}: ${m}`] || 0) + 1 }
  const chaise = tip === 'L', P = chaise ? S.chaise.P : S.P
  const meio = T.comprimento / 2
  // r8: além do passo de 100, eixos que deixam o sofá encostado na parede do lado, e a grade de 50 (sem sobras quebradas)
  const eixos = []
  for (let s = W / 2; s + W / 2 <= T.comprimento; s += 100) eixos.push(s)
  if (RODADA >= 8) {
    for (const w of S.larguras) eixos.push(w / 2, T.comprimento - w / 2)
    for (let s = Math.ceil(W / 2 / 50) * 50; s + W / 2 <= T.comprimento; s += 50) eixos.push(s)
  }
  for (const s of [...new Set(eixos)].filter((x) => x >= W / 2 - 0.1 && x + W / 2 <= T.comprimento + 0.1).sort((a, b) => a - b)) {
    const bloco = [ret(T, s - W / 2, s + W / 2, 0, R.tv.rackP, 'parede da TV')]
    // sala de estar: a conversa pode olhar para a janela (a vista é o foco) ou para uma parede com porta; aí não há painel
    const semFoco = SEM_TV && (!!T.janela || !!falhaNaPlanta(L, bloco, PE - 200))
    if (!semFoco && falhaNaPlanta(L, bloco, PE - 200)) { nega('parede da TV na porta'); continue }
    for (const w of S.larguras) {
      if (w < (opc.sofaMin ?? f.sofa.largura_min)) continue
      const s0 = s - w / 2, s1 = s + w / 2
      if (s0 < 0 || s1 > T.comprimento) continue
      // dos lados do sofá: encostado na parede, mesa lateral ou passagem; nunca um vão morto
      const lados = [s0, T.comprimento - s1]
      if (lados.some((g) => g > 1 && g < R.lateral.L + R.lateral.vao)) { nega('vão morto ao lado do sofá'); continue }
      const dists = []
      // encostado na parede de trás
      const dEnc = T.fundo - P
      dists.push({ dB: T.fundo, enc: true })
      // de costas para a parede da janela: encosta na cortina, não na parede
      if (T.oposta?.janela) dists.push({ dB: T.fundo - REGRAS.cortina.P, enc: true })
      for (let D = SEM_TV ? 1800 : R.tv.distMin; D <= R.tv.distMax; D += 100) dists.push({ dB: R.tv.tela + D - S.olho + S.P, enc: false })
      for (const { dB, enc } of dists) {
        const dF = dB - S.P, D = dF + S.olho - R.tv.tela, gap = enc ? 0 : T.fundo - dB
        if (D < (SEM_TV ? 1800 : R.tv.distMin) || D > R.tv.distMax || gap < -1) continue
        if (dEnc < 0) continue
        const precisaAtras = tip === 'reto+aparador' ? R.aparador.P + R.circulacao.principal : R.circulacao.principal
        if (!enc && gap < precisaAtras) { nega(tip === 'reto+aparador' ? 'sem espaço para aparador e passagem atrás do sofá' : 'vão atrás do sofá'); continue }
        const lado = chaise ? ['esquerda', 'direita'] : tip === 'U' ? ['ambas', 'esq', 'dir'] : ['nenhuma']
        for (const ch of lado) {
          const c = montarNucleo(L, T, tip, { s, w, dB, dF, D, enc, gap, ch, tvL, tvA, W, pol, semFoco, rackP: semFoco ? (T.janela ? REGRAS.cortina.P : 0) : R.tv.rackP }, opc, nega)
          if (c) { c.centroParede = Math.abs(s - meio); c.portaNaTv = portaNa(L, T); out.push(c) }
        }
      }
    }
  }
  return out
}

/** Mesa de centro, laterais, poltronas e aparador para um sofá; null se algo não cabe. */
function montarNucleo(L, T, tip, n, opc, nega) {
  const R = REGRAS, S = R.sofa, M = R.mesaCentro, P = tip === 'L' ? S.chaise.P : S.P
  const { s, w, dB, dF } = n, s0 = s - w / 2, s1 = s + w / 2
  const sofa = [ret(T, s0, s1, dB - S.P, dB, 'sofá')]
  let assento = [s0, s1]
  if (tip === 'L') {
    const cw = S.chaise.L, [c0, c1] = n.ch === 'esquerda' ? [s0, s0 + cw] : [s1 - cw, s1]
    sofa.push(ret(T, c0, c1, dB - P, dB - S.P, 'chaise'))
    assento = n.ch === 'esquerda' ? [s0 + cw, s1] : [s0, s1 - cw]
  }
  if (falhaNaPlanta(L, sofa, S.A)) { nega('sofá numa zona da planta'); return null }
  const cede = []
  // mesa de centro proporcional ao sofá, 400 à frente dele, e 700 livres até o rack
  const limiteTv = n.rackP + M.ateRack
  let mesa = null
  for (const [Pm, vao, nome] of [[M.P, M.vao, null], [500, 350, 'mesa de centro mais estreita (500)'], ...(RODADA >= 12 && opc.semMesa ? [[400, 350, 'mesa de centro estreita (400) para sala pequena']] : []), ...(opc.semMesa ? [[0, 0, 'sem mesa de centro: só as laterais']] : [])]) {
    if (!Pm) { mesa = { ausente: true }; cede.push(nome); break }
    // r7: no L a mesa fica na frente dos assentos, ao lado da chaise (400 dela), não na frente da ponta da chaise
    const zona = tip === 'L' && RODADA < 7 ? dB - P : dF
    const d1 = zona - vao, d0 = d1 - Pm
    if (d0 < limiteTv) continue
    const largura = assento[1] - assento[0]
    let Lm = Math.max(M.Lmin, Math.min(M.Lmax, arred(largura * M.fracao)))
    let cm = tip === 'L' ? (assento[0] + assento[1]) / 2 : s
    if (tip === 'L' && RODADA >= 7) {
      const [a0, a1] = n.ch === 'esquerda' ? [assento[0] + M.vao, assento[1] - 150] : [assento[0] + 150, assento[1] - M.vao]
      Lm = Math.min(Lm, arred(a1 - a0, 50) - 50)
      if (Lm < M.Lmin) continue
      cm = n.ch === 'esquerda' ? a0 + Lm / 2 : a1 - Lm / 2
    }
    mesa = { s0: cm - Lm / 2, s1: cm + Lm / 2, d0, d1, L: Lm, P: Pm, pe: [ret(T, cm - Lm / 2, cm + Lm / 2, d0, d1, 'mesa de centro')] }
    if (nome) cede.push(nome)
    break
  }
  if (!mesa) { nega('mesa de centro sem 700 até o rack'); return null }
  // laterais: de cada lado do sofá. r4: sobra de 500 a 600 = lateral encostada na parede; de 600 a 1.100 = passagem
  // livre; acima de 1.100 = lateral junto do sofá e passagem; de 1 a 499 já foi recusada (vão morto)
  const laterais = []
  for (const lado of ['esq', 'dir']) {
    const g = lado === 'esq' ? s0 : T.comprimento - s1, RL = R.lateral
    if (g < RL.L + RL.vao || (g >= R.circulacao.secundaria && g < R.circulacao.secundaria + RL.L + RL.vao)) continue
    const naParede = g < R.circulacao.secundaria
    const [a, b] = lado === 'esq' ? (naParede ? [0, RL.L] : [s0 - RL.vao - RL.L, s0 - RL.vao]) : (naParede ? [T.comprimento - RL.L, T.comprimento] : [s1 + RL.vao, s1 + RL.vao + RL.L])
    const r = [ret(T, a, b, dB - RL.P - 100, dB - 100, 'mesa lateral')]
    if (!falhaNaPlanta(L, r, RL.A)) laterais.push({ lado, s0: a, s1: b, pe: r })
  }
  // U: duas poltronas frente a frente nas pontas da mesa de centro, fora da faixa da TV
  const poltronas = []
  const comPoltrona = tip === 'U' || (SEM_TV && tip === 'L')
  if (comPoltrona) {
    if (mesa.ausente) { nega('U sem mesa de centro'); return null }
    // r12: a poltrona avança para a TV o bastante para deixar 600 (uma pessoa) entre ela e a frente do sofá: é por ali que se chega ao lugar
    const RP = R.poltrona, dc = RODADA >= 12 ? Math.min((mesa.d0 + mesa.d1) / 2, dF - LARG_PESSOA - 100 - RP.L / 2) : (mesa.d0 + mesa.d1) / 2
    // r4: U com as duas poltronas ou só com uma (o outro lado fica aberto para entrar na conversa)
    for (const [lado, a0] of [['esq', mesa.s0 - RP.vao - RP.P], ['dir', mesa.s1 + RP.vao]].filter(([l]) => n.ch === 'ambas' || n.ch === l || (tip === 'L' && (n.ch === 'esquerda' ? l === 'dir' : l === 'esq')))) {
      // r4: sobra de até 450 entre a poltrona e a parede some (a poltrona encosta de lado), se o vão até a mesa não passar de 650
      let a = a0
      const g = lado === 'esq' ? a0 : T.comprimento - (a0 + RP.P)
      if (g > 1 && g < REGRAS.vaoMorto) {
        a = lado === 'esq' ? 0 : T.comprimento - RP.P
        // na parede da janela a poltrona encosta na cortina, não na parede
        const r0 = [ret(T, a, a + RP.P, dc - RP.L / 2, dc + RP.L / 2, 'poltrona')]
        const cor = falhaNaPlanta(L, r0, RP.A) === 'cortina' ? REGRAS.cortina.P : 0
        a += lado === 'esq' ? cor : -cor
        if (RP.vao + g - cor > 650) { nega('vão morto entre a poltrona e a parede'); return null }
      }
      const b = a + RP.P, r = [ret(T, a, b, dc - RP.L / 2, dc + RP.L / 2, 'poltrona')]
      if (a < 0 || b > T.comprimento || falhaNaPlanta(L, r, RP.A)) { nega('poltrona da conversa não cabe'); return null }
      if (!SEM_TV && a < s + n.tvL / 2 && b > s - n.tvL / 2) { nega('poltrona tapa a TV'); return null }
      // sala de estar: a poltrona conversa com o sofá, no máximo 2,4 m do meio dele até ela (conversa sem levantar a voz)
      if (SEM_TV && Math.hypot((a + b) / 2 - s, dF - (dc)) > 2400 + w / 4) { nega('poltrona longe demais para conversar'); return null }
      if (dc - RP.L / 2 < n.rackP + R.circulacao.secundaria) { nega('poltrona sem passagem até o rack'); return null }
      poltronas.push({ lado, s0: a, s1: b, d0: dc - RP.L / 2, d1: dc + RP.L / 2, pe: r })
    }
  }
  // sala de estar sem espaço para o U (sala estreita): poltronas de frente para o sofá, do outro lado da mesa,
  // de costas para a parede de foco (com passagem até ela)
  if (SEM_TV && !poltronas.length && !mesa.ausente) {
    const RP = R.poltrona, d1p = mesa.d0 - 450, d0p = d1p - RP.P
    if (d0p >= n.rackP + R.circulacao.secundaria) {
      for (const xs of [[s - RP.L - 100, s + 100], [s - RP.L / 2]]) {
        const rs = xs.map((a) => ret(T, a, a + RP.L, d0p, d1p, 'poltrona'))
        if (xs.some((a) => a < 0 || a + RP.L > T.comprimento) || rs.some((r) => falhaNaPlanta(L, [r], RP.A))) continue
        xs.forEach((a, i) => poltronas.push({ lado: 'frente', s0: a, s1: a + RP.L, d0: d0p, d1: d1p, pe: [rs[i]] }))
        break
      }
    }
  }
  // aparador encostado no encosto (reto+aparador), mesma largura do sofá
  let aparador = null
  if (tip === 'reto+aparador') {
    const r = [ret(T, s0, s1, dB, dB + R.aparador.P, 'aparador')]
    if (falhaNaPlanta(L, r, R.aparador.A)) { nega('aparador numa zona da planta'); return null }
    aparador = { s0, s1, d0: dB, d1: dB + R.aparador.P, pe: r, usos: [ret(T, s0, s1, dB + R.aparador.P, dB + R.aparador.P + R.abertura.aparador, 'frente do aparador')] }
  }
  const tv = n.semFoco ? { s, tvL: n.tvL, tvA: n.tvA, W: n.W, semFoco: true, pe: [], usos: [] } : { s, tvL: n.tvL, tvA: n.tvA, W: n.W, pe: [ret(T, s - n.W / 2, s + n.W / 2, 0, R.tv.rackP, 'parede da TV')], usos: [ret(T, s - n.W / 2, s + n.W / 2, R.tv.rackP, R.tv.rackP + R.abertura.rack, 'frente do rack')] }
  const corpo = [...sofa, ...mesa.pe || [], ...laterais.flatMap((x) => x.pe), ...poltronas.flatMap((x) => x.pe), ...(aparador?.pe || [])]
  if (algum(tv.usos, corpo)) { nega('frente do rack ocupada'); return null }
  // r8: o painel da TV não deixa vão morto até o canto (nem estante cabe nele)
  if (RODADA >= 8 && !n.semFoco) {
    const ab = L.pl.aberturas.filter((o) => L.ps[o.parede] === T).map((o) => [o.x - 200, o.x + o.largura + 200])
    for (const [a, b] of [[0, s - n.W / 2], [s + n.W / 2, T.comprimento]]) if (b - a > 1 && b - a < R.vaoMorto && !ab.some(([x, y]) => x < b && y > a)) { nega('vão morto ao lado do painel da TV'); return null }
  }
  if (w < 2200) cede.push(`sofá de ${w} mm (pedido: a partir de 2.200)`)
  if (!SEM_TV && n.pol !== POL_PEDIDA) cede.push(`TV de ${n.pol} pol (pedido: ${POL_PEDIDA})`)
  return { T, parede: T.letra, tip, ...n, sofa: { s0, s1, dB, dF, P, ch: n.ch, assento, pe: sofa }, mesa, laterais, poltronas, aparador, tv, cede, corpo }
}

// ---------- 3. peças de parede ----------
/** Trechos livres de uma parede para móvel alto (portas, janela e o que já está encostado nela). */
function trechosLivres(L, p, ocupado, topo, prof) {
  const out = []
  let ini = null
  for (let s = 0; s <= p.comprimento; s += REGRAS.passo) {
    const r = [ret(p, s, Math.min(p.comprimento, s + REGRAS.passo), 0, prof, 'x')]
    const ok = s < p.comprimento && !falhaNaPlanta(L, r, topo) && !algum(r, ocupado)
    if (ok && ini === null) ini = s
    if (!ok && ini !== null) { out.push([ini, s]); ini = null }
  }
  return out
}

/** r7: a peça (retângulos pe) deixaria vão morto na parede p, contando cortina e vizinhas? */
function deixaVao(L, c, p, pe, tipo = 'solto') {
  return vaosMortos({ ...c, extras: [...(c.extras || []), { tipo, pe }] }, L, p).length > 0
}

/** Encaixa uma peça de parede (estante, bar, bancada) no melhor trecho livre; null se não couber. */
export function pecaNaParede(L, c, tipo, { Lmin, Lmax, P, topo, frente, paredes, prefere }) {
  const ocupado = [...c.corpo, ...c.tv.pe, ...c.extras.flatMap((x) => x.pe)]
  const usosOcupados = [...c.tv.usos, ...(c.aparador?.usos || []), ...c.extras.flatMap((x) => x.usos)]
  let melhor = null
  for (const p of paredes) for (const [a, b] of trechosLivres(L, p, ocupado, topo, P)) {
    const larg = Math.min(Lmax, b - a)
    if (larg < Lmin) continue
    // encosta num canto ou no móvel vizinho (nunca vão): sobra menor que 450 do trecho vira parte da peça
    const sobra = b - a - larg
    // r3: com sobra, a peça corre pelo trecho de 100 em 100 (encostada num canto ou solta)
    const opcoes = sobra < REGRAS.vaoMorto ? [[a, b]] : []
    for (let ww = larg; ww >= Lmin && !opcoes.length; ww -= 200) for (let x = a; x + ww <= b + 1; x += 100) opcoes.push([x, x + ww])
    // r10: a grade de 50 dos trechos deixava poucos mm até a peça vizinha: a ponta encosta nela
    const fx = RODADA >= 10 ? faixasNaParede(c, p, L) : []
    const encosta = (x, ini) => { for (const f of fx) { const e = ini ? f[1] : f[0]; if (ini ? e <= x && x - e < 50 : e >= x && e - x < 50) return e } return x }
    for (let [x0, x1] of opcoes) {
      if (RODADA >= 10) { x0 = Math.max(0, encosta(x0, true)); x1 = Math.min(p.comprimento, encosta(x1, false)) }
      if (RODADA >= 7 && ((x0 - a > 1 && x0 - a < REGRAS.vaoMorto) || (b - x1 > 1 && b - x1 < REGRAS.vaoMorto))) continue
      const pe = [ret(p, x0, x1, 0, P, tipo)], usos = [ret(p, x0, x1, P, P + frente, `frente: ${tipo}`)]
      if (algum(usos, ocupado) || algum(pe, usosOcupados)) continue
      const nota = (x1 - x0) / 100 + (prefere ? prefere(p, x0, x1) : 0)
      if (!melhor || nota > melhor.nota) melhor = { tipo, p, parede: p.letra, s0: x0, s1: x1, L: x1 - x0, P, topo, pe, usos, nota }
    }
  }
  return melhor
}

/** Estantes encostadas no painel da TV, até a parede ou até a zona da porta (paredão). */
const paredao = (L, c) => ladosDoPainel(L, c, { topo: PE - REGRAS.estante.topoFolga, P: REGRAS.estante.P, frente: REGRAS.abertura.estante })

/** O móvel x bate em algo do cômodo, ou na frente de uso de outra peça? */
export const colide = (c, extras, x) => algum(x.pe, [...c.corpo, ...extras.filter((o) => o !== x).flatMap((o) => o.pe)]) || algum(x.usos, c.corpo)

/** O que cabe de cada lado do painel da TV com esta altura, este fundo e esta frente livre. */
export function ladosDoPainel(L, c, { topo, P, frente }) {
  const R = REGRAS, T = c.T, out = []
  const ocupado = [...c.corpo]
  for (const lado of ['esq', 'dir']) {
    const ponta = lado === 'esq' ? c.tv.s - c.tv.W / 2 : c.tv.s + c.tv.W / 2
    let a = ponta, b = ponta
    const passo = REGRAS.passo
    for (;;) {
      const s0 = lado === 'esq' ? a - passo : b, s1 = lado === 'esq' ? a : b + passo
      if (s0 < -1 || s1 > T.comprimento + 1) break
      const r = [ret(T, s0, s1, 0, P, 'estante')], u = [ret(T, s0, s1, P, P + frente, 'x')]
      if (falhaNaPlanta(L, r, topo) || algum(r, ocupado) || algum(u, ocupado)) break
      if (lado === 'esq') a = s0; else b = s1
    }
    // r8: o passo de 100 deixava uma sobra de poucos mm até a parede: a estante vai até o canto
    if (RODADA >= 8) {
      const [x0, x1] = lado === 'esq' ? [0, a] : [b, T.comprimento]
      if (x1 - x0 > 0.5 && x1 - x0 < passo) {
        const r = [ret(T, x0, x1, 0, P, 'estante')], u = [ret(T, x0, x1, P, P + frente, 'x')]
        if (!falhaNaPlanta(L, r, topo) && !algum(r, ocupado) && !algum(u, ocupado)) { if (lado === 'esq') a = 0; else b = T.comprimento }
      }
    }
    const larg = b - a
    if (larg < R.vaoMorto) continue
    const s0 = Math.max(0, a), s1 = Math.min(T.comprimento, b)
    out.push({ tipo: 'estante', lado, p: T, parede: T.letra, s0, s1, L: s1 - s0, P, topo, pe: [ret(T, s0, s1, 0, P, 'estante')], usos: [ret(T, s0, s1, P, P + frente, 'frente da estante')] })
  }
  return out
}

/** Peças de parede do estilo, em ordem: estante (guardar), bancada baixa, ponto de personalidade e leitura. */
function pecasDeParede(L, c, est) {
  const R = REGRAS, outras = L.ps.filter((p) => p !== c.T), falta = []
  c.extras = []
  const topoEst = RODADA >= 11 && est.estanteTipo === 'curva' ? R.estante.curva : PE - R.estante.topoFolga
  // sala de estar: o canto de leitura vem antes de estante e bancada (é parte do conforto de quem fica na sala)
  // Pedro (19:51): poltrona solta no canto não tem sentido na sala de estar. A leitura é uma poltrona da própria roda de
  // conversa (a mais perto da janela) com a luminária de pé ao lado, do lado de fora da roda.
  if (SEM_TV && !est.semLeitura) {
    const j = L.zonas.janelas[0], jc = j ? [(j.r.x0 + j.r.x1) / 2, (j.r.z0 + j.r.z1) / 2] : null
    const dist = (p) => { if (!jc) return 0; const [x, z] = c.T.mundo((p.s0 + p.s1) / 2, (p.d0 + p.d1) / 2); return Math.hypot(x - jc[0], z - jc[1]) }
    const ocupado = [...c.corpo, ...c.tv.pe, ...c.tv.usos, ...(c.aparador?.usos || [])]
    let ok = false
    for (const p of [...c.poltronas].sort((a, b) => dist(a) - dist(b))) {
      const Lu = R.leitura.luminaria, cands = p.lado === 'esq' ? [p.s0 - Lu - 50] : p.lado === 'dir' ? [p.s1 + 50] : [p.s0 - Lu - 50, p.s1 + 50]
      // ao lado da poltrona, do lado de fora da roda; sem lugar, logo à frente dela (do lado da parede de foco ou da janela)
      const pos = cands.map((a) => [a, p.lado === 'frente' ? p.d0 : p.d1 - Lu])
      if (p.lado !== 'frente') pos.push([p.lado === 'esq' ? p.s0 : p.s1 - Lu, p.d0 - Lu - 50])
      for (const [a, d0] of pos) {
        const pe = [ret(c.T, a, a + Lu, d0, d0 + Lu, 'luminária de leitura')]
        if (a < 0 || a + Lu > c.T.comprimento || falhaNaPlanta(L, pe, 1600) || algum(pe, ocupado)) continue
        c.extras.push({ tipo: 'leitura', integrada: true, p: c.T, parede: c.T.letra, s0: a, s1: a + Lu, L: Lu, d0, P: Lu, topo: 1600, pe, usos: [] })
        if (circulacao(c, L).ok) { ok = true; break }
        c.extras.pop()
      }
      if (ok) break
    }
    // sem chão para a luminária (sala pequena): luz pendente do teto sobre a poltrona mais perto da janela
    const pp = !ok && [...c.poltronas].sort((a, b) => dist(a) - dist(b))[0]
    if (pp) { c.extras.push({ tipo: 'leitura', integrada: true, pendente: true, p: c.T, parede: c.T.letra, s0: pp.s0, s1: pp.s1, L: pp.s1 - pp.s0, d0: pp.d0, P: pp.d1 - pp.d0, topo: 0, pe: [], usos: [] }); ok = true }
    if (!ok) falta.push('canto de leitura: não coube')
  }
  // guardar: no paredão da TV (estilos de painel com estantes) ou numa parede livre
  if (['paredao', 'metalon', 'builtins', 'tabuas'].includes(est.tvParede)) {
    const ps = paredao(L, c)
    c.extras.push(...ps)
  }
  const temEstante = () => c.extras.filter((x) => x.tipo === 'estante').reduce((n, x) => n + x.L, 0)
  if (est.estante !== false && temEstante() < R.estante.Lmin) {
    // sala de estar: a estante pode ladear o painel na parede de foco
    const e = pecaNaParede(L, c, 'estante', { Lmin: R.estante.Lmin, Lmax: R.estante.Lmax, P: R.estante.P, topo: topoEst, frente: R.abertura.estante, paredes: SEM_TV ? L.ps : outras, prefere: (p) => (SEM_TV && p === c.T ? 3 : p === c.T.oposta && !c.enc ? 2 : 0) })
    if (e) c.extras.push(e); else if (!SEM_TV) falta.push('estante: não coube')
  }
  // r8: sala funda, sobra atrás do sofá: a leitura vai primeiro para a parede de trás (de costas para ela, olhando a sala)
  if (RODADA >= 8 && !SEM_TV && !est.semLeitura && !c.enc && !c.extras.some((x) => x.tipo === 'leitura') && sobraAtras(c) > R.vaoMorto) { const l = cantoDeLeitura(L, c, true); if (l) c.extras.push(l) }
  // r9: sala de TV funda (sem leitura para ocupar a sobra): balcão alto atrás do sofá com banquetas viradas para ele.
  // Com aparador, o próprio aparador sobe para a altura de balcão; sem ele, o balcão encosta no encosto.
  if (RODADA === 9 && est.semLeitura && !c.enc && sobraAtras(c) > R.vaoMorto) {
    const T = c.T, [a0, a1] = [c.sofa.s0, c.sofa.s1], base = c.aparador ? c.aparador.d1 : c.sofa.dB
    const Pb = c.aparador ? 0 : 400, Pq = 600
    const pe = [...(Pb ? [ret(T, a0, a1, base, base + Pb, 'balcão')] : []), ret(T, a0, a1, base + Pb, base + Pb + Pq, 'banquetas')]
    const ocupado = [...c.tv.pe, ...c.extras.flatMap((x) => x.pe)]
    if (!falhaNaPlanta(L, pe, 1000) && !algum(pe, ocupado)) {
      const n = Math.min(3, Math.floor((a1 - a0) / 650))
      c.extras.push({ tipo: 'balcao', p: T, parede: T.letra, s0: a0, s1: a1, L: a1 - a0, d0: base, P: Pb + Pq, Pb, topo: 1000, banquetas: n, sobreAparador: !!c.aparador, pe, usos: [] })
      if (!circulacao(c, L).ok) c.extras.pop()
    }
  }
  // bancada comprida e baixa ao lado do sofá
  if (est.bancada === 'janela') {
    const j = L.zonas.janelas[0], p = j && L.ps.find((x) => x.letra === j.parede)
    if (p) {
      const jo = L.pl.aberturas.find((o) => o.tipo === 'janela')
      const s0 = Math.max(0, jo.x - 200), s1 = Math.min(p.comprimento, jo.x + jo.largura + 200)
      const d0 = R.cortina.P, pe = [ret(p, s0, s1, d0, d0 + R.bancada.P, 'banco sob a janela')], usos = [ret(p, s0, s1, d0 + R.bancada.P, d0 + R.bancada.P + R.abertura.bancada, 'frente do banco')]
      const ocupado = [...c.corpo, ...c.tv.pe, ...c.extras.flatMap((x) => x.pe)]
      const zonas = { ...L, zonas: { ...L.zonas, proibido: L.zonas.proibido.filter((z) => z.nome !== 'cortina') } }
      if (!falhaNaPlanta(zonas, pe, R.bancada.A) && !algum(pe, ocupado) && !algum(usos, ocupado)) c.extras.push({ tipo: 'bancada', janela: true, d0, p, parede: p.letra, s0, s1, L: s1 - s0, P: R.bancada.P, topo: R.bancada.A, pe, usos })
    }
  }
  if (est.bancada === 'parede' || (est.bancada === 'janela' && !c.extras.some((x) => x.tipo === 'bancada')) || (est.bancada === 'atras' && !c.aparador)) {
    // r10: a bancada só fica se não fechar a circulação (tenta larguras menores) e pode ir na parede da TV, ao lado do rack
    const achaBancada = () => {
      for (const Lmax of RODADA >= 10 ? [3000, 2400, 2000, R.bancada.Lmin] : [3000]) {
        const x = pecaNaParede(L, c, 'bancada', { Lmin: R.bancada.Lmin, Lmax, P: R.bancada.P, topo: R.bancada.A, frente: R.abertura.bancada, paredes: RODADA >= 11 ? outras : RODADA >= 10 ? L.ps : outras, prefere: (p, a, z) => -distSofa(c, p, a, z) / 500 })
        if (!x) continue
        if (RODADA < 10) return x
        c.extras.push(x)
        const ok = circulacao(c, L).ok && !(SEM_TV && vaosMortos(c, L, x.p).length)
        c.extras.pop()
        if (ok) return x
      }
      return null
    }
    let b = achaBancada()
    // r11: a bancada saiu da parede da TV; se a estante solta tomou a única parede boa, a bancada fica com ela
    // e a estante procura outra parede (a bancada é lugar para sentar, a estante não)
    const solta = RODADA >= 11 && !b && c.extras.find((x) => x.tipo === 'estante' && x.p !== c.T)
    if (solta) {
      c.extras.splice(c.extras.indexOf(solta), 1)
      b = achaBancada()
      if (b) {
        c.extras.push(b)
        const e = pecaNaParede(L, c, 'estante', { Lmin: R.estante.Lmin, Lmax: R.estante.Lmax, P: R.estante.P, topo: topoEst, frente: R.abertura.estante, paredes: outras })
        if (e) { c.extras.push(e); if (!circulacao(c, L).ok) { c.extras.pop(); falta.push('estante: não coube') } } else falta.push('estante: não coube')
        b = null
      } else c.extras.push(solta)
    }
    // sala de estar: a bancada é desejável (a sala já tem leitura, estante e lugares de conversa); não vira falta
    if (b) c.extras.push(b); else if (!SEM_TV && !c.aparador && !c.extras.some((x) => x.tipo === 'bancada')) falta.push('bancada baixa: não coube')
    // r11: bancada na parede de trás do sofá com sobra no meio: ela ganha fundo (até 600) e a sobra some
    const bt = RODADA >= 11 && c.extras.find((x) => x.tipo === 'bancada' && x.p === c.T.oposta)
    if (bt && sobraAtras(c) > R.vaoMorto && bt.P + sobraAtras(c) - R.vaoMorto + 50 <= 600) {
      const P0 = bt.P, pe0 = bt.pe, us0 = bt.usos, Pn = bt.P + sobraAtras(c) - R.vaoMorto + 50
      bt.P = Pn; bt.pe = [ret(bt.p, bt.s0, bt.s1, 0, Pn, 'bancada')]; bt.usos = [ret(bt.p, bt.s0, bt.s1, Pn, Pn + R.abertura.bancada, 'frente: bancada')]
      if (!circulacao(c, L).ok) { bt.P = P0; bt.pe = pe0; bt.usos = us0 }
    }
  }
  // personalidade
  if (est.extra === 'bar' && RODADA >= 7 && c.extras.find((x) => x.tipo === 'estante' && x.L >= 800)) c.extras.find((x) => x.tipo === 'estante' && x.L >= 800).bar = true
  else if (est.extra === 'bar') {
    const b = pecaNaParede(L, c, 'bar', { Lmin: R.bar.L, Lmax: 1400, P: R.bar.P, topo: topoEst, frente: R.abertura.bar, paredes: outras })
    // r4: sem lugar para o bar solto, ele vira um módulo da estante (adega e taças no meio dela)
    const e = !b && c.extras.find((x) => x.tipo === 'estante' && x.L >= 800)
    if (b) c.extras.push(b); else if (e) e.bar = true; else if (!SEM_TV) falta.push('bar: não coube')
  }
  if (est.extra === 'livros' && temEstante() < 2 * R.estante.Lmin) {
    const e = pecaNaParede(L, c, 'estante', { Lmin: R.estante.Lmin, Lmax: R.estante.Lmax, P: R.estante.P, topo: topoEst, frente: R.abertura.estante, paredes: outras })
    if (e) c.extras.push(e)
  }
  // leitura: poltrona perto da janela com luminária ao lado (a luminária nunca na frente da janela)
  if (!SEM_TV && !est.semLeitura && !c.extras.some((x) => x.tipo === 'leitura') && (RODADA >= 12 || est.extra === 'leitura' || c.tip !== 'U' || (RODADA >= 7 && contaLugares(c) < 6))) {
    // r12: na sala de estar o canto de leitura é da solicitação (função 'ler'), em todo estilo e arranjo
    const l = cantoDeLeitura(L, c)
    if (l) c.extras.push(l); else if (est.extra === 'leitura' || RODADA >= 12) falta.push('canto de leitura: não coube')
  }

  // r12 (sala de estar): estante e canto de leitura disputam a parede perto da janela; faltando um deles, troca a ordem
  // (tira o que ficou, põe o que faltou primeiro e recoloca o outro) e só aceita se os dois couberem com circulação
  if (RODADA >= 12 && !SEM_TV && !est.semLeitura) {
    const faltaE = falta.includes('estante: não coube'), faltaL = falta.includes('canto de leitura: não coube')
    if (faltaE !== faltaL) {
      const outro = c.extras.find((x) => (faltaE ? x.tipo === 'leitura' : x.tipo === 'estante' && x.p !== c.T))
      if (outro) {
        const i = c.extras.indexOf(outro); c.extras.splice(i, 1)
        const poeE = () => pecaNaParede(L, c, 'estante', { Lmin: R.estante.Lmin, Lmax: R.estante.Lmax, P: R.estante.P, topo: topoEst, frente: R.abertura.estante, paredes: outras })
        const a = faltaE ? poeE() : cantoDeLeitura(L, c)
        if (a) c.extras.push(a)
        const b = a && (faltaE ? cantoDeLeitura(L, c) : poeE())
        if (b) c.extras.push(b)
        if (a && b && circulacao(c, L).ok) falta.splice(falta.indexOf(faltaE ? 'estante: não coube' : 'canto de leitura: não coube'), 1)
        else { if (b) c.extras.pop(); if (a) c.extras.pop(); c.extras.splice(i, 0, outro) }
      }
    }
  }
  // r6 (Pedro: espaço mal aproveitado): toda parede com trecho livre de 1,2 m ou mais ganha uma peça baixa útil
  // do estilo (bancada de gavetas ou aparador), se não fechar passagem nem frente de outra peça
  if (RODADA >= 6 && est.sobra !== 'nenhuma') for (const p of RODADA >= 11 ? outras : RODADA >= 10 ? L.ps : outras) {
    for (let k = 0; k < 2; k++) {
      const alto = est.sobra === 'aparador'
      let pos = false
      for (const Lmax of [2600, 2000, 1600, 1200]) {
        const b = pecaNaParede(L, c, 'bancada', { Lmin: 1200, Lmax, P: alto ? 400 : R.bancada.P, topo: alto ? 750 : R.bancada.A, frente: R.abertura.bancada, paredes: [p] })
        if (!b) continue
        b.sobra = true; b.alto = alto; c.extras.push(b)
        if (circulacao(c, L).ok && !(SEM_TV && vaosMortos(c, L, p).length)) { pos = true; break }
        c.extras.pop()
      }
      if (!pos) break
    }
  }
  // r7: faltando lugares, pufes nas pontas da mesa de centro (fora da frente do sofá) e, no aparador, pufes guardados
  if (RODADA >= 7) {
    const T = c.T, Pf = 450, alvo = 6
    const dc = c.mesa.ausente ? c.sofa.dF - 700 : c.mesa.d0 + c.mesa.P / 2
    for (const lado of ['esq', 'dir']) {
      if (contaLugares(c) >= alvo) break
      const bloq = [...c.corpo, ...c.tv.pe, ...c.tv.usos, ...c.extras.flatMap((x) => [...x.pe, ...x.usos])]
      const passo = lado === 'esq' ? -50 : 50
      const ref = c.mesa.ausente ? (lado === 'esq' ? c.sofa.s0 : c.sofa.s1) : (lado === 'esq' ? c.mesa.s0 : c.mesa.s1)
      const ini = lado === 'esq' ? ref - REGRAS.poltrona.vao - Pf : ref + REGRAS.poltrona.vao
      const cands = [...Array.from({ length: 6 }, (_, k) => ini + k * passo), lado === 'esq' ? 0 : T.comprimento - Pf]
      for (const s0 of cands) {
        const pe = [ret(T, s0, s0 + Pf, dc - Pf / 2, dc + Pf / 2, 'pufe')]
        const gw = Math.min(s0, T.comprimento - s0 - Pf)
        if ((gw > 1 && gw < REGRAS.vaoMorto) || (s0 < c.s + c.tv.tvL / 2 && s0 + Pf > c.s - c.tv.tvL / 2)) continue
        if (falhaNaPlanta(L, pe, 420) || algum(pe, bloq)) continue
        c.extras.push({ tipo: 'pufe', p: T, parede: T.letra, s0, s1: s0 + Pf, L: Pf, P: Pf, d0: dc - Pf / 2, topo: 420, pe, usos: [] })
        if (circulacao(c, L).ok && !(SEM_TV && L.ps.some((q) => vaosMortos(c, L, q).length))) break
        c.extras.pop()
      }
    }
    if (c.extras.some((x) => x.tipo === 'bancada')) { const i = falta.indexOf('bancada baixa: não coube'); if (i >= 0) falta.splice(i, 1) }
    if (c.aparador && !c.extras.some((x) => x.tipo === 'balcao') && contaLugares(c) < alvo) c.aparador.pufes = Math.min(2, alvo - contaLugares(c), Math.floor(c.w / 600))
  }
  c.falta = falta
}

const distSofa = (c, p, a, z) => {
  const [x, y] = p.mundo((a + z) / 2, 200), [u, v] = c.T.mundo(c.s, c.sofa.dB - 400)
  return Math.hypot(x - u, y - v)
}

/** Poltrona de leitura de costas para uma parede, o mais perto possível da janela, com a luminária do lado. */
function cantoDeLeitura(L, c, atras = false) {
  const R = REGRAS, RP = R.poltrona, j = L.zonas.janelas[0]
  if (!j) return null
  const [jx, jz] = [(j.r.x0 + j.r.x1) / 2, (j.r.z0 + j.r.z1) / 2]
  const ocupado = [...c.corpo, ...c.tv.pe, ...c.tv.usos, ...c.extras.flatMap((x) => [...x.pe, ...x.usos]), ...(c.aparador?.usos || [])]
  let melhor = null
  for (const p of L.ps) {
    if (p === c.T || (atras && p !== c.T.oposta)) continue
    for (let s = 0; s + RP.L + R.leitura.luminaria <= p.comprimento; s += 100) {
      for (const lumEsq of [true, false]) {
        const [a, b] = lumEsq ? [s + R.leitura.luminaria, s + R.leitura.luminaria + RP.L] : [s, s + RP.L]
        const la = lumEsq ? s : b
        // r7: sem vão morto até o canto; a poltrona encosta na parede, ou fica a 150 só quando há cortina atrás
        const i0 = Math.min(a, la), i1 = Math.max(b, la + R.leitura.luminaria)
        if (RODADA >= 7 && ((i0 > 1 && i0 < R.vaoMorto) || (p.comprimento - i1 > 1 && p.comprimento - i1 < R.vaoMorto))) continue
        const naCortina = L.zonas.proibido.some((z) => z.nome === 'cortina' && algum([ret(p, a, b, 0, 10, 'x')], [z]))
        const d0 = RODADA >= 7 && !naCortina ? 0 : REGRAS.cortina.P + 30, pe = [ret(p, a, b, d0, d0 + RP.P, 'poltrona de leitura')], lum = [ret(p, la, la + R.leitura.luminaria, 0, 400, 'luminária')]
        const usos = [ret(p, a, b, d0 + RP.P, d0 + RP.P + 500, 'pés da poltrona')]
        if (falhaNaPlanta(L, pe, RP.A) || falhaNaPlanta(L, lum, 1600) || algum([...pe, ...lum], ocupado) || algum(usos, ocupado)) continue
        if (RODADA >= 7 && deixaVao(L, c, p, [...pe, ...lum])) continue
        const [x, z] = p.mundo((a + b) / 2, 500), d = Math.hypot(x - jx, z - jz)
        if (d > (SEM_TV ? 3000 : R.leitura.ateJanela) && !atras) continue
        if (!melhor || d < melhor.d) melhor = { tipo: 'leitura', p, parede: p.letra, s0: Math.min(a, la), s1: Math.max(b, la + R.leitura.luminaria), pol: [a, b], lum: la, d, d0, P: d0 + RP.P, topo: 1600, pe: [...pe, ...lum], usos }
      }
    }
  }
  return melhor
}

// ---------- 4. circulação ----------
/**
 * Circulação por grade de 50 mm: as portas ligadas entre si com passagem principal de 800 e, com 600,
 * alguém chega na frente do sofá, das poltronas, de cada peça de parede e da janela.
 */
const LARG_PESSOA = 600
/** r10: sala grande = 24 m² ou mais, com o sofá solto no meio (sobra dos dois lados para uma pessoa passar). */
function salaGrande(c, L) {
  const area = areaDoComodo(L.caixa) * 1e6
  return area >= 24e6 && c.sofa.s0 >= LARG_PESSOA && c.T.comprimento - c.sofa.s1 >= LARG_PESSOA
}
/** r10: faixas livres de 600 ao lado do sofá (uma por lado, a mais perto do sofá), de trás do sofá até 300 à frente dele. */
function faixasDoSofa(c, L) {
  // a faixa vai de trás do sofá até a frente da mesa de centro (região de quem chega para sentar)
  const T = c.T, d0 = Math.min(c.sofa.dF - 300, c.mesa.ausente ? Infinity : c.mesa.d0), d1 = c.enc ? c.sofa.dB : Math.min(T.fundo, c.sofa.dB + 300)
  const sofaPe = new Set(c.sofa.pe)
  const obst = [...c.corpo.filter((r) => !sofaPe.has(r)), ...c.tv.pe, ...(c.extras || []).flatMap((x) => x.pe)]
  const pontas = [c.sofa.s0, c.sofa.s1], out = []
  for (const [lado, ponta] of [['esq', pontas[0]], ['dir', pontas[1]]]) {
    for (let k = 0; k <= 30; k++) {
      const a = lado === 'esq' ? ponta - LARG_PESSOA - k * 50 : ponta + k * 50, b = a + LARG_PESSOA
      if (a < -0.5 || b > T.comprimento + 0.5) break
      const r = ret(T, a, b, d0, d1, 'circulação livre')
      if (!algum([r], obst)) { out.push({ lado, r }); break }
    }
  }
  return out
}

export function circulacao(c, L, detalhe = false) {
  const G = 50, b = L.caixa, nx = Math.ceil((b.x1 - b.x0) / G), nz = Math.ceil((b.z1 - b.z0) / G)
  const obst = [...c.corpo, ...c.tv.pe, ...c.extras.flatMap((x) => x.pe)]
  const grade = (folga) => {
    const livre = new Uint8Array(nx * nz), piso = b.pol && mascaraDoComodo(b, G, folga)
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = b.x0 + (i + 0.5) * G, z = b.z0 + (j + 0.5) * G
      if (x - b.x0 < folga || b.x1 - x < folga || z - b.z0 < folga || b.z1 - z < folga) continue
      if (piso && !piso[i * nz + j]) continue
      if (obst.some((r) => x > r.x0 - folga && x < r.x1 + folga && z > r.z0 - folga && z < r.z1 + folga)) continue
      livre[i * nz + j] = 1
    }
    return livre
  }
  const espalha = (livre, d) => {
    const visto = new Uint8Array(nx * nz), fila = []
    const [x, z] = d.p.mundo((d.s0 + d.s1) / 2, 0)
    // começa na faixa logo depois do batente
    for (let k = 0; k < 30; k++) {
      const [xx, zz] = d.p.mundo((d.s0 + d.s1) / 2, G * (k + 0.5))
      const i = Math.floor((xx - b.x0) / G), j = Math.floor((zz - b.z0) / G)
      if (i >= 0 && j >= 0 && i < nx && j < nz && livre[i * nz + j]) { visto[i * nz + j] = 1; fila.push([i, j]); break }
    }
    // fora do retângulo a porta pode abrir num canto agudo (parede em diagonal): parte da célula livre mais perto
    if (!fila.length && b.pol) {
      const [xx, zz] = d.p.mundo((d.s0 + d.s1) / 2, G / 2), ini = celulaDaPorta(b, livre, nx, nz, Math.floor((xx - b.x0) / G), Math.floor((zz - b.z0) / G), 30)
      if (ini) { visto[ini[0] * nz + ini[1]] = 1; fila.push(ini) }
    }
    void x; void z
    while (fila.length) {
      const [i, j] = fila.pop()
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, k = j + dj
        if (a < 0 || k < 0 || a >= nx || k >= nz || visto[a * nz + k] || !livre[a * nz + k]) continue
        visto[a * nz + k] = 1; fila.push([a, k])
      }
    }
    return visto
  }
  const portas = L.zonas.portas || []
  const princ = grade(REGRAS.circulacao.principal / 2)
  const vistos = portas.map((d) => espalha(princ, d))
  const falta = []
  const chega = (visto, r, folga) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (!visto[i * nz + j]) continue; const x = b.x0 + (i + 0.5) * G, z = b.z0 + (j + 0.5) * G; if (x >= r.x0 - folga && x <= r.x1 + folga && z >= r.z0 - folga && z <= r.z1 + folga) return true } return false }
  // porta a porta com 800
  for (let k = 1; k < portas.length; k++) if (!chega(vistos[0], portas[k].faixa, REGRAS.circulacao.principal / 2 + 100)) falta.push(`passagem de 800 entre as portas`)
  if (!portas.length || !vistos[0].some((v) => v)) falta.push('a entrada')
  const sec = grade(REGRAS.circulacao.secundaria / 2), vs = portas.length ? espalha(sec, portas[0]) : new Uint8Array(nx * nz)
  const fs = REGRAS.circulacao.secundaria / 2 + 100
  const alvos = [
    ...c.sofa.pe.slice(0, 1).map((r) => ({ ...frenteDo(c.T, c.sofa.s0, c.sofa.s1, c.sofa.dF - 300, c.sofa.dF), nome: 'frente do sofá' })),
    ...c.poltronas.map((x) => ({ ...x.pe[0], nome: 'poltrona' })),
    ...c.extras.flatMap((x) => x.usos.map((u) => ({ ...u, nome: u.nome }))),
    ...(c.aparador ? c.aparador.usos : []),
    ...L.zonas.janelas.map((j) => ({ ...j.r, nome: 'janela' })),
  ]
  for (const r of alvos) if (!chega(vs, r, fs)) falta.push(r.nome)
  // r9 (Pedro): em todo estilo, circulação livre da entrada até o sofá: uma faixa de 600 (circulação secundária)
  // chega de verdade à frente dos assentos, entre o sofá e a mesa de centro (antes bastava passar a 400 dela)
  if (RODADA >= 9 && portas.length) {
    const d1 = c.mesa.ausente ? c.sofa.dF - 400 : c.mesa.d1
    const [a0, a1] = c.sofa.assento || [c.sofa.s0, c.sofa.s1]
    const vao = ret(c.T, a0, a1, Math.min(d1, c.sofa.dF - 200), c.sofa.dF, 'chegada ao sofá')
    if (!chega(vs, vao, 100)) falta.push('chegada livre ao sofá')
  }
  // r10 (Pedro): região de circulação livre ao lado do sofá, da largura de uma pessoa (600), de trás até a frente dele,
  // em pelo menos um lado; na sala grande (sofá no meio), nos dois. A faixa pode ficar depois da mesa lateral.
  if (RODADA >= 10) {
    const lanes = faixasDoSofa(c, L)
    c.faixasLivres = lanes.map((x) => x.r)
    // o lado obrigatório é o da entrada (de onde se chega); na sala grande, os dois
    const ent = portas[0], [ex, ez] = ent.p.mundo((ent.s0 + ent.s1) / 2, 0), se = c.T.local([ex, ez])[0]
    const ladoEnt = se < (c.sofa.s0 + c.sofa.s1) / 2 ? 'esq' : 'dir'
    if (salaGrande(c, L) ? lanes.length < 2 : !lanes.some((x) => x.lado === ladoEnt)) falta.push(salaGrande(c, L) ? 'circulação livre dos dois lados do sofá' : 'circulação livre ao lado do sofá (lado da entrada)')
  }
  const out = { ok: !falta.length, falta: [...new Set(falta)] }
  if (detalhe) {
    // faixas da circulação principal (para a planta da página)
    const faixas = []
    for (let i = 0; i < nx; i++) { let j0 = null; for (let j = 0; j <= nz; j++) { const v = j < nz && vistos[0]?.[i * nz + j]; if (v && j0 === null) j0 = j; if (!v && j0 !== null) { faixas.push({ x0: b.x0 + i * G, x1: b.x0 + (i + 1) * G, z0: b.z0 + j0 * G, z1: b.z0 + j * G }); j0 = null } } }
    out.faixas = faixas
    // r9: região de circulação livre (faixa de 600 a partir da entrada), para a planta mostrar o caminho até o sofá
    const livres = []
    for (let i = 0; i < nx; i++) { let j0 = null; for (let j = 0; j <= nz; j++) { const v = j < nz && vs[i * nz + j]; if (v && j0 === null) j0 = j; if (!v && j0 !== null) { livres.push({ x0: b.x0 + i * G, x1: b.x0 + (i + 1) * G, z0: b.z0 + j0 * G, z1: b.z0 + j * G }); j0 = null } } }
    out.livres = livres
  }
  return out
}
const frenteDo = (p, s0, s1, d0, d1) => ret(p, s0, s1, d0, d1, 'frente')

// ---------- 5. nota ----------
// r9: no L a chaise conta dentro da largura total (sofá de 2,8 m com chaise = 4 lugares, como no catálogo)
// r10: lugar de 650 (assento de catálogo: 2,6 m = 4 lugares)
const lugarSofa = () => (RODADA >= 10 ? 650 : REGRAS.sofa.lugar)
export const contaLugares = (c) => (RODADA >= 9 && c.tip === 'L' ? Math.floor(c.w / lugarSofa()) : Math.floor((c.sofa.assento[1] - c.sofa.assento[0]) / lugarSofa()) + (c.tip === 'L' ? 1 : 0)) + c.poltronas.length + (c.extras.some((x) => x.tipo === 'leitura' && !x.integrada) ? 1 : 0) + (c.extras.some((x) => x.tipo === 'bancada') ? (RODADA >= 7 && c.extras.some((x) => x.tipo === 'bancada' && !x.alto && x.L >= 1600) ? 2 : 1) : 0)
  + c.extras.filter((x) => x.tipo === 'pufe' || (x.tipo === 'estante' && x.formato === 'nicho')).length + (c.aparador?.pufes || 0) + c.extras.filter((x) => x.tipo === 'balcao').reduce((n, x) => n + x.banquetas, 0)
/** r7: o que sobra atrás do sofá solto além da passagem (e do aparador). */
const sobraAtras = (c) => {
  if (c.enc) return 0
  const atras = ret(c.T, c.sofa.s0, c.sofa.s1, c.sofa.dB, c.T.fundo, 'atrás')
  const peca = Math.max(0, ...(c.extras || []).filter((x) => x.p === c.T.oposta && algum(x.pe, [atras])).map((x) => x.P + (x.tipo === 'leitura' ? 500 : 0)))
  const balcao = (c.extras || []).find((x) => x.tipo === 'balcao')?.P || 0
  return Math.max(0, c.gap - (c.aparador ? REGRAS.aparador.P : 0) - REGRAS.circulacao.principal - peca - balcao)
}
/** Quanto a largura das estantes muda de um lado para o outro da TV. */
function diferencaDosLados(c) {
  const larg = c.extras.filter((x) => x.tipo === 'estante' && x.p === c.T && x.lado).map((x) => x.L)
  return larg.length === 2 ? Math.abs(larg[0] - larg[1]) : larg.length ? Math.min(larg[0], 300) : 0
}
function nota(L, c, est, sol) {
  const P = REGRAS.pesos, R = REGRAS, f = sol.funcoes.find((x) => x.id === 'sentar')
  const lugares = contaLugares(c)
  c.lugares = lugares
  const [b0, b1] = R.tv.distBoa
  const ponto = L.pontos.some((o) => o.letra === c.parede && Math.abs(o.x - c.s) <= R.tv.eixoTomada)
  const ti = est.tipologias.indexOf(c.tip)
  const parc = {
    tipologia: ti >= 0 ? P.tipologia - ti * 10 : -10,
    distancia_da_tv: SEM_TV ? -Math.abs(c.D - 2600) / 200 : c.D >= b0 && c.D <= b1 ? P.tvBoa - Math.abs(c.D - (b0 + b1) / 2) / 200 : -(RODADA >= 7 ? 8 : P.tvForaBoa) * Math.min(Math.abs(c.D - b0), Math.abs(c.D - b1)) / 100,
    // r7: espaço morto atrás do sofá pesa (o sofá recua, dentro da faixa boa da TV)
    sobra_atras_do_sofa: RODADA >= 7 && !(RODADA >= 10 && salaGrande(c, L)) ? -sobraAtras(c) / 100 : 0,
    reflexo_da_janela: !SEM_TV && c.T.oposta?.janela ? -P.tvReflexo : 0,
    porta_na_parede_da_tv: portaNa(L, c.T) ? -P.tvPorta : 0,
    ponto_da_tv: ponto || SEM_TV ? 0 : -P.tvPontoNovo,
    sofa: P.sofa * (Math.min(c.w, f.sofa.largura_boa) - f.sofa.largura_min) / 100,
    chaise: c.tip === 'L' ? P.chaise : 0,
    lugares: lugares >= f.lugares ? P.lugares : -(RODADA >= 10 ? 30 : RODADA >= 9 ? 20 : P.lugares) * (f.lugares - lugares),
    conversa: SEM_TV ? (c.poltronas.length ? 15 + 10 * (c.poltronas.length - 1) : -30) : P.conversa * c.poltronas.length / 2,
    estante: P.estante * Math.min(4, c.extras.filter((x) => x.tipo === 'estante' || (est.estante === false && x.tipo === 'bancada')).reduce((n, x) => n + x.L, 0) / 600),
    bancada_baixa: c.aparador || c.extras.some((x) => x.tipo === 'bancada') ? P.bancada : 0,
    leitura: c.extras.some((x) => x.tipo === 'leitura') ? P.leitura : 0,
    personalidade: est.extra === 'bar' && c.extras.some((x) => x.tipo === 'bar' || x.bar) ? P.bar : est.extra === 'livros' && c.extras.filter((x) => x.tipo === 'estante').length >= 2 ? P.livros : 0,
    // as estantes dos dois lados da TV têm a mesma largura (Pedro, 23/12): a diferença pesa, e estante de um lado só também
    lados_da_tv: SEM_TV ? 0 : -P.ladosDaTv * diferencaDosLados(c) / 100,
    tv_no_meio_da_parede: -P.centro * c.centroParede / 200,
    // sala de estar: parede de foco do estilo (painel e quadro) vale mais que olhar para a janela ou para a porta
    foco: SEM_TV && c.tv.semFoco ? -8 : 0,
    vao_morto: SEM_TV ? -30 * L.ps.reduce((n, p) => n + vaosMortos(c, L, p).length, 0) : 0,
    // r5: sem mesa de centro pesa mais (é função obrigatória), senão a sala pequena prefere o sofá solto sem mesa
    cedeu: -P.cede * c.cede.length - (RODADA >= 12 ? 30 : P.cede) * c.falta.length - (c.mesa.ausente ? P.semMesa : 0),
  }
  return { total: Math.round(Object.values(parc).reduce((s, v) => s + v, 0) * 10) / 10, parcelas: Object.fromEntries(Object.entries(parc).map(([k, v]) => [k, Math.round(v * 10) / 10])) }
}

// ---------- 6. geração ----------
const OUTRAS = ['reto', 'reto+aparador', 'L', 'U']
const CESSOES = [
  ['mesa de centro: só as laterais se não couber', (o) => { o.semMesa = true }],
  ['sofá a partir de 1,8 m', (o) => { o.sofaMin = 1800 }],
  ['TV de 55 pol', (o) => { o.polegadas = 55 }],
]

/** Gera a sala no estilo. Quando nada cabe, cede na ordem combinada e diz o que cedeu. */
export function gerar(planta, sol, estilo, rodada = Infinity) {
  RODADA = rodada
  const est0 = acabamentoSala(estilo, rodada)
  // r9 (Pedro): canto de leitura só na sala de estar; a sala de TV não tem (sem a função 'ler' no pedido)
  const semLeitura = rodada >= 9 && !sol.funcoes.some((f) => f.id === 'ler')
  const est = semLeitura ? { ...est0, semLeitura, extra: est0.extra === 'leitura' ? null : est0.extra } : est0
  const tvF = sol.funcoes.find((x) => x.id === 'ver_tv')
  SEM_TV = !tvF
  POL_PEDIDA = tvF ? tvF.polegadas : 55
  // sala de estar: o foco (quadro/painel) tem a largura de uma TV de 55; arranjos de conversa primeiro
  const opc = { polegadas: tvF ? tvF.polegadas : 55 }
  if (SEM_TV) { const t = est.tvParede === 'metalon' ? ['L', 'U'] : ['U', 'L']; est.tipologias = [...t, ...est.tipologias.filter((x) => !t.includes(x))] }
  let r = gerarUma(planta, sol, est, opc)
  r.melhores.forEach((c) => { c.semTv = SEM_TV })
  const feitas = []
  for (const [nome, aplicar] of CESSOES.filter(([n]) => !(SEM_TV && n.startsWith('TV')))) {
    if (r.melhores.length) break
    aplicar(opc); feitas.push(nome)
    r = gerarUma(planta, sol, est, opc)
    r.melhores.forEach((c) => { c.semTv = SEM_TV })
  }
  return { ...r, cessoes: r.melhores[0] ? [...r.melhores[0].cede, ...r.melhores[0].falta] : feitas, cessoesTentadas: feitas }
}

function gerarUma(planta, sol, est, opc) {
  const L = lerSala(planta), recusas = {}, combos = [], tentadas = []
  const tips = [...est.tipologias, ...OUTRAS.filter((t) => !est.tipologias.includes(t))]
  for (const tip of tips) {
    let n = 0
    for (const T of L.ps) {
      if (T.janela && !SEM_TV) { recusas['TV: parede com janela (contraluz)'] = (recusas['TV: parede com janela (contraluz)'] || 0) + 1; continue }
      for (const c of nucleos(L, T, tip, sol, opc, recusas)) { c.notaNucleo = notaNucleo(c, est); combos.push(c); n++ }
    }
    tentadas.push({ tipologia: tip, nucleos: n })
  }
  combos.sort((a, b) => b.notaNucleo - a.notaNucleo)
  const melhores = [], vistos = new Set()
  let semCaminho = 0, testadas = 0
  const porChave = {}
  for (const c of combos) {
    if (testadas > (RODADA >= 8 ? 3000 : 1500)) break
    const k = `${c.parede}${c.tip}`
    // r3: até 15 núcleos por parede e arranjo (as peças de parede podem preferir outro núcleo)
    if ((porChave[k] = (porChave[k] || 0) + 1) > (RODADA >= 8 ? 160 : 40)) continue
    testadas++
    pecasDeParede(L, c, est)
    let circ = circulacao(c, L)
    // peças de parede que fecham a passagem saem uma a uma (a de menor prioridade primeiro)
    while (!circ.ok && c.extras.length) {
      // sala de estar: sai primeiro a peça desejável (estante, bancada, bar, pufe), não o canto de leitura
      const k = SEM_TV ? c.extras.map((x) => ['estante', 'bancada', 'bar', 'pufe'].includes(x.tipo)).lastIndexOf(true) : -1
      const fora = k >= 0 ? c.extras.splice(k, 1)[0] : c.extras.pop()
      // sala de estar: estante, bancada e bar são desejáveis; saem sem virar falta (a nota já perde o ponto deles)
      if (!(SEM_TV && ['estante', 'bancada', 'bar', 'pufe'].includes(fora.tipo))) c.falta.push(`${fora.tipo}: fechava a passagem`)
      circ = circulacao(c, L)
    }
    if (!circ.ok) { semCaminho++; continue }
    // sala de estar: tirada uma peça que fechava a passagem, a parede que ficou livre ganha bancada baixa se couber
    // (no japandi só quando faltam lugares: aí entra o banco de ripas, que é assento)
    if (SEM_TV && (est.sobra !== 'nenhuma' || contaLugares(c) < 6)) for (const p of L.ps.filter((q) => q !== c.T)) for (const Lmax of [2400, 2000, 1600, 1200]) {
      const b = pecaNaParede(L, c, 'bancada', { Lmin: 1200, Lmax, P: REGRAS.bancada.P, topo: REGRAS.bancada.A, frente: REGRAS.abertura.bancada, paredes: [p] })
      if (!b) continue
      b.sobra = est.sobra !== 'nenhuma'; c.extras.push(b)
      if (circulacao(c, L).ok && !vaosMortos(c, L, p).length) break
      c.extras.pop()
    }
    c.nota = nota(L, c, est, sol)
    const atual = melhores.findIndex((x) => `${x.parede}${x.tip}` === k)
    if (atual < 0) melhores.push(c)
    else if (c.nota.total > melhores[atual].nota.total) melhores[atual] = c
  }
  void vistos
  melhores.sort((a, b) => b.nota.total - a.nota.total)
  for (const t of tentadas) { const m = melhores.find((c) => c.tip === t.tipologia); t.validas = !!m; t.melhor_nota = m?.nota.total }
  recusas['combinação: sem passagem (testadas só as melhores)'] = semCaminho
  return { L, melhores: melhores.slice(0, 3), total: combos.length, tentadas, recusas }
}

/** Nota rápida do núcleo (antes das peças de parede), para ordenar a busca. */
function notaNucleo(c, est) {
  const R = REGRAS, P = R.pesos, [b0, b1] = R.tv.distBoa, ti = est.tipologias.indexOf(c.tip)
  return (ti >= 0 ? P.tipologia - ti * 10 : -10) + (SEM_TV ? -Math.abs(c.D - 2600) / 200 + 15 * c.poltronas.length : c.D >= b0 && c.D <= b1 ? P.tvBoa - Math.abs(c.D - (b0 + b1) / 2) / 200 : -(RODADA >= 7 ? 8 : P.tvForaBoa) * Math.min(Math.abs(c.D - b0), Math.abs(c.D - b1)) / 100)
    - (!SEM_TV && c.T.oposta?.janela ? P.tvReflexo : 0) - (c.portaNaTv ? P.tvPorta : 0) + P.sofa * (Math.min(c.w, 2800) - 2200) / 100 - P.cede * c.cede.length - (c.mesa.ausente ? P.semMesa : 0) - P.centro * c.centroParede / 200 + c.laterais.length - (RODADA >= 7 ? sobraAtras(c) / 100 : 0)
}

export const resumo = (c) => ({
  tipologia: c.tip, parede_tv: c.parede, eixo: c.s, distancia: Math.round(c.D), sofa: { largura: c.w, chaise: c.ch, encostado: c.enc, atras: Math.round(c.gap) },
  mesa_centro: c.mesa.ausente ? null : { L: c.mesa.L, P: c.mesa.P }, poltronas: c.poltronas.length, laterais: c.laterais.length,
  extras: (c.extras || []).map((x) => ({ tipo: x.tipo, parede: x.parede, de: Math.round(x.s0), L: Math.round(x.L) })), lugares: c.lugares, nota: c.nota,
})

// ---------- 7. montagem ----------
const corDe = (papel) => papel // papéis: 'frente' | 'madeira' | 'destaque' | 'tecido' | 'contraste' | undefined (interno)

/** Estante de chapas: laterais, montantes a cada ~800, nichos e armário com portas embaixo. */
function estanteMovel(id, L, A, P, opc = {}) {
  if (RODADA >= 6) return estanteComposta(id, L, A, P, opc)
  const R = REGRAS.estante, els = [], cor = opc.cor ?? A_.nicho, base = opc.base ?? R.baseA
  const n = Math.max(1, Math.round(L / 800)), w = (L - E) / n
  const nPort = (x) => (x > 600 ? 2 : 1)
  for (let i = 0; i < n; i++) {
    const x = E / 2 + i * w
    // armário de portas embaixo (guarda o que não fica à mostra)
    els.push({ ...CAIXA, id: `${id}c${i}`, tipo: 'caixa', x: x + E / 2, y: 0, z: 0, L: w - E, A: base, P, R: 80, N: 1, n: nPort(w - E), puxModelo: A_.puxPorta, cor: A_.caixa })
  }
  for (let i = 0; i <= n; i++) els.push({ ...PAINEL, id: `${id}l${i}`, orient: 'lateral', x: i * w, y: 0, z: 0, L: E, A, P, e: E, cor })
  const vao = (A - base - E) / Math.max(1, Math.round((A - base) / R.nicho))
  for (let y = base; y < A - 10; y += vao) els.push({ ...PAINEL, id: `${id}h${Math.round(y)}`, orient: 'horizontal', x: E, y, z: 0, L: L - 2 * E, A: E, P, e: E, cor })
  els.push({ ...PAINEL, id: `${id}t`, orient: 'horizontal', x: 0, y: A - E, z: 0, L, A: E, P, e: E, cor })
  // bar no meio da estante: fundo na cor de acento no vão do meio, adega no primeiro nicho e taças no de cima
  if (opc.bar) {
    const i = Math.floor(n / 2), x = E / 2 + i * w + E / 2, ww = w - E
    els.push({ ...PAINEL, id: `${id}bf`, orient: 'vertical', x, y: base, z: 0, L: ww, A: 2 * vao, P: 6, e: 6, cor: 'destaque' })
    const cols = Math.max(2, Math.floor((ww - 40) / 110))
    els.push({ ...APARELHO, id: `${id}bv`, ap: 'vinhos', x: x + (ww - cols * 110) / 2, y: base + E, z: 10, L: cols * 110, A: vao - E - 20, P: P - 30, cols, rows: 3 })
  }
  if (opc.fundo) els.push({ ...PAINEL, id: `${id}f`, orient: 'vertical', x: E, y: base, z: 0, L: L - 2 * E, A: A - base - E, P: 6, e: 6, cor: opc.fundo })
  if (opc.coroa) els.push({ ...PAINEL, id: `${id}co`, orient: 'horizontal', x: 0, y: A, z: 0, L, A: 40, P: P + 20, e: 40, cor })
  return els
}

// r6 (Pedro: "os vãos estão ficando muito iguais"): a estante é composta por colunas de larguras diferentes, e cada
// coluna empilha módulos diferentes (gavetas, portas, vitrine de vidro com LED, nicho de destaque com fundo de cor,
// nicho em arco, nichos de alturas alternadas). A receita é do estilo; cada estante solta usa outra variação.
// O par da parede da TV é uniforme (Pedro, 23/12): os dois lados têm os mesmos módulos, espelhados, mesmo com larguras diferentes. Gaveta só até 1.500 do chão; porta ou vidro só começando até 1.900.
const RECEITAS = {
  claro: [[['gav', 560, 2], ['nicho', 320], ['nicho', 440], ['resto', [380, 300]]], [['port', 700], ['vidro', 940], ['resto', [360]]], [['port', 700], ['dest', 460], ['nicho', 300], ['resto', [420]]]],
  americano: [[['port', 850], ['nicho', 380], ['dest', 420], ['resto', [380]]], [['port', 850], ['vidro', 1000], ['resto', [380]]], [['gav', 850, 3], ['nicho', 300], ['nicho', 460], ['resto', [360]]]],
  midcentury: [[['gav', 420, 1], ['nicho', 400], ['port', 400], ['nicho', 400], ['resto', [400]]], [['nicho', 420], ['port', 400], ['nicho', 400], ['dest', 400], ['resto', [400]]], [['port', 420], ['nicho', 400], ['gav', 400, 1], ['nicho', 400], ['resto', [400]]]],
  organico: [[['port', 650], ['arco', 760], ['resto', [400]]], [['gav', 650, 2], ['nicho', 380], ['arco', 620], ['resto', [420]]], [['port', 650], ['nicho', 300], ['dest', 520], ['resto', [380]]]],
  rustico: [[['gav', 700, 2], ['nicho', 420], ['nicho', 300], ['resto', [460]]], [['port', 700], ['vidro', 900], ['resto', [400]]], [['port', 700], ['nicho', 460], ['dest', 380], ['resto', [340]]]],
  japandi: [[['gav', 450, 1], ['nicho', 300], ['resto', [380]]], [['port', 450], ['resto', [420]]]],
  industrial: [[['port', 700], ['resto', [400]]]],
}
/** Quantas colunas cabem na largura (a de referência, quando a estante tem par). */
const colunasDaEstante = (L) => Math.max(1, Math.round(L / 700))

function estanteComposta(id, L, A, P, opc = {}) {
  const els = [], cor = opc.cor ?? A_.nicho, rec = RECEITAS[A_.estilo] || RECEITAS.claro, v = opc.variacao || 0, ref = opc.ref || L
  const n = colunasDaEstante(ref)
  // colunas: a do meio mais larga (1,4×) quando são 3 ou mais; com 2, 60/40
  const pesos = Array.from({ length: n }, (_, i) => (n >= 3 && i === Math.floor(n / 2) ? 1.4 : n === 2 ? (i === v % 2 ? 1.5 : 1) : 1))
  const soma = pesos.reduce((a, b) => a + b, 0), larg = pesos.map((p) => Math.round(L * p / soma))
  larg[n - 1] = L - larg.slice(0, -1).reduce((a, b) => a + b, 0)
  let x = 0
  const ordem = Array.from({ length: n }, (_, i) => (opc.espelho ? n - 1 - i : i))
  ordem.forEach((ci) => {
    // o número de portas vem da largura média do par, para os dois lados saírem iguais
    const w = larg[ci], portas = (w * ref) / L > 600 ? 2 : 1, receita = rec[(ci + v) % rec.length]
    let y = 0, j = 0
    const caixa = (tipo, h, extra = {}) => ({ ...CAIXA, id: `${id}c${ci}m${j++}`, tipo: 'caixa', x, y, z: 0, L: w, A: h, P, R: y === 0 ? 80 : 0, N: 0, n: 0, puxModelo: A_.puxPorta, cor: tipo === 'nicho' ? cor : A_.caixa, ...extra })
    const pilha = []
    for (const [t, h, g] of receita) {
      if (t === 'resto') { let i = 0; while (A - y - pilha.reduce((a, q) => a + q[1], 0) > 200) { const r = A - y - pilha.reduce((a, q) => a + q[1], 0); const hh = h[i++ % h.length]; pilha.push(['nicho', r - hh < 200 ? r : hh]) } break }
      pilha.push([t, h, g])
    }
    // bar no meio da estante: o primeiro nicho de cima da base da coluna do meio vira o bar
    if (opc.bar && ci === Math.floor(n / 2)) { const k2 = pilha.findIndex((q, i) => i > 0 && (q[0] === 'nicho' || q[0] === 'dest')); if (k2 > 0) pilha[k2] = ['bar', Math.max(420, pilha[k2][1])] }
    for (const [t, h, g] of pilha) {
      const hh = Math.min(h, A - y)
      if (hh < 150) break
      if (t === 'gav' && y + hh <= 1500) els.push({ ...caixa('gav', hh), ...GAV, tipo: 'gaveteiro', G: g || 2, puxModelo: A_.pux })
      else if ((t === 'port' || t === 'gav') && y <= 1900) els.push(caixa('port', hh, { n: portas, N: 1 }))
      else if (t === 'vidro' && y <= 1900) els.push(caixa('vidro', hh, { n: portas, N: 2, cfgPortas: [{ folha: 'vidro' }, { folha: 'vidro' }], led: 'prateleiras', cor }))
      else if (t === 'dest' || t === 'bar') {
        els.push(caixa('nicho', hh, { led: 'prateleiras' }))
        els.push({ ...PAINEL, id: `${id}c${ci}f${j}`, orient: 'vertical', x: x + E, y: y + E, z: E, L: w - 2 * E, A: hh - 2 * E, P: 6, e: 6, cor: 'destaque' })
        if (t === 'bar') { const cols = Math.max(2, Math.floor((w - 60) / 110)); els.push({ ...APARELHO, id: `${id}c${ci}v`, ap: 'vinhos', x: x + (w - cols * 110) / 2, y: y + E, z: 30, L: cols * 110, A: Math.min(414, hh - 2 * E - 10), P: P - 40, cols, rows: 3 }) }
      } else if (t === 'arco') els.push(caixa('nicho', hh, { raio: RODADA >= 8 ? 140 : Math.floor(w / 2) - 10, led: 'prateleiras' }))
      else els.push(caixa('nicho', hh))
      y += hh
    }
    x += w
  })
  if (opc.coroa) els.push({ ...PAINEL, id: `${id}co`, orient: 'horizontal', x: 0, y: A, z: 0, L, A: 40, P: P + 20, e: 40, cor })
  return els
}

/** Estante de metalon com módulo de madeira embutido na faixa do rack (gavetas). */
function estanteMetalonMovel(id, L, A, P, faixa, bar = false, variacao = 0, { ref = L, espelho = false } = {}) {
  // r8: estante de metalon larga vira quadros lado a lado (até 900 cada), cada um com seu módulo
  if (RODADA >= 8 && ref > 1000) {
    const n = Math.ceil(ref / 900), w = L / n, out = []
    for (let k = 0; k < n; k++) out.push(...estanteMetalonMovel(`${id}q${k}`, w, A, P, faixa, bar && k === Math.floor(n / 2), variacao + k, { ref: ref / n }).map((e) => ({ ...e, x: e.x + (espelho ? n - 1 - k : k) * w })))
    return out
  }
  // r6: cada estante de metalon com outra divisão e outro módulo (gavetas numa, portas de vidro na outra)
  const N = A_.tvLeve ? Math.max(2, Math.round(A / REGRAS.estante.vaoLeve) - 1) : RODADA >= 6 ? Math.max(2, Math.round(A / 450) - 1 - (variacao % 2)) : Math.max(2, Math.round(A / 450) - 1)
  const est = { ...METALON, id, x: 0, y: 0, z: 0, L, A, P, N }
  const t = est.tubo, vidro = RODADA >= 6 && variacao % 2 === 1
  const out = [est, vidro ? { ...CAIXA, id: `${id}g`, tipo: 'caixa', x: t, y: faixa.y, z: t, L: L - 2 * t, A: faixa.A + 300, P: P - t + 2, R: 0, N: 1, n: ref > 700 ? 2 : 1, cfgPortas: [{ folha: 'vidro' }, { folha: 'vidro' }], led: 'prateleiras', puxModelo: A_.pux, cor: 'madeira' } : { ...CAIXA, ...GAV, id: `${id}g`, tipo: 'gaveteiro', x: t, y: faixa.y, z: t, L: L - 2 * t, A: faixa.A, P: P - t + 2, R: 0, G: 1, puxModelo: A_.pux, cor: 'frente' }]
  // r4: bar na estante de metalon: adega deitada no vão logo acima do módulo de madeira (apoiada nele, Pedro 18/12)
  if (bar) { const cols = Math.max(2, Math.floor((L - 2 * t - 40) / 110)); out.push({ ...APARELHO, id: `${id}bv`, ap: 'vinhos', x: (L - cols * 110) / 2, y: faixa.y + faixa.A + (vidro ? 300 : 0), z: t, L: cols * 110, A: 330, P: P - 2 * t, cols, rows: 3 }) }
  return out
}

/** Quanto o painel ripado sai da parede: base de 15 e ripas de 25 (rack e TV começam aí, não a 30). */
const RIPADO = 15 + PAINEL.ripaP

/** Painel de parede: ripado, liso (com raio no topo), batten ou tábuas. */
function painel(id, tipo, x, L, A, cor, raio = 0) {
  const P0 = { ...PAINEL, orient: 'vertical', y: 0, z: 0, cor }
  if (tipo === 'liso') return [{ ...P0, id, x, L, A, P: 30, e: 30, raio, cantos: raio ? 'frente' : 'todos' }]
  if (tipo === 'batten') {
    const n = Math.max(2, Math.round(L / 400)), passo = (L - 60) / n
    return [{ ...P0, id, x, L, A, P: 12, e: 12 }, ...Array.from({ length: n + 1 }, (_, i) => ({ ...P0, id: `${id}r${i}`, x: x + i * passo, z: 12, L: 60, A: A - 90, P: 18, e: 18 })), { ...P0, id: `${id}t`, x, y: A - 90, z: 12, L, A: 90, P: 18, e: 18 }]
  }
  if (tipo === 'tabuas') { const n = Math.max(1, Math.round(A / 200)), h = A / n; return Array.from({ length: n }, (_, i) => ({ ...P0, id: `${id}b${i}`, x, y: i * h, L, A: h - 6, P: 25, e: 25 })) }
  return [{ ...P0, id, x, L, A, P: 30, e: 30, ripado: true, ripaL: A_.ripaL || 40, ripaV: A_.ripaV || 20 }]
}

/** O trecho da parede da TV sem porta nem janela em volta do painel: o cimento vai até o fim dele, sem emenda no meio da parede. */
function trechoLiso(c, L) {
  const T = c.T, vaos = L.pl.aberturas.filter((o) => L.ps[o.parede] === T).map((o) => [o.x, o.x + o.largura])
  return [Math.max(0, ...vaos.filter((v) => v[1] <= c.tv.s).map((v) => v[1] + 80)), Math.min(T.comprimento, ...vaos.filter((v) => v[0] >= c.tv.s).map((v) => v[0] - 80))]
}

/** Parede da TV no desenho do estilo: painel, rack, TV e (paredão) estantes encostadas. */
function paredeTv(c, L) {
  // sala de estar virada para a janela ou para a parede da porta: a vista é o foco, sem painel nem quadro
  if (c.tv.semFoco) return { mv: mv('Vista da janela (foco)', c.T.letra, 0, c.T.comprimento, 0, 0, 'Conversa virada para a vista'), els: [] }
  const R = REGRAS, t = c.tv, T = c.T, x0 = t.s - t.W / 2, topo = PE - R.estante.topoFolga, els = []
  const tvY = R.tv.centro - t.tvA / 2, rackY = R.tv.rackDe, rackA = R.tv.rackA, Pr = R.tv.rackP - 30
  const est = c.extras.filter((x) => x.tipo === 'estante' && x.p === T), lados = c.extras.filter((x) => x.tipo === 'rackLado'), ponte = t.formato === 'ponte'
  // em ponte, o painel para embaixo do armário que liga as duas estantes
  const topoPainel = ponte ? R.tv.formatos.basePonte : topo
  // sala de estar: no lugar da TV, um quadro (moldura de madeira e tela na cor de destaque do estilo)
  const qL = 1000, qA = 750, qy = R.tv.centro + 150 - qA / 2
  const tv = SEM_TV ? { ...PAINEL, id: 'qd', orient: 'vertical', x: t.s - qL / 2 + 50, y: qy + 50, z: 50, L: qL - 100, A: qA - 100, P: 10, e: 10, cor: 'destaque' }
    : { ...APARELHO, id: 'tv', ap: 'tv', x: t.s - t.tvL / 2, y: tvY, z: 30, L: t.tvL, A: t.tvA, P: 50 }
  // r8: rack suspenso com módulos diferentes: gavetas nas pontas, basculante no meio (ou nicho aberto para o som)
  const rackSusp = (L0, x, cor, { ref, id, espelho, ...extra } = {}) => {
    const n = id ? Math.max(1, Math.round(ref / 800)) : Math.max(2, Math.round(L0 / 700)), w = L0 / n
    return Array.from({ length: n }, (_, i) => {
      const b = { ...CAIXA, id: `rk${i}`, x: x + i * w, y: rackY, z: 30, L: w, A: rackA, P: Pr, R: 0, puxModelo: A_.pux, cor, ...extra, ...(id ? { id: `${id}${espelho ? n - 1 - i : i}` } : {}) }
      const meio = n >= 3 && i > 0 && i < n - 1
      if (RODADA >= 8 && meio && Math.min(i, n - 1 - i) % 2 === 1) return { ...b, tipo: 'caixa', n: 0, N: 0, cor: A_.nicho }
      if (RODADA >= 8 && meio) return { ...b, tipo: 'caixa', n: 1, N: 0, cfgPortas: [{ lado: 'cima' }] }
      return { ...b, ...GAV, tipo: 'gaveteiro', G: 1 }
    })
  }
  const v = A_.tvParede
  // par uniforme (Pedro, 23/12): a largura média manda no número de módulos e de portas dos dois lados
  const media = (xs) => xs.reduce((n, e) => n + e.L, 0) / Math.max(1, xs.length), refLado = media(lados), par = est.length === 2
  const doPar = (e) => ({ ref: par ? media(est) : e.L, espelho: e.lado === 'dir', variacao: par ? (colunasDaEstante(media(est)) === 1 ? 1 : 0) : e.lado === 'dir' ? 1 : 0 })
  /** Rack que continua o do painel: encosta na parede (z) e fica rente à frente dele; na estante de um lado só, ganha prateleiras em cima. */
  const aoLado = (borda, z, frente, modulos) => lados.flatMap((e) => {
    const [a, b] = e.lado === 'esq' ? [e.s0, borda[0]] : [borda[1], e.s1], w = b - a, Lp = Math.round(w * 0.65)
    const prat = est.length ? R.tv.formatos.prateleiras.map((y, i) => ({ ...PAINEL, id: `pl${e.lado}${i}`, orient: 'horizontal', x: i ? b - Lp : a, y, z, L: Lp, A: 30, P: 250, e: 30, cor: A_.nicho || 'madeira' })) : []
    return [...modulos(a, w, { z, P: frente - z, id: `rkl${e.lado}`, ref: refLado, espelho: e.lado === 'dir' }), ...prat]
  })
  /** Módulos de piso (ou sobre pés) de até 1.100, com um par de portas cada. */
  const dePiso = (base) => (a, w, { ref, id, espelho, ...extra }) => { const n = Math.max(1, Math.round(ref / 1000)), l = w / n; return Array.from({ length: n }, (_, i) => ({ ...CAIXA, tipo: 'caixa', N: 1, n: ref / n > 600 ? 2 : 1, puxModelo: A_.puxPorta, ...base, ...extra, id: `${id}${espelho ? n - 1 - i : i}`, x: a + i * l, L: l })) }
  const meio = lados.length ? { L: t.W, x: x0 } : null, bordaW = [x0, x0 + t.W]
  if (v === 'paredao') {
    els.push(...painel('pn', 'ripado', x0, t.W, topoPainel, A_.painel), ...rackSusp(meio?.L ?? t.tvL + 400, meio?.x ?? t.s - t.tvL / 2 - 200, A_.caixa).map((q) => ({ ...q, z: RIPADO })), { ...tv, z: RIPADO })
    els.push(...aoLado(bordaW, 0, RIPADO + Pr, (a, w, x) => rackSusp(w, a, A_.caixa, x)))
    for (const e of est) els.push(...estanteMovel(`es${e.lado}`, e.L, topo, e.P, { bar: e.bar, ...doPar(e) }).map((q) => ({ ...q, x: q.x + e.s0 })))
  } else if (v === 'metalon') {
    const [g0, g1] = trechoLiso(c, L)
    els.push({ ...APARELHO, id: 'ci', ap: 'parede', rev: 'cimento', x: g0, y: 0, z: 0, L: g1 - g0, A: PE, P: 12 })
    els.push(...painel('pn', 'ripado', x0, t.W, topoPainel, 'madeira').map((q) => ({ ...q, z: 12 })), ...rackSusp(t.W, x0, 'madeira').map((q) => ({ ...q, z: 12 + RIPADO })), { ...tv, z: 12 + RIPADO })
    els.push(...aoLado(bordaW, 12, 12 + RIPADO + Pr, (a, w, x) => rackSusp(w, a, 'madeira', x)))
    for (const e of est) els.push(...estanteMetalonMovel(`em${e.lado}`, e.L, topo, e.P, { y: rackY, A: rackA }, e.bar && !par, par ? (media(est) > 1000 ? 0 : 1) : e.lado === 'dir' ? 1 : 0, { ref: par ? media(est) : e.L, espelho: par && e.lado === 'esq' }).map((q) => ({ ...q, x: q.x + e.s0, z: (q.z || 0) + 12 })))
    // com estante dos dois lados, a adega vai para o nicho do meio do rack: num lado só, quebraria a simetria
    if (par && est.some((e) => e.bar)) { const w = t.W / 3, cols = Math.max(2, Math.floor((w - 60) / 110)); els.push({ ...APARELHO, id: 'rkv', ap: 'vinhos', x: t.s - (cols * 110) / 2, y: rackY + E, z: 12 + RIPADO + 20, L: cols * 110, A: rackA - 2 * E - 10, P: Pr - 40, cols, rows: 3 }) }
  } else if (v === 'builtins') {
    els.push(...painel('pn', 'batten', x0, t.W, topoPainel, 'frente'))
    els.push({ ...CAIXA, id: 'rk', tipo: 'caixa', x: meio?.x ?? t.s - (t.tvL + 300) / 2, y: 0, z: 30, L: meio?.L ?? t.tvL + 300, A: 600, P: Pr, R: 80, N: 1, n: 4, puxModelo: A_.puxPorta, cor: 'destaque' }, { ...tv, y: Math.max(tvY, 750) })
    els.push(...aoLado(bordaW, 0, 30 + Pr, dePiso({ y: 0, A: 600, R: 80, cor: 'destaque' })))
    for (const e of est) els.push(...estanteMovel(`es${e.lado}`, e.L, topo, e.P, { base: 850, coroa: true, bar: e.bar, ...doPar(e) }).map((q) => ({ ...q, x: q.x + e.s0 })))
  } else if (v === 'rackLongo') {
    const corrido = lados.length ? [Math.min(x0, ...lados.map((e) => e.s0)), Math.max(x0 + t.W, ...lados.map((e) => e.s1))] : null
    const Lr = corrido ? corrido[1] - corrido[0] : Math.min(T.comprimento - 200, t.tvL + 1400), xr = corrido ? corrido[0] : Math.max(0, Math.min(T.comprimento - Lr, t.s - Lr / 2))
    if (RODADA >= 11) {
      // r11 (Pedro: japandi "totalmente quebrado"): um móvel só, contínuo: base preta recuada, uma fileira de
      // portas de correr em ripado de carvalho com nicho aberto no meio e tampo inteiro de madeira por cima
      const yb = 120, Ac = 340, Pk = 420, n = Math.max(3, Math.round(Lr / 600)) | 1, w = Lr / n
      els.push({ ...PAINEL, id: 'rkb', orient: 'horizontal', x: xr + 60, y: 0, z: 0, L: Lr - 120, A: yb, P: Pk - 80, e: yb, cor: 'contraste' })
      for (let i = 0; i < n; i++) {
        const meio = i === (n - 1) / 2
        const b = { ...CAIXA, id: `rk${i}`, tipo: 'caixa', x: xr + i * w, y: yb, z: 0, L: w, A: Ac, P: Pk, R: 0, puxModelo: A_.pux, cor: A_.caixa }
        if (meio) els.push({ ...b, n: 0, N: 0, cor: 'madeira' })
        else els.push({ ...b, n: 1, N: 0 }, { ...PAINEL, id: `rkr${i}`, orient: 'vertical', x: xr + i * w + 8, y: yb + 8, z: Pk + 2, L: w - 16, A: Ac - 16, P: 14, e: 14, ripado: true, ripaL: 20, ripaV: 12, cor: 'madeira' })
      }
      els.push({ ...PAINEL, id: 'rkt', orient: 'horizontal', x: corrido ? xr : xr - 20, y: yb + Ac, z: 0, L: corrido ? Lr : Lr + 40, A: 30, P: Pk + 20, e: 30, cor: 'madeira' }, { ...tv, z: 0 })
    } else els.push(...rackSusp(Lr, xr, A_.caixa).map((q) => ({ ...q, y: 280, A: 300, z: 0, P: 420 })), { ...tv, z: 0 })
  } else if (v === 'arco') {
    els.push(...painel('pn', 'liso', x0 + 150, t.W - 300, topo - 100, 'frente', (t.W - 300) / 2))
    els.push({ ...CAIXA, id: 'rk', tipo: 'caixa', x: meio ? x0 + 150 : t.s - (t.tvL + 500) / 2, y: 0, z: 30, L: meio ? t.W - 300 : t.tvL + 500, A: 500, P: Pr, R: 60, N: 1, n: 4, puxModelo: A_.puxPorta, cor: 'destaque' }, tv)
    els.push(...aoLado([x0 + 150, x0 + t.W - 150], 0, 30 + Pr, dePiso({ y: 0, A: 500, R: 60, cor: 'destaque' })))
  } else if (v === 'credenza') {
    const Lp = t.tvL + 600, Lr = lados.length ? Lp : t.tvL + 800, borda = [t.s - Lp / 2, t.s + Lp / 2]
    els.push(...painel('pn', 'ripado', t.s - (t.tvL + 600) / 2, t.tvL + 600, topo, 'madeira'))
    els.push({ ...CAIXA, id: 'rk', tipo: 'caixa', x: t.s - Lr / 2, y: 200, z: RIPADO, L: Lr, A: 450, P: Pr, R: 0, N: 1, n: 4, puxModelo: A_.puxPorta, cor: 'madeira' }, pesPalito('rkp', t.s - Lr / 2, RIPADO, Lr, Pr, 200), { ...tv, z: RIPADO })
    els.push(...aoLado(borda, 0, RIPADO + Pr, (a, w, x) => [...dePiso({ y: 200, A: 450, R: 0, cor: 'madeira' })(a, w, x), pesPalito(`${x.id}p`, a, x.z, w, x.P, 200)]))
  } else {
    // tabuas (rústico): parede de cimento, painel de tábuas e rack no chão com portas
    const [g0, g1] = trechoLiso(c, L)
    els.push({ ...APARELHO, id: 'ci', ap: 'parede', rev: 'cimento', x: g0, y: 0, z: 0, L: g1 - g0, A: PE, P: 12 })
    els.push(...painel('pn', 'tabuas', x0, t.W, topoPainel, 'madeira').map((q) => ({ ...q, z: 12 })))
    els.push({ ...CAIXA, id: 'rk', tipo: 'caixa', x: meio?.x ?? t.s - (t.tvL + 400) / 2, y: 0, z: 37, L: meio?.L ?? t.tvL + 400, A: 560, P: Pr - 7, R: 80, N: 1, n: 4, puxModelo: A_.puxPorta, cor: 'destaque' }, { ...tv, z: 37 })
    els.push(...aoLado(bordaW, 12, 30 + Pr, dePiso({ y: 0, A: 560, R: 80, cor: 'destaque' })))
    for (const e of est) els.push(...estanteMovel(`es${e.lado}`, e.L, topo, e.P, { cor: 'madeira', bar: e.bar, ...doPar(e) }).map((q) => ({ ...q, x: q.x + e.s0 })))
  }
  if (ponte) {
    const [e, d] = ['esq', 'dir'].map((k) => est.find((x) => x.lado === k)), z = v === 'metalon' ? 12 : 0, n = Math.max(1, Math.round((d.s0 - e.s1) / 700)), w = (d.s0 - e.s1) / n
    for (let i = 0; i < n; i++) els.push({ ...CAIXA, id: `pt${i}`, tipo: 'caixa', x: e.s1 + i * w, y: topoPainel, z, L: w, A: topo - topoPainel, P: e.P, R: 0, N: 0, n: w > 600 ? 2 : 1, puxModelo: A_.puxPorta, cor: v === 'metalon' ? 'frente' : A_.caixa })
    els.push({ ...APARELHO, id: 'ptl', ap: 'ledbarra', x: e.s1 + 40, y: topoPainel - 6, z: z + e.P - 60, L: d.s0 - e.s1 - 80, A: 6, P: 30 })
    if (v === 'builtins') els.push({ ...PAINEL, id: 'ptc', orient: 'horizontal', x: e.s1, y: topo, z: 0, L: d.s0 - e.s1, A: 40, P: e.P + 20, e: 40, cor: A_.nicho })
  }
  // a TV (ou o quadro) nunca desce para dentro do rack: fica 50 acima do topo do que estiver embaixo dela
  const tela = els.find((e) => e.id === 'tv' || e.id === 'qd')
  if (tela) {
    const baixo = els.filter((e) => /^rk/.test(e.id) && e.x < tela.x + tela.L && e.x + (e.L || 0) > tela.x && (e.y || 0) < tela.y + tela.A).map((e) => (e.y || 0) + (e.A || 0))
    if (baixo.length) tela.y = Math.max(tela.y, Math.max(...baixo) + 50)
  }
  // sala de estar: moldura de madeira atrás da tela do quadro, na mesma profundidade em que o quadro ficou
  if (SEM_TV) { const q = els.find((e) => e.id === 'qd'); if (q) { els.push({ ...PAINEL, id: 'qdm', orient: 'vertical', x: q.x - 50, y: q.y - 50, z: q.z, L: q.L + 100, A: q.A + 100, P: 30, e: 30, cor: 'madeira' }); q.z += 30 } }
  // testeira: só sobre o grupo de móveis altos encostados (painel + estantes)
  if (['paredao', 'builtins', 'tabuas'].includes(v)) {
    // com estante de um lado só, o fechamento fundo cobre a estante e o painel ganha o dele, rente à parede
    const so = t.formato === 'lado' && est[0]
    if (so) els.push({ ...PAINEL, id: 'ttp', orient: 'vertical', x: x0, y: topo, z: 0, L: t.W, A: PE - topo, P: E, e: E, cor: 'contraste' })
    const g0 = so ? so.s0 : Math.min(x0, ...est.map((e) => e.s0)), g1 = so ? so.s1 : Math.max(x0 + t.W, ...est.map((e) => e.s1)), P = est.length ? R.estante.P : 30
    els.push({ ...PAINEL, id: 'tt', orient: 'vertical', x: g0, y: topo, z: P - 80 - E < 0 ? 0 : P - 80 - E, L: g1 - g0, A: PE - topo, P: E, e: E, cor: 'contraste' })
    if (P > 30) for (const [i, x] of [[0, g0], [1, g1 - E]]) if (x > 1 && x < T.comprimento - E - 1) els.push({ ...PAINEL, id: `ttl${i}`, orient: 'lateral', x, y: topo, z: 0, L: E, A: PE - topo, P: P - 80 - E, e: E, cor: 'contraste' })
  }
  return { mv: mv(SEM_TV ? 'Parede de foco' : 'Parede da TV', T.letra, 0, T.comprimento, PE, R.tv.rackP, SEM_TV ? 'Quadro no eixo da conversa' : 'TV no eixo do sofá'), els }
}

const mv = (nome, parede, inicio, largura, altura, prof, intencao) => ({ nome, parede, inicio_mm: inicio, largura_mm: largura, altura_mm: altura, profundidade_mm: prof, altura_do_chao_mm: 0, intencao, porque: 'Motor sem IA (sala).', atende: [], papel: 'apoio' })

/** Mesa de centro no estilo: madeira sobre base recuada, metalon, redonda, pés palito ou tábua. */
function mesaCentroEls(m) {
  const R = REGRAS.mesaCentro, H = R.A, v = A_.mesaCentro
  if (v === 'metalon') return [{ ...METALON, id: 'mc', x: m.s0, y: 0, z: m.d0, L: m.L, A: H, P: m.P, N: 1, tubo: 30 }]
  if (v === 'redonda') return [{ ...PAINEL, id: 'mct', orient: 'horizontal', x: m.s0, y: H - 40, z: m.d0, L: m.L, A: 40, P: m.P, e: 40, raio: Math.floor(m.P / 2), cor: 'madeira' }, { ...PAINEL, id: 'mcb', orient: 'horizontal', x: m.s0 + 150, y: 0, z: m.d0 + 100, L: m.L - 300, A: H - 40, P: m.P - 200, e: H - 40, raio: Math.floor((m.P - 200) / 2), cor: 'frente' }]
  if (v === 'pes') return [{ ...PAINEL, id: 'mct', orient: 'horizontal', x: m.s0, y: H - 30, z: m.d0, L: m.L, A: 30, P: m.P, e: 30, raio: 80, cor: 'madeira' }, pesPalito('mcp', m.s0 + 40, m.d0 + 40, m.L - 80, m.P - 80, H - 30)]
  if (v === 'tabua') return [{ ...PAINEL, id: 'mct', orient: 'horizontal', x: m.s0, y: H - 70, z: m.d0, L: m.L, A: 70, P: m.P, e: 70, cor: 'madeira' }, ...[m.s0 + 80, m.s0 + m.L - 150].map((x, i) => ({ ...PAINEL, id: `mcl${i}`, orient: 'lateral', x, y: 0, z: m.d0 + 60, L: 70, A: H - 70, P: m.P - 120, e: 70, cor: 'madeira' }))]
  // r5: tampo fino sobre base bem recuada (antes parecia um caixote); r12: cor da mesa pelo estilo (americano branca)
  const cm = RODADA >= 12 && A_.mesaCor ? A_.mesaCor : 'madeira'
  return [{ ...PAINEL, id: 'mct', orient: 'horizontal', x: m.s0, y: H - 40, z: m.d0, L: m.L, A: 40, P: m.P, e: 40, cor: cm }, { ...PAINEL, id: 'mcb', orient: 'horizontal', x: m.s0 + 200, y: 0, z: m.d0 + 150, L: m.L - 400, A: H - 40, P: m.P - 300, e: H - 40, cor: cm }]
}

/** r11 orgânico: sofá de volumes arredondados (base, encosto e braços em gomos com cantos de raio grande). */
function sofaCurvo(c, so, Pel) {
  const S = REGRAS.sofa, x = so.s0, W = c.w, zb = so.dB, pm = S.P, z0 = zb - pm, ab = 240, enc = 240, ys = 420, out = []
  const g = (id, x0, L, y, A, z, P, raio) => out.push({ ...PAINEL, id, orient: 'horizontal', x: x0, y, z, L, A, P, e: A, raio, cor: 'tecido' })
  g('sfb', x, W, 40, ys - 40, z0, pm, 220)
  g('sfe', x + 40, W - 80, ys, S.A - ys, zb - enc, enc, 120)
  g('sfa0', x, ab, ys, 200, z0, pm - 60, 120)
  g('sfa1', x + W - ab, ab, ys, 200, z0, pm - 60, 120)
  if (c.tip === 'L') { const cw = S.chaise.L, xc = c.ch === 'direita' ? x + W - cw : x; g('sfc', xc, cw, 40, ys - 40, zb - Pel, Pel - pm + 220, 220); g('sfcs', xc + 30, cw - 60, ys, 110, zb - Pel + 30, Pel - pm + 160, 160) }
  const n = Math.max(2, Math.round((W - 2 * ab) / 750)), w = (W - 2 * ab) / n
  for (let i = 0; i < n; i++) g(`sfs${i}`, x + ab + i * w + 6, w - 12, ys, 110, z0 + 30, pm - enc - 20, 90)
  return out
}

/** O tapete encolhe para não passar sob as outras peças da sala, na entrada das portas nem pelas paredes (rodada da planta do Pedro, 22/12). */
function tapeteLivre(c, L, t) {
  // folga em volta da peça: a frente das gavetas e portas passa da caixa
  const F = REGRAS.tapete.folga
  const rs = [...c.tv.pe, ...c.extras.flatMap((x) => x.pe), ...(L.zonas.portas || []).map((d) => d.faixa)].map((r) => [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].map((pt) => c.T.local(pt)))
  for (const q of rs) {
    const s0 = Math.min(...q.map((v) => v[0])), s1 = Math.max(...q.map((v) => v[0])), d0 = Math.min(...q.map((v) => v[1])), d1 = Math.max(...q.map((v) => v[1]))
    if (s0 - F >= t.s1 || s1 + F <= t.s0 || d0 - F >= t.d1 || d1 + F <= t.d0) continue
    // corta pelo lado que menos perde; o lado do sofá (d1) fica, porque o tapete entra sob ele
    const opcoes = [{ ...t, s0: s1 + F }, { ...t, s1: s0 - F }, { ...t, d0: d1 + F }]
    t = opcoes.reduce((a, b) => ((b.s1 - b.s0) * (b.d1 - b.d0) > (a.s1 - a.s0) * (a.d1 - a.d0) ? b : a))
  }
  for (let k = 0; k < 40 && !dentro(L.caixa, ret(c.T, t.s0, t.s1, t.d0, t.d1)); k++) t = { s0: t.s0 + 50, s1: t.s1 - 50, d0: t.d0 + 50, d1: t.d1 }
  return t.s1 - t.s0 >= REGRAS.tapete.minimo && t.d1 - t.d0 >= REGRAS.tapete.minimo && dentro(L.caixa, ret(c.T, t.s0, t.s1, t.d0, t.d1)) ? t : null
}

/** O grupo de sentar (no sistema da parede da TV): sofá, chaise, mesa de centro, laterais, poltronas, aparador, tapete e luz. */
function grupoSentar(c, L) {
  const R = REGRAS, S = R.sofa, so = c.sofa, els = []
  const Pel = c.tip === 'L' ? S.chaise.P : S.P
  const modelo = RODADA >= 11 ? A_.sofaModelo || '' : ''
  // o sofá de moldura tem 10 mm de madeira para fora na frente e atrás
  const mold = modelo === 'moldura' ? 10 : 0
  if (modelo === 'curvo') els.push(...sofaCurvo(c, so, Pel))
  else els.push({ ...APARELHO, id: 'sofa', ap: 'sofa', x: so.s0, y: 0, z: so.dB - Pel + mold, L: c.w, A: S.A, P: Pel - 2 * mold, chaise: c.tip === 'L' ? c.ch : 'nenhuma', chaiseL: S.chaise.L, profAss: S.P, couro: !!A_.sofa?.couro, modelo })
  if (!c.mesa.ausente) els.push(...mesaCentroEls(c.mesa))
  // tapete: entra 300 sob o sofá e sobra 300 em volta da mesa (pés da frente em cima)
  const tw = Math.min(c.T.comprimento - 200, c.w + 2 * R.tapete.sobra), d1 = so.dB - S.P + R.tapete.entraSofa
  const d0 = c.mesa.ausente ? d1 - 1600 : c.mesa.d0 - 500
  const tap = tapeteLivre(c, L, { s0: c.s - tw / 2, s1: c.s + tw / 2, d0, d1 })
  if (tap) els.push({ ...APARELHO, id: 'tap', ap: 'tapete', x: tap.s0, y: 0, z: tap.d0, L: tap.s1 - tap.s0, A: 12, P: tap.d1 - tap.d0 })
  for (const l of c.laterais) {
    // r6: mesa lateral no material do estilo (antes era a peça genérica de metal preto)
    const zl = so.dB - R.lateral.P - 100, RL = R.lateral
    if (RODADA >= 6 && A_.mesaCentro === 'metalon') els.push({ ...METALON, id: `ml${l.lado}`, x: l.s0, y: 0, z: zl, L: RL.L, A: RL.A, P: RL.P, N: 1, tubo: 25 })
    else if (RODADA >= 6) els.push({ ...PAINEL, id: `ml${l.lado}t`, orient: 'horizontal', x: l.s0, y: RL.A - 30, z: zl, L: RL.L, A: 30, P: RL.P, e: 30, cor: 'madeira', raio: A_.mesaCentro === 'redonda' ? RL.L / 2 - 1 : 0 }, { ...PAINEL, id: `ml${l.lado}b`, orient: 'horizontal', x: l.s0 + 120, y: 0, z: zl + 120, L: RL.L - 240, A: RL.A - 30, P: RL.P - 240, e: RL.A - 30, cor: A_.mesaCentro === 'redonda' ? 'frente' : 'madeira', raio: A_.mesaCentro === 'redonda' ? (RL.L - 240) / 2 - 1 : 0 })
    else els.push({ ...APARELHO, id: `ml${l.lado}`, ap: 'mesalateral', x: l.s0, y: 0, z: zl, L: RL.L, A: RL.A, P: RL.P })
    if (A_.luz === 'abajur') els.push({ ...APARELHO, id: `ab${l.lado}`, ap: 'abajur', x: l.s0 + 75, y: R.lateral.A, z: so.dB - R.lateral.P - 25, L: 300, A: 520, P: 300 })
  }
  c.poltronas.forEach((p, i) => els.push({ ...APARELHO, id: `po${p.lado}${i}`, ap: 'poltrona', modelo: RODADA >= 11 ? A_.sofaModelo || '' : '', x: p.s0, y: 0, z: p.d0, L: R.poltrona.L, A: R.poltrona.A, P: R.poltrona.P, rot: p.lado === 'frente' ? 180 : p.lado === 'esq' ? 90 : 270 }))
  if (c.aparador) {
    const a = c.aparador, n = Math.max(2, Math.round(c.w / 700))
    if (c.extras.some((x) => x.tipo === 'balcao' && x.sobreAparador)) {
      // r9: aparador na altura de balcão (1.000), tampo avançando 250 para o lado das banquetas
      els.push({ ...CAIXA, id: 'apd', tipo: 'caixa', x: a.s0, y: 0, z: a.d0, L: c.w, A: 960, P: R.aparador.P, R: 60, N: 1, n, puxModelo: A_.puxPorta, cor: A_.caixa })
      els.push({ ...PAINEL, id: 'apt', orient: 'horizontal', x: a.s0, y: 960, z: a.d0, L: c.w, A: 40, P: R.aparador.P + 250, e: 40, cor: 'madeira' })
    } else if (a.pufes) {
      // r7: vão aberto embaixo com os pufes guardados (puxa e senta); gavetas em cima
      const hb = 440
      els.push({ ...CAIXA, id: 'apd', tipo: 'caixa', x: a.s0, y: 0, z: a.d0, L: c.w, A: hb, P: R.aparador.P, R: 0, N: 0, n: 0, puxModelo: A_.puxPorta, cor: A_.nicho })
      els.push({ ...CAIXA, ...GAV, id: 'apg', tipo: 'gaveteiro', x: a.s0, y: hb, z: a.d0, L: c.w, A: R.aparador.A - hb, P: R.aparador.P, R: 0, G: 1, puxModelo: A_.pux, cor: A_.caixa })
      const wp = 420, vao = (c.w - a.pufes * wp) / (a.pufes + 1)
      for (let k = 0; k < a.pufes; k++) els.push({ ...PAINEL, id: `app${k}`, orient: 'horizontal', x: a.s0 + vao + k * (wp + vao), y: E, z: a.d0 + 20, L: wp, A: 380, P: R.aparador.P - 40, e: 380, cor: 'tecido' })
    } else if (RODADA >= 11 && A_.bancadaTipo === 'pes') {
      // r11 mid-century: aparador atrás do sofá sobre pés palito
      els.push({ ...CAIXA, id: 'apd', tipo: 'caixa', x: a.s0, y: 200, z: a.d0, L: c.w, A: R.aparador.A - 200, P: R.aparador.P, R: 0, N: 1, n, puxModelo: A_.puxPorta, cor: A_.caixa }, pesPalito('apdp', a.s0, a.d0, c.w, R.aparador.P, 200))
    } else els.push({ ...CAIXA, id: 'apd', tipo: 'caixa', x: a.s0, y: 0, z: a.d0, L: c.w, A: R.aparador.A, P: R.aparador.P, R: 60, N: 1, n, puxModelo: A_.puxPorta, cor: RODADA >= 11 && A_.bancadaTipo === 'tabua' ? 'madeira' : A_.caixa })
  }
  return { mv: SEM_TV ? mv('Conversa', c.T.letra, 0, c.T.comprimento, PE, so.dB, 'Sentar e conversar') : mv('Conversa e TV', c.T.letra, 0, c.T.comprimento, PE, so.dB, 'Sentar, ver TV e conversar'), els }
}

/** r11: estante própria do estilo numa parede livre (orgânico baixa e curva, mid-century aberta em trilhos, rústico de prateleiras). */
function estanteDoEstilo(x) {
  const L = x.L, P = x.P, A = x.topo, t = A_.estanteTipo, els = []
  if (t === 'curva' && RODADA >= 12) {
    // r12 (Pedro): só nichos arredondados empilhados, sem armário embaixo; fileiras desencontradas como tijolos
    const nr = Math.max(2, Math.round(A / 360)), h = A / nr, n = Math.max(2, Math.round(L / 650))
    for (let k = 0; k < nr; k++) {
      const nk = k % 2 ? n + 1 : n, w = L / nk
      for (let i = 0; i < nk; i++) els.push({ ...CAIXA, id: `ecn${k}x${i}`, tipo: 'caixa', x: i * w, y: k * h, z: 0, L: w, A: h, P, R: 0, N: 0, n: 0, raio: Math.min(140, h / 2 - 20), led: k === nr - 1 ? 'prateleiras' : undefined, puxModelo: A_.puxPorta, cor: k % 2 ? A_.nicho : 'madeira' })
    }
  } else if (t === 'curva') {
    // baixa: armário de portas embaixo, fileira de nichos em arco em cima e tampo de cantos arredondados
    const n = Math.max(2, Math.round(L / 650)), w = L / n
    els.push({ ...CAIXA, id: 'ecb', tipo: 'caixa', x: 0, y: 0, z: 0, L, A: 620, P, R: 60, N: 1, n: Math.max(2, n), puxModelo: A_.puxPorta, cor: A_.caixa })
    for (let i = 0; i < n; i++) els.push({ ...CAIXA, id: `eca${i}`, tipo: 'caixa', x: i * w, y: 620, z: 0, L: w, A: A - 620 - 40, P, R: 0, N: 0, n: 0, raio: 140, led: 'prateleiras', puxModelo: A_.puxPorta, cor: A_.nicho })
    els.push({ ...PAINEL, id: 'ect', orient: 'horizontal', x: -10, y: A - 40, z: 0, L: L + 20, A: 40, P: P + 10, e: 40, raio: 0, cor: 'madeira' })
  } else if (t === 'string') {
    // mid-century: credenza baixa sobre pés palito e prateleiras abertas presas em trilhos finos na parede
    const pes = 200, Ac = 560
    els.push({ ...CAIXA, id: 'esc', tipo: 'caixa', x: 0, y: pes, z: 0, L, A: Ac, P, R: 0, N: 1, n: Math.max(2, Math.round(L / 500)), puxModelo: A_.puxPorta, cor: A_.caixa }, pesPalito('esp', 0, 0, L, P, pes))
    els.push({ ...PAINEL, id: 'esct', orient: 'horizontal', x: 0, y: pes + Ac, z: 0, L, A: 25, P, e: 25, cor: 'madeira' })
    const nt = Math.max(2, Math.round(L / 800)) + 1, passo = (L - 30) / (nt - 1)
    if (A - 1100 >= 400) for (let i = 0; i < nt; i++) els.push({ ...PAINEL, id: `est${i}`, orient: 'lateral', x: i * passo, y: pes + Ac + 25, z: 0, L: 20, A: A - pes - Ac - 25, P: 20, e: 20, cor: 'contraste' })
    for (const [k, y] of [1250, 1600, 1950].entries()) if (y < A - 100) { const a = k % 2 ? passo : 0, b = k % 2 ? L : L - passo; els.push({ ...PAINEL, id: `esh${k}`, orient: 'horizontal', x: a, y, z: 20, L: b - a, A: 20, P: 250, e: 20, cor: 'madeira' }) }
  } else {
    // rústico: aparador de madeira maciça com portas e prateleiras grossas com mãos-francesas pretas em cima
    els.push({ ...CAIXA, id: 'erc', tipo: 'caixa', x: 0, y: 0, z: 0, L, A: 760, P, R: 80, N: 1, n: Math.max(2, Math.round(L / 500)), puxModelo: A_.puxPorta, cor: 'madeira' })
    els.push({ ...PAINEL, id: 'ert', orient: 'horizontal', x: -15, y: 760, z: 0, L: L + 30, A: 60, P: P + 15, e: 60, cor: 'madeira' })
    for (const [k, y] of [1250, 1650, 2050].entries()) if (y < A) {
      const a = k === 1 ? L * 0.15 : 0, b = k === 1 ? L : L * 0.85
      els.push({ ...PAINEL, id: `erp${k}`, orient: 'horizontal', x: a, y, z: 0, L: b - a, A: 50, P: 280, e: 50, cor: 'madeira' })
      for (const xm of [a + 120, b - 140]) els.push({ ...PAINEL, id: `erm${k}${Math.round(xm)}`, orient: 'lateral', x: xm, y: y - 180, z: 0, L: 20, A: 180, P: 220, e: 20, cor: 'contraste' })
    }
  }
  return els
}

/** r11: bancada baixa do estilo (japandi banco de ripas, orgânico de cantos curvos, mid-century sobre pés, rústico de tábua). */
function bancadaDoEstilo(x) {
  const R = REGRAS, z0 = x.d0 || 0, H = R.bancada.A, L = x.L, P = x.P, t = A_.bancadaTipo, els = []
  if (t === 'banco' && x.sobra) {
    // japandi, sobra de parede: armário baixo na mesma linguagem do rack (base preta recuada, portas ripadas, tampo inteiro)
    const yb = 100, Ac = H - yb - 30, n = Math.max(2, Math.round(L / 600)), w = L / n
    els.push({ ...PAINEL, id: 'bnb', orient: 'horizontal', x: 60, y: 0, z: z0, L: L - 120, A: yb, P: P - 80, e: yb, cor: 'contraste' })
    for (let i = 0; i < n; i++) els.push({ ...CAIXA, id: `bnc${i}`, tipo: 'caixa', x: i * w, y: yb, z: z0, L: w, A: Ac, P, R: 0, n: 1, N: 0, puxModelo: A_.pux, cor: A_.caixa }, { ...PAINEL, id: `bnr${i}`, orient: 'vertical', x: i * w + 8, y: yb + 8, z: z0 + P + 2, L: w - 16, A: Ac - 16, P: 14, e: 14, ripado: true, ripaL: 20, ripaV: 12, cor: 'madeira' })
    els.push({ ...PAINEL, id: 'bnt', orient: 'horizontal', x: -10, y: yb + Ac, z: z0, L: L + 20, A: 30, P: P + 10, e: 30, cor: 'madeira' })
    return els
  }
  if (t === 'banco') {
    // japandi: banco de ripas de carvalho sobre dois cavaletes de chapa e uma prateleira baixa
    const nr = Math.max(5, Math.round(P / 70)), rw = (P - (nr - 1) * 12) / nr
    for (let i = 0; i < nr; i++) els.push({ ...PAINEL, id: `bnr${i}`, orient: 'horizontal', x: 0, y: H - 35, z: z0 + i * (rw + 12), L, A: 35, P: rw, e: 35, cor: 'madeira' })
    for (const [k, xx] of [L * 0.12, L * 0.88 - 40].entries()) els.push({ ...PAINEL, id: `bnp${k}`, orient: 'lateral', x: xx, y: 0, z: z0 + 30, L: 40, A: H - 35, P: P - 60, e: 40, cor: 'madeira' })
    els.push({ ...PAINEL, id: 'bnb', orient: 'horizontal', x: L * 0.12, y: 120, z: z0 + 30, L: L * 0.76, A: 25, P: P - 60, e: 25, cor: 'madeira' })
    return els
  }
  const pes = t === 'pes' ? 180 : 0, n = Math.max(2, Math.round(L / 700)), w = L / n
  for (let k = 0; k < n; k++) {
    const tipo = ['gav', 'port', 'nicho'][k % 3], cor = t === 'tabua' ? 'madeira' : A_.caixa
    const b = { ...CAIXA, id: `bc${k}`, x: k * w, y: pes, z: z0, L: w, A: H - (t === 'tabua' ? 60 : 30) - pes, P, R: pes ? 0 : 60, puxModelo: A_.pux, cor }
    if (tipo === 'gav') els.push({ ...b, ...GAV, tipo: 'gaveteiro', G: 1 })
    else if (tipo === 'port') els.push({ ...b, tipo: 'caixa', n: 1, N: 0, puxModelo: A_.puxPorta })
    else els.push({ ...b, tipo: 'caixa', n: 0, N: 0, cor: A_.nicho, raio: t === 'curva' ? 120 : 0 })
  }
  if (pes) els.push(pesPalito('bcp', 0, z0, L, P, pes))
  const e = t === 'tabua' ? 60 : 30
  els.push({ ...PAINEL, id: 'bct', orient: 'horizontal', x: t === 'tabua' ? -20 : 0, y: H - e, z: z0, L: L + (t === 'tabua' ? 40 : 0), A: e, P, e, raio: 0, cor: 'madeira' }) // Pedro: armário quadrado leva tampo quadrado (a curva fica só nas portas e nichos)
  return els
}

/** Peças de parede (no sistema da parede de cada uma). */
function pecaMovel(x, i) {
  const R = REGRAS, els = []
  if (x.tipo === 'estante' && ['canto', 'nicho', 'bar'].includes(x.formato)) els.push(...estanteComFormato(x, A_, { CAIXA, PAINEL, GAV, METALON, APARELHO, estanteMovel, estanteMetalonMovel, estanteDoEstilo }))
  else if (x.tipo === 'estante' && RODADA >= 11 && ['curva', 'string', 'prateleiras'].includes(A_.estanteTipo)) els.push(...estanteDoEstilo(x))
  else if (x.tipo === 'bancada' && (x.perna || (['banco', 'janela'].includes(x.formato) && A_.bancadaTipo !== 'banco'))) els.push(...bancadaComAssento(x, A_, { CAIXA, PAINEL, GAV, pesPalito }))
  else if (x.tipo === 'bancada' && RODADA >= 11 && A_.bancadaTipo && !x.alto) els.push(...bancadaDoEstilo(x))
  else if (x.tipo === 'estante') els.push(...(A_.tvParede === 'metalon' ? estanteMetalonMovel(`e${i}`, x.L, x.topo, x.P, { y: 300, A: 380 }, x.bar, 3) : estanteMovel(`e${i}`, x.L, x.topo, x.P, { ...(A_.tvParede === 'builtins' ? { base: 850, coroa: true } : A_.tvParede === 'tabuas' ? { cor: 'madeira' } : {}), bar: x.bar, variacao: 2 })))
  else if (x.tipo === 'bancada') {
    const z0 = x.d0 || 0, n = Math.max(2, Math.round(x.L / 800)), w = x.L / n, H = x.alto ? 750 : R.bancada.A
    // r6: módulos alternados (gavetas, portas, nicho aberto) em vez de gavetas iguais; aparador sobre pés no mid-century
    const pes = x.alto && A_.mesaCentro === 'pes' ? 200 : 0
    for (let k = 0; k < n; k++) {
      const tipo = RODADA >= 6 ? ['gav', x.alto ? 'port' : 'nicho', 'gav', 'port'][k % 4] : 'gav'
      const base = { ...CAIXA, id: `bc${k}`, x: k * w, y: pes, z: z0, L: w, A: H - 40 - pes, P: x.P, R: pes ? 0 : 60, puxModelo: A_.pux, cor: A_.caixa }
      if (tipo === 'gav') els.push({ ...base, ...GAV, tipo: 'gaveteiro', G: x.alto ? 3 : 1 })
      else if (tipo === 'port') els.push({ ...base, tipo: 'caixa', n: w > 600 ? 2 : 1, N: 1, puxModelo: A_.puxPorta })
      else els.push({ ...base, tipo: 'caixa', n: 0, N: 0, cor: A_.nicho })
    }
    if (pes) els.push(pesPalito('bcp', 0, z0, x.L, x.P, pes))
    els.push({ ...PAINEL, id: 'bct', orient: 'horizontal', x: 0, y: H - 40, z: z0, L: x.L, A: 40, P: x.P, e: 40, cor: 'madeira' })
  } else if (x.tipo === 'bar') {
    const B = R.bar
    if (A_.tvParede === 'metalon') {
      els.push({ ...METALON, id: 'bm', x: 0, y: 0, z: 0, L: x.L, A: x.topo, P: x.P, N: 3 }, { ...CAIXA, id: 'bmc', tipo: 'caixa', x: 30, y: 130, z: 30, L: x.L - 60, A: B.A - 160, P: x.P - 28, R: 0, N: 1, n: 2, puxModelo: A_.pux, cor: 'frente' })
    } else {
      els.push({ ...CAIXA, id: 'bc', tipo: 'caixa', x: 0, y: A_.mesaCentro === 'pes' ? 200 : 0, z: 0, L: x.L, A: B.A - (A_.mesaCentro === 'pes' ? 200 : 0), P: x.P, R: A_.mesaCentro === 'pes' ? 0 : 80, N: 1, n: 2, puxModelo: A_.puxPorta, cor: 'destaque' })
      if (A_.mesaCentro === 'pes') els.push(pesPalito('bcp', 0, 0, x.L, x.P, 200))
      for (const [k, y] of [1500, 1850].entries()) els.push({ ...PAINEL, id: `bp${k}`, orient: 'horizontal', x: 0, y, z: 0, L: x.L, A: 30, P: 250, e: 30, cor: 'madeira' })
    }
    els.push({ ...APARELHO, id: 'vin', ap: 'vinhos', x: (x.L - 564) / 2, y: B.A, z: 0, L: 564, A: 414, P: Math.min(400, x.P), cols: 5, rows: 3 })
  } else if (x.tipo === 'balcao') {
    if (x.Pb) {
      els.push({ ...CAIXA, id: 'blc', tipo: 'caixa', x: 0, y: 0, z: x.d0, L: x.L, A: 960, P: x.Pb - 50, R: 60, N: 1, n: Math.max(2, Math.round(x.L / 700)), puxModelo: A_.puxPorta, cor: A_.caixa })
      els.push({ ...PAINEL, id: 'blt', orient: 'horizontal', x: 0, y: 960, z: x.d0, L: x.L, A: 40, P: x.Pb + 200, e: 40, cor: 'madeira' })
    }
    const zb = x.d0 + x.Pb + (x.Pb ? 150 : 250) - 0, passo = x.L / x.banquetas
    for (let k = 0; k < x.banquetas; k++) els.push({ ...APARELHO, id: `bq${k}`, ap: 'banqueta', x: k * passo + (passo - 420) / 2, y: 0, z: zb, L: 420, A: 650, P: 420 })
  } else if (x.tipo === 'pufe') {
    els.push({ ...PAINEL, id: 'pf', orient: 'horizontal', x: 0, y: 0, z: x.d0, L: x.L, A: 420, P: x.P, e: 420, raio: x.L / 2 - 1, cor: 'tecido' })
  } else if (x.tipo === 'leitura' && x.pendente) {
    els.push({ ...APARELHO, id: 'plp', ap: 'pendente', ...(A_.luz === 'cone' ? { cone: true } : { lanterna: true }), x: x.L / 2 - 150, y: 1500, z: x.d0 + x.P / 2 - 150, L: 300, A: PE - 1500, P: 300 })
  } else if (x.tipo === 'leitura' && x.integrada) {
    els.push({ ...APARELHO, id: 'plu', ap: 'luminaria', x: 0, y: 0, z: x.d0, L: 400, A: 1600, P: 400 })
  } else if (x.tipo === 'leitura') {
    const a = x.pol[0] - x.s0, l = x.lum - x.s0
    els.push({ ...APARELHO, id: 'pl', ap: 'poltrona', modelo: RODADA >= 11 ? A_.sofaModelo || '' : '', x: a, y: 0, z: x.d0, L: R.poltrona.L, A: R.poltrona.A, P: R.poltrona.P })
    if (A_.luz === 'lanterna' || A_.luz === 'cone') els.push({ ...APARELHO, id: 'plp', ap: 'pendente', ...(A_.luz === 'cone' ? { cone: true } : { lanterna: true }), x: a + 250, y: 1500, z: x.d0 + 250, L: 300, A: PE - 1500, P: 300 }, { ...APARELHO, id: 'plm', ap: 'mesalateral', x: l, y: 0, z: 0, L: 400, A: 500, P: 400 })
    else els.push({ ...APARELHO, id: 'plu', ap: 'luminaria', x: l, y: 0, z: 0, L: 400, A: 1600, P: 400 })
  }
  const nomes = { estante: { nicho: 'Estante com nicho de leitura', canto: 'Estante em L no canto', bar: 'Estante com bar' }[x.formato] || 'Estante', bancada: x.janela ? 'Banco sob a janela' : x.alto ? 'Aparador' : x.perna ? 'Banco em L no canto' : x.formato === 'banco' ? 'Banco com gavetas' : 'Bancada baixa', pufe: 'Pufe', balcao: 'Balcão com banquetas', bar: 'Bar', leitura: 'Canto de leitura' }
  return { mv: mv(nomes[x.tipo], x.parede, x.s0, x.L, x.topo, x.P, nomes[x.tipo]), els: els.flatMap((el) => { const r = ateAParede(el, x); return x.tipo === 'bancada' ? emChapas(r) : [r] }) }
}

/** Tampo com beiral não passa da parede: no canto ele termina rente. */
function ateAParede(el, x) {
  if (el.orient !== 'horizontal') return el
  const a = Math.max(el.x, Math.min(0, -x.s0)), b = Math.min(el.x + el.L, Math.max(x.L, x.p.comprimento - x.s0))
  return { ...el, x: a, L: b - a }
}

/** Cortina na parede da janela, do teto ao chão, um pouco mais larga que a janela. */
function cortina(L, c, aberta = false) {
  const y = c.extras.some((x) => x.janela) ? REGRAS.bancada.A + 20 : 0
  const j = L.pl.aberturas.find((o) => o.tipo === 'janela')
  if (!j) return null
  const p = L.ps[j.parede]
  let s0 = Math.max(0, j.x - 150), s1 = Math.min(p.comprimento, j.x + j.largura + 150)
  // o puxador do armário da parede vizinha não encosta na cortina: ela termina antes dele
  for (const r of [...c.tv.pe, ...c.extras.filter((x) => ARMARIO.has(x.tipo) && !x.janela).flatMap((x) => x.pe)]) {
    const q = [p.local([r.x0, r.z0]), p.local([r.x1, r.z1])], a = Math.min(q[0][0], q[1][0]), b = Math.max(q[0][0], q[1][0]), folga = REGRAS.cortina.folgaPuxador
    if (Math.min(q[0][1], q[1][1]) >= REGRAS.cortina.P) continue
    if (b <= s0 && s0 - b < folga) s0 = b + folga
    if (a >= s1 && a - s1 < folga) s1 = a - folga
  }
  const W = s1 - s0, A = L.pe - 20 - y
  // r13 estar: com a janela atrás do sofá a cortina aparece aberta (recolhida nas pontas), para a vista e a câmera passarem
  if (aberta) { const m = Math.min(380, W / 4); return { mv: mv('Cortina (aberta)', p.letra, s0, W, L.pe - 20, 100, 'Cortina'), els: [{ ...APARELHO, id: 'cor', ap: 'cortina', x: 0, y, z: 0, L: m, A, P: 100 }, { ...APARELHO, id: 'cor2', ap: 'cortina', x: W - m, y, z: 0, L: m, A, P: 100 }] } }
  return { mv: mv('Cortina', p.letra, s0, W, L.pe - 20, 100, 'Cortina'), els: [{ ...APARELHO, id: 'cor', ap: 'cortina', x: 0, y, z: 0, L: W, A, P: 100 }] }
}

/** Pontos elétricos que a sala pede: TV (atrás da tela), luminária/abajur, bar. */
function pontosDaSala(c, L) {
  const novos = [], atendidos = []
  const pede = (para, p, s, altura) => {
    const ja = L.pontos.find((o) => o.letra === p.letra && Math.abs(o.x - s) <= REGRAS.tv.eixoTomada)
    if (ja) atendidos.push(`${para}: usa a tomada que já existe`)
    else novos.push({ tipo: 'tomada', para, parede: p.letra, x: Math.round(s), altura, xz: p.mundo(s, 0) })
  }
  if (!c.semTv) pede('TV e rack (atrás da tela)', c.T, c.s, REGRAS.tv.centro)
  else if (!c.tv.semFoco) pede('luz de destaque do quadro', c.T, c.s, PE - 300)
  for (const x of c.extras) {
    if (x.tipo === 'leitura') pede('luz de leitura', x.p, x.integrada ? x.s0 + 200 : x.lum + 200, 300)
    if (x.tipo === 'bar') pede('bar (adega e LED)', x.p, (x.s0 + x.s1) / 2, 1100)
  }
  if (A_.luz === 'abajur') for (const l of c.laterais) pede('abajur', c.T, (l.s0 + l.s1) / 2, 300)
  return { novos, atendidos, existentes: L.pontos.map((o) => ({ tipo: o.tipo, parede: o.letra, x: o.x, altura: o.altura, xz: o.xz })) }
}

/** Ocupação vista de cima para a planta da página. */
function ocupacao(c) {
  const out = [{ tipo: 'tv', zona: 'tv', pe: c.tv.pe, usos: c.tv.usos }, { tipo: 'sofa', zona: 'sentar', pe: c.sofa.pe, usos: [] }]
  if (!c.mesa.ausente) out.push({ tipo: 'mesa', zona: 'apoio', pe: c.mesa.pe, usos: [] })
  for (const l of c.laterais) out.push({ tipo: 'lateral', zona: 'apoio', pe: l.pe, usos: [] })
  for (const p of c.poltronas) out.push({ tipo: 'poltrona', zona: 'sentar', pe: p.pe, usos: [] })
  if (c.aparador) out.push({ tipo: 'aparador', zona: 'guardar', pe: c.aparador.pe, usos: c.aparador.usos })
  for (const x of c.extras) out.push({ tipo: x.tipo, zona: ['estante', 'bancada', 'rackLado'].includes(x.tipo) ? 'guardar' : 'extra', pe: x.pe, usos: x.usos })
  return out
}

/** Combinação → arranjo e elementos no formato do montador. */
export function montar(c, L, estilo, rodada = Infinity) {
  A_ = { ...acabamentoSala(estilo, rodada), estilo }; RODADA = rodada; SEM_TV = !!c.semTv; PE = L.pe
  formatarTvDaSala(c, L, A_)
  formatarBancada(c, L, A_)
  formatarEstanteDaSala(c, L, A_)
  const partes = [paredeTv(c, L), grupoSentar(c, L)]
  // estante na parede da TV/foco: só os estilos de paredão a desenham junto com o painel; nos outros ela é peça própria
  // (com a vista da janela como foco não há painel, e a estante dessa parede é peça própria)
  const noPainel = !c.tv.semFoco && ['paredao', 'metalon', 'builtins', 'tabuas'].includes(A_.tvParede)
  c.extras.forEach((x, i) => { if (x.tipo !== 'rackLado' && !(x.tipo === 'estante' && x.p === c.T && noPainel)) partes.push(pecaMovel(x, i)) })
  const ct = cortina(L, c, !!(c.semTv && c.T.oposta?.janela))
  if (ct) partes.push(ct)
  if (A_.mol) for (const p of partes) for (const e of p.els) if (e.tipo === 'caixa' || e.tipo === 'gaveteiro') Object.assign(e, { frente: 'shaker', molModelo: A_.mol })
  c.eletrica = pontosDaSala(c, L)
  // câmera atrás do sofá, em diagonal, olhando para a TV
  const [tx, tz] = c.T.mundo(c.s, 0), [cx, cz] = centroDoComodo(L.caixa)
  const bruto = ((Math.atan2(cx - tx, cz - tz) * 180) / Math.PI + 360) % 360
  // r5: móvel alto na parede de trás do sofá tapa a sala: a câmera sobe
  const altoAtras = c.extras.some((x) => x.p === c.T.oposta && x.topo > 1500)
  // sala de estar com a janela atrás do sofá: a cortina fica aberta (acima), a câmera segue atrás do sofá
  const giro = 0
  const camera = { yaw: Math.round((bruto + 30 + giro) % 360), pitch: altoAtras ? 40 : 30 }
  const circ = circulacao(c, L, true)
  void corDe
  return liberarFrentes({
    camera,
    cores: { id: estilo, ...A_.cores, ...(A_.testeiraCor ? { contraste: A_.testeiraCor } : {}), ...(A_.tecidos ? { tecidos: A_.tecidos } : {}) },
    arranjo: { resumo: 'Motor sem IA (sala)', moveis: partes.map((x) => x.mv) },
    moveis: partes.map((x) => x.els),
    ocupacao: ocupacao(c),
    caminho: circ.faixas,
    faixasLivres: c.faixasLivres || [],
    livre: circ.livres,
  }, L.pl)
}


// ---------- 8. falhas (r6): o que um projetista apontaria; as rodadas seguem até a lista zerar ----------
const ARMARIO = new Set(['estante', 'bancada', 'bar', 'rackLado'])
/** r8: faixas ao longo da parede p com o tipo: 'arm' (marcenaria), 'solto' (sofá, poltrona, pufe, mesa) ou 'cortina'. */
function faixasNaParede(c, p, L) {
  const rs = [...c.corpo.map((r) => ['solto', r]), ...c.tv.pe.map((r) => ['arm', r]), ...c.extras.flatMap((x) => x.pe.map((r) => [ARMARIO.has(x.tipo) ? 'arm' : 'solto', r])), ...L.zonas.proibido.filter((z) => z.nome === 'cortina').map((r) => ['cortina', r])], out = []
  for (const [k, r] of rs) {
    const q = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].map((pt) => p.local(pt))
    const d0 = Math.min(...q.map((v) => v[1])), s0 = Math.max(0, Math.min(...q.map((v) => v[0]))), s1 = Math.min(p.comprimento, Math.max(...q.map((v) => v[0])))
    if (d0 < 160 && s1 - s0 > 1) out.push([s0, s1, k])
  }
  out.sort((a, b) => a[0] - b[0])
  // cada faixa guarda o tipo da ponta de cada lado: [s0, s1, tipo do início, tipo do fim]
  const u = []
  for (const [a, b, k] of out) {
    const ult = u[u.length - 1]
    if (ult && a <= ult[1] + 1) { if (b > ult[1]) { ult[1] = b; ult[3] = k } } else u.push([a, b, k, k])
  }
  return u
}

/** r8: vãos mortos da parede p. Marcenaria nunca deixa vão (com a parede, outra marcenaria ou uma peça solta acima de 60 mm
 * de folga de montagem); a cortina corre até a peça vizinha; entre peças soltas o espaço é livre; portas e janelas não contam. */
export function vaosMortos(c, L, p) {
  const f = faixasNaParede(c, p, L), out = []
  const ab = L.pl.aberturas.filter((o) => L.ps[o.parede] === p).map((o) => [o.x - (o.tipo === 'porta' ? 200 : 150), o.x + o.largura + (o.tipo === 'porta' ? 200 : 150)])
  const pts = [[0, 0, 'parede', 'parede'], ...f, [p.comprimento, p.comprimento, 'parede', 'parede']]
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i][1], b = pts[i + 1][0], g = b - a, ks = [pts[i][3], pts[i + 1][2]]
    if (g <= 1 || g >= REGRAS.vaoMorto || ab.some(([x, y]) => x < b && y > a) || ks.includes('cortina')) continue
    if (ks[0] === 'solto' && ks[1] === 'solto') continue
    if (ks.includes('solto') && ks.includes('arm') && g <= 60) continue
    if (ks.includes('solto') && ks.includes('parede') && g <= 150) continue
    out.push(Math.round(g))
  }
  return out
}

/** Lista de falhas do arranjo montado (texto curto, para a página). */
export function falhas(c, L, m, estilo, forcado = false) {
  // r8: com a planta pequena demais para o pedido (o motor precisou ceder), o que foi cedido é limite da planta, não falha
  const todas = falhasTodas(c, L, m, estilo)
  // r13 estar: sala de menos de 14 m² sem a poltrona solta do canto comporta 5 lugares com conforto; o 6º é limite da planta
  if (c.semTv && areaDoComodo(L.caixa) < 14) forcado = true
  if (!forcado) return { falhas: todas, limites: [] }
  const ehLimite = (t) => t.startsWith('cedeu:') || t.startsWith('sem lugares frente a frente') || / lugares \(pedido/.test(t) || t.startsWith('TV a ')
  return { falhas: todas.filter((t) => !ehLimite(t)), limites: todas.filter(ehLimite) }
}
function falhasTodas(c, L, m, estilo) {
  const R = REGRAS, out = [], [b0, b1] = R.tv.distBoa
  const acab = acabamentoSala(estilo, RODADA)
  // F1 distância fora da faixa boa
  if (c.semTv && !c.poltronas.length) out.push('sem lugares frente a frente para conversar')
  if (!c.semTv && (c.D < b0 || c.D > b1)) out.push(`TV a ${(c.D / 1000).toFixed(1).replace('.', ',')} m (bom: 2,3 a 3,0 m)`)
  // F2 cessões e peças do estilo que não couberam
  for (const x of [...c.cede, ...(c.falta || [])]) out.push(`cedeu: ${x}`)
  if (c.lugares < 6) out.push(`${c.lugares} lugares (pedido: 6)`)
  // F3 vãos mortos entre peças de parede ou até o canto (sem porta ou janela no meio)
  for (const p of L.ps) for (const g of vaosMortos(c, L, p)) out.push(`vão morto de ${g} mm na parede ${p.letra}`)
  // F4 parede com trecho livre de 1,2 m ou mais sem uso (cabe uma peça útil sem fechar passagem)
  // r12: no japandi parede vazia é do estilo (Pedro tirou a peça de sobra)
  if (acab.sobra !== 'nenhuma') for (const p of L.ps.filter((q) => q !== c.T)) {
    const b = pecaNaParede(L, c, 'bancada', { Lmin: 1200, Lmax: 1200, P: R.bancada.P, topo: R.bancada.A, frente: R.abertura.bancada, paredes: [p] })
    if (!b) continue
    c.extras.push(b); const ok = circulacao(c, L).ok; c.extras.pop()
    if (ok) out.push(`parede ${p.letra} com trecho livre sem uso`)
  }
  // F5 sobra atrás do sofá solto
  const sob = RODADA >= 10 && salaGrande(c, L) ? 0 : sobraAtras(c)
  if (sob > R.vaoMorto) out.push(`sobra de ${(sob / 1000).toFixed(1).replace('.', ',')} m atrás do sofá`)
  // F6 sala pesada: mais de um móvel alto fora da parede da TV
  const altos = c.extras.filter((x) => x.p !== c.T && x.topo > 1500 && x.tipo !== 'leitura')
  if (altos.length > 1) out.push(`${altos.length} móveis altos fora da parede da TV (pesado)`)
  // F7 vãos iguais: estante com todas as colunas iguais, ou duas estantes idênticas
  const assin = []
  m.moveis.forEach((els, i) => {
    const cx = els.filter((e) => e.tipo === 'caixa' || e.tipo === 'gaveteiro'), met = els.filter((e) => e.tipo === 'metalon')
    const nome = m.arranjo.moveis[i]?.nome || ''
    if (!/estante|paredão/i.test(nome) && !met.length) return
    const col = {}
    for (const e of cx) (col[Math.round(e.x)] ||= []).push(`${e.tipo}${e.n || 0}${e.G || 0}${e.cfgPortas ? 'v' : ''}${e.raio ? 'a' : ''}${Math.round(e.A / 50)}`)
    const sigs = Object.values(col).map((v) => v.join('.'))
    if (sigs.length >= 2 && new Set(sigs).size === 1) out.push(`${nome}: colunas todas iguais`)
    assin.push([nome, [...sigs, ...met.map((e) => `m${e.N}`)].join('|')])
  })
  for (let i = 0; i < assin.length; i++) for (let j = i + 1; j < assin.length; j++) if (assin[i][1] && assin[i][1] === assin[j][1]) out.push(`${assin[i][0]} e ${assin[j][0]} iguais`)
  // F8 tecido do estilo
  if (!acab.sofa?.couro && !acab.tecidos?.['ap-tecido']) out.push('sofá sem a cor de tecido do estilo')
  // F9 peça genérica (mesa lateral de metal preto em estilo que não é industrial)
  if (m.moveis.flat().some((e) => e.ap === 'mesalateral') && acab.mesaCentro !== 'metalon' && acab.luz !== 'lanterna' && acab.luz !== 'cone') out.push('mesa lateral genérica')
  return [...new Set(out)]
}
