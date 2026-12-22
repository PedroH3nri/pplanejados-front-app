// Motor de definição da área de serviço (protótipo, sem IA): lê a planta e os pontos fixos (água e esgoto da máquina e
// do tanque, aquecedor a gás), marca as zonas (giro da porta, frente da máquina e do tanque, aquecedor, janela), monta a
// linha de piso encostada (coluna de limpeza, máquina, tanque, cesto, bancada de dobrar), os aéreos até o teto com o
// ponto de personalidade do estilo, a haste de cabides e o varal de teto, testa a circulação e aponta as falhas.
import { paredesDoComodo } from '../../gerador/espaco.js'
import { normalizar } from '../../planta.js'
import { areaDoComodo, caixaDoComodo, celulaDaPorta, centroDoComodo, larguraDe, noComodo, pessoaNoComodo, opostaDe } from '../comum/comodo.js'
import { REGRAS } from './regras.js'
import { acabamentoLava } from './estilos.js'

const E = 18
const PAINEL = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
const APARELHO = { tipo: 'aparelho', escuro: false, rot: 0 }
const GAV = { trilho: 'telescopico', n: 0 }
const barra = (id, orient, x, y, z, L, tubo = 30) => ({ id, tipo: 'barra', orient, x, y, z, L, tubo, rot: 0 })

// ---------- geometria vista de cima ----------
const ret = (p, s0, s1, d0, d1, nome) => {
  const pts = [p.mundo(s0, d0), p.mundo(s1, d0), p.mundo(s0, d1), p.mundo(s1, d1)]
  return { nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) }
}
const cruza = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.z0 < b.z1 - 1 && b.z0 < a.z1 - 1
const dentro = noComodo
const mv = (nome, parede, inicio, largura, altura, prof, intencao) => ({ nome, parede, inicio_mm: Math.round(inicio), largura_mm: Math.round(largura), altura_mm: Math.round(altura), profundidade_mm: Math.round(prof), altura_do_chao_mm: 0, intencao, porque: 'Motor sem IA (área de serviço).', atende: [], papel: 'apoio' })

let A_ = acabamentoLava('claro'), RODADA = Infinity, CESTO = REGRAS.modulo.cesto

/** 1. Leitura da planta: paredes, pontos fixos e o mapa de zonas. */
export function lerLavanderia(planta) {
  const R = REGRAS, pl = normalizar(planta), ps = paredesDoComodo(pl)
  const caixa = caixaDoComodo(pl.cantos), area = areaDoComodo(caixa)
  const zonas = [], portas = []
  for (const o of pl.aberturas.filter((a) => a.tipo === 'porta')) {
    const p = ps[o.parede]
    if (o.abre === 'dentro') {
      const [hx, hz] = p.mundo(o.lado === 'dir' ? o.x + o.largura : o.x, 0)
      zonas.push({ tipo: 'giro', r: ret(p, o.x, o.x + o.largura, 0, o.largura, 'giro da porta'), circulo: { x: hx, z: hz, raio: o.largura } })
    }
    if (o.abre !== 'vao') zonas.push({ tipo: 'batente', r: ret(p, o.x - R.porta.batente, o.x + o.largura + R.porta.batente, 0, 400, 'batente da porta') })
    else zonas.push({ tipo: 'passagem', r: ret(p, o.x, o.x + o.largura, 0, 500, 'passagem da cozinha') })
    portas.push({ p, s: o.x + o.largura / 2, s0: o.x, s1: o.x + o.largura, vao: o.abre === 'vao' })
  }
  const janelas = pl.aberturas.filter((o) => o.tipo === 'janela').map((o) => ({ p: ps[o.parede], s0: o.x, s1: o.x + o.largura, peitoril: o.peitoril, topo: o.peitoril + o.altura }))
  const h = pl.hidraulica, linhaP = ps[h.maquina.parede]
  const maquina = { p: linhaP, s: h.maquina.x, tipo: h.maquina.tipo || null }
  const secadora = h.secadora ? { p: ps[h.secadora.parede], s: h.secadora.x } : null
  const tanque = { p: ps[h.tanque.parede], s: h.tanque.x, L: h.tanque.largura || R.tanque.bloco }
  let aquecedor = null
  if (h.aquecedor) {
    const p = ps[h.aquecedor.parede], s = h.aquecedor.x, AQ = R.aquecedor
    aquecedor = { p, s, s0: s - AQ.L / 2, s1: s + AQ.L / 2, y0: AQ.y0 }
    aquecedor.zona = ret(p, aquecedor.s0 - AQ.lateral, aquecedor.s1 + AQ.lateral, 0, AQ.frente, 'aquecedor (150 de cada lado, duto até o teto)')
    zonas.push({ tipo: 'aquecedor', r: aquecedor.zona })
  }
  return { pl, ps, caixa, area, pe: pl.pe_direito, zonas, portas, janelas, maquina, secadora, tanque, aquecedor, escondida: !!pl.escondida, compacta: area < R.compacta }
}

const BARRA_PISO = new Set(['giro', 'batente', 'passagem'])
/** O pé da peça (vista de cima) respeita o cômodo e as zonas de piso? Devolve o motivo quando não. */
function falhaNoPiso(L, r) {
  if (!dentro(L.caixa, r)) return 'fora do cômodo'
  for (const q of L.zonas) if (BARRA_PISO.has(q.tipo) && cruza(r, q.r)) return q.r.nome
  return null
}
const janelaNa = (L, p, s0, s1, y1) => L.janelas.find((j) => j.p === p && s0 < j.s1 && s1 > j.s0 && y1 > j.peitoril)
const yTopo = (L) => L.pe - 120

// ---------- 2. a linha de piso ----------
/** Tipo da máquina: a hidráulica da planta manda (prova), senão o estilo. */
const tipoMaquina = (L) => L.maquina.tipo || (L.escondida ? 'torre' : A_.maquina)
const profLinha = (L) => (L.escondida ? REGRAS.linha.Pescondida : REGRAS.linha.P)

/** Blocos fixos da linha (máquina, secadora, tanque), centrados nos pontos de água e esgoto. */
function blocosFixos(L) {
  const R = REGRAS, mt = tipoMaquina(L), out = []
  out.push({ t: 'maquina', modo: mt, s0: L.maquina.s - R.maquina.bloco / 2, s1: L.maquina.s + R.maquina.bloco / 2 })
  if (L.secadora) out.push({ t: 'secadora', modo: 'frontal', s0: L.secadora.s - R.maquina.bloco / 2, s1: L.secadora.s + R.maquina.bloco / 2 })
  out.push({ t: 'tanque', modo: A_.tanque, s0: L.tanque.s - L.tanque.L / 2, s1: L.tanque.s + L.tanque.L / 2, compacto: L.tanque.L < R.tanque.bloco })
  return out.sort((a, b) => a.s0 - b.s0)
}

/** Até onde a linha pode ir de cada lado sem invadir a porta (o trecho livre da parede que contém os blocos). */
function trechoLivre(L, p, s0, s1, P) {
  const R = REGRAS
  let a = s0, b = s1
  while (a - R.passo >= 0 && !falhaNoPiso(L, ret(p, a - R.passo, a, 0, P, 'x'))) a -= R.passo
  if (a < R.passo && !falhaNoPiso(L, ret(p, 0, a, 0, P, 'x'))) a = 0
  while (b + R.passo <= p.comprimento && !falhaNoPiso(L, ret(p, b, b + R.passo, 0, P, 'x'))) b += R.passo
  if (p.comprimento - b < R.passo && !falhaNoPiso(L, ret(p, b, p.comprimento, 0, P, 'x'))) b = p.comprimento
  return [a, b]
}

/** Preenche um trecho com módulos de gaveta (≤ 800, ≥ 250); sobra menor que 250 vira painel de fechamento. */
function preencher(s0, s1, cestoAntes, mods) {
  const R = { ...REGRAS.modulo, cesto: CESTO }, w = s1 - s0
  if (w < 1) return
  if (w < R.min) { mods.push({ t: 'painel', s0, s1 }); return }
  let a = s0
  if (cestoAntes && w >= R.cesto) { const wc = w <= R.max ? w : R.cesto; mods.push({ t: 'cesto', s0: a, s1: a + wc }); a += wc }
  const resto = s1 - a
  if (resto < 1) return
  if (resto < R.min) { mods.push({ t: 'painel', s0: a, s1 }); return }
  const n = Math.ceil(resto / R.max)
  for (let k = 0; k < n; k++) mods.push({ t: 'gav', s0: a + (k * resto) / n, s1: a + ((k + 1) * resto) / n })
}

