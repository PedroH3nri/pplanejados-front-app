// Motor de definição do home office (sem IA, das rodadas aprovadas): lê a planta (porta, janela, cortina), escolhe a parede e o
// tamanho da mesa (sempre perpendicular à janela, com os 900 da cadeira livres), fecha a parede da mesa com altos até
// o teto (coluna de arquivo e impressora, armários, a peça do estilo sobre a mesa), põe a estante de fundo atrás de
// quem senta quando ainda passa uma pessoa, contorna os altos com testeira, testa a circulação e aponta as falhas.
import { paredesDoComodo } from '../../gerador/espaco.js'
import { normalizar } from '../../planta.js'
import { areaDoComodo, caixaDoComodo, celulaDaPorta, centroDoComodo, larguraDe, noComodo, pessoaNoComodo, opostaDe, trechosLivres } from '../comum/comodo.js'
import { REGRAS } from './regras.js'
import { acabamentoHome } from './estilos.js'

const E = 18
const PAINEL = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
const APARELHO = { tipo: 'aparelho', escuro: false, rot: 0 }
const GAV = { trilho: 'telescopico', n: 0 }
const METALON = { tipo: 'metalon', e: 18, tubo: 30, matPrat: 'mdf', fundoMet: false, portasMet: 0, rot: 0 }
const barra = (id, orient, x, y, z, L, tubo = 30) => ({ id, tipo: 'barra', orient, x, y, z, L, tubo, rot: 0 })

// ---------- geometria vista de cima ----------
const ret = (p, s0, s1, d0, d1, nome) => {
  const pts = [p.mundo(s0, d0), p.mundo(s1, d0), p.mundo(s0, d1), p.mundo(s1, d1)]
  return { nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) }
}
const cruza = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.z0 < b.z1 - 1 && b.z0 < a.z1 - 1
const dentro = noComodo
const mv = (nome, parede, inicio, largura, altura, prof, intencao) => ({ nome, parede, inicio_mm: Math.round(inicio), largura_mm: Math.round(largura), altura_mm: Math.round(altura), profundidade_mm: Math.round(prof), altura_do_chao_mm: 0, intencao, porque: 'Motor sem IA (home office).', atende: [], papel: 'apoio' })
const dirDe = (p) => { const a = p.mundo(0, 0), b = p.mundo(1, 0); return [b[0] - a[0], b[1] - a[1]] }
const perp = (p, q) => Math.abs(dirDe(p)[0] * dirDe(q)[0] + dirDe(p)[1] * dirDe(q)[1]) < 0.1
const oposta = (L, p) => opostaDe(L.ps, p)
const largura = (L, p) => larguraDe(L.ps, p, L.caixa)

let A_ = acabamentoHome('claro'), RODADA = Infinity

/** A folha da porta varre um quarto de círculo: o retângulo entra nele? */
function noGiro(r, q) {
  if (!cruza(r, q.r)) return false
  const c = q.circulo, px = Math.max(r.x0, Math.min(c.x, r.x1)), pz = Math.max(r.z0, Math.min(c.z, r.z1))
  return Math.hypot(px - c.x, pz - c.z) < c.raio - 1
}

/** 1. Leitura da planta: paredes, porta (giro e batente), janela e cortina. */
export function lerHome(planta) {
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
  for (const j of janelas) zonas.push({ tipo: 'cortina', r: ret(j.p, j.s0 - R.cortina.sobra, j.s1 + R.cortina.sobra, 0, R.cortina.P, 'cortina da janela') })
  return { pl, ps, caixa, area, pe: pl.pe_direito, zonas, portas, janelas, pessoas: planta.pessoas || 1 }
}

/** O pé da peça (vista de cima) respeita o cômodo e as zonas? Devolve o motivo quando não. */
function falhaNoPiso(L, r, ignora = []) {
  if (!dentro(L.caixa, r)) return 'fora do cômodo'
  for (const q of L.zonas) {
    if (ignora.includes(q.tipo)) continue
    if (q.tipo === 'giro' ? noGiro(r, q) : cruza(r, q.r)) return q.r.nome
  }
  return null
}
const janelaNa = (L, p, s0, s1, y1) => L.janelas.find((j) => j.p === p && s0 < j.s1 + REGRAS.cortina.sobra && s1 > j.s0 - REGRAS.cortina.sobra && y1 > j.peitoril)
const yTopo = (L) => L.pe - REGRAS.testeira.A
/** Um alto (do chão ao teto, fundo P) cabe neste trecho da parede, com a frente de abrir (550) fora do giro da porta? */
function altoLivre(L, p, s0, s1, P) {
  if (falhaNoPiso(L, ret(p, s0, s1, 0, P, 'x')) || janelaNa(L, p, s0, s1, L.pe)) return false
  return !L.zonas.some((q) => q.tipo === 'giro' && noGiro(ret(p, s0, s1, P, P + REGRAS.frente, 'x'), q))
}
/** Trecho livre para altos dos dois lados de [s0, s1] na parede p. */
function trechoAltos(L, p, s0, s1, P) {
  const st = REGRAS.passo
  let a = s0, b = s1
  while (a - st >= 0 && altoLivre(L, p, a - st, a, P)) a -= st
  if (a > 0 && a < st && altoLivre(L, p, 0, a, P)) a = 0
  while (b + st <= p.comprimento && altoLivre(L, p, b, b + st, P)) b += st
  if (b < p.comprimento && p.comprimento - b < st && altoLivre(L, p, b, p.comprimento, P)) b = p.comprimento
  return [a, b]
}

/** O vão cabe algum alto (raso)? Se nem um raso cabe (porta, cortina), o vão tem motivo. */
const altoLivreQualquer = (L, p, a, b) => !altoLivre(L, p, a, b, REGRAS.sobre.P)

// ---------- 2. a mesa ----------
/** Candidatas de mesa: parede perpendicular a toda janela, tampo e cadeira (900) fora de qualquer zona. */
export function mesas(L, cede = false) {
  const R = REGRAS.mesa, out = [], st = REGRAS.passo
  const Ls = cede ? R.cede : L.pessoas > 1 ? R.duas : R.uma
  for (const p of L.ps) {
    if (L.janelas.some((j) => j.p === p || !perp(p, j.p))) continue
    for (const P of R.P) for (const w of Ls) {
      const pos = new Set()
      for (let s = 0; s + w <= p.comprimento; s += st) pos.add(s)
      if (p.comprimento >= w) pos.add(p.comprimento - w)
      for (const s0 of pos) {
        const s1 = s0 + w, F = ret(p, s0, s1, 0, P, 'mesa'), Z = ret(p, s0, s1, P, P + REGRAS.cadeira, 'cadeira (900)')
        if (falhaNoPiso(L, F) || falhaNoPiso(L, Z, ['cortina'])) continue
        out.push({ p, s0, s1, w, P, F, Z, nota: notaMesa(L, p, s0, s1, w, P) })
      }
    }
  }
  return out.sort((a, b) => b.nota - a.nota)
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
  const R = REGRAS, Pc = R.coluna.P
  let n = Math.min(w, L.pessoas * 1800) / 100 + (P === 700 ? 3 : 0)
  n += ladoDaLuz(L, p, (s0 + s1) / 2) > 0 ? 4 : -1
  // canto da janela: a ponta da mesa encosta na parede da janela (luz no tampo, nada de sobra)
  const naJanela = (s) => L.janelas.some((j) => { const [x, z] = p.mundo(s, 0); return Math.abs(j.p.local([x, z])[1]) < 1 })
  const [a, b] = trechoAltos(L, p, s0, s1, Pc)
  for (const W of [s0 - a, b - s1]) n += W < 1 ? 0 : W < 250 ? -3 : W < 450 ? -4 : 2
  if (A_.tip === 'embutida') n += s0 - a >= 450 && b - s1 >= 450 ? 8 : -6
  else n += (s0 < 1 && naJanela(0)) || (s1 > p.comprimento - 1 && naJanela(p.comprimento)) ? 3 : 0
  // estante de fundo cabe atrás de quem senta (ainda passa uma pessoa)
  if (largura(L, p) - P - R.cadeira - R.pessoa >= R.estante.Pmin) n += 5
  // longe da porta
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, 0), [mx, mz] = p.mundo((s0 + s1) / 2, P)
  n += Math.hypot(mx - px, mz - pz) / 500
  return n
}

// ---------- 3. a parede da mesa ----------
/** Divide um trecho em colunas de 400 a 900 (no máximo 2 portas por coluna); menos de 250 vira painel de fechamento. */
function colunas(s0, s1) {
  const w = s1 - s0, R = REGRAS.coluna
  if (w < 1) return []
  if (w < R.min) return [{ s0, s1, t: 'painel' }]
  const n = Math.ceil(w / R.max)
  return Array.from({ length: n }, (_, k) => ({ s0: s0 + (k * w) / n, s1: s0 + ((k + 1) * w) / n, t: 'coluna' }))
}

