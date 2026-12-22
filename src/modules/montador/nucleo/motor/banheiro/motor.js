// Motor de definição do banheiro (protótipo, sem IA): lê a planta e a hidráulica (cuba, vaso e box já têm lugar),
// marca as zonas (giro da porta, box e área úmida, uso do vaso e da cuba, entrada do box), escolhe a bancada,
// o espelho e as peças de guardar do estilo, encosta tudo (nada de vão), testa a circulação e aponta as falhas.
import { paredesDoComodo } from '../../gerador/espaco.js'
import { normalizar } from '../../planta.js'
import { pecasNoAmbiente } from '../../geometria.js'
import { areaDoComodo, caixaDoComodo, celulaDaPorta, centroDoComodo, noComodo, pessoaNoComodo, vizinhaDe } from '../comum/comodo.js'
import { REGRAS } from './regras.js'
import { acabamentoBanho } from './estilos.js'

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
const algum = (as, bs) => as.some((a) => bs.some((b) => cruza(a, b)))
const dentro = noComodo
const corta = (r, c) => ({ ...r, x0: Math.max(r.x0, c.x0), x1: Math.min(r.x1, c.x1), z0: Math.max(r.z0, c.z0), z1: Math.min(r.z1, c.z1) })
const mv = (nome, parede, inicio, largura, altura, prof, intencao) => ({ nome, parede, inicio_mm: Math.round(inicio), largura_mm: Math.round(largura), altura_mm: Math.round(altura), profundidade_mm: Math.round(prof), altura_do_chao_mm: 0, intencao, porque: 'Motor sem IA (banheiro).', atende: [], papel: 'apoio' })

let A_ = acabamentoBanho('claro'), RODADA = Infinity

/** Quanto o vaso sai da parede quando ela tem ripado. */
const recuoDoVaso = () => (A_.ripado ? 20 : 0)

/** 1. Leitura da planta: paredes, hidráulica e o mapa de zonas. */
export function lerBanheiro(planta) {
  const R = REGRAS, pl = normalizar(planta), ps = paredesDoComodo(pl)
  const caixa = caixaDoComodo(pl.cantos)
  const z = [] // { tipo, r }: o que cada zona proíbe vem de NAO_PODE
  const portas = []
  for (const o of pl.aberturas) {
    const p = ps[o.parede]
    if (o.tipo === 'porta') {
      if (o.abre !== 'fora') z.push({ tipo: 'giro', r: ret(p, o.x, o.x + o.largura, 0, o.largura, 'giro da porta') })
      z.push({ tipo: 'batente', r: ret(p, o.x - R.porta.batente, o.x + o.largura + R.porta.batente, 0, 400, 'batente da porta') })
      portas.push({ p, s: o.x + o.largura / 2, s0: o.x, s1: o.x + o.largura })
    }
  }
  const janelas = pl.aberturas.filter((o) => o.tipo === 'janela').map((o) => ({ p: ps[o.parede], s0: o.x, s1: o.x + o.largura, peitoril: o.peitoril, topo: o.peitoril + o.altura }))
  const h = pl.hidraulica
  // lavabo: sem box; um box fantasma longe do cômodo deixa todas as regras do box passarem sem efeito
  const lavabo = !h.box
  const bx = h.box || { parede: 0, x: 0, largura: 0, prof: 0 }, longe = -1e6
  const pb = lavabo ? { i: -1, letra: '-', comprimento: 0, mundo: () => [longe, longe], local: () => [0, 0] } : ps[bx.parede]
  const box = { p: pb, s0: bx.x, s1: bx.x + bx.largura, prof: bx.prof }
  box.r = lavabo ? { x0: longe, x1: longe + 1, z0: longe, z1: longe + 1, nome: 'box' } : ret(pb, box.s0, box.s1, 0, box.prof, 'box')
  box.ladoVidro = box.s0 > 1 && box.s1 < pb.comprimento - 1 ? 'ambos' : box.s0 > 1 ? 'esq' : box.s1 < pb.comprimento - 1 ? 'dir' : 'nenhum'
  const vaso = { p: ps[h.vaso.parede], s: h.vaso.x }
  const V = R.vaso
  // com ripado na parede o vaso sai 20: a gaveta do gabinete não pode bater nele
  const PV = V.P + recuoDoVaso()
  vaso.pe = ret(vaso.p, vaso.s - V.L / 2, vaso.s + V.L / 2, 0, PV, 'vaso')
  vaso.lateral = ret(vaso.p, vaso.s - V.lateral, vaso.s + V.lateral, 0, PV, 'lateral do vaso (400 do eixo)')
  vaso.uso = ret(vaso.p, vaso.s - V.usoL / 2, vaso.s + V.usoL / 2, PV, PV + V.frente, 'frente do vaso (600)')
  // porta do box: do lado do vidro lateral; sem vidro lateral, do lado mais longe do vaso
  const [vx, vz] = vaso.p.mundo(vaso.s, 0), dist = (s) => Math.hypot(pb.mundo(s, 0)[0] - vx, pb.mundo(s, 0)[1] - vz)
  box.porta = box.ladoVidro === 'esq' ? 'esq' : box.ladoVidro === 'dir' ? 'dir' : dist(box.s0) > dist(box.s1) ? 'esq' : 'dir'
  const meio = (box.s0 + box.s1) / 2
  box.portaS = box.porta === 'esq' ? [box.s0, Math.min(meio + 40, box.s0 + 700)] : [Math.max(meio - 40, box.s1 - 700), box.s1]
  box.entrada = lavabo ? box.r : ret(pb, box.portaS[0], box.portaS[1], box.prof, box.prof + R.box.entrada, 'entrada do box (600)')
  box.umido = lavabo ? box.r : corta(ret(pb, box.s0 - R.box.umido, box.s1 + R.box.umido, 0, box.prof + R.box.umido, 'área úmida (300 do box)'), caixa)
  const cuba = { p: ps[h.cuba.parede], s: h.cuba.x, dupla: !!h.cuba.dupla }
  cuba.centros = cuba.dupla ? [cuba.s - R.cuba.dupla / 2, cuba.s + R.cuba.dupla / 2] : [cuba.s]
  if (!lavabo) z.push({ tipo: 'box', r: box.r }, { tipo: 'umido', r: box.umido }, { tipo: 'entradaBox', r: box.entrada })
  z.push({ tipo: 'vaso', r: vaso.pe }, { tipo: 'lateralVaso', r: vaso.lateral }, { tipo: 'usoVaso', r: vaso.uso })
  const pontos = (pl.pontos || []).map((o) => ({ ...o, letra: ps[o.parede].letra, xz: ps[o.parede].mundo(o.x, 0) }))
  return { pl, ps, caixa, pe: pl.pe_direito, zonas: z, portas, janelas, box, vaso, cuba, pontos, lavabo }
}

// O que cada zona barra: piso = móvel que chega ao chão (bancada, gabinete, torre); alto = aéreo acima de 1.100.
const BARRA_PISO = new Set(['giro', 'batente', 'box', 'umido', 'entradaBox', 'vaso', 'lateralVaso', 'usoVaso', 'usoCuba', 'peca', 'abertura'])
const BARRA_ALTO = new Set(['box', 'vaso'])
/** A peça (vista de cima) respeita o cômodo e as zonas? Devolve o motivo quando não. */
function falhaNaPlanta(L, rs, piso, extra = []) {
  if (!rs.every((r) => dentro(L.caixa, r))) return 'fora do cômodo'
  for (const q of [...L.zonas, ...extra]) if ((piso ? BARRA_PISO : BARRA_ALTO).has(q.tipo) && algum(rs, [q.r])) return q.r.nome
  return null
}
/** A frente de abrir (gaveta, porta) cabe livre? Zona morta: nada de móvel, nem o giro da porta do cômodo. */
function falhaNaAbertura(L, r, extra = []) {
  if (!dentro(L.caixa, r)) return 'abertura fora do cômodo'
  for (const q of [...L.zonas, ...extra]) if (['giro', 'box', 'vaso', 'peca'].includes(q.tipo) && cruza(r, q.r)) return `abertura bate em ${q.r.nome}`
  return null
}
const janelaNa = (L, p, s0, s1, y1) => L.janelas.find((j) => j.p === p && s0 < j.s1 && s1 > j.s0 && y1 > j.peitoril)

/** Sobra entre a peça e a parede (ou a próxima peça) que precisa ficar livre por outra regra (vaso, porta)? */
function sobraNecessaria(L, p, a, b, P) {
  if (b - a < 1) return true
  const r = ret(p, a, b, 0, P, 'sobra')
  return L.zonas.some((q) => ['lateralVaso', 'vaso', 'batente', 'giro', 'box', 'umido', 'entradaBox'].includes(q.tipo) && cruza(r, q.r))
}