/** r5: cesto grande vira cesto de 400 + gaveteiro ou porta-produtos; sobra estreita (150 a 349) vira porta-produtos de puxar. */
function aproveitarSobras(mods, R) {
  const fixo = (m) => m && ['maquina', 'secadora', 'tanque'].includes(m.t)
  const comPedra = (m) => m && (['gav', 'cesto', 'produtos'].includes(m.t) || (m.t === 'tanque' && m.modo === 'cuba') || ((m.t === 'maquina' || m.t === 'secadora') && m.modo === 'frontal'))
  for (let k = 0; k < mods.length; k++) {
    const m = mods[k], w = m.s1 - m.s0
    if (m.t === 'cesto' && w - CESTO >= 250) {
      const resto = { t: w - CESTO >= 400 ? 'gav' : 'produtos' }
      // o cesto fica do lado da máquina ou do tanque; o resto vai para a ponta
      if (fixo(mods[k - 1]) || !fixo(mods[k + 1])) mods.splice(k, 1, { t: 'cesto', s0: m.s0, s1: m.s0 + CESTO }, { ...resto, s0: m.s0 + CESTO, s1: m.s1 })
      else mods.splice(k, 1, { ...resto, s0: m.s0, s1: m.s1 - CESTO }, { t: 'cesto', s0: m.s1 - CESTO, s1: m.s1 })
      k++
    } else if ((m.t === 'gav' && w < 350) || (m.t === 'painel' && w >= 150 && (comPedra(mods[k - 1]) || comPedra(mods[k + 1])))) m.t = 'produtos'
  }
}

/** Linha de piso: coluna de limpeza na ponta perto da porta, máquina e tanque no ponto, cesto ao lado da máquina, bancada de dobrar. */
function linha(L, cessoes, recusas) {
  const R = REGRAS, p = L.maquina.p, P = profLinha(L), fixos = blocosFixos(L)
  for (let k = 1; k < fixos.length; k++) if (fixos[k].s0 < fixos[k - 1].s1) fixos[k - 1].s1 = fixos[k].s0
  const [a, b] = trechoLivre(L, p, fixos[0].s0, fixos[fixos.length - 1].s1, P)
  // coluna: a ponta que fica mais perto da porta (limpeza sai para a casa), se couber sem tirar a bancada de dobrar
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, 0)
  const pontas = [{ lado: 'ini', w: fixos[0].s0 - a, s: a }, { lado: 'fim', w: b - fixos[fixos.length - 1].s1, s: b }]
    .map((x) => ({ ...x, d: Math.hypot(p.mundo(x.s, 0)[0] - px, p.mundo(x.s, 0)[1] - pz) })).sort((u, v) => u.d - v.d)
  const frontal = (f) => (f.t === 'maquina' || f.t === 'secadora') && f.modo === 'frontal'
  const dobraSem = (lado) => {
    // bancada de dobrar que sobra sem a coluna na ponta 'lado': o trecho da outra ponta + máquinas frontais
    const outra = pontas.find((x) => x.lado !== lado)
    return Math.max(outra.w, fixos.filter(frontal).reduce((v, f) => v + f.s1 - f.s0, 0))
  }
  let coluna = null
  for (const x of pontas) {
    if (x.w < R.coluna.L[R.coluna.L.length - 1]) continue
    if (dobraSem(x.lado) < R.dobrar.min && x.w - R.coluna.L[R.coluna.L.length - 1] < R.dobrar.min) continue
    // largura: a maior que deixa o resto 0, ou ≥ 250 (módulo), ou a dobra da outra ponta não depender dela
    const valida = (c) => c <= x.w && (x.w - c < 1 || x.w - c >= R.modulo.min || x.w - c < 120)
    // r2: se a ponta encosta na máquina e o cesto ainda não tem lugar, a coluna deixa 400 (cesto) para ele
    const encosta = (x.lado === 'ini' ? fixos[0] : fixos[fixos.length - 1]).t !== 'tanque'
    const maq = (f) => f && (f.t === 'maquina' || f.t === 'secadora')
    const outra = pontas.find((o) => o.lado !== x.lado), fOutra = outra.lado === 'ini' ? fixos[0] : fixos[fixos.length - 1]
    const cestoFora = fixos.some((f, k) => k + 1 < fixos.length && (maq(f) || maq(fixos[k + 1])) && fixos[k + 1].s0 - f.s1 >= CESTO) || (maq(fOutra) && outra.w >= CESTO)
    const w = (RODADA >= 2 && encosta && !cestoFora && R.coluna.L.find((c) => valida(c) && x.w - c >= CESTO)) || R.coluna.L.find(valida)
    if (!w) continue
    const s0 = x.lado === 'ini' ? a : b - w, s1 = s0 + w
    if (janelaNa(L, p, s0, s1, yTopo(L))) continue
    if (L.aquecedor && L.aquecedor.p === p && cruza(ret(p, s0, s1, 0, P, 'x'), L.aquecedor.zona)) continue
    coluna = { t: 'coluna', s0, s1, lado: x.lado }
    break
  }
  if (!coluna) recusas.coluna = 'nenhuma ponta da linha tem 400 livres'
  const mods = []
  const ini = coluna?.lado === 'ini' ? coluna.s1 : a, fim = coluna?.lado === 'fim' ? coluna.s0 : b
  if (coluna?.lado === 'ini') mods.push(coluna)
  // cesto: no trecho colado na máquina (a roupa suja sai do cesto e entra na máquina)
  let cestoFeito = false
  const im = fixos.findIndex((f) => f.t === 'maquina')
  preencherAntes(ini, fixos[0].s0, im === 0)
  for (let k = 0; k < fixos.length; k++) {
    mods.push({ ...fixos[k] })
    const prox = k + 1 < fixos.length ? fixos[k + 1].s0 : fim
    const colado = fixos[k].t === 'maquina' || fixos[k].t === 'secadora'
    preencher(fixos[k].s1, prox, colado && !cestoFeito, mods)
    if (colado && prox - fixos[k].s1 >= CESTO) cestoFeito = true
  }
  if (coluna?.lado === 'fim') mods.push(coluna)
  function preencherAntes(s0, s1, maquinaDepois) {
    const w = s1 - s0
    if (w < 1) return
    if (maquinaDepois && w >= CESTO) {
      preencher(s0, s1 - CESTO, false, mods)
      mods.push({ t: 'cesto', s0: s1 - CESTO, s1 }); cestoFeito = true
    } else preencher(s0, s1, false, mods)
  }
  // ponta da linha que não chega na parede: sobra < 450 sem motivo é vão morto (nunca vão entre armários)
  const sobraIni = mods[0].s0, sobraFim = p.comprimento - mods[mods.length - 1].s1
  const vaoIni = sobraIni > 1 && sobraIni < R.vaoMorto && !falhaNoPiso(L, ret(p, 0, sobraIni, 0, P, 'x'))
  const vaoFim = sobraFim > 1 && sobraFim < R.vaoMorto && !falhaNoPiso(L, ret(p, p.comprimento - sobraFim, p.comprimento, 0, P, 'x'))
  if (!cestoFeito && !mods.some((m) => m.t === 'cesto')) {
    const g = mods.find((m) => m.t === 'gav' && m.s1 - m.s0 >= CESTO)
    if (g) g.t = 'cesto'
    else recusas.cesto = 'nenhum módulo de 400 na linha'
  }
  if (RODADA >= 5) aproveitarSobras(mods, R)
  for (const m of mods) m.tampo = ['gav', 'cesto', 'painel', 'produtos'].includes(m.t) || (m.t === 'tanque' && m.modo === 'cuba') || frontal(m)
  // painel entre a máquina de topo e o tanque de frente aparente: só até a bancada, sem tampo próprio
  for (let k = 0; k < mods.length; k++) if (mods[k].t === 'painel') mods[k].tampo = (mods[k - 1]?.tampo ?? false) && (mods[k + 1]?.tampo ?? false)
  return { p, P, mods, a, b, vaoIni, vaoFim }
}

/** Trechos de bancada livre para dobrar (gavetas, cesto, painéis e máquina frontal sob a pedra). */
function trechosDobra(lin) {
  const out = []
  let cur = null
  for (const m of lin.mods) {
    const livre = m.tampo && m.t !== 'tanque'
    if (livre) { if (cur && Math.abs(cur.s1 - m.s0) < 1) cur.s1 = m.s1; else out.push((cur = { s0: m.s0, s1: m.s1 })) }
    else cur = null
  }
  return out
}