/** Altos da parede da mesa: colunas dos lados (a do lado da mesa é a de apoio, com arquivo e impressora) e a peça sobre a mesa. */
function paredeDaMesa(L, m) {
  const R = REGRAS, p = m.p, Pc = R.coluna.P
  let [a, b] = trechoAltos(L, p, m.s0, m.s1, Pc)
  // sobra de menos de 250 até a parede: o tampo vai até a parede (nunca vão entre a mesa e a parede)
  const cabe = (s0, s1) => !falhaNoPiso(L, ret(p, s0, s1, 0, m.P, 'x')) && !falhaNoPiso(L, ret(p, s0, s1, m.P, m.P + R.cadeira, 'x'), ['cortina'])
  if (m.s0 - a > 0 && m.s0 - a < R.coluna.min && a < 1 && cabe(a, m.s1)) { m.s0 = a; m.w = m.s1 - m.s0 }
  if (b - m.s1 > 0 && b - m.s1 < R.coluna.min && b > p.comprimento - 1 && cabe(m.s0, b)) { m.s1 = b; m.w = m.s1 - m.s0 }
  m.F = ret(p, m.s0, m.s1, 0, m.P, 'mesa'); m.Z = ret(p, m.s0, m.s1, m.P, m.P + R.cadeira, 'cadeira (900)')
  // a coluna de 450 bate na porta ou na cortina antes da parede: o resto vira coluna rasa de 300 (nunca vão até a parede)
  const [a2, b2] = trechoAltos(L, p, a, b, R.sobre.P)
  const ini = colunas(a, m.s0), fim = colunas(m.s1, b)
  const rasa = (x0, x1) => colunas(x0, x1).map((c) => ({ ...c, P: R.sobre.P, rasa: true }))
  const cols = [...rasa(a2, a), ...ini.map((c) => ({ ...c, lado: 'ini' })), ...fim.map((c) => ({ ...c, lado: 'fim' })), ...rasa(b, b2)].map((c) => ({ ...c, p, tipo: c.t, P: c.P || Pc, y0: 0, y1: yTopo(L) }))
  // coluna de apoio: a mais larga encostada na mesa (≥ 500 leva arquivo e impressora)
  const encostadas = cols.filter((c) => c.t === 'coluna' && (Math.abs(c.s1 - m.s0) < 1 || Math.abs(c.s0 - m.s1) < 1)).sort((u, v) => (v.s1 - v.s0) - (u.s1 - u.s0))
  if (encostadas[0]) encostadas[0].apoio = true
  // as outras colunas: cada estilo tem o seu desenho; na embutida, a do lado da janela é estante aberta
  for (const c of cols) if (c.t === 'coluna' && !c.apoio) c.desenho = A_.cols
  const sobre = { p, s0: m.s0, s1: m.s1, P: R.sobre.P, y0: R.sobre.y0, y1: yTopo(L), tipo: 'sobre', desenho: A_.sobre }
  return { cols, sobre, a, b }
}

// ---------- 4. estante de fundo ----------
/** Estante atrás de quem senta (o cenário da câmera), se depois da cadeira ainda passa uma pessoa. */
function estanteFundo(L, m, recusas) {
  const R = REGRAS, q = oposta(L, m.p), folga = largura(L, m.p) - m.P - R.cadeira - R.pessoa
  if (!q) { recusas.estante = 'nenhuma parede de frente para a mesa'; return null }
  const P = folga >= R.estante.P ? R.estante.P : folga >= R.estante.Pmin ? R.estante.Pmin : 0
  if (!P) { recusas.estante = `atrás da cadeira sobram ${Math.max(0, Math.round(folga + R.pessoa))} mm (a passagem precisa de 600 + a estante)`; return null }
  let melhor = null
  for (let s = 0; s < q.comprimento; s += R.passo) {
    if (!altoLivre(L, q, s, Math.min(s + R.passo, q.comprimento), P)) continue
    let [a, b] = trechoAltos(L, q, s, Math.min(s + R.passo, q.comprimento), P)
    if (!melhor || b - a > melhor.b - melhor.a) melhor = { a, b }
    s = b
  }
  if (!melhor || melhor.b - melhor.a < R.estante.min) { recusas.estante = 'nenhum trecho de 800 livre na parede atrás da cadeira'; return null }
  const T = melhor.b - melhor.a, n = Math.ceil(T / R.estante.max), w = T / n
  const mods = Array.from({ length: n }, (_, k) => ({ p: q, s0: melhor.a + k * w, s1: melhor.a + (k + 1) * w, P, y0: 0, y1: yTopo(L), tipo: 'estante', fechado: n >= 3 && (k === 0 || k === n - 1) }))
  return { p: q, s0: melhor.a, s1: melhor.b, P, mods }
}

// ---------- 5. testeiras: uma por trecho contínuo de altos, contornando toda ponta exposta ----------
const levaTesteira = (x) => (x.tipo === 'coluna' || x.tipo === 'painel' || x.tipo === 'estante' || (x.tipo === 'sobre' && ['armario', 'ponte', 'prateleiras', 'tabuas', 'arco'].includes(x.desenho))) && !(x.tipo === 'estante' && A_.fundo === 'metalon')
function testeiras(L, altos) {
  const out = []
  for (const p of L.ps) {
    const xs = altos.filter((x) => x.p === p && levaTesteira(x)).sort((u, v) => u.s0 - v.s0)
    for (const x of xs) {
      const viz = (s) => xs.find((o) => o !== x && (Math.abs(o.s1 - s) < 1 || Math.abs(o.s0 - s) < 1))
      // lateral onde o vizinho é mais raso ou não existe, menos na parede
      const exposta = (s) => s > 1 && s < p.comprimento - 1 && (!viz(s) || viz(s).P < x.P - 1)
      out.push({ p, s0: x.s0, s1: x.s1, P: x.P, ini: exposta(x.s0), fim: exposta(x.s1) })
    }
  }
  // frentes de mesma profundidade e encostadas viram uma tábua só
  const juntas = []
  for (const t of out) { const u = juntas[juntas.length - 1]; if (u && u.p === t.p && Math.abs(u.s1 - t.s0) < 1 && Math.abs(u.P - t.P) < 1 && !u.fim && !t.ini) { u.s1 = t.s1; u.fim = t.fim } else juntas.push({ ...t }) }
  return juntas
}

// ---------- 5b. mesa em L (r3): retorno de 1.200 × 600 na parede vizinha ao canto ----------
/** Quer L? 1 pessoa, cômodo de 12 m² ou mais, a partir da rodada 3. */
const querL = (L) => RODADA >= 3 && L.pessoas === 1 && L.area >= REGRAS.retorno.areaMin
/** Retorno da mesa em L: no canto onde a mesa encosta, na parede vizinha (sob o peitoril, se for a da janela). */
function retorno(L, m) {
  const R = REGRAS, Rr = R.retorno
  const cantos = [m.s0 < 1 ? 0 : null, m.s1 > m.p.comprimento - 1 ? m.p.comprimento : null].filter((x) => x !== null)
  for (const sc of cantos) {
    const [x, z] = m.p.mundo(sc, 0)
    const q = L.ps.find((o) => o !== m.p && Math.abs(o.local([x, z])[1]) < 1)
    if (!q) continue
    const qs = q.local([x, z])[0], noIni = qs < 1
    // o retorno começa na frente da mesa principal, que fica sobre o revestimento quando o estilo tem um
    const fm = m.P + revestimento(), a = noIni ? fm : q.comprimento - fm - Rr.L, b = a + Rr.L
    if (a < 0 || b > q.comprimento) continue
    const j = L.janelas.find((o) => o.p === q && a < o.s1 + R.cortina.sobra && b > o.s0 - R.cortina.sobra)
    // sob a janela só o tampo: o peitoril precisa passar do tampo
    if (j && j.peitoril < R.mesa.topo + 100) continue
    const F = ret(q, a, b, 0, Rr.P, 'retorno'), Z = ret(q, a, b, Rr.P, Rr.P + Rr.giro, 'giro da cadeira no retorno')
    if (falhaNoPiso(L, F, ['cortina']) || falhaNoPiso(L, Z, ['cortina'])) continue
    // a cadeira do braço principal sai do canto (a ponta de 600 do canto fica para as pernas de quem gira)
    const lado = sc < 1 ? 'ini' : 'fim'
    return { p: q, s0: a, s1: b, P: Rr.P, F, Z, j, lado, canto: noIni ? 'ini' : 'fim', fundo: noIni ? b : a }
  }
  return null
}