// ---------- 2. bancada com a(s) cuba(s) ----------
function bancadas(L) {
  const R = REGRAS, B = R.bancada, c = L.cuba, p = c.p, out = []
  const cmin = Math.min(...c.centros), cmax = Math.max(...c.centros), meia = R.cuba.L / 2 + B.sobraCuba
  const profs = A_.cuba === 'semi' && !(RODADA >= 4 && A_.cubaR4) ? [B.Psemi] : [B.P, B.Psemi]
  for (const P of profs) {
    const cands = []
    for (let s0 = Math.max(0, cmin - B.Lmax); s0 <= cmin - meia; s0 += R.passo) cands.push(s0)
    if (!cands.includes(0) && cmin - meia >= 0) cands.unshift(0)
    for (const s0 of cands) {
      const fins = []
      for (let s1 = cmax + meia; s1 <= Math.min(p.comprimento, s0 + B.Lmax); s1 += R.passo) fins.push(s1)
      if (s0 + B.Lmax >= p.comprimento && !fins.includes(p.comprimento)) fins.push(p.comprimento)
      for (const s1 of fins) {
        const Lb = s1 - s0
        if (Lb < B.Lmin) continue
        const pe = ret(p, s0, s1, 0, P, 'bancada')
        if (falhaNaPlanta(L, [pe], true)) continue
        const usos = c.centros.map((cs) => ret(p, cs - R.cuba.frente / 2, cs + R.cuba.frente / 2, P, P + R.cuba.frente, 'frente da cuba (600)'))
        if (usos.some((u) => falhaNaAbertura(L, u))) continue
        const abert = ret(p, s0, s1, P, P + R.gabinete.gavetas, 'gavetas do gabinete (550)')
        const fa = falhaNaAbertura(L, abert)
        // sobra até a parede de cada lado: encosta ou deixa ≥ 450 (ou a sobra é exigida por outra zona)
        const sobraIni = s0, sobraFim = p.comprimento - s1
        const vaoIni = sobraIni > 1 && sobraIni < R.vaoMorto && !sobraNecessaria(L, p, 0, s0, P)
        const vaoFim = sobraFim > 1 && sobraFim < R.vaoMorto && !sobraNecessaria(L, p, s1, p.comprimento, P)
        if (vaoIni || vaoFim) continue
        cands.length
        out.push({ p, s0, s1, L: Lb, P, pe, usos, abert, falhaAbert: fa, semi: P < B.P, canto: sobraIni < 1 || sobraFim < 1 })
      }
    }
    if (out.length) break
  }
  return out
}
function notaBancada(b) {
  const W = REGRAS.pesos, c = A_, centro = (b.s0 + b.s1) / 2, cs = (Math.min(...L_.cuba.centros) + Math.max(...L_.cuba.centros)) / 2
  let n = 0
  if (c.bancada === 'longa') n += b.L / 100 + (b.canto ? W.canto : 0)
  else n -= Math.abs(b.L - (L_.cuba.dupla ? 1500 : 800)) / 100
  n -= (Math.abs(centro - cs) / 100) * (c.bancada === 'compacta' ? 3 : 0.6)
  if (b.semi && c.cuba !== 'semi') n -= W.semi
  if (b.falhaAbert) n -= 30
  return n
}
let L_ = null

// ---------- 3. espelho e espelheira ----------
/** Quanto a cuba com a torneira sobe acima da pedra junto da parede, onde fica o espelho (a mesma peça que a bancada vai montar). */
function alturaDaCuba(modo) {
  const R = REGRAS, Pc = 90 + R.cuba.Pbacia
  const el = { ...APARELHO, ap: 'cubamodelo', modelo: modo === 'embutir' ? 'retangular' : A_.cubaModelo, modo, redonda: !!A_.cubaRedonda, metal: A_.metal, torneiraParede: !!A_.torneiraParede, pedraP: Pc + 30, x: 0, y: 0, z: 0, L: R.cuba.L, A: 300, P: Pc }
  return Math.max(0, ...pecasNoAmbiente(el).filter((q) => q.z0 < 40).map((q) => q.y1))
}

/** Faixa do espelho acima da pedra: 200 a 320, subindo junto quando a torneira passa de 150 (fica 50 acima dela). */
function faixaDoEspelho(modo) {
  const [f0, f1] = REGRAS.espelho.faixa, min = Math.max(f0, REGRAS.espelho.acimaDaPedra, alturaDaCuba(modo) + 50)
  return [min, Math.max(f1, min + (f1 - f0))]
}

const TAMANHO_ESPELHO = { ret: [800, 800], redondo: [650, 650], oval: [560, 820], arco: [620, 900], arredondado: [700, 900], organico: [680, 860] }
function espelhos(L, b, topo, modo) {
  // o espelho começa 250 acima da pedra e nunca abaixo da torneira (de parede ou da cuba de apoio) + 50
  const R = REGRAS, e = A_.espelho, c = L.cuba, y0 = topo + faixaDoEspelho(modo)[0]
  if (e.tipo === 'espelheira') {
    const span = Math.max(...c.centros) - Math.min(...c.centros)
    const Lw = Math.min(b.L, span + 900), mid = (Math.min(...c.centros) + Math.max(...c.centros)) / 2
    let s0 = Math.max(b.s0, Math.min(b.s1 - Lw, mid - Lw / 2)), s1 = s0 + Lw
    // nada de vão: se sobrou menos de 450 até a ponta da bancada, a espelheira vai até ela
    if (s0 - b.s0 > 1 && s0 - b.s0 < R.vaoMorto) s0 = b.s0
    if (b.s1 - s1 > 1 && b.s1 - s1 < R.vaoMorto) s1 = b.s1
    return [{ tipo: 'espelheira', p: b.p, s0, s1, y0, y1: L.pe - R.testeira.max + 30, P: R.espelheira.P }]
  }
  const [w0, h0] = TAMANHO_ESPELHO[e.formato] || TAMANHO_ESPELHO.ret
  const cada = c.dupla ? Math.min(w0, R.cuba.dupla - 100) : Math.min(w0, b.L - 100)
  const h = Math.min(h0, R.espelho.topoMax - y0)
  return c.centros.map((cs) => ({ tipo: 'espelho', p: b.p, s0: cs - cada / 2, s1: cs + cada / 2, y0, y1: y0 + h, P: 30 }))
}

// ---------- 4. peças de guardar (toalhas, papel, limpeza) ----------
const VOLUME = { armarioPorta: (x) => (x.L * x.P * (x.y1 - x.y0)) / 1e6 * 0.8, torre: (x) => (x.L * x.P * (x.y1 - x.y0)) / 1e6 * 0.8, aereoVaso: (x) => (x.L * x.P * (x.y1 - x.y0)) / 1e6 * 0.8, prateleiras: (x) => x.L * 250 * 600 / 1e6, nicho: (x) => (x.L * x.P * (x.y1 - x.y0)) / 1e6 }
function torres(L, ocup, abertOcup) {
  const R = REGRAS, T = R.torre, out = []
  const yTopo = L.pe - R.testeira.max + 30
  for (const p of L.ps) for (const Lt of T.L) for (let s0 = 0; s0 + Lt <= p.comprimento + 1; s0 += R.passo) {
    const s1 = Math.min(p.comprimento, s0 + Lt), x = { tipo: 'torre', p, s0, s1, L: s1 - s0, P: T.P, y0: 200, y1: yTopo }
    if (janelaNa(L, p, s0, s1, yTopo)) continue
    x.pe = ret(p, s0, s1, 0, T.P, 'torre')
    if (falhaNaPlanta(L, [x.pe], true, ocup)) continue
    x.abert = ret(p, s0, s1, T.P, T.P + T.abertura, 'porta da torre (600)')
    if (falhaNaAbertura(L, x.abert, ocup)) continue
    if (abertOcup.some((a) => cruza(a, x.pe))) continue
    // encostada: num canto, ou colada na bancada da mesma parede, ou com 450 livres dos dois lados
    const viz = ocup.filter((o) => o.p === p && o.piso)
    const encIni = s0 < 1 || viz.some((o) => Math.abs(o.s1 - s0) < 1), encFim = s1 > p.comprimento - 1 || viz.some((o) => Math.abs(o.s0 - s1) < 1)
    const gapIni = encIni ? 0 : Math.min(s0, ...viz.filter((o) => o.s1 <= s0).map((o) => s0 - o.s1))
    const gapFim = encFim ? 0 : Math.min(p.comprimento - s1, ...viz.filter((o) => o.s0 >= s1).map((o) => o.s0 - s1))
    if ((gapIni > 1 && gapIni < R.vaoMorto && !sobraNecessaria(L, p, s0 - gapIni, s0, T.P)) || (gapFim > 1 && gapFim < R.vaoMorto && !sobraNecessaria(L, p, s1, s1 + gapFim, T.P))) continue
    x.colada = viz.some((o) => Math.abs(o.s1 - s0) < 1 || Math.abs(o.s0 - s1) < 1)
    x.canto = s0 < 1 || s1 > p.comprimento - 1
    // perto da porta do box (toalha à mão de quem sai do banho)
    const [bx, bz] = L.box.p.mundo((L.box.portaS[0] + L.box.portaS[1]) / 2, L.box.prof), [tx, tz] = p.mundo((s0 + s1) / 2, T.P)
    x.distBox = Math.hypot(bx - tx, bz - tz)
    x.nota = x.L / 100 + (x.colada ? 6 : 0) + (x.canto ? 3 : 0) - x.distBox / 600
    out.push(x)
  }
  return out.sort((a, b) => b.nota - a.nota)
}
/**
 * r11 (Pedro): no lavabo o armário vai no canto ao lado da parede da porta, colado na bancada, e sai de cima do vaso.
 * Ocupa a sobra entre a bancada e a parede da porta (300 a 900), com 300 de fundo, suspenso como a torre.
 * Se as portas de giro cruzam o giro da porta do lavabo (círculo da folha), as portas são de correr.
 */