// ---------- 3. aéreos até o teto, com a personalidade do estilo sobre o tanque ----------
function aereos(L, lin) {
  const R = REGRAS, p = lin.p, y0 = R.aereo.y0, y1 = yTopo(L), out = []
  const proibido = (s0, s1) => {
    if (janelaNa(L, p, s0, s1, y1)) return 'janela'
    if (L.aquecedor && L.aquecedor.p === p && cruza(ret(p, s0, s1, 0, R.aereo.P, 'x'), L.aquecedor.zona)) return 'aquecedor'
    return null
  }
  const tan = lin.mods.find((m) => m.t === 'tanque')
  for (const m of lin.mods) {
    if (m.t === 'coluna' || (m.t === 'maquina' && m.modo === 'torre')) continue
    // trecho de 50 em 50: o que cai na janela ou no aquecedor fica sem aéreo
    for (let s = m.s0; s < m.s1 - 1; s += R.passo) {
      const z = Math.min(m.s1, s + R.passo)
      if (proibido(s, z)) continue
      const last = out[out.length - 1]
      if (last && Math.abs(last.s1 - s) < 1) last.s1 = z
      else out.push({ s0: s, s1: z })
    }
  }
  // trecho do tanque vira o ponto de personalidade; o resto vira armário com portas (no máximo 2 por coluna)
  const pecas = []
  for (const t of out) {
    const cortes = [t.s0]
    if (tan && tan.s0 > t.s0 + 1 && tan.s0 < t.s1 - 1) cortes.push(tan.s0)
    if (tan && tan.s1 > t.s0 + 1 && tan.s1 < t.s1 - 1) cortes.push(tan.s1)
    cortes.push(t.s1)
    for (let k = 0; k + 1 < cortes.length; k++) {
      const a = cortes[k], b = cortes[k + 1]
      if (b - a < 1) continue
      const pers = tan && a >= tan.s0 - 1 && b <= tan.s1 + 1
      if (pers) { pecas.push({ tipo: 'personalidade', p, s0: a, s1: b, y0, y1, P: A_.personalidade === 'metalon' || A_.personalidade === 'tabua' ? 280 : R.aereo.P }); continue }
      const n = Math.max(1, Math.ceil((b - a) / 900))
      for (let j = 0; j < n; j++) pecas.push({ tipo: 'aereo', p, s0: a + (j * (b - a)) / n, s1: a + ((j + 1) * (b - a)) / n, y0, y1, P: R.aereo.P })
    }
  }
  return semTiras(pecas, lin)
}

/** Aéreo nunca entra na coluna ou na torre do lado, e tira estreita (o painel de fechamento) junta com a peça vizinha
 * em vez de virar um armário de 5 cm (rodada da planta do Pedro, 22/12). */
function semTiras(pecas, lin) {
  const altos = lin.mods.filter((m) => m.t === 'coluna' || (m.t === 'maquina' && m.modo === 'torre'))
  for (const q of pecas) for (const m of altos) {
    if (q.s0 < m.s1 && q.s1 > m.s1) q.s0 = m.s1
    if (q.s1 > m.s0 && q.s0 < m.s0) q.s1 = m.s0
  }
  const out = []
  for (const q of pecas.filter((x) => x.s1 - x.s0 > 1)) {
    const ant = out[out.length - 1], junto = ant && Math.abs(ant.s1 - q.s0) < 1
    if (junto && q.s1 - q.s0 < REGRAS.aereo.min) ant.s1 = q.s1
    else if (junto && ant.s1 - ant.s0 < REGRAS.aereo.min) { ant.s1 = q.s1; ant.tipo = q.tipo; ant.P = q.P }
    else out.push(q)
  }
  return out
}

// ---------- 4. haste de cabides e varal ----------
function haste(L, lin, altos) {
  const R = REGRAS, H = R.haste, out = []
  if (L.escondida) return null
  const pessoa = L.compacta ? R.pessoaCompacta : R.pessoa
  for (const p of L.ps) {
    if (p === lin.p) continue
    for (let s0 = 100; s0 + H.L <= p.comprimento - 100; s0 += R.passo) {
      const s1 = s0 + H.L, r = ret(p, s0, s1, 0, H.P, 'haste de cabides')
      if (!dentro(L.caixa, r) || janelaNa(L, p, s0 - 100, s1 + 100, H.y + 100)) continue
      if (L.portas.some((d) => d.p === p && s0 < d.s1 + 100 && s1 > d.s0 - 100)) continue
      if (L.zonas.some((q) => cruza(r, q.r))) continue
      // corredor: da roupa pendurada até a frente da linha ou de outra peça cabe uma pessoa com o cesto
      const corredor = ret(p, s0, s1, H.P, H.P + pessoa, 'x')
      if (cruza(corredor, ret(lin.p, 0, lin.p.comprimento, 0, lin.P, 'x'))) continue
      // a haste também não encosta nas portas da linha, que passam da caixa (rodada da planta do Pedro, 22/12)
      if (cruza(r, ret(lin.p, 0, lin.p.comprimento, 0, lin.P + H.folgaLinha, 'x'))) continue
      if (altos.some((a) => cruza(r, ret(a.p, a.s0, a.s1, 0, a.P, 'x')))) continue
      const [tx, tz] = p.mundo((s0 + s1) / 2, 0), [qx, qz] = lin.p.mundo(L.tanque.s, 0)
      out.push({ p, s0, s1, r, d: Math.hypot(tx - qx, tz - qz) })
    }
  }
  return out.sort((a, b) => a.d - b.d)[0] || null
}

function varal(L, lin, altos, hs, longeDasColunas = true) {
  const R = REGRAS, V = R.varal
  if (L.escondida || !L.janelas.length) return null
  const j = L.janelas[0], [jx, jz] = j.p.mundo((j.s0 + j.s1) / 2, 300)
  const bloq = [
    ...altos.map((a) => ret(a.p, a.s0, a.s1, 0, a.P, 'alto')),
    ...lin.mods.filter((m) => m.t === 'coluna' || (m.t === 'maquina' && m.modo === 'torre')).map((m) => ret(lin.p, m.s0, m.s1, 0, lin.P, 'alto')),
    ...L.zonas.filter((q) => ['aquecedor', 'giro', 'batente'].includes(q.tipo)).map((q) => q.r),
    ...(hs ? [hs.r] : []),
    // r3: o varal fica longe da abertura das portas dos aéreos (450 na frente), senão bate nelas
    ...(RODADA >= 3 ? altos.filter((a) => a.tipo === 'aereo' || A_.personalidade === 'vidro').map((a) => ret(a.p, a.s0, a.s1, a.P, a.P + 450, 'portas do aéreo')) : []),
    // e longe das portas de cima das colunas e da torre (22/12: um móvel nunca bloqueia o outro)
    ...(longeDasColunas ? lin.mods.filter((m) => m.t === 'coluna' || (m.t === 'maquina' && m.modo === 'torre')).map((m) => ret(lin.p, m.s0, m.s1, lin.P, lin.P + 450, 'portas da coluna')) : []),
  ]
  let melhor = null
  for (const p of L.ps) for (const Lv of V.L) for (let s = V.pontas; s + Lv + V.pontas <= p.comprimento; s += R.passo) for (let d = 100; d + V.P <= 3000; d += R.passo) {
    const faixa = ret(p, s - V.pontas, s + Lv + V.pontas, d, d + V.P, 'faixa do varal')
    if (!dentro(L.caixa, faixa) || bloq.some((b) => cruza(faixa, b))) continue
    const [cx, cz] = p.mundo(s + Lv / 2, d + V.P / 2), dist = Math.hypot(cx - jx, cz - jz)
    const nota = Lv / 100 - dist / 150 + (p === j.p ? 2 : 0)
    if (!melhor || nota > melhor.nota) melhor = { p, s0: s, s1: s + Lv, d, L: Lv, faixa: ret(p, s, s + Lv, d, d + V.P, 'varal de teto'), nota, dist }
  }
  // sem trecho livre das colunas, vale o varal como antes
  return melhor || (longeDasColunas ? varal(L, lin, altos, hs, false) : null)
}

// ---------- 5. circulação: uma pessoa com o cesto (800, 700 na compacta) chega da porta a cada frente ----------
export function circulacao(L, obst, alvos) {
  const g = 50, c = L.caixa, nx = Math.round((c.x1 - c.x0) / g), nz = Math.round((c.z1 - c.z0) / g)
  const pessoa = L.compacta ? REGRAS.pessoaCompacta : REGRAS.pessoa, meia = pessoa / 2 - 50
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
  // uma frente é alcançada quando o corpo (a faixa de 'pessoa') encosta nela: o centro fica a meia pessoa da frente
  const chega = (r) => { for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (visto[i * nz + k]) { const x = c.x0 + (i + 0.5) * g, z = c.z0 + (k + 0.5) * g; if (x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1) return true } return false }
  const falta = alvos.filter((a) => !chega(a)).map((a) => a.nome)
  const celulas = []
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (visto[i * nz + k]) celulas.push([c.x0 + i * g, c.z0 + k * g])
  return { ok: !falta.length, falta, celulas, g, pessoa }
}