// ---------- 6. gerar ----------
export function gerar(planta, sol, estilo, rodada = Infinity) {
  A_ = { ...acabamentoHome(estilo, rodada), estilo }; RODADA = rodada
  const L = lerHome(planta), cessoes = [], recusas = {}
  let cands = mesas(L)
  if (!cands.length) { cands = mesas(L, true); if (cands.length) cessoes.push('mesa de 1,00 m (pedido 1,20 × 0,60)') }
  if (!cands.length) return { L, melhores: [], cessoes, recusas: { mesa: 'nenhuma parede perpendicular à janela comporta a mesa e a cadeira' }, total: 0 }
  let m = { ...cands[0] }, ret_ = null
  if (querL(L)) {
    for (const k of cands) { const r = retorno(L, k); if (r) { m = { ...k }; ret_ = r; break } }
    if (!ret_) recusas.L = 'nenhum canto com a mesa encostada comporta o retorno de 1.200 × 600 e o giro da cadeira'
  }
  if (m.P < 700) cessoes.push(`mesa de ${m.P} de fundo (boa: 700)`)
  if (m.w < (L.pessoas > 1 ? 2400 : 1200)) cessoes.push(`mesa de ${m.w}`)
  const pm = paredeDaMesa(L, m)
  if (ret_) {
    // a cadeira sai da ponta do canto: zona da cadeira do principal começa depois do fundo do retorno
    const R = REGRAS
    m.Z = ret_.lado === 'ini' ? ret(m.p, m.s0 + R.retorno.P, m.s1, m.P, m.P + R.cadeira, 'cadeira (900)') : ret(m.p, m.s0, m.s1 - R.retorno.P, m.P, m.P + R.cadeira, 'cadeira (900)')
    m.retorno = ret_
  }
  const est = estanteFundo(L, m, recusas)
  // impressora: no nicho da coluna de apoio (≥ 500), senão na base da estante
  const apoio = pm.cols.find((c) => c.apoio && c.s1 - c.s0 >= REGRAS.coluna.impressora)
  if (apoio) apoio.impressora = true
  else if (est) { const k = est.mods.findIndex((x) => !x.fechado && x.s1 - x.s0 >= REGRAS.coluna.impressora); if (k >= 0) est.mods[k].impressora = true; else recusas.impressora = 'nenhum módulo de 500' }
  else recusas.impressora = 'nenhuma coluna de 500 ao lado da mesa nem estante'
  if (!pm.cols.some((c) => c.apoio) && !est) recusas.arquivo = 'sem coluna nem estante para o arquivo'
  const altos = [...pm.cols, pm.sobre, ...(est ? est.mods : [])]
  const c = { mesa: m, cols: pm.cols, sobre: pm.sobre, estante: est, altos, testeiras: testeiras(L, altos), cessoes, recusas }
  c.lugares = lugares(m)
  c.frentes = frentes(L, c)
  c.nota = notaFinal(L, c)
  return { L, melhores: [c], cessoes, recusas, total: cands.length }
}

/** Lugares de trabalho na mesa: um por pessoa, cada um com o espaço das pernas, o monitor no meio dele e o gaveteiro na ponta. */
function lugares(m) {
  if (m.retorno) {
    // L: um lugar no braço principal, fora da ponta do canto; sem gaveteiro no canto (ele vai para a ponta do retorno)
    const Rr = REGRAS.retorno, s0 = m.retorno.lado === 'ini' ? m.s0 + Rr.P : m.s0, s1 = m.retorno.lado === 'ini' ? m.s1 : m.s1 - Rr.P
    const fim = A_.mesa === 'lateral' ? 40 : 0, p0 = m.retorno.lado === 'ini' ? s0 : s0 + fim, p1 = m.retorno.lado === 'ini' ? s1 - fim : s1
    return [{ s0, s1, gav: null, pernas: { s0: p0, s1: p1, L: Math.round(p1 - p0) }, centro: (p0 + p1) / 2 }]
  }
  const R = REGRAS.mesa, n = Math.max(1, Math.round(m.w / 1200) >= 2 && m.w >= 2400 ? 2 : 1)
  const out = []
  for (let k = 0; k < n; k++) {
    const s0 = m.s0 + (k * m.w) / n, s1 = m.s0 + ((k + 1) * m.w) / n
    const apoioChao = A_.mesa === 'chapa' ? 30 : A_.mesa === 'lateral' ? 40 : 0
    // gaveteiro do lado de fora (ponta da mesa); na mesa de chapa ele vai até o chão
    const ladoGav = n === 2 ? (k === 0 ? 'ini' : 'fim') : 'ini'
    const livreSemGav = s1 - s0 - apoioChao
    const gav = livreSemGav - R.gaveta.L >= R.pernas
    const pernas = livreSemGav - (gav ? R.gaveta.L : 0)
    const g0 = ladoGav === 'ini' ? s0 + (A_.mesa === 'lateral' && k === 0 ? 40 : 0) : s1 - R.gaveta.L - (A_.mesa === 'lateral' && k === n - 1 ? 40 : 0)
    const p0 = gav ? (ladoGav === 'ini' ? g0 + R.gaveta.L : s0 + (apoioChao && k === 0 ? apoioChao : 0)) : s0 + (apoioChao && k === 0 ? apoioChao : 0)
    const p1 = gav ? (ladoGav === 'ini' ? s1 - (apoioChao && k === n - 1 ? apoioChao : 0) : g0) : s1 - (apoioChao && k === n - 1 ? apoioChao : 0)
    out.push({ s0, s1, gav: gav ? { s0: g0, s1: g0 + R.gaveta.L } : null, pernas: { s0: p0, s1: p1, L: Math.round(pernas) }, centro: (p0 + p1) / 2 })
  }
  return out
}

/** Zonas mortas de abertura: portas e gavetas dos altos e da estante (550) e a cadeira (900). */
function frentes(L, c) {
  const R = REGRAS, out = [{ t: 'cadeira', nome: 'cadeira (900)', r: c.mesa.Z }]
  for (const x of c.cols) if (x.t === 'coluna') out.push({ t: 'coluna', nome: 'portas da coluna', r: ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + R.frente, 'portas da coluna (550)') })
  if (c.estante) for (const x of c.estante.mods) out.push({ t: 'estante', nome: 'portas da estante', r: ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + R.frente, 'portas da estante (550)') })
  return out
}

function notaFinal(L, c) {
  const parcelas = { mesa: Math.round(c.mesa.w / 100), fundo: c.mesa.P === 700 ? 3 : 0, luz: ladoDaLuz(L, c.mesa.p, (c.mesa.s0 + c.mesa.s1) / 2) > 0 ? 4 : -2, estante: c.estante ? 8 : -4, impressora: c.recusas.impressora ? -6 : 3, cedeu: -15 * c.cessoes.length }
  return { total: Object.values(parcelas).reduce((a, b) => a + b, 0), parcelas }
}

export const resumo = (c) => ({
  mesa: { parede: c.mesa.p.letra, de: Math.round(c.mesa.s0), L: Math.round(c.mesa.w), P: c.mesa.P, lugares: c.lugares.length, pernas: c.lugares.map((l) => l.pernas.L), gaveteiro: c.lugares.some((l) => l.gav) },
  colunas: c.cols.map((x) => ({ t: x.t, L: Math.round(x.s1 - x.s0), apoio: !!x.apoio, impressora: !!x.impressora })),
  sobre: c.sobre.desenho,
  retorno: c.mesa.retorno ? { parede: c.mesa.retorno.p.letra, de: Math.round(c.mesa.retorno.s0), L: Math.round(c.mesa.retorno.s1 - c.mesa.retorno.s0), janela: !!c.mesa.retorno.j } : null,
  estante: c.estante ? { parede: c.estante.p.letra, L: Math.round(c.estante.s1 - c.estante.s0), P: c.estante.P, modulos: c.estante.mods.map((x) => Math.round(x.s1 - x.s0)) } : null,
  luz: ladoDaLuz({ janelas: [] }, c.mesa.p, 0),
  nota: c.nota,
})

// ---------- 7. montagem no formato do montador ----------
const frente = () => (A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {})
const corPorta = () => (A_.cols === 'destaque' ? 'destaque-frente' : undefined)
const portas = (w) => (w > REGRAS.porMax ? 2 : 1)