function armarioPorta(L, b, ocup) {
  const R = REGRAS, p = b.p, P = 300, yTopo = L.pe - R.testeira.max + 30
  const porta = L.portas[0], [hx, hz] = (() => { const o = L.pl.aberturas.find((a) => a.tipo === 'porta'); return porta.p.mundo(o.lado === 'esq' ? o.x : o.x + o.largura, 0) })()
  const raio = porta.s1 - porta.s0
  const cands = [[0, b.s0], [b.s1, p.comprimento]].filter(([a, z]) => z - a >= 300 && z - a <= 900)
    .map(([s0, s1]) => {
      const [cx, cz] = p.mundo((s0 + s1) / 2, 0)
      return { s0, s1, d: Math.hypot(cx - hx, cz - hz) }
    }).sort((u, v) => u.d - v.d).slice(0, 1)
  for (const k of cands) {
    const x = { tipo: 'armarioPorta', p, s0: k.s0, s1: k.s1, L: k.s1 - k.s0, P, y0: 200, y1: yTopo }
    x.pe = ret(p, x.s0, x.s1, 0, P, 'armário ao lado da porta')
    if (janelaNa(L, p, x.s0, x.s1, yTopo)) continue
    if (falhaNaPlanta(L, [x.pe], true, ocup.filter((o) => o.tipo !== 'usoCuba'))) continue
    const folha = x.L > 450 ? x.L / 2 : x.L
    x.abert = ret(p, x.s0, x.s1, P, P + folha, 'portas do armário')
    // ponto da abertura mais perto da dobradiça da porta do lavabo: dentro do raio da folha, as portas batem
    const q = [Math.max(x.abert.x0, Math.min(hx, x.abert.x1)), Math.max(x.abert.z0, Math.min(hz, x.abert.z1))]
    x.correr = Math.hypot(q[0] - hx, q[1] - hz) < raio
    if (x.correr) x.abert = ret(p, x.s0, x.s1, P, P + 600, 'frente do armário (correr)')
    // a frente (de correr) pode cruzar o giro da porta do lavabo, mas nunca o vaso nem outra peça
    const outras = ocup.filter((o) => o.tipo === 'peca' && o.r !== b.pe).map((o) => o.r)
    if (!dentro(L.caixa, x.abert) || cruza(x.abert, L.vaso.pe) || outras.some((r) => cruza(x.abert, r))) return null
    if (!x.correr && falhaNaAbertura(L, x.abert)) return null
    return x
  }
  return null
}

function sobreVaso(L, tipo, altos) {
  const R = REGRAS, V = L.vaso, p = V.p, AV = R.aereoVaso, out = []
  const yTopo = L.pe - R.testeira.max + 30
  const limite = ret(p, 0, p.comprimento, 0, AV.P, 'faixa')
  const boxNa = algum([limite], [L.box.r])
  // r10 (Pedro): armário sobre o vaso nunca mais largo que a caixa de descarga (quem senta fica com a postura errada);
  // fica centrado no vaso e não estica até a parede ou a espelheira
  const caixaVaso = Math.round(R.vaso.L * 0.96)
  const larguras = RODADA >= 10 && tipo === 'aereoVaso' ? [caixaVaso] : (tipo === 'nicho' ? (A_.ripado ? [450] : [900, 800, 700]) : tipo === 'prateleiras' ? [750, 700, 600] : AV.L).concat(RODADA >= 2 ? [500] : [])
  const desvios = RODADA >= 10 && tipo === 'aereoVaso' ? [0] : RODADA >= 2 ? [0, 50, -50, 100, -100] : [0]
  for (const Lw of larguras) for (const dv of desvios) {
    let s0 = V.s + dv - Lw / 2, s1 = V.s + dv + Lw / 2
    const y0 = tipo === 'aereoVaso' ? AV.y0 : tipo === 'nicho' ? (A_.ripado ? 1150 : 1300) : 1250
    const y1 = tipo === 'aereoVaso' ? yTopo : tipo === 'nicho' ? (A_.ripado ? 2050 : 1700) : 1900
    const P = tipo === 'aereoVaso' ? AV.P : tipo === 'nicho' ? 150 : 250
    const x = { tipo, p, s0, s1, L: Lw, P, y0, y1 }
    x.r = ret(p, s0, s1, 0, P, tipo)
    if (s0 < 0 || s1 > p.comprimento) continue
    if (janelaNa(L, p, s0, s1, y1)) continue
    // vidro do box: 100 de folga
    if (boxNa && algum([ret(p, s0 - AV.aoBox, s1 + AV.aoBox, 0, P, 'x')], [L.box.r])) continue
    if (altos.some((a) => a.p === p && s0 < a.s1 && s1 > a.s0 && y0 < a.y1 && y1 > a.y0)) continue
    // aéreo: nada de vão até o vizinho da mesma faixa de altura (espelheira) nem até a parede
    // r10: estreito e centrado no vaso; se sobrar vão < 450 até um armário da mesma faixa, não entra (nunca vão entre armários)
    if (tipo === 'aereoVaso' && RODADA >= 10 && altos.some((a) => a.p === p && a.y1 > y0 && a.y0 < y1 && ((a.s0 >= s1 && a.s0 - s1 < R.vaoMorto) || (a.s1 <= s0 && s0 - a.s1 < R.vaoMorto)))) { out.vao = true; continue }
    if (tipo === 'aereoVaso' && RODADA < 10) {
      for (const a of altos.filter((q) => q.p === p && q.tipo === 'espelheira')) {
        if (a.s0 >= s1 && a.s0 - s1 < R.vaoMorto) { s1 = a.s0; x.encostaEm = 'espelheira' }
        if (a.s1 <= s0 && s0 - a.s1 < R.vaoMorto) { s0 = a.s1; x.encostaEm = 'espelheira' }
      }
      if (s0 > 1 && s0 < R.vaoMorto && !algum([ret(p, 0, s0, 0, P, 'x')], [L.box.r])) s0 = 0
      if (p.comprimento - s1 > 1 && p.comprimento - s1 < R.vaoMorto && !algum([ret(p, s1, p.comprimento, 0, P, 'x')], [L.box.r])) s1 = p.comprimento
      Object.assign(x, { s0, s1, L: s1 - s0, r: ret(p, s0, s1, 0, P, tipo) })
    }
    out.push(x)
    return out
  }
  return out
}

// ---------- 5. circulação: uma pessoa (600) chega da porta a cada frente ----------
export function circulacao(L, obst, alvos) {
  const g = 50, c = L.caixa, nx = Math.round((c.x1 - c.x0) / g), nz = Math.round((c.z1 - c.z0) / g), meia = REGRAS.pessoa / 2 - 50
  const livre = new Uint8Array(nx * nz)
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = c.x0 + (i + 0.5) * g, z = c.z0 + (k + 0.5) * g
    // pessoa de 600 (ombro): o centro precisa de 250 livres para cada lado, sem encostar na parede
    const q = { x0: x - meia, x1: x + meia, z0: z - meia, z1: z + meia }
    livre[i * nz + k] = pessoaNoComodo(c, q) && !obst.some((o) => cruza(o, q)) ? 1 : 0
  }
  const porta = L.portas[0], [px, pz] = porta.p.mundo(porta.s, 350)
  const i0 = Math.floor((px - c.x0) / g), k0 = Math.floor((pz - c.z0) / g)
  const visto = new Uint8Array(nx * nz), fila = []
  const ini = celulaDaPorta(c, livre, nx, nz, i0, k0)
  if (ini) { visto[ini[0] * nz + ini[1]] = 1; fila.push(ini) }
  while (fila.length) {
    const [i, k] = fila.pop()
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = k + dk
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue
      if (!livre[a * nz + b] || visto[a * nz + b]) continue
      visto[a * nz + b] = 1; fila.push([a, b])
    }
  }
  const chega = (r) => { for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (visto[i * nz + k]) { const x = c.x0 + (i + 0.5) * g, z = c.z0 + (k + 0.5) * g; if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return true } return false }
  const falta = alvos.filter((a) => !chega(a)).map((a) => a.nome)
  const celulas = []
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (visto[i * nz + k]) celulas.push([c.x0 + i * g, c.z0 + k * g])
  return { ok: !falta.length, falta, celulas, g }
}