/** Frente livre (zona morta) de cada peça da linha: máquina, tanque e portas da coluna. */
function frentes(L, lin) {
  const R = REGRAS, out = []
  for (const m of lin.mods) {
    const prof = m.t === 'maquina' || m.t === 'secadora' ? (m.modo === 'topo' ? R.maquina.frenteTopo : R.maquina.frenteFrontal) : m.t === 'tanque' ? R.tanque.frente : m.t === 'coluna' ? 600 : m.t === 'gav' || m.t === 'cesto' || m.t === 'produtos' ? 550 : 0
    if (!prof) continue
    const nome = { maquina: 'frente da máquina', secadora: 'frente da secadora', tanque: 'frente do tanque', coluna: 'porta da coluna', gav: 'gavetas', cesto: 'cesto', produtos: 'porta-produtos' }[m.t]
    out.push({ t: m.t, nome, r: ret(lin.p, m.s0 + 1, m.s1 - 1, lin.P, lin.P + prof, `${nome} (${prof})`) })
  }
  return out
}

/** r5: bancada de dobrar com aéreos na parede oposta à linha, se entre as frentes ainda passa uma pessoa. */
function bancadaOposta(L, lin, hs) {
  const R = REGRAS, O = R.oposta, p = opostaDe(L.ps, lin.p)
  if (RODADA < 5 || L.escondida || !p) return null
  const largura = larguraDe(L.ps, lin.p, L.caixa)
  if (largura - lin.P - O.P < Math.max(O.entre, L.compacta ? R.pessoaCompacta : R.pessoa)) return null
  const livre = (s0, s1) => {
    const r = ret(p, s0, s1, 0, O.P, 'x')
    if (falhaNoPiso(L, r) || L.zonas.some((q) => q.tipo === 'aquecedor' && cruza(r, q.r))) return false
    if (hs && hs.p === p && s0 < hs.s1 + 100 && s1 > hs.s0 - 100) return false
    if (L.janelas.some((j) => j.p === p && s0 < j.s1 && s1 > j.s0 && j.peitoril < R.linha.corpo + 100)) return false
    // a frente das gavetas (550) fora do giro da porta
    return !L.zonas.some((q) => q.tipo === 'giro' && noGiro(ret(p, s0, s1, O.P, O.P + 550, 'x'), q))
  }
  let melhor = null
  for (let a = 0; a < p.comprimento; a += R.passo) {
    if (!livre(a, Math.min(a + R.passo, p.comprimento))) continue
    let b = a
    while (b + R.passo <= p.comprimento && livre(a, b + R.passo)) b += R.passo
    if (p.comprimento - b < R.passo && livre(a, p.comprimento)) b = p.comprimento
    if (!melhor || b - a > melhor.s1 - melhor.s0) melhor = { s0: a, s1: b }
    a = b
  }
  if (!melhor || melhor.s1 - melhor.s0 < O.min) return null
  // encosta numa parede (nunca vão morto na ponta) e para em 2.400
  if (melhor.s1 - melhor.s0 > O.max) { if (melhor.s0 < 1) melhor.s1 = O.max; else melhor.s0 = melhor.s1 - O.max }
  const n = Math.ceil((melhor.s1 - melhor.s0) / R.modulo.max), w = (melhor.s1 - melhor.s0) / n
  const mods = Array.from({ length: n }, (_, k) => ({ t: 'gav', s0: melhor.s0 + k * w, s1: melhor.s0 + (k + 1) * w }))
  const altos = []
  for (const m of mods) if (!janelaNa(L, p, m.s0, m.s1, yTopo(L)) && !L.zonas.some((q) => q.tipo === 'aquecedor' && cruza(ret(p, m.s0, m.s1, 0, R.aereo.P, 'x'), q.r))) altos.push(m)
  return { p, P: O.P, s0: melhor.s0, s1: melhor.s1, mods, altos }
}

// ---------- 6. gerar ----------
export function gerar(planta, sol, estilo, rodada = Infinity) {
  A_ = { ...acabamentoLava(estilo, rodada), estilo }; RODADA = rodada
  const L = lerLavanderia(planta), cessoes = [], recusas = {}
  // r2: na compacta o cesto basculante pode ter 300
  CESTO = RODADA >= 2 && L.compacta ? 300 : REGRAS.modulo.cesto
  const lin = linha(L, cessoes, recusas)
  const altos = aereos(L, lin)
  const hs = haste(L, lin, altos)
  if (!hs && !L.escondida) recusas.haste = 'nenhuma parede livre com corredor de passagem'
  const b2 = bancadaOposta(L, lin, hs)
  const vr = varal(L, lin, [...altos, ...(b2 ? b2.altos.map((m) => ({ p: b2.p, s0: m.s0, s1: m.s1, P: REGRAS.aereo.P })) : [])], hs)
  if (!vr && L.janelas.length && !L.escondida) recusas.varal = 'nenhum trecho de teto livre'
  const dob = trechosDobra(lin)
  const maiorDobra = Math.max(0, ...dob.map((d) => d.s1 - d.s0))
  if (maiorDobra < REGRAS.dobrar.min) cessoes.push(`bancada de dobrar de ${Math.round(maiorDobra)} (pedido 600)`)
  const c = { lin, altos, haste: hs, varal: vr, dobra: dob, maiorDobra, cessoes, recusas, frentes: frentes(L, lin), b2 }
  if (b2) c.frentes.push(...b2.mods.map((m) => ({ t: 'gav2', nome: 'gavetas da bancada oposta', r: ret(b2.p, m.s0 + 1, m.s1 - 1, b2.P, b2.P + 550, 'gavetas (550)') })))
  c.nota = notaFinal(L, c)
  return { L, melhores: [c], cessoes, recusas, total: lin.mods.length }
}

function notaFinal(L, c) {
  const parcelas = { coluna: c.lin.mods.some((m) => m.t === 'coluna') ? 10 : -10, dobra: Math.round(c.maiorDobra / 100), cesto: c.lin.mods.some((m) => m.t === 'cesto') ? 4 : -4, varal: c.varal ? 6 : L.escondida ? 0 : -8, haste: c.haste ? 2 : 0, cedeu: -15 * c.cessoes.length }
  return { total: Object.values(parcelas).reduce((a, b) => a + b, 0), parcelas }
}

const NOME_MOD = { coluna: 'coluna de limpeza', maquina: 'máquina', secadora: 'secadora', tanque: 'tanque', gav: 'gaveteiro', cesto: 'cesto de roupa suja', produtos: 'porta-produtos de puxar', painel: 'painel' }
export const resumo = (c) => ({
  linha: { parede: c.lin.p.letra, de: Math.round(c.lin.mods[0].s0), ate: Math.round(c.lin.mods[c.lin.mods.length - 1].s1), P: c.lin.P, modulos: c.lin.mods.map((m) => ({ t: m.t, nome: NOME_MOD[m.t], modo: m.modo, L: Math.round(m.s1 - m.s0) })) },
  maquina: c.lin.mods.find((m) => m.t === 'maquina').modo,
  dobra: Math.round(c.maiorDobra),
  altos: c.altos.map((a) => ({ tipo: a.tipo, L: Math.round(a.s1 - a.s0) })),
  varal: c.varal ? { parede: c.varal.p.letra, L: c.varal.L, dist: Math.round(c.varal.dist) } : null,
  haste: c.haste ? { parede: c.haste.p.letra } : null,
  nota: c.nota,
})