/** Testeira: frente recuada 80 e laterais nas pontas expostas, na cor de contraste do estilo. */
function testeiraEls(id, x0, L, y, A, P, pontas) {
  const R = REGRAS.testeira, els = [{ ...PAINEL, id, orient: 'vertical', x: x0, y, z: P - R.recuo - E, L, A, P: E, e: E, cor: 'contraste' }]
  if (pontas.ini) els.push({ ...PAINEL, id: id + 'a', orient: 'lateral', x: x0, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  if (pontas.fim) els.push({ ...PAINEL, id: id + 'b', orient: 'lateral', x: x0 + L - E, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  return els
}

/** Nichos abertos entre y0 e y1: um vão com 1 prateleira, ou dois nichos arredondados empilhados (orgânico), com LED. */
function nichos(id, x, w, y0, y1, P, desenho) {
  const els = []
  if (desenho === 'arco') {
    const h = (y1 - y0) / 2
    for (const k of [0, 1]) els.push({ ...CAIXA, id: `${id}a${k}`, tipo: 'caixa', x, y: y0 + k * h, z: 0, L: w, A: h, P, R: 0, n: 0, N: 0, raio: A_.raioNicho || A_.raio || 200 })
  } else els.push({ ...CAIXA, id: `${id}n`, tipo: 'caixa', x, y: y0, z: 0, L: w, A: y1 - y0, P, R: 0, n: 0, N: 1 })
  els.push({ ...APARELHO, id: `${id}l`, ap: 'ledbarra', x: x + 40, y: y1 - E - 8, z: 20, L: w - 80, A: 6, P: P - 40 })
  return els
}

/** Coluna ao lado da mesa ou módulo de estante, no desenho do estilo (x relativo ao móvel). */
function moduloAlto(id, m, x, L, P) {
  const R = REGRAS, w = m.s1 - m.s0, yT = m.y1, els = [], F = frente(), cor = corPorta()
  const base = (A, extra = {}) => ({ ...CAIXA, ...F, id: `${id}b`, tipo: 'caixa', x, y: 0, z: 0, L: w, A, P, R: 100, n: portas(w), N: 1, puxModelo: A_.puxPorta, cor, ...extra })
  const cima = (y) => ({ ...CAIXA, ...F, id: `${id}c`, tipo: 'caixa', x, y, z: 0, L: w, A: yT - y, P, R: 0, n: portas(w), N: 1, puxModelo: A_.puxPorta, cor })
  if (m.t === 'painel') return [{ ...PAINEL, id: `${id}p`, orient: 'vertical', x, y: 0, z: P - E, L: w, A: yT, P: E, e: E, cor: 'frente' }]
  if (m.apoio) {
    // arquivo (2 gavetas de pasta suspensa) na base, nicho da impressora e portas até o teto
    els.push({ ...CAIXA, ...GAV, ...F, id: `${id}g`, tipo: 'gaveteiro', x, y: 0, z: 0, L: w, A: R.estante.base, P, R: 100, G: 2, puxModelo: A_.pux, cor })
    const yI = R.estante.base, hI = m.impressora ? R.impressora.nichoA : 350
    els.push({ ...CAIXA, id: `${id}i`, tipo: 'caixa', x, y: yI, z: 0, L: w, A: hI, P, R: 0, n: 0, N: 0 })
    if (m.impressora) els.push({ ...APARELHO, id: `${id}im`, ap: 'impressora', escuro: !!A_.escuro, x: x + (w - R.impressora.L) / 2, y: yI + E, z: P - R.impressora.P - 30, L: R.impressora.L, A: R.impressora.A, P: R.impressora.P })
    els.push(cima(yI + hI))
    return els
  }
  const d = m.tipo === 'estante' ? A_.fundo : m.desenho
  // fechado: porta inteira do rodapé ao teto, maleiro por dentro (ponta da estante, ou o desenho de portas)
  if (m.fechado || d === 'portas' || d === 'shaker' && m.tipo === 'coluna' || d === 'destaque' && m.tipo === 'coluna') return [{ ...CAIXA, ...F, id: `${id}f`, tipo: 'caixa', x, y: 0, z: 0, L: w, A: yT, P, R: 100, n: portas(w), N: 4, puxModelo: A_.puxPorta, cor }]
  if (d === 'metalon') {
    // industrial: base de freijó com portas grafite e metalon suspenso no teto em cima
    return [base(R.estante.base), { ...METALON, id: `${id}m`, suspenso: true, x, y: 1100, z: 0, L: w, A: L.pe - 1100, P: P - 30, prats: 4, vaoPrat: 330 }]
  }
  // aberto: base com portas, nichos com LED, portas de 1.800 até o teto (vidro em sequência no claro)
  if (m.impressora) {
    els.push({ ...CAIXA, id: `${id}i`, tipo: 'caixa', x, y: 0, z: 0, L: w, A: R.estante.base, P, R: 100, n: 0, N: 0 })
    els.push({ ...APARELHO, id: `${id}im`, ap: 'impressora', escuro: !!A_.escuro, x: x + (w - R.impressora.L) / 2, y: 100 + E, z: P - R.impressora.P - 20, L: R.impressora.L, A: R.impressora.A, P: R.impressora.P })
  } else els.push(base(R.estante.base))
  // r2: o par de nichos arredondados só na estante; na coluna, que tem lateral à mostra, o arco saltava para fora da linha
  els.push(...nichos(id, x, w, R.estante.base, R.estante.cima, P, d === 'arco' && m.tipo !== 'estante' && RODADA >= 2 ? 'aberto' : d))
  els.push(cima(R.estante.cima))
  return els
}

/** Peça sobre a mesa, no desenho do estilo, do 1.450 ao teto (x relativo à mesa). */
function sobreMesa(L, m, s) {
  const R = REGRAS, w = m.w, yT = yTopo(L), P = R.sobre.P, d = s.desenho, els = [], F = frente()
  const n = Math.ceil(w / REGRAS.coluna.max), seg = (k) => [(k * w) / n, ((k + 1) * w) / n]
  const armario = (y0, cor) => Array.from({ length: n }, (_, k) => ({ ...CAIXA, ...F, id: `sa${k}`, tipo: 'caixa', x: seg(k)[0], y: y0, z: 0, L: seg(k)[1] - seg(k)[0], A: yT - y0, P, R: 0, n: portas(seg(k)[1] - seg(k)[0]), N: 0, puxModelo: A_.puxPorta, cor }))
  const prateleira = (id, y, Pp = 250) => ({ ...PAINEL, id, orient: 'horizontal', x: 0, y, z: 0, L: w, A: 30, P: Pp, e: 30, cor: 'madeira' })
  const led = (id, y, Pp) => ({ ...APARELHO, id, ap: 'ledbarra', x: 60, y: y - 6, z: Pp - 60, L: w - 120, A: 6, P: 30 })
  if (d === 'armario') {
    for (let k = 0; k < n; k++) els.push(...nichos(`sn${k}`, seg(k)[0], seg(k)[1] - seg(k)[0], R.sobre.y0, R.sobre.y0 + R.sobre.nicho, P, 'aberto'))
    const ar = armario(R.sobre.y0 + R.sobre.nicho)
    if (A_.fundo === 'vidro') for (const e of ar) e.cfgPortas = e.n === 2 ? [{ lado: 'esquerda', folha: 'vidro' }, { lado: 'direita', folha: 'vidro' }] : [{ lado: 'esquerda', folha: 'vidro' }]
    els.push(...ar)
  } else if (d === 'ponte' || d === 'tabuas') {
    // entre as duas colunas: uma prateleira (tábua no rústico) e o armário de 1.800 ao teto, sem fundo atrás do monitor
    els.push(prateleira('sp', R.sobre.y0, d === 'tabuas' ? 280 : 250), led('spl', R.sobre.y0, 250))
    if (d === 'tabuas') els[0] = { ...els[0], A: 40, e: 40 }
    els.push(...armario(R.estante.cima))
  } else if (d === 'prateleiras') {
    els.push(prateleira('sp1', R.sobre.y0), prateleira('sp2', R.sobre.y0 + 330), led('spl', R.sobre.y0, 250))
    els.push(...armario(1900, 'destaque-frente'))
  } else if (d === 'metalon') {
    els.push({ ...METALON, id: 'sm', suspenso: true, x: 0, y: R.sobre.y0, z: 0, L: w, A: L.pe - R.sobre.y0, P, prats: 3, vaoPrat: 330 })
  } else if (d === 'ripado') {
    // japandi: painel ripado de carvalho do tampo ao teto e uma prateleira com LED
    els.push({ ...PAINEL, id: 'sr', orient: 'vertical', x: 0, y: R.mesa.topo, z: 0, L: w, A: L.pe - R.mesa.topo, P: 25, e: 25, ripado: true, ripaL: 30, ripaV: 15, cor: 'madeira' })
    els.push({ ...prateleira('sp', R.sobre.y0, 250), z: 15 + PAINEL.ripaP }, { ...led('spl', R.sobre.y0, 290) })
  } else if (d === 'arco') {
    // orgânico: arco na parede atrás da mesa (cor de destaque), nicho arredondado dentro dele e armário até o teto
    const r = Math.min(400, w / 2 - 1)
    els.push({ ...PAINEL, id: 'sx', orient: 'vertical', x: 0, y: R.mesa.topo, z: 0, L: w, A: 1880 - R.mesa.topo, P: 12, e: 12, raio: r, cantos: 'frente', cor: 'destaque' })
    if (RODADA >= 2) {
      // r2: prateleira reta de madeira com LED dentro do arco (o nicho comprido de cantos redondos parecia um tubo deitado)
      els.push({ ...prateleira('sxn', R.sobre.y0, 250), x: 150, L: w - 300, z: 12 }, { ...led('sxl', R.sobre.y0, 262), x: 210, L: w - 420 })
    } else {
      els.push({ ...CAIXA, id: 'sxn', tipo: 'caixa', x: 150, y: R.sobre.y0, z: 12, L: w - 300, A: 300, P: 240, R: 0, n: 0, N: 0, raio: 120 })
      els.push({ ...APARELHO, id: 'sxl', ap: 'ledbarra', x: 220, y: R.sobre.y0 + 300 - E - 8, z: 40, L: w - 440, A: 6, P: 200 })
    }
    els.push(...armario(1900))
  }
  return els
}

/** Mesa no estilo: tampo, apoios, gaveteiro suspenso, monitor, teclado, cadeira, luminária e o que fica sobre o tampo. */
function mesaEls(L, c) {
  const R = REGRAS.mesa, m = c.mesa, P = m.P, TP = ['tabua', 'flutuante', 'lateral'].includes(A_.mesa) ? 40 : R.tampo, H = R.topo - TP, els = [], x = (s) => s - m.s0
  els.push({ ...PAINEL, id: 'tp', orient: 'horizontal', x: 0, y: R.topo - TP, z: 0, L: m.w, A: TP, P, e: TP, cor: 'frente' })
  const quadro = (k, xx) => [barra(`q${k}1`, 'vertical', xx, 0, 0, H), barra(`q${k}2`, 'vertical', xx, 0, P - 30, H), barra(`q${k}3`, 'profundidade', xx, 0, 30, P - 60), barra(`q${k}4`, 'profundidade', xx, H - 30, 30, P - 60)]
  // o gaveteiro fica por dentro do apoio da ponta (quadro de 30 ou lateral de 40), nunca atravessando ele
  const apoio = A_.mesa === 'metalon' ? 30 : A_.mesa === 'lateral' ? 40 : 0
  const gavX = (l) => Math.min(Math.max(x(l.gav.s0), apoio), m.w - apoio - R.gaveta.L)
  const encosta = (s) => c.cols.some((o) => Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1) || s < 1 || s > m.p.comprimento - 1
  // o gaveteiro de chão na ponta livre já apoia o tampo: o pé de chapa só entra quando a ponta está vazia
  const px = !encosta(m.s1) ? m.w - 30 : 0
  const gavNaPonta = c.lugares.some((l) => l.gav && x(l.gav.s0) < px + 30 && x(l.gav.s0) + R.gaveta.L > px)
  const pe = A_.mesa === 'chapa' && !(m.retorno && RODADA === 5) && !gavNaPonta ? [px, px + 30] : null
  // o que já ocupa a faixa sob o tampo: reforço e sarrafo param nisso, nunca atravessam
  const ocupado = [...c.lugares.filter((l) => l.gav).map((l) => [gavX(l), gavX(l) + R.gaveta.L]), ...(apoio ? [[0, apoio], [m.w - apoio, m.w]] : []), ...(pe ? [pe] : [])]
  if (A_.mesa === 'metalon') els.push(...quadro('a', 0), ...quadro('b', m.w - 30))
  if (A_.mesa === 'lateral') els.push({ ...PAINEL, id: 'la', orient: 'lateral', x: 0, y: 0, z: 0, L: 40, A: H, P, e: 40, cor: 'frente' }, { ...PAINEL, id: 'lb', orient: 'lateral', x: m.w - 40, y: 0, z: 0, L: 40, A: H, P, e: 40, cor: 'frente' })
  if (A_.mesa === 'pes') els.push({ id: 'pp', tipo: 'pes', x: 0, y: 0, z: 0, L: m.w, A: H, P, diam: 30, rot: 0 })
  if (m.retorno && RODADA >= 6) {
    // r6: nada no chão sob o L (a cadeira corre livre de um braço ao outro): reforço de aço 30 × 30 embutido sob o tampo,
    // na borda da frente e na emenda com o retorno, preso na parede do canto e na coluna
    const xc = m.retorno.lado === 'ini' ? REGRAS.retorno.P : m.w - REGRAS.retorno.P, y = H - 30
    trechosLivres(0, m.w, ocupado).forEach(([a, b], i) => els.push(barra(i ? `rf1${i}` : 'rf1', 'horizontal', a, y, P - 60, b - a)))
    // a emenda com o retorno vai da parede até o reforço da frente (encosta nele, não cruza)
    els.push(barra('rf2', 'profundidade', xc - 15, y, 0, P - 60))
  } else if (m.retorno && RODADA >= 5) {
    // r5: quina de fora do L escorada até o chão, na divisa entre o canto e o lugar (fora das pernas); segura as duas mesas
    const xc = m.retorno.lado === 'ini' ? REGRAS.retorno.P - 30 : m.w - REGRAS.retorno.P
    if (A_.mesa === 'metalon') els.push(...quadro('c', xc))
    else if (A_.mesa === 'pes') els.push({ id: 'pq', tipo: 'pes', x: xc - 15, y: 0, z: 0, L: 60, A: H, P, diam: 30, rot: 0 })
    else els.push({ ...PAINEL, id: 'pq', orient: 'lateral', x: xc, y: 0, z: 0, L: 30, A: H, P, e: 30, cor: 'frente' })
  }
  if (pe) {
    // claro: pé de chapa na ponta livre; o gaveteiro do lugar vai até o chão
    els.push({ ...PAINEL, id: 'pc', orient: 'lateral', x: pe[0], y: 0, z: 0, L: 30, A: H, P, e: 30, cor: 'frente' })
  }
  for (const [k, l] of c.lugares.entries()) {
    if (l.gav) {
      const chao = A_.mesa === 'chapa'
      els.push({ ...CAIXA, ...GAV, ...frente(), id: `gv${k}`, tipo: 'gaveteiro', x: gavX(l), y: chao ? 0 : H - R.gaveta.A, z: 0, L: R.gaveta.L, A: chao ? H : R.gaveta.A, P: P - 50, R: chao ? 100 : 0, G: chao ? 3 : 2, puxModelo: A_.pux, cor: corPorta() })
    }
    const cx = x(l.centro)
    els.push({ ...APARELHO, id: `mo${k}`, ap: 'monitorhome', x: cx - 310, y: R.topo, z: 60, L: 620, A: 460, P: 200 })
    els.push({ ...APARELHO, id: `tc${k}`, ap: 'teclado', x: cx - 230, y: R.topo, z: P - 230, L: 560, A: 24, P: 140 })
    // apoio de papel à esquerda do teclado, sem cair no teclado do lugar ao lado (senão vai à direita)
    const antes = k ? x(c.lugares[k - 1].centro) + 350 : -Infinity, ax = Math.max(x(l.s0) + 40, cx - 600, antes)
    els.push({ ...APARELHO, id: `ap${k}`, ap: 'apoiomesa', x: ax + 300 > cx - 250 ? Math.min(cx + 350, m.w - 320) : ax, y: R.topo, z: P - 330, L: 300, A: 100, P: 290 })
    els.push({ ...APARELHO, id: `cd${k}`, ap: 'cadeirahome', x: cx - 330, y: 0, z: P - 120, L: 660, A: 1150, P: 660, rot: 180 })
  }
  // luminária de mesa na ponta do lado da janela (luz pela esquerda) ou do lado livre
  const l0 = c.lugares[0], lx = l0.pernas.s1 - m.s0 > m.w - 300 ? m.w - 300 : x(l0.pernas.s1) - 260
  if (c.lugares.length === 1) els.push({ ...APARELHO, id: 'lm', ap: 'luminariamesa', x: Math.max(20, Math.min(m.w - 280, lx)), y: R.topo, z: 50, L: 160, A: 480, P: 380 })
  return els
}

/** Espessura do revestimento atrás da mesa (cimento queimado do industrial), ou 0. */
const revestimento = () => (A_.parede ? 8 : 0)

function montarParedeMesa(L, c) {
  const m = c.mesa, out = []
  // industrial: cimento queimado atrás da mesa
  // a mesa e o que fica sobre ela encostam no revestimento, não na parede crua
  const rv = revestimento(), naFrente = (els) => els.map((e) => ({ ...e, z: (e.z || 0) + rv }))
  if (A_.parede) out.push({ mv: mv('Cimento queimado atrás da mesa', m.p.letra, m.s0, m.w, L.pe, rv, 'Parede do estilo'), els: [{ ...APARELHO, id: 'rv', ap: 'parede', rev: A_.parede, x: 0, y: 0, z: 0, L: m.w, A: L.pe, P: rv }] })
  out.push({ mv: mv(c.lugares.length > 1 ? 'Bancada de trabalho para dois' : 'Mesa de trabalho', m.p.letra, m.s0, m.w, REGRAS.mesa.topo, m.P, 'Trabalhar o dia todo: monitor, teclado, caderno, luz de lado'), els: naFrente(mesaEls(L, c)) })
  const se = sobreMesa(L, m, c.sobre)
  if (se.length) out.push({ mv: mv('Sobre a mesa', m.p.letra, m.s0, m.w, L.pe, REGRAS.sobre.P, 'Guardar no alto, nada abaixo de 1.450'), els: naFrente(se) })
  for (const [k, x] of c.cols.entries()) out.push({ mv: mv(x.apoio ? 'Coluna de arquivo e impressora' : x.t === 'painel' ? 'Painel de fechamento' : 'Coluna até o teto', x.p.letra, x.s0, x.s1 - x.s0, L.pe, x.P, x.apoio ? 'Arquivo de pasta suspensa, impressora e guardar até o teto' : 'Guardar até o teto'), els: moduloAlto(`c${k}`, x, 0, L, x.P) })
  return out
}

/** Retorno da mesa em L: tampo de 1.200 × 600 encostado no lado do braço principal, gaveteiro na ponta de fora, apoio do estilo. */
function montarRetorno(L, c) {
  const r = c.mesa.retorno
  if (!r) return []
  const R = REGRAS.mesa, w = r.s1 - r.s0, P = r.P, TP = ['tabua', 'flutuante', 'lateral'].includes(A_.mesa) ? 40 : R.tampo, H = R.topo - TP, els = []
  // ponta de fora: o lado do retorno longe do canto (x local 0 ou w)
  const fora = r.canto === 'ini' ? w : 0, gx = r.canto === 'ini' ? w - R.gaveta.L : 0
  els.push({ ...PAINEL, id: 'rt', orient: 'horizontal', x: 0, y: H, z: 0, L: w, A: TP, P, e: TP, cor: 'frente' })
  // r4: a ponta de fora nunca fica em balanço; nos estilos sem pé o gaveteiro desce até o chão e vira a escora
  const chao = A_.mesa === 'chapa' || (RODADA >= 4 && ['embutida', 'flutuante', 'tabua'].includes(A_.mesa))
  // r4: sarrafo de 40 × 40 parafusado na parede sob o fundo do tampo (apoio escondido do lado da parede)
  // o apoio da ponta (lateral de 40 ou quadro de 30) fica por fora do gaveteiro, nunca dentro dele
  const apoio = A_.mesa === 'lateral' ? 40 : A_.mesa === 'metalon' ? 30 : 0
  const g0 = fora ? gx - apoio : apoio, gav = [[g0, g0 + R.gaveta.L], ...(apoio ? [fora ? [w - apoio, w] : [0, apoio]] : [])]
  if (RODADA >= 4) trechosLivres(0, w, gav).forEach(([a, b], i) => els.push({ ...PAINEL, id: i ? `rs${i}` : 'rs', orient: 'horizontal', x: a, y: H - 40, z: 0, L: b - a, A: 40, P: 40, e: 40, cor: 'frente' }))
  if (A_.mesa === 'lateral') els.push({ ...PAINEL, id: 'rl', orient: 'lateral', x: fora ? w - 40 : 0, y: 0, z: 0, L: 40, A: H, P, e: 40, cor: 'frente' })
  els.push({ ...CAIXA, ...GAV, ...frente(), id: 'rg', tipo: 'gaveteiro', x: g0, y: chao ? 0 : H - R.gaveta.A, z: 0, L: R.gaveta.L, A: chao ? H : R.gaveta.A, P: P - 50, R: chao ? 100 : 0, G: chao ? 3 : 2, puxModelo: A_.pux, cor: corPorta() })
  if (A_.mesa === 'metalon') { const xx = fora ? w - 30 : 0; els.push(barra('rq1', 'vertical', xx, 0, 0, H), barra('rq2', 'vertical', xx, 0, P - 30, H), barra('rq3', 'profundidade', xx, 0, 30, P - 60), barra('rq4', 'profundidade', xx, H - 30, 30, P - 60)) }
  if (A_.mesa === 'pes') els.push({ id: 'rp', tipo: 'pes', x: fora ? w - 400 : 0, y: 0, z: 0, L: 400, A: H, P, diam: 30, rot: 0 })
  // r6: reforço de aço sob a borda da frente do retorno, da emenda com a mesa até a escora da ponta
  if (RODADA >= 6) trechosLivres(0, w, gav).forEach(([a, b], i) => els.push(barra(i ? `rr${i + 1}` : 'rr1', 'horizontal', a, H - 30, P - 60, b - a)))
  // apoio de papel do dia no retorno
  els.push({ ...APARELHO, id: 'ra', ap: 'apoiomesa', x: fora ? 120 : w - 420, y: R.topo, z: P - 340, L: 300, A: 100, P: 290 })
  return [{ mv: mv('Retorno da mesa em L', r.p.letra, r.s0, w, R.topo, P, r.j ? 'Apoio de papel e de livro sob a janela (só o tampo; cortina até o peitoril)' : 'Apoio de papel e de livro, gaveteiro na ponta de fora'), els }]
}

function montarEstante(L, c) {
  const e = c.estante
  if (!e) return []
  const els = []
  for (const [k, x] of e.mods.entries()) els.push(...moduloAlto(`e${k}`, x, x.s0 - e.s0, L, e.P))
  return [{ mv: mv('Estante de fundo', e.p.letra, e.s0, e.s1 - e.s0, L.pe, e.P, 'Livros e objetos atrás de quem senta (cenário da videochamada), portas embaixo e em cima'), els }]
}

function montarTesteiras(L, c) {
  return c.testeiras.map((t, k) => ({ mv: mv('Testeira', t.p.letra, t.s0, t.s1 - t.s0, L.pe, t.P, 'Acabamento até o teto, contornando as pontas'), els: testeiraEls(`t${k}`, 0, t.s1 - t.s0, yTopo(L), L.pe - yTopo(L), t.P, t) }))
}

function montarCortina(L, c) {
  return L.janelas.map((j, k) => {
    const s0 = Math.max(0, j.s0 - REGRAS.cortina.sobra), s1 = Math.min(j.p.comprimento, j.s1 + REGRAS.cortina.sobra)
    // retorno sob a janela: cortina curta, do teto até 100 abaixo do peitoril (fica acima do tampo)
    const curta = c?.mesa.retorno?.j === j, y0 = curta ? j.peitoril - 100 : 0, A = L.pe - 20 - y0
    return { mv: mv(curta ? 'Cortina até o peitoril' : 'Cortina', j.p.letra, s0, s1 - s0, A, 100, 'Cortina da janela'), els: [{ ...APARELHO, id: `ct${k}`, ap: 'cortina', x: 0, y: y0, z: 0, L: s1 - s0, A, P: 100 }] }
  })
}

/** Pontos elétricos que o home office pede. */
function pontos(L, c) {
  const novos = [], m = c.mesa
  for (const l of c.lugares) {
    novos.push({ tipo: 'tomada', para: 'monitor, notebook e carregadores (tripla, com calha passa-fio sob o tampo)', parede: m.p.letra, x: Math.round(l.centro), altura: 900, xz: m.p.mundo(l.centro, 0) })
    novos.push({ tipo: 'rede', para: 'internet cabeada', parede: m.p.letra, x: Math.round(l.centro + 200), altura: 900, xz: m.p.mundo(l.centro + 200, 0) })
  }
  const im = [...c.cols, ...(c.estante ? c.estante.mods : [])].find((x) => x.impressora)
  if (im) novos.push({ tipo: 'tomada', para: 'impressora (no nicho)', parede: im.p.letra, x: Math.round((im.s0 + im.s1) / 2), altura: im.tipo === 'estante' ? 300 : 900, xz: im.p.mundo((im.s0 + im.s1) / 2, 0) })
  novos.push({ tipo: 'tomada', para: 'LED dos nichos e da prateleira sobre a mesa', parede: m.p.letra, x: Math.round((m.s0 + m.s1) / 2), altura: REGRAS.sobre.y0 + 200, xz: m.p.mundo((m.s0 + m.s1) / 2, 0) })
  return { novos, atendidos: [], existentes: [] }
}

function ocupacao(L, c) {
  const out = [], m = c.mesa
  out.push({ tipo: 'mesa', zona: 'mesa', pe: [m.F], usos: [m.Z], abert: [] })
  if (m.retorno) out.push({ tipo: 'retorno', zona: 'mesa', pe: [m.retorno.F], usos: [m.retorno.Z], abert: [] })
  for (const x of c.cols) out.push({ tipo: x.apoio ? 'apoio' : x.t, zona: 'guardar', pe: [ret(x.p, x.s0, x.s1, 0, x.P, x.t)], usos: [], abert: x.t === 'coluna' ? [ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + REGRAS.frente, 'x')] : [] })
  out.push({ tipo: 'sobre', zona: 'alto', pe: [ret(m.p, m.s0, m.s1, 0, REGRAS.sobre.P, 'sobre')], usos: [], abert: [] })
  if (c.estante) for (const x of c.estante.mods) out.push({ tipo: 'estante', zona: 'estante', pe: [ret(x.p, x.s0, x.s1, 0, x.P, 'estante')], usos: [], abert: [ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + REGRAS.frente, 'x')] })
  return out
}

// ---------- 8. circulação: uma pessoa (600) chega da porta à cadeira, à estante, às colunas e à janela ----------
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
  A_ = { ...acabamentoHome(estilo, rodada), estilo }; RODADA = rodada
  const partes = [...montarParedeMesa(L, c), ...montarEstante(L, c), ...montarRetorno(L, c), ...montarTesteiras(L, c), ...montarCortina(L, c)]
  c.eletrica = pontos(L, c)
  const m = c.mesa
  const obst = [m.F, ...(m.retorno ? [m.retorno.F] : []), ...c.cols.map((x) => ret(x.p, x.s0, x.s1, 0, x.P, 'coluna')), ...(c.estante ? [ret(c.estante.p, c.estante.s0, c.estante.s1, 0, c.estante.P, 'estante')] : []), ...L.zonas.filter((q) => q.tipo === 'cortina').map((q) => q.r)]
  const alvos = [{ ...m.Z, nome: 'cadeira' }, ...(c.estante ? [{ ...ret(c.estante.p, c.estante.s0, c.estante.s1, c.estante.P, c.estante.P + REGRAS.frente, 'x'), nome: 'frente da estante' }] : []),
    ...c.cols.filter((x) => x.t === 'coluna').map((x) => ({ ...ret(x.p, x.s0, x.s1, x.P, x.P + REGRAS.frente, 'x'), nome: x.apoio ? 'coluna de arquivo' : 'coluna' })),
    ...L.janelas.map((j) => { const d0 = m.retorno?.j === j ? m.retorno.P : REGRAS.cortina.P; return { ...ret(j.p, j.s0, j.s1, d0, d0 + 600, 'x'), nome: 'janela' } })]
  const circ = circulacao(L, obst, alvos)
  // câmera: das costas da cadeira, no canto da parede oposta, olhando a mesa e a parede dela
  const [mx, mz] = m.p.mundo((m.s0 + m.s1) / 2, 0), [cx, cz] = centroDoComodo(L.caixa)
  const bruto = ((Math.atan2(mx - cx, mz - cz) * 180) / Math.PI + 360) % 360
  return {
    camera: { yaw: Math.round((bruto + 180 + 35) % 360), pitch: 22 },
    cores: { id: estilo, ...A_.cores, ...(A_.testeiraCor ? { contraste: A_.testeiraCor } : {}), ...(A_.tecidos ? { tecidos: A_.tecidos } : {}) },
    arranjo: { resumo: 'Motor sem IA (home office)', moveis: partes.map((x) => x.mv) },
    moveis: partes.map((x) => x.els),
    ocupacao: ocupacao(L, c),
    circulacao: { ok: circ.ok, falta: circ.falta, celulas: circ.celulas, g: circ.g, pessoa: circ.pessoa },
    zonas: L.zonas.map((q) => ({ tipo: q.tipo, ...q.r })),
  }
}

// ---------- 9. verificador de falhas: o que um projetista apontaria ----------
export function falhas(c, L, m) {
  const R = REGRAS, out = [], limites = [], me = c.mesa
  // mesa: tamanho, janela, cadeira
  const minL = L.pessoas > 1 ? 2400 : 1200
  if (me.w < minL || me.P < 600) (c.cessoes.length ? limites : out).push(`mesa de ${me.w} × ${me.P} (mínimo ${minL} × 600)`)
  for (const j of L.janelas) if (j.p === me.p || !perp(j.p, me.p)) out.push('mesa de frente ou de costas para a janela')
  if (L.janelas.length && ladoDaLuz(L, me.p, (me.s0 + me.s1) / 2) < 0) limites.push('luz da janela pela direita (melhor pela esquerda para destro)')
  for (const q of L.zonas) if (q.tipo === 'giro' ? noGiro(me.Z, q) || noGiro(me.F, q) : (cruza(me.Z, q.r) && q.tipo !== 'cortina') || cruza(me.F, q.r)) out.push(`mesa ou cadeira em ${q.r.nome}`)
  if (!dentro(L.caixa, me.Z)) out.push('cadeira sem os 900 livres (sai do cômodo)')
  for (const l of c.lugares) if (l.pernas.L < R.mesa.pernas) out.push(`pernas livres de ${l.pernas.L} (mínimo 800)`)
  for (const l of c.lugares) { const olho = me.P - 60 - 200 + R.monitor.olho + 250; if (olho < R.monitor.min || olho > R.monitor.max + 100) out.push(`monitor a ${olho} dos olhos`) }
  // mesa em L: retorno 600 de fundo, sob a janela só se o peitoril passa do tampo, giro da cadeira livre, nada de gaveteiro no canto
  const rr = me.retorno
  if (querL(L) && !rr) limites.push(`sem mesa em L: ${c.recusas.L}`)
  if (rr) {
    if (rr.P < R.retorno.P) out.push(`retorno com ${rr.P} de fundo (mínimo 600)`)
    if (rr.s1 - rr.s0 < R.retorno.L) out.push(`retorno de ${rr.s1 - rr.s0} (mínimo 1.200)`)
    for (const q of L.zonas) if (q.tipo === 'giro' ? noGiro(rr.F, q) || noGiro(rr.Z, q) : q.tipo !== 'cortina' && (cruza(rr.F, q.r) || cruza(rr.Z, q.r))) out.push(`retorno ou giro da cadeira em ${q.r.nome}`)
    if (!dentro(L.caixa, rr.Z)) out.push('giro da cadeira no retorno sem 900 (sai do cômodo)')
    if (rr.j && rr.j.peitoril < R.mesa.topo + 100) out.push('retorno sob a janela com peitoril abaixo do tampo')
    if (cruza(rr.F, me.Z)) out.push('retorno dentro da zona da cadeira do braço principal')
    for (const x of [...c.cols, ...(c.estante ? c.estante.mods : [])]) { const pe = ret(x.p, x.s0, x.s1, 0, x.P, 'x'), fr = ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + R.frente, 'x'); if (cruza(pe, rr.F) || cruza(pe, rr.Z) || cruza(fr, rr.Z)) out.push(`${x.tipo || x.t} no retorno ou no giro da cadeira`) }
    // r4: a ponta de fora do retorno tem escora até o chão (gaveteiro, lateral, quadro de metalon ou pés)
    const kr = m.arranjo.moveis.findIndex((x) => x.nome === 'Retorno da mesa em L')
    if (RODADA >= 4 && kr >= 0) {
      const fx = rr.canto === 'ini' ? rr.s1 - rr.s0 : 0, perto = (e) => Math.min(Math.abs(e.x - fx), Math.abs(e.x + (e.L || 0) - fx)) < 60
      const escora = m.moveis[kr].some((e) => (e.y || 0) < 1 && perto(e) && (e.tipo === 'gaveteiro' || e.tipo === 'painel' || e.tipo === 'barra' || e.tipo === 'pes'))
      if (!escora) out.push('retorno em balanço: ponta de fora sem escora até o chão')
    }
    // r5: a quina de fora do L (divisa do canto com o lugar) tem escora até o chão
    const km = m.arranjo.moveis.findIndex((x) => /^Mesa de trabalho/.test(x.nome))
    if (RODADA >= 6 && km >= 0) {
      // r6: nada até o chão no canto livre do L (entre a parede do retorno e o lugar), e reforço de aço sob os dois tampos
      const zona = rr.lado === 'ini' ? [50, R.retorno.P + 100] : [me.w - R.retorno.P - 100, me.w - 50]
      const fecha = m.moveis[km].some((e) => (e.y || 0) < 1 && ['painel', 'barra', 'pes', 'gaveteiro', 'caixa'].includes(e.tipo) && (e.tipo !== 'barra' || e.orient === 'vertical') && (e.tipo === 'pes' ? [e.x, e.x + e.L] : [e.x, e.x + (e.tipo === 'barra' ? 30 : e.L || 0)]).some((v, i, a) => e.tipo === 'pes' ? v > zona[0] && v < zona[1] : i === 0 && a[1] > zona[0] && v < zona[1]))
      if (fecha) out.push('peça até o chão fecha o L por baixo (a cadeira não passa de um braço ao outro)')
      const reforco = (k) => k >= 0 && m.moveis[k].some((e) => e.tipo === 'barra' && e.orient !== 'vertical' && (e.y || 0) > R.mesa.topo - 120)
      if (!reforco(km) || !reforco(kr)) out.push('L sem reforço de aço sob o tampo (a quina empena com o peso)')
    } else if (RODADA >= 5 && km >= 0) {
      const xc = rr.lado === 'ini' ? R.retorno.P : me.w - R.retorno.P
      const escora = m.moveis[km].some((e) => (e.y || 0) < 1 && ['painel', 'barra', 'pes'].includes(e.tipo) && Math.abs((e.tipo === 'barra' ? e.x : e.x + (e.L || 0) / 2) - xc) < 80 && (e.tipo !== 'barra' || e.orient === 'vertical'))
      if (!escora) out.push('quina do L sem escora até o chão (a mesa empena com o peso)')
    }
    // canto: a ponta de 600 do braço principal fica livre para as pernas (sem gaveteiro nem apoio)
    const canto = rr.lado === 'ini' ? [me.s0, me.s0 + R.retorno.P] : [me.s1 - R.retorno.P, me.s1]
    for (const [k, els] of m.moveis.entries()) if (/^Mesa de trabalho/.test(m.arranjo.moveis[k].nome)) for (const e of els) if (e.tipo === 'gaveteiro' && e.x < canto[1] - me.s0 - 1 && e.x + e.L > canto[0] - me.s0 + 1) out.push('gaveteiro no canto do L (pernas de quem gira)')
    for (const l of c.lugares) if (l.pernas.s0 < canto[1] - 1 && l.pernas.s1 > canto[0] + 1) out.push('lugar de trabalho no canto do L (a cadeira bate no retorno)')
  }
  // peças na zona da cadeira e na frente de abrir uma da outra
  for (const x of [...c.cols, ...(c.estante ? c.estante.mods : [])]) {
    const pe = ret(x.p, x.s0, x.s1, 0, x.P, 'x')
    if (cruza(pe, me.Z)) out.push(`${x.tipo || x.t} dentro da zona da cadeira`)
    const fr = ret(x.p, x.s0 + 1, x.s1 - 1, x.P, x.P + R.frente, 'x')
    if (cruza(fr, me.Z)) out.push(`portas de ${x.tipo === 'estante' ? 'estante' : 'coluna'} abrem na zona da cadeira`)
    for (const q of L.zonas) if (q.tipo === 'giro' ? noGiro(pe, q) || noGiro(fr, q) : cruza(pe, q.r)) out.push(`${x.tipo || x.t} em ${q.r.nome}`)
  }
  // altos: janela, até o teto, porta começa até 1.900, gaveta até 1.500
  for (const x of c.altos) {
    if (janelaNa(L, x.p, x.s0, x.s1, x.y1)) out.push(`${x.tipo || x.t} na frente da janela`)
    if (L.pe - x.y1 > R.testeira.max) out.push(`${x.tipo || x.t} para a ${L.pe - x.y1} do teto (testeira > 150)`)
  }
  for (const [k, els] of m.moveis.entries()) for (const e of els) {
    if (e.tipo === 'gaveteiro' && e.y + e.A > R.ergonomia.gavetaTopo) out.push(`gaveta acima de 1.500 (${m.arranjo.moveis[k].nome})`)
    if (e.tipo === 'caixa' && e.n > 0 && e.y > R.ergonomia.portaInicio) out.push(`porta começando a ${e.y} (${m.arranjo.moveis[k].nome})`)
    if (e.tipo === 'caixa' && e.n > 2) out.push(`mais de 2 portas na mesma coluna (${m.arranjo.moveis[k].nome})`)
  }
  // sobre a mesa: nada abaixo de 1.450
  if (c.sobre.y0 < R.sobre.y0) out.push(`peça sobre a mesa a ${c.sobre.y0} (mínimo 1.450)`)
  // testeira: toda ponta exposta de alto com testeira tem lateral (recontado aqui, peça por peça)
  for (const p of L.ps) {
    const xs = c.altos.filter((x) => x.p === p && levaTesteira(x))
    for (const x of xs) for (const s of [x.s0, x.s1]) {
      if (s < 1 || s > p.comprimento - 1) continue
      const viz = xs.find((o) => o !== x && (Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1))
      if (viz && viz.P >= x.P - 1) continue
      const t = c.testeiras.find((t) => t.p === p && ((Math.abs(t.s0 - s) < 1 && t.ini) || (Math.abs(t.s1 - s) < 1 && t.fim)))
      if (!t) out.push(`testeira sem lateral na ponta exposta (parede ${p.letra}, ${Math.round(s)})`)
    }
  }
  // todo alto que para no teto menos a testeira tem testeira em cima (frente inteira)
  for (const x of c.altos) {
    if (!levaTesteira(x)) continue
    const cobre = c.testeiras.filter((t) => t.p === x.p && t.s0 < x.s1 - 1 && t.s1 > x.s0 + 1).reduce((v, t) => v + Math.min(t.s1, x.s1) - Math.max(t.s0, x.s0), 0)
    if (cobre < x.s1 - x.s0 - 2) out.push(`${x.tipo} sem testeira em cima (parede ${x.p.letra})`)
  }
  // vão entre armários e até a parede: nada de 1 a 449 sem motivo (porta, cortina)
  for (const p of L.ps) {
    const pecas = [...c.altos.filter((x) => x.p === p && x.tipo !== 'sobre'), ...(me.p === p ? [{ s0: me.s0, s1: me.s1 }] : [])].sort((u, v) => u.s0 - v.s0)
    if (!pecas.length) continue
    const gaps = [[0, pecas[0].s0], ...pecas.slice(1).map((x, k) => [pecas[k].s1, x.s0]), [pecas[pecas.length - 1].s1, p.comprimento]]
    for (const [a, b] of gaps) if (b - a > 1 && b - a < R.vaoMorto && !falhaNoPiso(L, ret(p, a, b, 0, R.coluna.P, 'x')) && !altoLivreQualquer(L, p, a, b)) out.push(`vão de ${Math.round(b - a)} na parede ${p.letra}`)
  }
  // guardar e impressora
  if (c.recusas.impressora) limites.push(`impressora sem nicho: ${c.recusas.impressora}`)
  if (c.recusas.arquivo) out.push(`sem arquivo: ${c.recusas.arquivo}`)
  if (!c.estante) limites.push(`sem estante de fundo: ${c.recusas.estante}`)
  // circulação
  if (!m.circulacao.ok) out.push(`sem passagem de 600 até: ${m.circulacao.falta.join(', ')}`)
  // estilo: assinatura e um tom de MDF
  for (const a of A_.assinatura) {
    const tem = a === 'vidro' ? m.moveis.flat().some((e) => e.cfgPortas?.some((f) => f.folha === 'vidro'))
      : a === 'metalon' ? m.moveis.flat().some((e) => e.tipo === 'metalon' && e.suspenso)
        : a === 'shaker' ? !!A_.mol : a === 'embutida' ? A_.tip === 'embutida' && (me.retorno ? c.cols.length > 0 : c.cols.some((x) => x.s1 <= me.s0 + 1) && c.cols.some((x) => x.s0 >= me.s1 - 1))
          : a === 'ripado' ? m.moveis.flat().some((e) => e.ripado) : a === 'arco' ? m.moveis.flat().some((e) => e.raio > 0)
            : a === 'destaque' ? m.moveis.flat().some((e) => e.cor === 'destaque' || e.cor === 'destaque-frente') : a === 'tabua' ? m.moveis.flat().some((e) => e.tipo === 'painel' && e.orient === 'horizontal' && e.A >= 40) : true
    if (!tem) (a === 'embutida' ? limites : out).push(a === 'embutida' ? 'mesa embutida não cabe (falta coluna de um dos lados): ficou no canto' : `estilo sem a assinatura: ${a}`)
  }
  if (A_.estilo !== 'industrial' && A_.cores.madeira !== A_.cores.interno) out.push('mais de um tom de MDF (madeira diferente do interno)')
  // colisão no 3D: altos e mesa não se cruzam (pé + altura)
  const vol = [{ n: 'mesa', r: me.F, y0: R.mesa.topo - 40, y1: R.mesa.topo }, ...(rr ? [{ n: 'retorno', r: rr.F, y0: 0, y1: R.mesa.topo }] : []), ...c.cols.map((x) => ({ n: 'coluna', r: ret(x.p, x.s0, x.s1, 0, x.P, 'x'), y0: 0, y1: x.y1 })), { n: 'sobre a mesa', r: ret(me.p, me.s0, me.s1, 0, R.sobre.P, 'x'), y0: c.sobre.y0, y1: c.sobre.y1 }, ...(c.estante ? c.estante.mods.map((x) => ({ n: 'estante', r: ret(x.p, x.s0, x.s1, 0, x.P, 'x'), y0: 0, y1: x.y1 })) : [])]
  for (let i = 0; i < vol.length; i++) for (let k = i + 1; k < vol.length; k++) if (cruza(vol[i].r, vol[k].r) && vol[i].y0 < vol[k].y1 - 1 && vol[k].y0 < vol[i].y1 - 1) out.push(`${vol[i].n} cruza ${vol[k].n} no 3D`)
  for (const t of c.cessoes) if (!limites.includes(t)) limites.push(t)
  return { falhas: [...new Set(out)], limites: [...new Set(limites)] }
}