// ---------- 6. gerar: bancada → espelho → guardar → acessórios ----------
export function gerar(planta, sol, estilo, rodada = Infinity) {
  A_ = { ...acabamentoBanho(estilo, rodada), estilo }; RODADA = rodada
  const L = lerBanheiro(planta); L_ = L
  const R = REGRAS, cessoes = [], recusas = {}
  const bs = bancadas(L)
  if (!bs.length) return { L, melhores: [], cessoes, recusas: { bancada: 'nenhuma bancada cabe com a frente de 600' } }
  for (const b of bs) b.nota = notaBancada(b)
  bs.sort((a, b) => b.nota - a.nota)
  const b = bs[0]
  if (b.semi && A_.cuba !== 'semi') cessoes.push(RODADA >= 4 ? `bancada rasa de ${b.P} com cuba de embutir rasa para a frente da cuba ter 600` : `bancada rasa de ${b.P} (cuba de semiencaixe) para a frente da cuba ter 600`)
  if (b.falhaAbert) cessoes.push(`gavetas do gabinete: ${b.falhaAbert}`)
  // r4 (Pedro): a cuba nunca passa do armário; bancada rasa leva cuba de embutir rasa, não de semiencaixe
  const modo = RODADA >= 4 ? (A_.cubaR4 || (A_.cuba === 'semi' ? 'embutir' : A_.cuba)) : b.semi ? 'semi' : A_.cuba
  const topo = modo === 'apoio' ? R.cuba.borda - 140 : R.cuba.borda
  const altos = espelhos(L, b, topo, modo)
  const ocup = [{ tipo: 'peca', r: b.pe, p: b.p, s0: b.s0, s1: b.s1, piso: true }, ...b.usos.map((u) => ({ tipo: 'usoCuba', r: u }))]
  const abertOcup = [b.abert, ...b.usos]
  // guardar: a primeira preferência do estilo que couber; se o volume de toalhas não fechar, entra a próxima
  const guardar = [], f = sol.funcoes.find((x) => x.id === 'guardar_toalhas')
  let volume = 0
  const alvo = L.lavabo ? 30 : f.volume_l
  // r5 (Pedro estranhou a torre em todos os estilos): o gabinete conta no volume de toalhas; a peça do estilo
  // sobre o vaso (aéreo, nicho, prateleiras) entra sempre; a torre só se ainda faltar lugar para as toalhas
  const prefs = RODADA >= 5 ? [...A_.guardar.filter((t) => t !== 'torre'), ...A_.guardar.filter((t) => t === 'torre')] : A_.guardar
  if (RODADA >= 5) volume += volumeGabinete(b, topo)
  let primeira = RODADA >= 5
  if (L.lavabo && RODADA >= 11) {
    const x = armarioPorta(L, b, ocup)
    if (x) { guardar.push(x); volume += VOLUME.torre(x); primeira = false }
    else recusas.armarioPorta = 'não coube ao lado da porta'
  }
  for (const t of (L.lavabo && RODADA >= 11 && guardar.length ? [] : prefs)) {
    if (volume >= alvo && !(primeira && t !== 'torre')) break
    primeira = false
    if (t === 'torre') {
      // r6 (Pedro): banheiro pequeno (< 4,5 m²) não leva torre; falta de volume vira limite da planta
      const area = areaDoComodo(L.caixa)
      if (RODADA >= 6 && area < 4.5) { recusas.torre = `banheiro de ${area.toFixed(1)} m² é pequeno para torre`; continue }
      const ts = torres(L, ocup.filter((o) => o.tipo !== 'usoCuba').concat(ocup.filter((o) => o.tipo === 'usoCuba')), abertOcup)
      if (!ts.length) { recusas.torre = 'não coube sem invadir zona'; continue }
      const x = ts[0]; guardar.push(x); volume += VOLUME.torre(x)
      ocup.push({ tipo: 'peca', r: x.pe, p: x.p, s0: x.s0, s1: x.s1, piso: true }); abertOcup.push(x.abert)
    } else {
      const xs = sobreVaso(L, t, [...altos, ...guardar.filter((g) => g.y0 > 1000)])
      if (!xs.length) { recusas[t] = xs.vao ? 'estreito deixaria vão até a espelheira' : 'não coube sobre o vaso'; continue }
      guardar.push(xs[0]); volume += VOLUME[t](xs[0])
    }
  }
  if (RODADA >= 5 && volume < alvo && !guardar.some((g) => g.tipo === 'torre')) recusas.torre = recusas.torre || 'não coube'
  if (volume < alvo) cessoes.push(`guardar toalhas: ${Math.round(volume)} de ${alvo} litros`)
  const c = { b, modo, topo, altos, guardar, volume: Math.round(volume), alvo, cessoes, recusas }
  acessorios(L, c)
  c.nota = notaFinal(L, c)
  return { L, melhores: [c], cessoes, recusas, total: bs.length }
}

/** Litros úteis do gabinete para toalhas: gaveta do sifão (em U) vale 40%, as outras 70%; aberto/metalon 50%. */
function volumeGabinete(b, topo) {
  const A = Math.min(REGRAS.gabinete.A, topo - 40 - 250), aberto = A_.gabinete === 'metalon' || A_.gabinete === 'aberto'
  if (aberto) return (b.L * b.P * (topo - 220)) / 1e6 * 0.35
  const mods = modulosDaCuba(L_, b)
  return mods.reduce((v, m) => v + (m.w * b.P * A) / 1e6 * (m.cuba ? 0.4 : 0.7), 0)
}

/** Nicho do box, toalheiro perto da porta do box e tomada do secador ao lado do espelho. */
function acessorios(L, c) {
  const R = REGRAS, bx = L.box, Lb = bx.s1 - bx.s0
  // nicho no fundo do box, do lado longe da porta (frascos fora do caminho), fora da janela
  const lado = bx.porta === 'esq' ? 'dir' : 'esq'
  let nx = lado === 'dir' ? Lb - R.box.nicho.L - 150 : 150
  const jan = janelaNa(L, bx.p, bx.s0 + nx, bx.s0 + nx + R.box.nicho.L, R.box.nicho.y + R.box.nicho.A)
  if (jan) nx = Math.max(100, Math.min(Lb - R.box.nicho.L - 100, lado === 'dir' ? jan.s0 - bx.s0 - R.box.nicho.L - 100 : jan.s1 - bx.s0 + 100))
  c.nichoBox = { x: Math.max(80, Math.min(Lb - R.box.nicho.L - 80, nx)), L: Math.min(R.box.nicho.L, Lb - 160), y: R.box.nicho.y, A: R.box.nicho.A }
  // toalheiro: parede livre a 1.200, o mais perto possível da porta do box
  // lavabo: toalheiro de rosto perto da cuba
  const [bxw, bzw] = L.lavabo ? L.cuba.p.mundo(L.cuba.s, 600) : bx.p.mundo((bx.portaS[0] + bx.portaS[1]) / 2, bx.prof)
  const pecasAlt = [...c.altos, ...c.guardar, { tipo: 'bancada', p: c.b.p, s0: c.b.s0, s1: c.b.s1, y0: 0, y1: c.topo + 300 }]
  let melhor = null
  for (const p of L.ps) for (let s0 = 0; s0 + R.toalheiro.L <= p.comprimento; s0 += R.passo) {
    const s1 = s0 + R.toalheiro.L, r = ret(p, s0, s1, 0, 120, 'toalheiro')
    if (algum([r], [bx.r]) || L.portas.some((d) => d.p === p && s0 < d.s1 + 100 && s1 > d.s0 - 100)) continue
    if (janelaNa(L, p, s0, s1, R.toalheiro.y + 100)) continue
    if (pecasAlt.some((a) => a.p === p && s0 < a.s1 && s1 > a.s0 && R.toalheiro.y < (a.y1 ?? 2500) && R.toalheiro.y + 100 > (a.y0 ?? 0))) continue
    if (algum([r], [L.vaso.lateral])) continue
    // r5: toalheiro nunca preso na lateral de um móvel (torre): 100 livres de qualquer peça de piso
    // r7 (Pedro): toalheiro a 100 do box (vidro e parede do box)
    if (RODADA >= 7 && algum([ret(p, s0 - 100, s1 + 100, 0, 220, 'x')], [bx.r])) continue
    // r6 (Pedro): toalheiro fora da abertura da porta (giro e folha encostada na parede) e longe 100 do batente
    if (RODADA >= 6 && L.zonas.some((q) => (q.tipo === 'giro' || q.tipo === 'batente') && algum([ret(p, s0 - 100, s1 + 100, 0, 150, 'x')], [q.r]))) continue
    if (RODADA >= 5 && c.guardar.some((g) => g.pe && algum([ret(p, s0 - 100, s1 + 100, 0, 220, 'x')], [g.pe]))) continue
    const [tx, tz] = p.mundo((s0 + s1) / 2, 0), d = Math.hypot(tx - bxw, tz - bzw)
    if (!melhor || d < melhor.d) melhor = { p, s0, s1, d }
  }
  c.toalheiro = melhor
  // tomada do secador: ao lado do espelho, a 1.200, longe 600 do box
  const e = c.altos[0], cand = [e.s1 + 150, e.s0 - 150]
  c.tomada = null
  if (L.lavabo) return
  for (const s of cand) {
    if (s < 50 || s > e.p.comprimento - 50) continue
    const [x, z] = e.p.mundo(s, 0), dBox = Math.hypot(Math.max(bx.r.x0 - x, 0, x - bx.r.x1), Math.max(bx.r.z0 - z, 0, z - bx.r.z1))
    if (dBox < R.tomada.aoBox) continue
    if (c.guardar.some((g) => g.p === e.p && s > g.s0 - 50 && s < g.s1 + 50)) continue
    c.tomada = { p: e.p, s, y: R.tomada.y, xz: [x, z] }
    break
  }
  // r2: sem lugar ao lado do espelho, a tomada vai na parede do canto, acima da bancada, fora da espelheira
  if (!c.tomada && RODADA >= 2 && c.b.canto) {
    const ini = c.b.s0 < 1, pc = vizinhaDe(L.ps, c.b.p, ini ? -1 : 1), s = ini ? pc.comprimento - 300 : 300
    const [x, z] = pc.mundo(s, 0), dBox = Math.hypot(Math.max(bx.r.x0 - x, 0, x - bx.r.x1), Math.max(bx.r.z0 - z, 0, z - bx.r.z1))
    if (dBox >= R.tomada.aoBox) c.tomada = { p: pc, s, y: R.tomada.y, xz: [x, z] }
  }
  // r3: ainda sem tomada, procura em volta do espelho (até 1,5 m), fora do box, das peças altas, da janela e da porta
  if (!c.tomada && RODADA >= 3) c.tomada = tomadaR3(L, c, bx)
}