// ---------- 7. montagem no formato do montador ----------
function testeira(id, x0, L, y, A, P, pontas) {
  const R = REGRAS.testeira, els = [{ ...PAINEL, id, orient: 'vertical', x: x0, y, z: P - R.recuo - E, L, A, P: E, e: E, cor: 'contraste' }]
  if (pontas.ini) els.push({ ...PAINEL, id: id + 'a', orient: 'lateral', x: x0, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  if (pontas.fim) els.push({ ...PAINEL, id: id + 'b', orient: 'lateral', x: x0 + L - E, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  return els
}
/** r3: painel exposto (laterais da torre, fechamentos) na cor das frentes, não do interno. */
const corPainel = () => (RODADA >= 3 ? { cor: corAereo() || 'frente' } : {})
const frenteAereo = () => (A_.aereo === 'shaker' && A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {})
const corAereo = () => (A_.aereo === 'destaque' ? 'destaque' : undefined)

/** Cuba de lavanderia que cabe no gabinete (r2: gabinete estreito leva a cuba de 40 × 38). */
const cubaDo = (m) => (RODADA >= 2 && m.s1 - m.s0 < REGRAS.tanque.bloco ? { id: 'tanquep', w: 360, d: 340 } : { id: 'tanque', w: 500, d: 400 })

function montarLinha(L, c) {
  const R = REGRAS, lin = c.lin, P = lin.P, a0 = lin.mods[0].s0, els = [], topo = R.linha.corpo, yT = yTopo(L)
  const x = (s) => s - a0, esc = !!A_.escuro
  for (const [k, m] of lin.mods.entries()) {
    const w = m.s1 - m.s0, base = { ...CAIXA, x: x(m.s0), y: 0, z: 0, L: w, A: topo, P, R: R.linha.rodape, puxModelo: A_.pux, ...(A_.mol && A_.aereo === 'shaker' ? { frente: 'shaker', molModelo: A_.mol } : {}) }
    if (m.t === 'coluna') {
      els.push({ ...base, id: `co${k}`, tipo: 'caixa', A: yT, n: 1, N: 0, puxModelo: A_.puxPorta })
      // maleiro por dentro: uma prateleira só acima do vão de 1.500 (vassoura, rodo e aspirador em pé)
      els.push({ ...PAINEL, id: `cp${k}`, orient: 'horizontal', x: x(m.s0) + E, y: R.coluna.vao + 300, z: 0, L: w - 2 * E, A: E, P: P - 30, e: E })
    } else if (m.t === 'maquina' || m.t === 'secadora') {
      const xm = x(m.s0) + (w - R.maquina.L) / 2
      if (m.modo === 'topo') els.push({ ...APARELHO, id: `mq${k}`, ap: 'lavadoratopo', escuro: esc, x: xm, y: 0, z: P - 650, L: R.maquina.L, A: R.maquina.A.topo, P: 650 })
      else if (m.modo === 'frontal') els.push({ ...APARELHO, id: `mq${k}`, ap: m.t === 'secadora' ? 'secadora' : 'lavadora', escuro: esc, x: xm, y: 0, z: P - 600, L: R.maquina.L, A: R.maquina.A.frontal, P: 600 })
      else {
        // torre: lavadora embaixo, secadora em cima, nicho com laterais até a testeira e armário por cima
        els.push({ ...APARELHO, id: `mq${k}`, ap: 'lavadora', escuro: esc, x: xm, y: 0, z: P - 600, L: R.maquina.L, A: 850, P: 600 })
        els.push({ ...APARELHO, id: `sq${k}`, ap: 'secadora', escuro: esc, x: xm, y: 870, z: P - 600, L: R.maquina.L, A: 850, P: 600 })
        els.push({ ...PAINEL, id: `tl${k}`, orient: 'lateral', x: x(m.s0), y: 0, z: 0, L: E, A: yT, P, e: E, ...corPainel() }, { ...PAINEL, id: `tr${k}`, orient: 'lateral', x: x(m.s1) - E, y: 0, z: 0, L: E, A: yT, P, e: E, ...corPainel() })
        els.push({ ...CAIXA, id: `ta${k}`, tipo: 'caixa', x: x(m.s0) + E, y: R.maquina.torre + 30, z: 0, L: w - 2 * E, A: yT - R.maquina.torre - 30, P, R: 0, n: 2, N: 0, puxModelo: A_.puxPorta, cor: corAereo(), ...frenteAereo() })
      }
    } else if (m.t === 'tanque') {
      if (m.modo === 'cuba') els.push({ ...base, id: `tq${k}`, tipo: 'caixa', n: w > 450 ? 2 : 1, N: 1, puxModelo: A_.puxPorta })
      else {
        const yt = topo + R.linha.pedra - 300
        els.push({ ...base, id: `tq${k}`, tipo: 'caixa', A: yt, n: w > 450 ? 2 : 1, N: 1, puxModelo: A_.puxPorta })
        els.push({ ...APARELHO, id: `tf${k}`, ap: 'tanquefrente', pedra: m.modo === 'pedra', x: x(m.s0), y: yt, z: 0, L: w, A: 300, P: P + 10 })
      }
    } else if (m.t === 'gav') els.push({ ...base, ...GAV, id: `gv${k}`, tipo: 'gaveteiro', G: 3 })
    else if (m.t === 'cesto') els.push({ ...base, ...GAV, id: `ce${k}`, tipo: 'gaveteiro', G: 1 })
    else if (m.t === 'produtos') els.push({ ...base, ...GAV, id: `pp${k}`, tipo: 'gaveteiro', G: 1 })
    else if (m.t === 'painel') els.push({ ...PAINEL, id: `pf${k}`, orient: 'vertical', x: x(m.s0), y: 0, z: P - E, L: w, A: topo, P: E, e: E, ...corPainel() })
  }
  // ponta da linha sem parede ao lado de uma máquina frontal: painel de fechamento
  const ult = lin.mods[lin.mods.length - 1], pri = lin.mods[0]
  for (const [m, s] of [[pri, pri.s0], [ult, ult.s1 - E]]) if ((m.t === 'maquina' || m.t === 'secadora') && m.modo === 'frontal' && s > 1 && s < lin.p.comprimento - E - 1) els.push({ ...PAINEL, id: `pl${s}`, orient: 'lateral', x: x(s), y: 0, z: 0, L: E, A: topo, P, e: E, ...corPainel() })
  // tampo: uma pedra por trecho contínuo, com o recorte da cuba de lavanderia
  let run = null
  const runs = []
  for (const m of lin.mods) { if (m.tampo) { if (run && Math.abs(run.s1 - m.s0) < 1) { run.s1 = m.s1; run.mods.push(m) } else runs.push((run = { s0: m.s0, s1: m.s1, mods: [m] })) } else run = null }
  for (const [k, r] of runs.entries()) {
    const cuba = r.mods.find((m) => m.t === 'tanque' && m.modo === 'cuba'), cz = (P + 20) / 2 + 20
    const exp = { ini: r.s0 > 1 && !lin.mods.some((m) => Math.abs(m.s1 - r.s0) < 1), fim: r.s1 < lin.p.comprimento - 1 && !lin.mods.some((m) => Math.abs(m.s0 - r.s1) < 1) }
    els.push({ ...PAINEL, id: `tp${k}`, orient: 'horizontal', x: x(r.s0), y: topo, z: 0, L: r.s1 - r.s0, A: R.linha.pedra, P: P + 20, e: R.linha.pedra, mat: 'pedra', pedra: A_.pedra, rodabanca: 80,
      ...(A_.raio && (exp.ini || exp.fim) ? { raio: A_.raio, cantos: 'frente' } : {}),
      ...(cuba ? { cuba: cubaDo(cuba).id, cubaX: (cuba.s0 + cuba.s1) / 2 - r.s0, cubaZ: cz } : {}) })
    if (cuba) { const cb = cubaDo(cuba); els.push({ ...APARELHO, id: `cu${k}`, ap: 'cuba', escuro: esc, fundo: R.tanque.fundoCuba, x: x((cuba.s0 + cuba.s1) / 2) - (cb.w + 34) / 2, y: topo + R.linha.pedra, z: cz - cb.d / 2 - 85, L: cb.w + 34, A: 320, P: cb.d + 100 }) }
  }
  // lavanderia escondida: portas de correr do chão à testeira na frente da linha inteira
  if (L.escondida && RODADA < 5) {
    const Lt = lin.mods[lin.mods.length - 1].s1 - a0, n = Math.ceil(Lt / 800)
    // r3: as portas de correr são portas de verdade (saem com 'Tirar as portas'), num quadro de 18 sem fundo
    if (RODADA >= 3) els.push({ ...CAIXA, id: 'pc', tipo: 'caixa', x: 0, y: 0, z: 0, L: Lt, A: RODADA >= 4 ? L.pe : yT, P: P + 90, R: 0, n, N: 0, fundo: false, abertura: 'correr', puxModelo: 'cava-reta', cor: corAereo() })
    else for (let k = 0; k < n; k++) els.push({ ...PAINEL, id: `pc${k}`, orient: 'vertical', x: (k * Lt) / n - (k ? 15 : 0), y: 0, z: P + 30 + (k % 2) * 30, L: Lt / n + (k ? 15 : 0), A: yT, P: E, e: E, cor: corAereo() })
  }
  return { mv: mv('Linha da lavanderia', lin.p.letra, a0, lin.mods[lin.mods.length - 1].s1 - a0, topo, P, 'Lavar, tanque, cesto, bancada de dobrar e coluna de limpeza'), els }
}

function montarAltos(L, c) {
  const R = REGRAS, lin = c.lin, els = [], yT = yTopo(L)
  if (!c.altos.length) return null
  const a0 = c.altos[0].s0, x = (s) => s - a0
  for (const [i, q] of c.altos.entries()) {
    const w = q.s1 - q.s0, A = q.y1 - q.y0
    if (q.tipo === 'aereo') {
      const n = w > R.aereo.porMax ? 2 : 1
      els.push({ ...CAIXA, id: `ae${i}`, tipo: 'caixa', x: x(q.s0), y: q.y0, z: 0, L: w, A, P: q.P, R: 0, n, N: 1, puxModelo: A_.puxPorta, cor: corAereo(), ...frenteAereo() })
      if (A_.aereo === 'ripado') els.push({ ...PAINEL, id: `ar${i}`, orient: 'vertical', x: x(q.s0) + 4, y: q.y0 + 4, z: q.P + 2, L: w - 8, A: A - 8, P: 14, e: 14, ripado: true, ripaL: 20, ripaV: 12, cor: 'madeira' })
      if (A_.aereo === 'frisado') els.push({ ...PAINEL, id: `ar${i}`, orient: 'vertical', x: x(q.s0) + 4, y: q.y0 + 4, z: q.P + 2, L: w - 8, A: A - 8, P: 14, e: 14, ripado: true, ripaL: 22, ripaV: 6 })
      continue
    }
    // ponto de personalidade sobre o tanque
    const P = q.P, pers = A_.personalidade
    if (pers === 'vidro') {
      els.push({ ...CAIXA, id: `pv${i}`, tipo: 'caixa', x: x(q.s0), y: q.y0, z: 0, L: w, A, P, R: 0, n: 2, N: 2, puxModelo: A_.puxPorta, cfgPortas: [{ lado: 'esquerda', folha: 'vidro' }, { lado: 'direita', folha: 'vidro' }] })
      els.push({ ...APARELHO, id: `pl${i}`, ap: 'ledbarra', x: x(q.s0) + 30, y: q.y0 - 6, z: P - 60, L: w - 60, A: 6, P: 30 })
    } else if (pers === 'metalon' || pers === 'tabua') {
      // prateleiras suspensas: metalon com tábua (industrial) ou tábua com mão francesa (rústico); sem armário em cima
      for (const [k, y] of [q.y0, q.y0 + 330, q.y0 + 660].entries()) {
        // no metalon a tábua apoia nas travessas e para atrás dos montantes da frente (não atravessa o tubo)
        els.push({ ...PAINEL, id: `pp${i}${k}`, orient: 'horizontal', x: x(q.s0) + 20, y, z: 0, L: w - 40, A: 30, P: pers === 'metalon' ? P - 30 : P, e: 30, cor: 'madeira' })
        if (pers === 'tabua') for (const xx of [60, w - 100]) els.push({ ...PAINEL, id: `pm${i}${k}${xx}`, orient: 'lateral', x: x(q.s0) + xx, y: y - 160, z: 0, L: 40, A: 160, P: P - 60, e: 40, cor: 'madeira' })
      }
      if (pers === 'metalon') for (const xx of [20, w - 50]) {
        els.push(barra(`mv${i}${xx}`, 'vertical', x(q.s0) + xx, q.y0 - 30, P - 30, 2 * 330 + 60, 30))
        for (const y of [q.y0 - 30, q.y0 + 300, q.y0 + 630]) els.push(barra(`mp${i}${xx}${y}`, 'profundidade', x(q.s0) + xx, y, 0, P - 30, 30))
      }
    } else if (pers === 'ganchos') {
      els.push({ ...CAIXA, id: `pn${i}`, tipo: 'caixa', x: x(q.s0), y: q.y0 + 250, z: 0, L: w, A: A - 250, P, R: 0, n: 0, N: 1, cor: 'madeira' })
      els.push(barra(`pg${i}`, 'horizontal', x(q.s0) + 40, q.y0 + 120, 60, w - 80, 20))
    } else {
      // nicho aberto (japandi), prateleira aberta (mid-century), nicho em arco (orgânico)
      els.push({ ...CAIXA, id: `pn${i}`, tipo: 'caixa', x: x(q.s0), y: q.y0, z: 0, L: w, A, P, R: 0, n: 0, N: pers === 'arco' ? 1 : 2, raio: pers === 'arco' ? (RODADA >= 2 ? 200 : w / 2 - 1) : 0, cor: 'madeira' })
      els.push({ ...APARELHO, id: `pl${i}`, ap: 'ledbarra', x: x(q.s0) + 40, y: q.y1 - 40, z: 20, L: w - 80, A: 6, P: P - 40 })
    }
  }
  // testeira por grupo de armários contínuos (prateleira solta não leva), contornando as pontas expostas
  const altosLinha = [...c.altos.filter((q) => q.tipo === 'aereo' || !['metalon', 'tabua'].includes(A_.personalidade))]
  const grupos = []
  for (const q of altosLinha) { const g = grupos[grupos.length - 1]; if (g && Math.abs(g.s1 - q.s0) < 1) g.s1 = q.s1; else grupos.push({ s0: q.s0, s1: q.s1 }) }
  const altosPiso = lin.mods.filter((m) => m.t === 'coluna' || (m.t === 'maquina' && m.modo === 'torre'))
  for (const [k, g] of grupos.entries()) {
    const toca = (s) => s < 1 || s > lin.p.comprimento - 1 || altosPiso.some((m) => Math.abs(m.s0 - s) < 1 || Math.abs(m.s1 - s) < 1)
    els.push(...testeira(`at${k}`, x(g.s0), g.s1 - g.s0, yT, L.pe - yT, R.aereo.P, { ini: !toca(g.s0), fim: !toca(g.s1) }))
  }
  // testeira sobre a coluna e a torre (com as do aéreo, contínuas)
  return { mv: mv('Aéreos até o teto', lin.p.letra, a0, c.altos[c.altos.length - 1].s1 - a0, yT, R.aereo.P, 'Produtos de limpeza no alto e fechados, ponto de personalidade'), els }
}

function montarAltosPiso(L, c) {
  const lin = c.lin, yT = yTopo(L), out = []
  for (const [k, m] of lin.mods.entries()) {
    if (!(m.t === 'coluna' || (m.t === 'maquina' && m.modo === 'torre'))) continue
    // r6: aéreo vizinho é mais raso: a testeira da coluna fecha a lateral desse lado também (contorno fechado, sem pó em cima)
    const altoVizinho = (s) => (RODADA < 6 && c.altos.some((q) => Math.abs(q.s0 - s) < 1 || Math.abs(q.s1 - s) < 1)) || lin.mods.some((o) => o !== m && (o.t === 'coluna' || (o.t === 'maquina' && o.modo === 'torre')) && (Math.abs(o.s0 - s) < 1 || Math.abs(o.s1 - s) < 1))
    const pontas = { ini: m.s0 > 1 && !altoVizinho(m.s0), fim: m.s1 < lin.p.comprimento - 1 && !altoVizinho(m.s1) }
    out.push({ mv: mv('Testeira da coluna', lin.p.letra, m.s0, m.s1 - m.s0, L.pe, lin.P, 'Acabamento até o teto'), els: testeira(`ct${k}`, 0, m.s1 - m.s0, yT, L.pe - yT, lin.P, pontas) })
  }
  return out
}

function montarSoltos(L, c) {
  const R = REGRAS, out = []
  if (L.aquecedor) {
    const q = L.aquecedor, AQ = R.aquecedor
    out.push({ mv: mv('Aquecedor a gás', q.p.letra, q.s0, AQ.L, L.pe, AQ.P, 'Aquecedor de passagem livre, com 150 de cada lado'), els: [{ ...APARELHO, id: 'aq', ap: 'aquecedor', x: 0, y: AQ.y0, z: 0, L: AQ.L, A: AQ.A, P: AQ.P, duto: L.pe - AQ.y0 - AQ.A }] })
  }
  if (c.haste) {
    const h = c.haste, H = R.haste, mat = A_.haste
    const els = [barra('hs', 'horizontal', 25, H.y, 220, H.L - 50, mat === 'metalon' ? 25 : 22), barra('h1', 'profundidade', 0, H.y, 0, 240, 25), barra('h2', 'profundidade', H.L - 25, H.y, 0, 240, 25)]
    if (mat === 'madeira') els.push({ ...PAINEL, id: 'hp', orient: 'horizontal', x: 0, y: H.y + 60, z: 0, L: H.L, A: 30, P: 260, e: 30, cor: 'madeira' })
    // r5: o alto da haste não fica vazio: prateleira aberta para cestos organizadores, 300 acima do cabide
    const yp = H.y + R.oposta.sobreHaste
    if (RODADA >= 5 && yp + 30 <= L.pe - 150) {
      els.push({ ...PAINEL, id: 'hq', orient: 'horizontal', x: 0, y: yp, z: 0, L: H.L, A: 30, P: H.P, e: 30, cor: 'madeira' })
      for (const xx of [40, H.L - 80]) els.push(mat === 'metalon' ? barra(`hm${xx}`, 'profundidade', xx, yp - 30, 0, H.P - 20, 30) : { ...PAINEL, id: `hf${xx}`, orient: 'lateral', x: xx, y: yp - 180, z: 0, L: 40, A: 180, P: H.P - 60, e: 40, cor: 'madeira' })
    }
    out.push({ mv: mv('Haste de cabides', h.p.letra, h.s0, H.L, RODADA >= 5 ? Math.min(L.pe, yp + 30) : H.y + 100, H.P, 'Camisa que sai do varal ou da secadora'), els })
  }
  if (c.varal) {
    const v = c.varal, V = R.varal
    out.push({ mv: mv('Varal de teto', v.p.letra, v.s0, v.L, L.pe, V.P, 'Secar perto da janela'), els: [{ ...APARELHO, id: 'vr', ap: 'varal', x: 0, y: L.pe - V.A, z: v.d, L: v.L, A: V.A, P: V.P }] })
  }
  return out
}

/** r5: portas de correr da lavanderia escondida num móvel à parte (folhas do chão ao teto em dois trilhos, sem caixa). */
function montarCorrer(L, c) {
  const lin = c.lin, R = REGRAS
  if (RODADA < 5 || !L.escondida) return null
  const a0 = lin.mods[0].s0, Lt = lin.mods[lin.mods.length - 1].s1 - a0, n = Math.max(2, Math.ceil(Lt / 800)), sob = 30
  const els = [barra('ct', 'horizontal', 0, L.pe - 40, lin.P + 40, Lt, 40)]
  for (let k = 0; k < n; k++) {
    const w = Lt / n + (k < n - 1 ? sob : 0)
    els.push({ ...PAINEL, id: `pc${k}`, orient: 'vertical', x: (k * Lt) / n, y: 10, z: lin.P + 30 + (k % 2) * 30, L: w, A: L.pe - 60, P: E, e: E, cor: corAereo() || 'frente' })
    // puxador cava vertical na borda de cada folha
    els.push(barra(`cv${k}`, 'vertical', (k * Lt) / n + (k % 2 ? 30 : w - 60), 900, lin.P + 30 + (k % 2) * 30 + E, 300, 20))
  }
  return { mv: mv('Portas de correr', lin.p.letra, a0, Lt, L.pe, lin.P + 90, 'Fecham a lavanderia para a cozinha'), els }
}

/** r5: bancada oposta (gaveteiros + pedra) e aéreos até o teto onde não há janela nem aquecedor. */
function montarOposta(L, c) {
  const b = c.b2, R = REGRAS
  if (!b) return []
  const x = (s) => s - b.s0, yT = yTopo(L), topo = R.linha.corpo, els = []
  for (const [k, m] of b.mods.entries()) els.push({ ...CAIXA, ...GAV, id: `bg${k}`, tipo: 'gaveteiro', G: 3, x: x(m.s0), y: 0, z: 0, L: m.s1 - m.s0, A: topo, P: b.P, R: R.linha.rodape, puxModelo: A_.pux, ...(A_.mol && A_.aereo === 'shaker' ? { frente: 'shaker', molModelo: A_.mol } : {}) })
  els.push({ ...PAINEL, id: 'bt', orient: 'horizontal', x: 0, y: topo, z: 0, L: b.s1 - b.s0, A: R.linha.pedra, P: b.P + 20, e: R.linha.pedra, mat: 'pedra', pedra: A_.pedra, rodabanca: 80 })
  const out = [{ mv: mv('Bancada de dobrar oposta', b.p.letra, b.s0, b.s1 - b.s0, topo + R.linha.pedra, b.P, 'Dobrar e passar de frente para a máquina; gavetas de roupa de cama e panos'), els }]
  if (b.altos.length) {
    const a0 = b.altos[0].s0, ae = []
    const grupos = []
    for (const m of b.altos) { const g = grupos[grupos.length - 1]; if (g && Math.abs(g.s1 - m.s0) < 1) g.s1 = m.s1; else grupos.push({ s0: m.s0, s1: m.s1 }) }
    for (const [i, m] of b.altos.entries()) {
      const w = m.s1 - m.s0
      ae.push({ ...CAIXA, id: `ba${i}`, tipo: 'caixa', x: m.s0 - a0, y: R.aereo.y0, z: 0, L: w, A: yT - R.aereo.y0, P: R.aereo.P, R: 0, n: w > R.aereo.porMax ? 2 : 1, N: 1, puxModelo: A_.puxPorta, cor: corAereo(), ...frenteAereo() })
    }
    for (const [k, g] of grupos.entries()) ae.push(...testeira(`bz${k}`, g.s0 - a0, g.s1 - g.s0, yT, L.pe - yT, R.aereo.P, { ini: g.s0 > 1, fim: g.s1 < b.p.comprimento - 1 }))
    out.push({ mv: mv('Aéreos da bancada oposta', b.p.letra, a0, b.altos[b.altos.length - 1].s1 - a0, L.pe, R.aereo.P, 'Guardar no alto, até o teto'), els: ae })
  }
  return out
}

/** Pontos elétricos e hidráulicos que a lavanderia pede. */
function pontos(L, c) {
  const novos = [], atendidos = ['água e esgoto da máquina e do tanque no lugar da planta']
  const lin = c.lin, mq = lin.mods.find((m) => m.t === 'maquina')
  const s = mq.s1 - 120
  novos.push({ tipo: 'tomada', para: mq.modo === 'torre' ? 'lavadora e secadora (duas tomadas atrás da torre)' : 'máquina de lavar', parede: lin.p.letra, x: Math.round(s), altura: mq.modo === 'topo' ? 1300 : 1100, xz: lin.p.mundo(s, 0) })
  const sc = lin.mods.find((m) => m.t === 'secadora')
  if (sc) novos.push({ tipo: 'tomada', para: 'secadora', parede: lin.p.letra, x: Math.round(sc.s1 - 120), altura: 1100, xz: lin.p.mundo(sc.s1 - 120, 0) })
  if (A_.personalidade === 'vidro' || ['nicho', 'prateleira', 'arco'].includes(A_.personalidade)) { const q = c.altos.find((a) => a.tipo === 'personalidade'); if (q) novos.push({ tipo: 'tomada', para: 'LED do trecho de personalidade', parede: lin.p.letra, x: Math.round((q.s0 + q.s1) / 2), altura: q.y1 - 50, xz: lin.p.mundo((q.s0 + q.s1) / 2, 0) }) }
  if (L.aquecedor) atendidos.push('aquecedor a gás com ventilação permanente (não pode ser tapada)')
  if (L.escondida) novos.push({ tipo: 'tomada', para: 'exaustor (lavanderia sem janela)', parede: lin.p.letra, x: Math.round(lin.p.comprimento / 2), altura: L.pe - 200, xz: lin.p.mundo(lin.p.comprimento / 2, 0) })
  return { novos, atendidos, existentes: [] }
}

function ocupacao(L, c) {
  const lin = c.lin, out = []
  const ZONA = { coluna: 'guardar', maquina: 'lavar', secadora: 'lavar', tanque: 'tanque', gav: 'bancada', cesto: 'bancada', produtos: 'bancada', painel: 'bancada' }
  for (const m of lin.mods) out.push({ tipo: m.t, zona: ZONA[m.t], pe: [ret(lin.p, m.s0, m.s1, 0, lin.P, m.t)], usos: [], abert: [] })
  for (const f of c.frentes) (f.t === 'maquina' || f.t === 'secadora' || f.t === 'tanque' ? out.find((o) => o.tipo === f.t)?.usos : out.find((o) => o.tipo === f.t)?.abert)?.push(f.r)
  for (const a of c.altos) out.push({ tipo: a.tipo, zona: 'alto', pe: [ret(a.p, a.s0, a.s1, 0, a.P, a.tipo)], usos: [], abert: [] })
  if (L.aquecedor) out.push({ tipo: 'aquecedor', zona: 'fixo', pe: [ret(L.aquecedor.p, L.aquecedor.s0, L.aquecedor.s1, 0, REGRAS.aquecedor.P, 'aquecedor')], usos: [], abert: [] })
  if (c.haste) out.push({ tipo: 'haste', zona: 'alto', pe: [c.haste.r], usos: [], abert: [] })
  if (c.varal) out.push({ tipo: 'varal', zona: 'varal', pe: [c.varal.faixa], usos: [], abert: [] })
  if (c.b2) {
    const b = c.b2
    out.push({ tipo: 'gav', zona: 'bancada', pe: [ret(b.p, b.s0, b.s1, 0, b.P, 'bancada oposta')], usos: [], abert: c.frentes.filter((f) => f.t === 'gav2').map((f) => f.r) })
    for (const m of b.altos) out.push({ tipo: 'aereo', zona: 'alto', pe: [ret(b.p, m.s0, m.s1, 0, REGRAS.aereo.P, 'aereo')], usos: [], abert: [] })
  }
  return out
}

export function montar(c, L, estilo, rodada = Infinity) {
  A_ = { ...acabamentoLava(estilo, rodada), estilo }; RODADA = rodada
  const partes = [montarLinha(L, c), montarAltos(L, c), ...montarAltosPiso(L, c), ...montarSoltos(L, c), ...montarOposta(L, c), montarCorrer(L, c)].filter(Boolean)
  c.eletrica = pontos(L, c)
  const lin = c.lin
  const obst = lin.mods.map((m) => ret(lin.p, m.s0, m.s1, 0, lin.P + (L.escondida ? 90 : 0), m.t))
  if (c.b2) obst.push(ret(c.b2.p, c.b2.s0, c.b2.s1, 0, c.b2.P, 'bancada oposta'))
  const alvos = c.frentes.filter((f) => ['maquina', 'secadora', 'tanque', 'coluna'].includes(f.t)).map((f) => ({ ...f.r, nome: f.nome }))
  const circ = circulacao(L, obst, alvos)
  // câmera: a direção vai do canto do fundo (linha + parede longe da porta) para o centro; quem olha fica do lado da porta
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, 0)
  const cantos = [lin.p.mundo(0, 0), lin.p.mundo(lin.p.comprimento, 0)]
  let [ax, az] = cantos.sort((u, v) => Math.hypot(v[0] - px, v[1] - pz) - Math.hypot(u[0] - px, u[1] - pz))[0]
  // r4: cômodo raso (lavanderia escondida) é visto de frente: a direção sai do meio da linha, um pouco para o lado
  if (RODADA >= 4 && L.escondida) [ax, az] = lin.p.mundo(lin.p.comprimento * 0.62, 0)
  const [cx, cz] = centroDoComodo(L.caixa)
  const bruto = ((Math.atan2(cx - ax, cz - az) * 180) / Math.PI + 360) % 360
  return {
    camera: { yaw: Math.round((bruto + 15) % 360), pitch: 24 },
    cores: { id: estilo, ...A_.cores, ...(A_.testeiraCor ? { contraste: A_.testeiraCor } : {}) },
    arranjo: { resumo: 'Motor sem IA (área de serviço)', moveis: partes.map((x) => x.mv) },
    moveis: partes.map((x) => x.els),
    ocupacao: ocupacao(L, c),
    circulacao: { ok: circ.ok, falta: circ.falta, celulas: circ.celulas, g: circ.g, pessoa: circ.pessoa },
    zonas: L.zonas.map((q) => ({ tipo: q.tipo, ...q.r })),
    tanque: c.lin.mods.find((x) => x.t === 'tanque').modo,
    personalidade: c.altos.some((x) => x.tipo === 'personalidade') ? A_.personalidade : null,
  }
}

/** A folha da porta varre um quarto de círculo: o retângulo entra nele? */
function noGiro(r, q) {
  if (!cruza(r, q.r)) return false
  const c = q.circulo, px = Math.max(r.x0, Math.min(c.x, r.x1)), pz = Math.max(r.z0, Math.min(c.z, r.z1))
  return Math.hypot(px - c.x, pz - c.z) < c.raio - 1
}

// ---------- 8. verificador de falhas: o que um projetista apontaria ----------
export function falhas(c, L, m) {
  const R = REGRAS, out = [], limites = [], lin = c.lin
  const pes = lin.mods.map((x) => ({ t: x.t, r: ret(lin.p, x.s0, x.s1, 0, lin.P, x.t) }))
  // zonas mortas: frente da máquina e do tanque livres de peça e do giro da porta
  for (const f of c.frentes) {
    if (!dentro(L.caixa, f.r)) out.push(`${f.nome} sai do cômodo`)
    for (const q of L.zonas) if (q.tipo === 'giro' && noGiro(f.r, q) && ['maquina', 'secadora', 'tanque'].includes(f.t)) out.push(`${f.nome} cruza o giro da porta`)
    if (c.haste && ['maquina', 'secadora', 'tanque'].includes(f.t) && cruza(f.r, c.haste.r)) out.push(`haste de cabides na ${f.nome}`)
  }
  for (const x of pes) for (const q of L.zonas) if (BARRA_PISO.has(q.tipo) && cruza(x.r, q.r)) out.push(`${x.t} invade ${q.r.nome}`)
  // máquina de topo: nada abaixo de 1.450 sobre ela (tampa aberta)
  const mq = lin.mods.find((x) => x.t === 'maquina')
  if (mq.modo === 'topo') for (const a of c.altos) if (a.s0 < mq.s1 - 1 && a.s1 > mq.s0 + 1 && a.y0 < R.maquina.altoTopo) out.push(`peça sobre a máquina de topo a ${a.y0} (tampa precisa de 1.450)`)
  // aquecedor: nada dentro dos 150 laterais nem fechando o duto
  if (L.aquecedor) {
    for (const a of c.altos) if (a.p === L.aquecedor.p && cruza(ret(a.p, a.s0, a.s1, 0, a.P, 'x'), L.aquecedor.zona)) out.push('aéreo encosta no aquecedor (150 de cada lado)')
    for (const x of pes) if (lin.p === L.aquecedor.p && cruza(x.r, L.aquecedor.zona) && (x.t === 'coluna' || x.t === 'maquina' && mq.modo === 'torre')) out.push(`${x.t} fecha o aquecedor`)
    if (c.haste && cruza(c.haste.r, L.aquecedor.zona)) out.push('haste de cabides na frente do aquecedor')
    if (c.varal && cruza(c.varal.faixa, L.aquecedor.zona)) out.push('varal sobre o aquecedor')
  }
  // varal: nada alto embaixo da faixa
  if (c.varal) {
    for (const a of c.altos) if (cruza(ret(a.p, a.s0, a.s1, 0, a.P, 'x'), c.varal.faixa)) out.push(`${a.tipo} embaixo do varal`)
    for (const x of pes) if ((x.t === 'coluna' || (x.t === 'maquina' && mq.modo === 'torre')) && cruza(x.r, c.varal.faixa)) out.push(`${x.t} embaixo do varal`)
    if (L.zonas.some((q) => q.tipo === 'giro' && cruza(q.r, c.varal.faixa))) out.push('varal no giro da porta')
    if (RODADA >= 3 && c.altos.some((a) => a.tipo === 'aereo' && cruza(ret(a.p, a.s0, a.s1, a.P, a.P + 450, 'x'), c.varal.faixa))) out.push('varal na abertura das portas do aéreo')
  } else if (L.janelas.length && !L.escondida) out.push(`sem varal de teto: ${c.recusas.varal || 'não entrou'}`)
  // aéreos: janela, testeira, porta até 1.900
  for (const a of c.altos) {
    if (janelaNa(L, a.p, a.s0, a.s1, a.y1)) out.push(`${a.tipo} na frente da janela`)
    if (a.y0 > R.ergonomia.portaInicio) out.push(`${a.tipo}: porta começa acima de 1.900`)
    if (L.pe - a.y1 > R.testeira.max) out.push(`${a.tipo} para a ${L.pe - a.y1} do teto (testeira > 150)`)
  }
  // vão morto: ponta da linha sem parede e sem motivo, ou aéreo que para a menos de 450 de algo
  if (lin.vaoIni || lin.vaoFim) out.push('vão morto na ponta da linha (menos de 450 até a parede)')
  for (let k = 0; k + 1 < c.altos.length; k++) { const g = c.altos[k + 1].s0 - c.altos[k].s1; if (g > 1 && g < R.vaoMorto && !janelaNa(L, lin.p, c.altos[k].s1, c.altos[k + 1].s0, yTopo(L)) && !(L.aquecedor && L.aquecedor.p === lin.p)) out.push(`vão de ${Math.round(g)} entre aéreos`) }
  // coluna, cesto, bancada de dobrar
  if (!lin.mods.some((x) => x.t === 'coluna')) (c.recusas.coluna ? limites : out).push(`sem coluna de limpeza: ${c.recusas.coluna || ''}`)
  if (!lin.mods.some((x) => x.t === 'cesto')) out.push(`sem cesto de roupa suja: ${c.recusas.cesto || ''}`)
  if (c.maiorDobra < R.dobrar.min) limites.push(`bancada de dobrar de ${Math.round(c.maiorDobra)} (pedido 600)`)
  // tanque: cuba nunca maior que o gabinete; módulo centrado na cuba
  const tq = lin.mods.find((x) => x.t === 'tanque')
  if (Math.abs((tq.s0 + tq.s1) / 2 - L.tanque.s) > 30) out.push('gabinete do tanque fora do eixo da cuba')
  if (tq.s1 - tq.s0 < cubaDo(tq).w + 34 + 2 * E && tq.modo === 'cuba') out.push('cuba maior que o gabinete do tanque')
  // circulação
  if (!m.circulacao.ok) out.push(`sem passagem de ${m.circulacao.pessoa} até: ${m.circulacao.falta.join(', ')}`)
  // estilo
  for (const a of A_.assinatura) {
    const tem = a === 'vidro' ? A_.personalidade === 'vidro' && c.altos.some((x) => x.tipo === 'personalidade') : a === 'metalon' ? A_.personalidade === 'metalon' && c.altos.some((x) => x.tipo === 'personalidade') : a === 'fazenda' || a === 'pedra' ? tq.modo === a : a === 'arco' ? c.altos.some((x) => x.tipo === 'personalidade') : A_.aereo === a
    if (!tem) out.push(`estilo sem a assinatura: ${a}`)
  }
  if (!c.haste && !L.escondida) limites.push(`sem haste de cabides: ${c.recusas.haste}`)
  for (const t of c.cessoes) if (!limites.includes(t)) limites.push(t)
  return { falhas: [...new Set(out)], limites: [...new Set(limites)] }
}