function tomadaR3(L, c, bx) {
  const R = REGRAS, e = c.altos[0], cands = []
  for (const p of L.ps) for (let s = 150; s <= p.comprimento - 150; s += 50) {
    const [x, z] = p.mundo(s, 0), dBox = Math.hypot(Math.max(bx.r.x0 - x, 0, x - bx.r.x1), Math.max(bx.r.z0 - z, 0, z - bx.r.z1))
    if (dBox < R.tomada.aoBox) continue
    if ([...c.altos, ...c.guardar].some((g) => g.p === p && s > g.s0 - 50 && s < g.s1 + 50 && R.tomada.y > (g.y0 ?? 0) - 50 && R.tomada.y < (g.y1 ?? 2500) + 50)) continue
    if (L.janelas.some((j) => j.p === p && s > j.s0 - 50 && s < j.s1 + 50 && R.tomada.y > j.peitoril - 50)) continue
    if (L.portas.some((d) => d.p === p && s > d.s0 - 150 && s < d.s1 + 150)) continue
    const [ex, ez] = e.p.mundo((e.s0 + e.s1) / 2, 0), d = Math.hypot(x - ex, z - ez)
    if (d > 1500) continue
    cands.push({ p, s, y: R.tomada.y, xz: [x, z], d })
  }
  cands.sort((a, b) => a.d - b.d)
  return cands[0] || null
}

function notaFinal(L, c) {
  const W = REGRAS.pesos
  const parcelas = { bancada: Math.round(c.b.L / 100), cedeu: -W.cede * c.cessoes.length, guardar: Math.min(W.guardar, Math.round(c.volume / 15)), toalheiro: c.toalheiro ? 3 : -5, tomada: c.tomada ? 2 : -3 }
  return { total: Object.values(parcelas).reduce((a, b) => a + b, 0), parcelas }
}

export const resumo = (c) => ({
  bancada: { parede: c.b.p.letra, de: c.b.s0, L: c.b.L, P: c.b.P, cuba: c.modo, canto: c.b.canto },
  espelho: c.altos.map((a) => ({ tipo: a.tipo, L: Math.round(a.s1 - a.s0) })),
  guardar: c.guardar.map((g) => ({ tipo: g.tipo, parede: g.p.letra, de: Math.round(g.s0), L: Math.round(g.s1 - g.s0) })),
  volume: c.volume, toalheiro: c.toalheiro ? { parede: c.toalheiro.p.letra, d: Math.round(c.toalheiro.d) } : null, nota: c.nota,
})

// ---------- 7. montagem no formato do montador ----------
function testeira(id, L, y, A, P, pontas) {
  const R = REGRAS.testeira, els = [{ ...PAINEL, id, orient: 'vertical', x: 0, y, z: P - R.recuo - E, L, A, P: E, e: E, cor: 'contraste' }]
  if (pontas.ini) els.push({ ...PAINEL, id: id + 'a', orient: 'lateral', x: 0, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  if (pontas.fim) els.push({ ...PAINEL, id: id + 'b', orient: 'lateral', x: L - E, y, z: 0, L: E, A, P: P - R.recuo - E, e: E, cor: 'contraste' })
  return els
}
const corFrente = () => (A_.gabinete === 'aberto' ? 'madeira' : undefined)

/** Módulos do gabinete: um centrado em cada cuba (600, ou o que couber) e os de gavetas nas sobras (≤ 800, ≥ 250). */
function modulosDaCuba(L, b) {
  const R = REGRAS, cortes = [0]
  for (const cs of L.cuba.centros) {
    const a = cs - b.s0 - 300, z = cs - b.s0 + 300
    cortes.push(a, z)
  }
  cortes.push(b.L)
  // sobra menor que 250 nas pontas: o módulo da cuba engole a sobra
  const xs = cortes.filter((x, i) => i === 0 || i === cortes.length - 1 || (x > 249 && b.L - x > 249)).sort((p, q) => p - q)
  const out = []
  for (let i = 0; i + 1 < xs.length; i++) {
    const x0 = xs[i], x1 = xs[i + 1], w = x1 - x0
    if (w < 1) continue
    const cuba = L.cuba.centros.some((cs) => cs - b.s0 > x0 && cs - b.s0 < x1)
    const k = cuba ? 1 : Math.max(1, Math.ceil(w / R.gabinete.modMax))
    for (let j = 0; j < k; j++) out.push({ x: x0 + (j * w) / k, w: w / k, cuba })
  }
  return out
}

function montarBancada(L, c) {
  const R = REGRAS, b = c.b, els = [], topo = c.topo, madeira = A_.tampo === 'madeira'
  const e = madeira ? 40 : R.bancada.pedra, P = b.P
  const yg = topo - e, A = c.modo === 'apoio' ? Math.min(R.gabinete.A, yg - 250) : R.gabinete.A, y0 = yg - A
  const n = Math.max(1, Math.ceil(b.L / R.gabinete.modMax)), w = b.L / n
  const g = A_.gabinete
  // r2: o módulo da cuba fica centrado no sifão (o vão entre dois módulos nunca cai embaixo da cuba)
  const mods = RODADA >= 2 ? modulosDaCuba(L, b) : Array.from({ length: n }, (_, k) => ({ x: k * w, w, cuba: false }))
  c.juntasGabinete = g === 'metalon' || g === 'aberto' ? [] : mods.slice(1).map((m) => b.s0 + m.x)
  const exp = { ini: b.s0 > 1, fim: b.s1 < b.p.comprimento - 1 }
  if (g === 'metalon') {
    // quadro de metalon suspenso: montantes na frente, travessas embaixo, prateleira de madeira e gaveta no alto
    const t = 30
    for (const x of [0, b.L - t]) els.push(barra(`gm${x}`, 'vertical', x, 180, P - t, yg - 180, t), barra(`gl${x}`, 'profundidade', x, 180, 0, P - t, t))
    els.push(barra('gmf', 'horizontal', t, 180, P - t, b.L - 2 * t, t))
    els.push({ ...PAINEL, id: 'gpr', orient: 'horizontal', x: t, y: 210, z: 0, L: b.L - 2 * t, A: 25, P: P - t, e: 25, cor: 'madeira' })
    for (let k = 0; k < n; k++) els.push({ ...CAIXA, ...GAV, id: `gg${k}`, tipo: 'gaveteiro', x: t + k * ((b.L - 2 * t) / n), y: yg - 220, z: 0, L: (b.L - 2 * t) / n, A: 220, P: P - t, R: 0, G: 1, puxModelo: A_.pux, cor: 'frente' })
  } else if (g === 'aberto') {
    // rústico: laterais de madeira até o chão... não: suspenso, gaveta no alto e prateleira aberta para as toalhas
    els.push({ ...PAINEL, id: 'gla', orient: 'lateral', x: 0, y: 180, z: 0, L: 40, A: yg - 180, P, e: 40, cor: 'madeira' }, { ...PAINEL, id: 'glb', orient: 'lateral', x: b.L - 40, y: 180, z: 0, L: 40, A: yg - 180, P, e: 40, cor: 'madeira' })
    els.push({ ...PAINEL, id: 'gpr', orient: 'horizontal', x: 40, y: 180, z: 0, L: b.L - 80, A: 40, P, e: 40, cor: 'madeira' })
    for (let k = 0; k < n; k++) els.push({ ...CAIXA, ...GAV, id: `gg${k}`, tipo: 'gaveteiro', x: 40 + k * ((b.L - 80) / n), y: yg - 200, z: 0, L: (b.L - 80) / n, A: 200, P, R: 0, G: 1, puxModelo: A_.pux, cor: 'madeira' })
  } else {
    mods.forEach(({ x, w, cuba }, k) => {
      const base = { ...CAIXA, id: `gc${k}`, x, y: y0, z: 0, L: w, A, P, R: 0, puxModelo: A_.pux, cor: corFrente() }
      const ultimo = k === mods.length - 1
      if (g === 'shaker') {
        const soCuba = RODADA >= 2 ? cuba : c.b.L > 1000 && L.cuba.centros.some((cs) => cs - b.s0 > x && cs - b.s0 < x + w)
        els.push(soCuba ? { ...base, tipo: 'caixa', n: w > 600 ? 2 : 1, N: 0, puxModelo: A_.puxPorta, frente: 'shaker', molModelo: A_.mol } : { ...base, ...GAV, tipo: 'gaveteiro', G: 2, frente: 'shaker', molModelo: A_.mol })
      } else if (g === 'curvo') {
        els.push({ ...base, ...GAV, tipo: 'gaveteiro', G: 2, raio: (k === 0 && exp.ini) || (ultimo && exp.fim) ? 150 : 0 })
      } else els.push({ ...base, ...GAV, tipo: 'gaveteiro', G: cuba && RODADA >= 2 ? 1 : 2, ...(cuba && RODADA >= 2 ? { sifao: true, ...(RODADA >= 8 && c.modo === 'embutir' ? { travessas: true } : {}) } : {}) })
      if (g === 'ripado' || g === 'frisado') els.push({ ...PAINEL, id: `gr${k}`, orient: 'vertical', x: x + 4, y: y0 + 4, z: P + 2, L: w - 8, A: A - 8, P: 14, e: 14, ripado: true, ripaL: g === 'frisado' ? 22 : 20, ripaV: g === 'frisado' ? 6 : 12, cor: g === 'frisado' ? undefined : 'madeira' })
    })
  }
  // tampo: pedra inteira com o furo da cuba de embutir; madeira para o rústico e o japandi
  const furo = c.modo === 'embutir' && !L.cuba.dupla
  const tampo = { ...PAINEL, id: 'tp', orient: 'horizontal', x: 0, y: yg, z: 0, L: b.L, A: e, P: P + (madeira ? 0 : 10), e, rodabanca: madeira ? 0 : 80,
    ...(madeira ? { cor: 'madeira' } : { mat: 'pedra', pedra: A_.pedra }), ...(furo ? { cuba: RODADA >= 8 ? 'banho' : 'simples', cubaX: L.cuba.centros[0] - b.s0, cubaZ: RODADA >= 4 ? (90 + Math.min(90 + R.cuba.Pbacia, P - 30)) / 2 : 280 } : {}) }
  if (g === 'curvo') Object.assign(tampo, { raio: 150, cantos: 'frente' })
  const Pc = RODADA >= 4 ? Math.min(90 + R.cuba.Pbacia, P - 30) : 90 + R.cuba.Pbacia
  if (RODADA >= 8 && c.modo === 'embutir' && !madeira) {
    // r8: recorte do tamanho da bacia (a aba de 25 da cuba cobre a borda); cuba dupla = pedra em duas peças, um furo em cada
    const furoDe = (cs, x0) => ({ cuba: 'banho', cubaX: cs - b.s0 - x0, cubaZ: (90 + Pc) / 2, cubaW: R.cuba.L - 40, cubaD: Pc - 90 - 40 })
    if (L.cuba.dupla) {
      const meio = Math.round((L.cuba.centros[0] + L.cuba.centros[1]) / 2 - b.s0)
      els.push({ ...tampo, id: 'tp', L: meio, ...furoDe(L.cuba.centros[0], 0) }, { ...tampo, id: 'tp2', x: meio, L: b.L - meio, ...furoDe(L.cuba.centros[1], meio) })
    } else els.push({ ...tampo, ...furoDe(L.cuba.centros[0], 0) })
  } else els.push(tampo)
  for (const [k, cs] of L.cuba.centros.entries()) {
    els.push({ ...APARELHO, id: `cu${k}`, ap: RODADA >= 8 ? 'cubamodelo' : 'cubabanho', modelo: c.modo === 'embutir' ? 'retangular' : A_.cubaModelo, modo: c.modo, redonda: !!A_.cubaRedonda, metal: A_.metal, torneiraParede: !!A_.torneiraParede, pedraP: P, x: cs - b.s0 - R.cuba.L / 2, y: topo, z: 0, L: R.cuba.L, A: 300, P: Pc })
  }
  if (A_.parede) els.push({ ...APARELHO, id: 'rv', ap: 'parede', rev: A_.parede, ...(A_.parede === 'tijolo' ? { juntas: true } : {}), x: 0, y: topo, z: -9, L: b.L, A: L.pe - topo, P: 9 })
  return { mv: mv('Bancada com gabinete', b.p.letra, b.s0, b.L, topo, P, 'Lavar e guardar a higiene'), els }
}

function montarAlto(L, x, i) {
  const R = REGRAS, els = [], A = x.y1 - x.y0, Lw = x.s1 - x.s0
  const exp = { ini: x.s0 > 1, fim: x.s1 < x.p.comprimento - 1 }
  const comTesteira = (P) => { if (x.y1 < L.pe - 1) els.push(...testeira(`t${i}`, Lw, x.y1, L.pe - x.y1, P, exp)) }
  if (x.tipo === 'espelheira') {
    const cor = A_.espelho.moldura === 'madeira' ? 'madeira' : undefined
    const juntas = []
    if (RODADA >= 2) {
      // r2: uma coluna de espelho centrada em cada cuba (quem se olha não vê a junta das portas), as sobras em colunas próprias
      const cols = modulosDaCuba(L, { s0: x.s0, L: Lw }).reduce((a, m) => (m.cuba || !a.length || a[a.length - 1].cuba ? [...a, { ...m }] : (a[a.length - 1].w += m.w, a)), [])
      // r3: coluna da cuba larga (> 700) vira espelho do meio de 400 centrado + duas portas estreitas nas laterais
      if (RODADA >= 3) for (let k = cols.length - 1; k >= 0; k--) {
        const m = cols[k]
        if (!m.cuba || m.w <= 700) { m.n = 1; if (!m.cuba && m.w > 650) m.n = 2; continue }
        const cs = L.cuba.centros.find((q) => q - x.s0 > m.x && q - x.s0 < m.x + m.w) - x.s0
        const a = Math.max(m.x + 150, cs - 200), z = Math.min(m.x + m.w - 150, cs + 200)
        cols.splice(k, 1, { x: m.x, w: a - m.x, n: 1 }, { x: a, w: z - a, n: 1, cuba: true }, { x: z, w: m.x + m.w - z, n: 1 })
      }
      cols.forEach((m) => { if (m.x > 1) juntas.push(x.s0 + m.x); if ((m.n ?? (m.w > 650 ? 2 : 1)) === 2) juntas.push(x.s0 + m.x + m.w / 2) })
      cols.forEach((m, k) => els.push({ ...CAIXA, id: `es${i}${k}`, tipo: 'caixa', x: m.x, y: x.y0, z: 0, L: m.w, A, P: x.P, R: 0, n: m.n ?? (m.w > 650 ? 2 : 1), N: 3, puxModelo: 'toque', cfgPortas: Array.from({ length: m.n ?? (m.w > 650 ? 2 : 1) }, () => ({ folha: 'espelho' })), cor }))
    } else {
      const n = Math.max(2, Math.round(Lw / 450))
      for (let k = 1; k < n; k++) juntas.push(x.s0 + (k * Lw) / n)
      els.push({ ...CAIXA, id: `es${i}`, tipo: 'caixa', x: 0, y: x.y0, z: 0, L: Lw, A, P: x.P, R: 0, n, N: 3, puxModelo: 'toque', cfgPortas: Array.from({ length: n }, () => ({ folha: 'espelho' })), cor })
    }
    x.juntas = juntas
    if (A_.espelho.led) els.push({ ...APARELHO, id: `el${i}`, ap: 'ledbarra', x: 30, y: x.y0 - 6, z: x.P - 60, L: Lw - 60, A: 6, P: 30 })
    comTesteira(x.P)
    return { mv: mv('Espelheira', x.p.letra, x.s0, Lw, x.y1, x.P, 'Espelho e guardar a higiene do dia a dia'), els }
  }
  if (x.tipo === 'espelho') {
    els.push({ ...APARELHO, id: `ep${i}`, ap: 'espelhobanho', formato: A_.espelho.formato, moldura: A_.espelho.moldura, led: A_.espelho.led, x: 0, y: x.y0, z: 0, L: Lw, A, P: 30 })
    return { mv: mv('Espelho', x.p.letra, x.s0, Lw, x.y1, 30, 'Espelho no eixo da cuba'), els }
  }
  if (x.tipo === 'armarioPorta') {
    const ym = 1100, n = Lw > 450 ? 2 : 1, correr = x.correr ? { abertura: 'correr' } : {}
    els.push({ ...CAIXA, id: `ap${i}`, tipo: 'caixa', x: 0, y: x.y0, z: 0, L: Lw, A: ym - x.y0, P: x.P, R: 0, n: x.correr ? 2 : n, N: 1, puxModelo: A_.puxPorta, cor: corFrente(), ...correr, ...(A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {}) })
    els.push({ ...CAIXA, id: `aq${i}`, tipo: 'caixa', x: 0, y: ym, z: 0, L: Lw, A: x.y1 - ym, P: x.P, R: 0, n: x.correr ? 2 : n, N: 4, puxModelo: A_.puxPorta, cor: corFrente(), ...correr, ...(A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {}) })
    comTesteira(x.P)
    return { mv: mv('Armário ao lado da porta', x.p.letra, x.s0, Lw, x.y1, x.P, 'Papel, toalhas de rosto e limpeza'), els }
  }
  if (x.tipo === 'torre') {
    const ym = 1100
    els.push({ ...CAIXA, id: `tb${i}`, tipo: 'caixa', x: 0, y: x.y0, z: 0, L: Lw, A: ym - x.y0, P: x.P, R: 0, n: 1, N: 1, puxModelo: A_.puxPorta, cor: corFrente(), ...(A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {}) })
    els.push({ ...CAIXA, id: `tc${i}`, tipo: 'caixa', x: 0, y: ym, z: 0, L: Lw, A: x.y1 - ym, P: x.P, R: 0, n: 1, N: 4, puxModelo: A_.puxPorta, cor: corFrente(), ...(A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {}) })
    comTesteira(x.P)
    return { mv: mv('Torre de toalhas', x.p.letra, x.s0, Lw, x.y1, x.P, 'Toalhas, papel e limpeza'), els }
  }
  if (x.tipo === 'aereoVaso') {
    els.push({ ...CAIXA, id: `av${i}`, tipo: 'caixa', x: 0, y: x.y0, z: 0, L: Lw, A, P: x.P, R: 0, n: Lw > 600 ? 2 : 1, N: 2, puxModelo: A_.puxPorta, cor: corFrente(), ...(A_.mol ? { frente: 'shaker', molModelo: A_.mol } : {}) })
    comTesteira(x.P)
    return { mv: mv('Armário sobre o vaso', x.p.letra, x.s0, Lw, x.y1, x.P, 'Toalhas e papel'), els }
  }
  if (x.tipo === 'prateleiras') {
    for (const [k, y] of [x.y0, x.y0 + 380].entries()) {
      els.push({ ...PAINEL, id: `pp${k}`, orient: 'horizontal', x: 0, y, z: 0, L: Lw, A: 30, P: x.P, e: 30, cor: 'madeira' })
      if (A_.gabinete === 'metalon') for (const xx of [60, Lw - 90]) els.push(barra(`pb${k}${xx}`, 'profundidade', xx, y - 30, 0, x.P - 20, 30), barra(`pv${k}${xx}`, 'vertical', xx, y - 230, 0, 200, 30))
      else for (const xx of [60, Lw - 100]) els.push({ ...PAINEL, id: `pm${k}${xx}`, orient: 'lateral', x: xx, y: y - 160, z: 0, L: 40, A: 160, P: x.P - 60, e: 40, cor: 'madeira' })
    }
    return { mv: mv('Prateleiras sobre o vaso', x.p.letra, x.s0, Lw, x.y1, x.P, 'Toalhas à mostra'), els }
  }
  // nicho aberto com LED
  const ladoRip = A_.ripado
  els.push({ ...CAIXA, id: `ni${i}`, tipo: 'caixa', x: 0, y: x.y0, z: ladoRip ? 20 : 0, L: Lw, A, P: x.P, R: 0, n: 0, N: ladoRip ? 2 : 0, raio: ladoRip ? Lw / 2 - 1 : 0, cor: 'madeira' })
  els.push({ ...APARELHO, id: `nl${i}`, ap: 'ledbarra', x: 40, y: x.y1 - 30, z: (ladoRip ? 20 : 0) + 20, L: Lw - 80, A: 6, P: x.P - 40 })
  return { mv: mv('Nicho aberto com LED', x.p.letra, x.s0, Lw, x.y1, x.P, 'Toalhas de rosto e objetos'), els }
}

function montarFixos(L, c) {
  const R = REGRAS, V = L.vaso, bx = L.box, partes = []
  // vaso: ducha e papeleira na parede, do lado sem bancada. Normal: até 260 além da louça; junto: papeleira ao lado
  // da caixa, até 200. Nunca dentro do box nem embaixo da bancada; sem lugar nos dois lados, fica o lado preferido
  const bancadaLado = c.b.p === V.p ? (c.b.s0 >= V.s ? 'dir' : 'esq') : 'dir'
  const meia = R.vaso.L / 2, rb = ret(c.b.p, c.b.s0, c.b.s1, 0, c.b.P, 'bancada')
  const cabe = (lado, ext) => {
    const [a, b] = lado === 'dir' ? [V.s + meia, V.s + meia + ext] : [V.s - meia - ext, V.s - meia]
    const r = ret(V.p, a, b, 0, 120, 'acessórios do vaso')
    return a >= 0 && b <= V.p.comprimento && !cruza(r, bx.r) && !cruza(r, rb)
  }
  const preferido = bancadaLado === 'dir' ? 'esq' : 'dir', outro = preferido === 'dir' ? 'esq' : 'dir'
  const [ac, junto] = [[preferido, 260], [outro, 260], [preferido, 200], [outro, 200]].find(([l, e]) => cabe(l, e))?.map((v, k) => (k ? v < 260 : v)) || [preferido, false]
  const zr = recuoDoVaso()
  const elsV = [{ ...APARELHO, id: 'vs', ap: 'vasobanho', metal: A_.metal, acessorios: ac, ...(junto ? { acessoriosJunto: true } : {}), x: 0, y: 0, z: zr, L: R.vaso.L, A: R.vaso.A, P: R.vaso.P }]
  if (A_.ripado) {
    // r2: o ripado vai do vizinho ao vizinho (bancada, vidro do box), nunca atrás do gabinete
    let a = V.s - 450, z = V.s + 450
    if (RODADA >= 2) {
      if (c.b.p === V.p) { if (c.b.s0 >= V.s) z = Math.min(z, c.b.s0); else a = Math.max(a, c.b.s1) }
      const vb = ret(V.p, 0, V.p.comprimento, 0, 30, 'x')
      if (bx.p !== V.p && cruza(vb, bx.r)) { const sb = V.p.local([bx.r.x0 + 1, bx.r.z0 + 1])[0], sb2 = V.p.local([bx.r.x1 - 1, bx.r.z1 - 1])[0]; const lim = [sb, sb2].sort((p, q) => p - q); if (lim[1] <= V.s) a = Math.max(a, lim[1]); else z = Math.min(z, lim[0]) }
    }
    c.ripado = { a, z }
    elsV.unshift({ ...APARELHO, id: 'rp', ap: 'ripadoparede', ripaL: 40, ripaV: 15, x: a - (V.s - R.vaso.L / 2), y: 0, z: 0, L: z - a, A: L.pe, P: 20 })
  }
  partes.push({ mv: mv('Vaso sanitário', V.p.letra, V.s - R.vaso.L / 2, R.vaso.L, R.vaso.A, R.vaso.P, 'Vaso com ducha e papeleira'), els: elsV })
  const Lb = bx.s1 - bx.s0
  const chuveiroX = Lb / 2
  if (!L.lavabo) partes.push({ mv: mv('Box', bx.p.letra, bx.s0, Lb, 2000, bx.prof, 'Box com nicho'), els: [{ ...APARELHO, id: 'bx', ap: 'boxbanho', metal: A_.metal, ladoVidro: bx.ladoVidro, porta: bx.porta, chuveiroX, nicho: { ...c.nichoBox, led: A_.espelho.led }, x: 0, y: 0, z: 0, L: Lb, A: 2000, P: bx.prof }] })
  if (c.toalheiro) partes.push({ mv: mv('Toalheiro', c.toalheiro.p.letra, c.toalheiro.s0, R.toalheiro.L, R.toalheiro.y + 80, 100, L.lavabo ? 'Toalha de rosto ao lado da cuba' : 'Toalha ao sair do banho'), els: [{ ...APARELHO, id: 'tl', ap: 'toalheiro', metal: A_.metal, x: 0, y: R.toalheiro.y, z: 0, L: R.toalheiro.L, A: 80, P: 100 }] })
  return partes
}

/** Pontos elétricos e hidráulicos que o banheiro pede. */
function pontos(L, c) {
  const novos = [], atendidos = []
  if (c.tomada) novos.push({ tipo: 'tomada', para: 'secador e barbeador (ao lado do espelho)', parede: c.tomada.p.letra, x: Math.round(c.tomada.s), altura: c.tomada.y, xz: c.tomada.xz })
  const led = c.altos.some((a) => a.tipo === 'espelheira') ? 'LED da espelheira' : A_.espelho.led ? 'LED do espelho' : null
  if (led) { const a = c.altos[0], s = (a.s0 + a.s1) / 2; novos.push({ tipo: 'tomada', para: led, parede: a.p.letra, x: Math.round(s), altura: Math.round(a.y1 - 50), xz: a.p.mundo(s, 0) }) }
  if (L.cuba.dupla) atendidos.push('esgoto preparado para duas cubas')
  if (c.modo === 'apoio' && A_.torneiraParede) novos.push({ tipo: 'agua', para: 'torneira de parede (ponto a 1.040)', parede: c.b.p.letra, x: Math.round(L.cuba.s), altura: 1040, xz: c.b.p.mundo(L.cuba.s, 0) })
  return { novos, atendidos, existentes: L.pontos.map((o) => ({ tipo: o.tipo, parede: o.letra, x: o.x, altura: o.altura, xz: o.xz })) }
}

function ocupacao(L, c) {
  const out = [{ tipo: 'bancada', zona: 'lavar', pe: [c.b.pe], usos: c.b.usos, abert: [c.b.abert] }]
  for (const g of c.guardar) out.push({ tipo: g.tipo, zona: g.tipo === 'torre' || g.tipo === 'armarioPorta' ? 'guardar' : 'alto', pe: [g.pe || g.r], usos: [], abert: g.abert ? [g.abert] : [] })
  for (const a of c.altos) out.push({ tipo: a.tipo, zona: 'alto', pe: [ret(a.p, a.s0, a.s1, 0, a.P, a.tipo)], usos: [], abert: [] })
  out.push({ tipo: 'vaso', zona: 'fixo', pe: [L.vaso.pe], usos: [L.vaso.uso], abert: [] })
  if (!L.lavabo) out.push({ tipo: 'box', zona: 'box', pe: [L.box.r], usos: [L.box.entrada], abert: [] })
  return out
}

export function montar(c, L, estilo, rodada = Infinity) {
  A_ = { ...acabamentoBanho(estilo, rodada), estilo }; RODADA = rodada; L_ = L
  const partes = [montarBancada(L, c), ...c.altos.map((x, i) => montarAlto(L, x, i)), ...c.guardar.map((x, i) => montarAlto(L, x, 10 + i)), ...montarFixos(L, c)]
  if (A_.mol) for (const p of partes) for (const e of p.els) if ((e.tipo === 'caixa' || e.tipo === 'gaveteiro') && !e.cfgPortas && e.n !== 0) Object.assign(e, { frente: 'shaker', molModelo: A_.mol })
  c.eletrica = pontos(L, c)
  const obst = [c.b.pe, L.vaso.pe, ...(L.lavabo ? [] : [L.box.r]), ...c.guardar.filter((g) => g.pe).map((g) => g.pe)]
  const alvos = [...c.b.usos, L.vaso.uso, ...(L.lavabo ? [] : [L.box.entrada]), ...c.guardar.filter((g) => g.abert).map((g) => g.abert)]
  const circ = circulacao(L, obst, alvos)
  // câmera: do canto oposto à bancada, olhando para ela
  const [tx, tz] = c.b.p.mundo((c.b.s0 + c.b.s1) / 2, 0), [cx, cz] = centroDoComodo(L.caixa)
  let [ax, az] = [tx, tz]
  // r3: a câmera fica no canto que deixa no fundo as paredes de bancada (3), vaso (2), box e torre (1); peça alta na parede da frente tampa a cena (-2)
  if (RODADA >= 3) {
    const peso = (i) => (c.b.p.i === i ? 3 : 0) + (L.vaso.p.i === i ? 2 : 0) + (L.box.p.i === i ? 1 : 0) + c.guardar.filter((g) => g.p.i === i && (g.tipo === 'torre' || g.tipo === 'armarioPorta')).length
    const tampa = (i) => c.guardar.filter((g) => g.p.i === i && (g.tipo === 'torre' || g.tipo === 'armarioPorta')).length * 2 + (L.box.p.i === i && L.box.ladoVidro !== 'nenhum' ? 0 : L.box.p.i === i ? 1 : 0)
    let melhor = null
    const np = L.ps.length
    for (let i = 0; i < np; i++) {
      const j = (i + 1) % np, n = peso(i) + peso(j) - tampa((i + 2) % np) - tampa((i + 3) % np)
      if (!melhor || n > melhor.n) melhor = { n, canto: L.ps[j].mundo(0, 0) }
    }
    // r11: no lavabo o armário ao lado da porta tampa a bancada se a câmera vem do canto dele; o fundo é a parede da bancada e a da porta
    const ap = RODADA >= 11 && c.guardar.find((g) => g.tipo === 'armarioPorta')
    if (ap) { const i = ap.s1 > ap.p.comprimento - 1 ? ap.p.i : (ap.p.i + np - 1) % np; melhor.canto = L.ps[(i + 1) % np].mundo(0, 0) }
    ;[ax, az] = melhor.canto
  }
  const bruto = ((Math.atan2(cx - ax, cz - az) * 180) / Math.PI + 360) % 360
  return {
    camera: { yaw: Math.round((bruto + 10) % 360), pitch: 28 },
    cores: { id: estilo, ...A_.cores, ...(A_.testeiraCor ? { contraste: A_.testeiraCor } : {}) },
    arranjo: { resumo: 'Motor sem IA (banheiro)', moveis: partes.map((x) => x.mv) },
    moveis: partes.map((x) => x.els),
    ocupacao: ocupacao(L, c),
    circulacao: { ok: circ.ok, falta: circ.falta, celulas: circ.celulas, g: circ.g },
    zonas: L.zonas.map((q) => ({ tipo: q.tipo, ...q.r })),
    nicho: c.nichoBox,
    toalheiro: c.toalheiro ? ret(c.toalheiro.p, c.toalheiro.s0, c.toalheiro.s1, 0, 100, 'toalheiro') : null,
  }
}

// ---------- 8. verificador de falhas: o que um projetista apontaria ----------
export function falhas(c, L, m) {
  const R = REGRAS, out = [], limites = []
  const b = c.b
  // frente da cuba e do vaso
  for (const u of b.usos) { const f = falhaNaAbertura(L, u, c.guardar.filter((g) => g.pe).map((g) => ({ tipo: 'peca', r: g.pe }))); if (f) out.push(`Frente da cuba: ${f}`) }
  if (b.semi && A_.cuba !== 'semi') limites.push(RODADA >= 4 ? 'bancada rasa (cuba de embutir rasa): com a funda a frente da cuba ficaria abaixo de 600' : 'bancada rasa (semiencaixe): com a funda a frente da cuba ficaria abaixo de 600')
  if (b.falhaAbert) out.push(`Gavetas do gabinete: ${b.falhaAbert}`)
  // r4 (Pedro): pia maior que o armário fica estranho; a cuba (e a pedra) não passam da caixa do gabinete
  if (RODADA >= 4) {
    if (c.modo === 'semi') out.push('cuba de semiencaixe passa da frente do armário')
    for (const cs of L.cuba.centros) if (cs - REGRAS.cuba.L / 2 < b.s0 || cs + REGRAS.cuba.L / 2 > b.s1) out.push('cuba passa da ponta do armário')
  }
  for (const g of c.guardar.filter((x) => x.pe)) {
    if (cruza(g.pe, L.vaso.lateral) || cruza(g.pe, L.vaso.uso)) out.push(`${g.tipo} invade a zona do vaso`)
    if (cruza(g.pe, L.box.umido)) out.push(`${g.tipo} a menos de 300 do box`)
    if (g.abert && !g.correr && L.zonas.some((q) => q.tipo === 'giro' && cruza(q.r, g.abert))) out.push(`porta da ${g.tipo} bate no giro da porta do banheiro`)
  }
  // ergonomia e teto
  for (const x of [...c.altos, ...c.guardar]) {
    if (['espelheira', 'torre', 'aereoVaso'].includes(x.tipo) && L.pe - x.y1 > R.testeira.max) out.push(`${x.tipo} para a ${L.pe - x.y1} do teto (testeira > 150)`)
    if (['espelheira', 'aereoVaso'].includes(x.tipo) && x.y0 > R.ergonomia.portaInicio) out.push(`${x.tipo}: porta começa acima de 1.900`)
  }
  // espelho no eixo da cuba e na altura certa
  for (const [k, cs] of L.cuba.centros.entries()) {
    const e = c.altos.length === L.cuba.centros.length ? c.altos[k] : c.altos[0]
    if (e.tipo === 'espelho' && Math.abs((e.s0 + e.s1) / 2 - cs) > R.cuba.eixoTol) out.push('espelho fora do eixo da cuba')
    const d = e.y0 - c.topo, [f0, f1] = faixaDoEspelho(c.modo)
    if (d < f0 || d > f1) out.push(`espelho a ${d} da pedra (faixa ${f0}-${f1})`)
  }
  // junta de módulos embaixo da cuba (o sifão passa nela) e junta de portas da espelheira no eixo de quem se olha
  for (const cs of L.cuba.centros) {
    if ((c.juntasGabinete || []).some((j) => Math.abs(j - cs) < 250)) out.push('junta de dois módulos do gabinete embaixo da cuba (sifão no meio das gavetas)')
    for (const a of c.altos.filter((x) => x.tipo === 'espelheira')) if ((a.juntas || []).some((j) => Math.abs(j - cs) < 150)) out.push('junta das portas da espelheira no eixo da cuba (corta o rosto no espelho)')
  }
  if (c.ripado && c.b.p === L.vaso.p && c.ripado.z > c.b.s0 + 1 && c.ripado.a < c.b.s1 - 1) out.push('ripado do vaso passa atrás da bancada')
  const preferida = RODADA >= 5 ? (A_.guardar.find((t) => t !== 'torre') || 'torre') : A_.guardar[0]
  if (L.lavabo && RODADA >= 11) { if (!c.guardar.some((g) => g.tipo === 'armarioPorta')) out.push(`lavabo sem o armário ao lado da porta: ${c.recusas.armarioPorta || 'não entrou'}`) }
  else if (!c.guardar.some((g) => g.tipo === preferida) && !(c.recusas[preferida] || '').includes('vão')) out.push(`estilo sem a peça de guardar preferida (${preferida}): ${c.recusas[preferida] || 'não entrou'}`)
  // vão morto entre peças altas da mesma parede (mesma faixa de altura) e até a parede
  const altos = [...c.altos.filter((a) => a.tipo === 'espelheira'), ...c.guardar.filter((g) => (g.tipo === 'aereoVaso' && RODADA < 10) || g.tipo === 'torre')]
  if (RODADA >= 10) for (const g of c.guardar.filter((x) => x.tipo === 'aereoVaso')) if (g.L > Math.round(R.vaso.L * 0.96) + 1) out.push(`armário sobre o vaso de ${Math.round(g.L)} mais largo que a caixa de descarga`)
  for (const a of altos) for (const o of altos) if (a !== o && a.p === o.p && o.s0 >= a.s1 && o.s0 - a.s1 > 1 && o.s0 - a.s1 < R.vaoMorto && a.y1 > o.y0 && o.y1 > a.y0) out.push(`vão de ${Math.round(o.s0 - a.s1)} entre ${a.tipo} e ${o.tipo}`)
  // circulação
  if (!m.circulacao.ok) out.push(`sem passagem de 600 até: ${m.circulacao.falta.join(', ')}`)
  // guardar
  const alvoV = c.alvo ?? 120
  if (c.volume < alvoV) (RODADA >= 6 && c.recusas.torre?.includes('pequeno') ? limites : out).push(`guarda só ${c.volume} litros de toalhas (pedido ${alvoV})${RODADA >= 6 && c.recusas.torre?.includes('pequeno') ? ': banheiro pequeno demais para torre' : ''}`)
  if (!c.toalheiro) out.push('sem lugar para o toalheiro perto do box')
  if (!c.tomada && !L.lavabo) out.push('sem tomada para secador a 600 do box')
  // estilo: a assinatura do estilo precisa aparecer
  for (const a of A_.assinatura) {
    const tem = a === 'espelheira' ? c.altos.some((x) => x.tipo === 'espelheira') : a === 'metalon' ? A_.gabinete === 'metalon' : a === 'madeira' ? A_.tampo === 'madeira' : A_.gabinete === a
    if (!tem) out.push(`estilo sem a assinatura: ${a}`)
  }
  for (const t of c.cessoes) if (!t.startsWith('bancada rasa')) limites.push(t)
  return { falhas: [...new Set(out)], limites }
}
