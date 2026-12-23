// Motor do quarto de casal (sem IA): lê a planta, marca as zonas, lista onde cada função cabe,
// combina, dá nota e monta os móveis com as peças do montador. Veio das rodadas aprovadas.
import { paredesDoComodo } from '../../gerador/espaco.js'
import { normalizar } from '../../planta.js'
import { caixaDoComodo, celulaDaPorta, espessuraDe, mascaraDoComodo, noComodo, trechosLivres } from '../comum/comodo.js'
import { REGRAS } from './regras.js'
import { acabamento } from '../comum/estilos.js'
import { fichasDaGuarda, montarGuarda } from './fichaGuarda.js'
import { FORMATOS_GUARDA, formatarGuarda } from './formatosGuarda.js'
import { FORMATOS_MESA, formatarMesa, sobraDoArco } from './formatosMesa.js'
import { espelhoDaPenteadeira, estruturaDoFormato, prateleirasDaMesa } from './pecasMesa.js'
import { FORMATOS_CAMA, formatarCama } from './formatosCama.js'
import { apoioDoNicho, comoda, ladosDaCabeceira, ponte } from './pecasCama.js'
import { FORMATOS_ESTANTE, avancoDasPrateleiras, avisarEstante, comRegua, formatoDaEstante, medidasDaEstante, pecasDaTorre, pecasDoArmarioBaixo } from './formatosEstante.js'
import { FORMATOS_TV, formatarTv } from './formatosTv.js'

const E = 18
export const PAINEL = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
export const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
export const APARELHO = { tipo: 'aparelho', escuro: false, chamine: false, domo: false, cols: 5, rows: 3, vazias: [], chaise: 'nenhuma', couro: false, rev: 'tijolo', rot: 0 }

// ---------- geometria vista de cima ----------
export const ret = (p, s0, s1, d0, d1, nome) => {
  const pts = [p.mundo(s0, d0), p.mundo(s1, d0), p.mundo(s0, d1), p.mundo(s1, d1)]
  return { nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) }
}
const cruza = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.z0 < b.z1 - 1 && b.z0 < a.z1 - 1
const algum = (as, bs) => as.some((a) => bs.some((b) => cruza(a, b)))
const normal = (p) => { const [a, b] = [p.mundo(0, 0), p.mundo(0, 1)]; return [b[0] - a[0], b[1] - a[1]] }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]

/** 1. Leitura da planta: paredes, caixa do cômodo e o mapa de zonas. */
export function lerPlanta(planta, R = REGRAS) {
  const pl = normalizar(planta), ps = paredesDoComodo(pl)
  const caixa = caixaDoComodo(pl.cantos)
  const zonas = { proibido: [], soBaixo: [], janelas: [] }
  for (const o of pl.aberturas) {
    const p = ps[o.parede]
    if (o.tipo === 'porta') {
      zonas.proibido.push(ret(p, o.x, o.x + o.largura, 0, o.largura, 'giro da porta'))
      zonas.proibido.push(ret(p, o.x - R.porta.batente, o.x + o.largura + R.porta.batente, 0, R.porta.fundoBatente, 'batente'))
      // entrada: nada alto na frente de quem entra; móvel baixo pode, desde que sobre a passagem
      zonas.soBaixo.push(ret(p, o.x, o.x + o.largura, 0, R.porta.entrada, 'entrada'))
      zonas.portas = [...(zonas.portas || []), { p, s0: o.x, s1: o.x + o.largura, faixa: ret(p, o.x, o.x + o.largura, 0, R.porta.entrada, 'entrada') }]
      zonas.soBaixo.push(ret(p, o.x - R.porta.ladoDaPorta, o.x + o.largura + R.porta.ladoDaPorta, 0, R.porta.fundoLado, 'lado da porta'))
    } else if (o.tipo === 'janela') {
      zonas.janelas.push({ parede: p.letra, n: normal(p), peitoril: o.peitoril, centro: o.x + o.largura / 2, r: ret(p, o.x, o.x + o.largura, 0, R.janela.fundo, 'janela') })
    }
  }
  // pontos da planta (tomadas, interruptores...) no mundo, com a parede e a posição nela
  const pontos = (pl.pontos || []).map((o) => ({ ...o, letra: ps[o.parede].letra, xz: ps[o.parede].mundo(o.x, 0) }))
  return { pl, ps, caixa, zonas, pontos, pe: pl.pe_direito, tvFormato: FORMATOS_TV.includes(planta.tvFormato) ? planta.tvFormato : null, guardaFormato: FORMATOS_GUARDA.includes(planta.guardaFormato) ? planta.guardaFormato : null, guardaCompacta: planta.guardaCompacta === true, portaCantoMaior: planta.portaCantoMaior === true, mesaFormato: FORMATOS_MESA.includes(planta.mesaFormato) ? planta.mesaFormato : null, camaFormato: FORMATOS_CAMA.includes(planta.camaFormato) ? planta.camaFormato : null, estanteFormato: FORMATOS_ESTANTE.includes(planta.estanteFormato) ? planta.estanteFormato : null }
}

const dentro = noComodo

/** O item respeita o cômodo e as zonas da planta? Devolve o motivo quando não. */
export function falhaNaPlanta(L, it) {
  if (!it.pe.every((r) => dentro(L.caixa, r)) || !it.usos.every((r) => dentro(L.caixa, r)) || !(it.fino || []).every((r) => dentro(L.caixa, r))) return 'fora do cômodo'
  for (const z of L.zonas.proibido) if (algum([...it.pe, ...(it.fino || [])], [z])) return z.nome
  if (it.topo > REGRAS.baixoAte && it.prof > REGRAS.painelAte) for (const z of L.zonas.soBaixo) if (algum(it.pe, [z])) return z.nome
  for (const j of L.zonas.janelas) if (it.topo > j.peitoril && algum([...it.pe, ...(it.fino || [])], [j.r])) return 'janela'
  return null
}

// ---------- 2. soluções de cada função (onde cabem) ----------
export function camas(L, sol) {
  const f = sol.funcoes.find((x) => x.id === 'dormir'), R = REGRAS.cama
  const bw = f.cama.largura, bl = f.cama.comprimento + R.cabeceira, out = []
  // sem criados no pedido: a cama vai sozinha, encostada na parede
  const larguras = f.criados?.quantidade === 0 ? [0] : R.criados
  for (const p of L.ps) for (const c of larguras) {
    const W = bw + 2 * c
    for (let s = W / 2; s + W / 2 <= p.comprimento; s += REGRAS.passo) {
      const b0 = s - bw / 2, b1 = s + bw / 2
      const pe = [ret(p, b0, b1, 0, bl, 'cama'), ...(c ? [ret(p, b0 - c, b0, 0, R.profCriado, 'criado'), ret(p, b1, b1 + c, 0, R.profCriado, 'criado')] : [])]
      const usos = [ret(p, b0 - R.lado, b0, R.profCriado, bl, 'lado da cama'), ret(p, b1, b1 + R.lado, R.profCriado, bl, 'lado da cama'), ret(p, b0, b1, bl, bl + R.pe, 'pé da cama')]
      const base = { tipo: 'cama', bw, bc: f.cama.comprimento, p, parede: p.letra, s, s0: s - W / 2, s1: s + W / 2, c, prof: bl, pe, usos, recuo: 0, cede: c && c < R.criadoBom ? [`criados de ${c} mm`] : [] }
      const j = L.zonas.janelas.find((x) => x.parede === p.letra)
      if (!j) { out.push({ ...base, topo: R.altura }); continue }
      // na parede da janela: só no eixo dela (até 100 mm); fora do eixo, nunca embaixo dela.
      // A cabeceira encosta na parede e a cortina desce só até o topo dela (nunca corre atrás).
      if (Math.abs(s - j.centro) > R.eixoJanela) continue
      out.push({ ...base, topo: j.peitoril - R.folgaPeitoril, cabeceiraBaixa: true, noEixoDaJanela: true })
    }
  }
  return out
}

export function guardaRoupas(L, sol, opc = {}) {
  const f = sol.funcoes.find((x) => x.id === 'guardar_roupa'), R = REGRAS.guarda, out = []
  for (const p of L.ps) for (let w = Math.min(p.comprimento, f.largura_max || R.maxLargura); w >= Math.min(opc.guardaMin ?? R.minCedido, f.largura_max || Infinity); w -= 100) {
    for (let s0 = 0; s0 + w <= p.comprimento; s0 += REGRAS.passo) {
      out.push({ tipo: 'guarda', cede: w < f.largura_min ? [`guarda-roupa de ${w} mm (pedido: ${f.largura_min})`] : [], p, parede: p.letra, s0, s1: s0 + w, L: w, prof: R.prof, topo: L.pe - R.folgaTeto, pe: [ret(p, s0, s0 + w, 0, R.prof, 'guarda-roupa')], usos: [ret(p, s0, s0 + w, R.prof, R.prof + REGRAS.frente.armario, 'frente do guarda-roupa')] })
    }
  }
  return out
}

export function mesas(L, sol) {
  const f = sol.funcoes.find((x) => x.id === 'trabalhar'), R = REGRAS.mesa, out = []
  if (!f) return out
  for (const p of L.ps) {
    // mesa nunca de frente nem de costas para a janela: só em parede perpendicular à da janela
    if (L.zonas.janelas.some((j) => Math.abs(dot(j.n, normal(p))) > 0.9)) continue
    for (let w = f.mesa.largura_max || R.maxLargura; w >= f.mesa.largura_min; w -= 100) {
      for (let s0 = 0; s0 + w <= p.comprimento; s0 += REGRAS.passo) {
        out.push({ tipo: 'mesa', cede: [], p, parede: p.letra, s0, s1: s0 + w, L: w, prof: f.mesa.profundidade, topo: R.topo, pe: [ret(p, s0, s0 + w, 0, f.mesa.profundidade, 'mesa')], usos: [ret(p, s0, s0 + w, f.mesa.profundidade, f.mesa.profundidade + REGRAS.frente.mesa, 'cadeira')] })
      }
    }
  }
  return out
}

/** TV sem cama no pedido: no meio de cada parede (e um pouco para os lados), sem distância a conferir. */
export function tvsSoltas(L, sol) {
  const f = sol.funcoes.find((x) => x.id === 'ver_tv'), R = REGRAS.tv, out = []
  const tvL = Math.round(f.polegadas * 22.14 + 10), tvA = Math.round(f.polegadas * 12.45 + 30), W = tvL + 2 * R.sobraPainel
  const rk = tvL + 2 * R.sobraRack
  for (const q of L.ps) for (const desvio of R.desvios) {
    const s0 = (q.comprimento - W) / 2 + desvio
    if (s0 < 0 || s0 + W > q.comprimento) continue
    const r0 = s0 + (W - Math.min(W, rk)) / 2
    out.push({ tipo: 'tv', p: q, parede: q.letra, s0, s1: s0 + W, L: W, rack: Math.min(W, rk), tvL, tvA, prof: R.prof, topo: R.topo, distancia: null, desvio: 0, cede: [], pe: [ret(q, r0, r0 + Math.min(W, rk), 0, R.prof, 'rack da TV')], fino: [ret(q, s0, s0 + W, 0, R.painel, 'painel da TV')], usos: [] })
  }
  return out
}

/** TV na parede de frente para os pés da cama, no eixo dela. */
export function tvDaCama(L, cama, sol) {
  const f = sol.funcoes.find((x) => x.id === 'ver_tv'), R = REGRAS.tv
  const q = L.ps.find((x) => dot(normal(x), normal(cama.p)) < -0.9)
  if (!q) return null
  const tvL = Math.round(f.polegadas * 22.14 + 10), tvA = Math.round(f.polegadas * 12.45 + 30)
  const W = tvL + 2 * R.sobraPainel
  const eixo = q.local(cama.p.mundo(cama.s, 0))[0]
  // distância dos pés da cama até a tela (a TV fica no painel, a 80 mm da parede), não até o rack
  const distancia = Math.round(q.local(cama.p.mundo(cama.s, cama.prof))[1] - R.tela)
  const out = []
  // (Pedro, 21/12) TV sempre no eixo da cama; fora do eixo só quando o painel não cabe na parede centrado
  const cabe = (d) => eixo - W / 2 + d >= 0 && eixo + W / 2 + d <= q.comprimento
  for (const desvio of cabe(0) ? [0] : R.desvios) {
    const s0 = eixo - W / 2 + desvio
    if (!cabe(desvio)) continue
    // painel fino na largura toda e rack só um pouco mais largo que a TV, centrado nela
    const rk = Math.min(W, tvL + 2 * R.sobraRack), r0 = s0 + (W - rk) / 2
    out.push({ tipo: 'tv', p: q, parede: q.letra, s0, s1: s0 + W, L: W, rack: rk, tvL, tvA, prof: R.prof, topo: R.topo, distancia, desvio, cede: desvio ? [`TV ${Math.abs(desvio)} mm fora do eixo da cama`] : [], pe: [ret(q, r0, r0 + rk, 0, R.prof, 'rack da TV')], fino: [ret(q, s0, s0 + W, 0, R.painel, 'painel da TV')], usos: [] })
  }
  return out
}

export const corpo = (it) => [...it.pe, ...(it.fino || [])]
export const compativeis = (a, b) => !algum(corpo(a), corpo(b)) && !algum(a.usos, b.pe) && !algum(b.usos, a.pe)

/**
 * Circulação: do vão da porta, alguém (corredor de 600 mm) tem que chegar à área de uso de cada
 * móvel, inclusive aos dois lados da cama. Grade de 50 mm, obstáculos inflados em 300 mm.
 */
export function acessivel(c, L) {
  const G = 50, folga = REGRAS.circulacao / 2, b = L.caixa
  const nx = Math.ceil((b.x1 - b.x0) / G), nz = Math.ceil((b.z1 - b.z0) / G)
  const livre = new Uint8Array(nx * nz), piso = b.pol && mascaraDoComodo(b, G, folga)
  const pes = [...['cama', 'tv', 'guarda', 'mesa'].flatMap((k) => corpo(c[k])), ...(c.extras || []).flatMap(corpo)]
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = b.x0 + (i + 0.5) * G, z = b.z0 + (j + 0.5) * G
    if (x - b.x0 < folga || b.x1 - x < folga || z - b.z0 < folga || b.z1 - z < folga) continue
    if (piso && !piso[i * nz + j]) continue
    if (pes.some((r) => x > r.x0 - folga && x < r.x1 + folga && z > r.z0 - folga && z < r.z1 + folga)) continue
    livre[i * nz + j] = 1
  }
  const visto = new Uint8Array(nx * nz), fila = []
  for (const d of L.zonas.portas || []) {
    const [x, z] = d.p.mundo((d.s0 + d.s1) / 2, folga + G)
    const ini = celulaDaPorta(b, livre, nx, nz, Math.floor((x - b.x0) / G), Math.floor((z - b.z0) / G))
    if (ini) { visto[ini[0] * nz + ini[1]] = 1; fila.push(ini) }
  }
  if (!fila.length) return { ok: false, falta: ['a entrada'] }
  while (fila.length) {
    const [i, j] = fila.pop()
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, k = j + dj
      if (a < 0 || k < 0 || a >= nx || k >= nz || visto[a * nz + k] || !livre[a * nz + k]) continue
      visto[a * nz + k] = 1; fila.push([a, k])
    }
  }
  const chega = (r) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (!visto[i * nz + j]) continue; const x = b.x0 + (i + 0.5) * G, z = b.z0 + (j + 0.5) * G; if (x >= r.x0 - folga && x <= r.x1 + folga && z >= r.z0 - folga && z <= r.z1 + folga) return true } return false }
  const falta = [...['cama', 'guarda', 'mesa'].map((k) => c[k]), ...(c.extras || [])].flatMap((it) => it.usos.filter((u) => !chega(u)).map((u) => u.nome))
  return { ok: !falta.length, falta }
}

/** Vãos mortos: sobra entre 1 e 450 mm entre um móvel e a parede ou entre dois móveis. */
export function vaosMortos(c, L) {
  const lim = REGRAS.vaoMorto, b = L.caixa, achados = []
  const itens = ['cama', 'tv', 'guarda', 'mesa'].map((k) => ({ k, rs: corpo(c[k]) }))
  const morto = (g) => g > 1 && g < lim
  for (const it of itens) for (const r of it.rs) {
    for (const [g, onde] of [[r.x0 - b.x0, 'parede'], [b.x1 - r.x1, 'parede'], [r.z0 - b.z0, 'parede'], [b.z1 - r.z1, 'parede']]) if (morto(g)) achados.push(`${it.k}–${onde} ${Math.round(g)} mm`)
  }
  for (let i = 0; i < itens.length; i++) for (let j = i + 1; j < itens.length; j++) for (const a of itens[i].rs) for (const o of itens[j].rs) {
    const sobX = Math.min(a.x1, o.x1) - Math.max(a.x0, o.x0), sobZ = Math.min(a.z1, o.z1) - Math.max(a.z0, o.z0)
    const gX = Math.max(o.x0 - a.x1, a.x0 - o.x1), gZ = Math.max(o.z0 - a.z1, a.z0 - o.z1)
    if ((sobZ > 0 && morto(gX)) || (sobX > 0 && morto(gZ))) achados.push(`${itens[i].k}–${itens[j].k} ${Math.round(sobZ > 0 ? gX : gZ)} mm`)
  }
  return [...new Set(achados)]
}

/** Pontos da planta: móvel de volume que cobre uma tomada (precisa mudar a elétrica) e quem tem tomada perto. */
export function pontosDaPlanta(c, L) {
  const cobre = [], perto = []
  for (const o of L.pontos) {
    for (const k of ['cama', 'tv', 'guarda', 'mesa']) {
      const it = c[k]
      if (it.parede !== o.letra) continue
      const s = o.x, dentro = s > it.s0 && s < it.s1
      if (dentro && it.prof > REGRAS.painelAte && it.topo > o.altura && k !== 'mesa') cobre.push(k === 'guarda' ? `${o.tipo} da parede ${o.letra} fica dentro do guarda-roupa (recorte no fundo)` : `${k} cobre ${o.tipo} da parede ${o.letra}`)
      if (s > it.s0 - REGRAS.tomadaPerto && s < it.s1 + REGRAS.tomadaPerto && (k !== 'guarda' || !dentro)) perto.push(`${o.tipo} perto de ${k}`)
    }
  }
  return { cobre, perto }
}

/**
 * Pontos elétricos que o quarto pede: um em cada criado, um acima do tampo da mesa e um atrás da TV.
 * Tomada que já existe a até 300 mm atende; tomada coberta pelo guarda-roupa vira recorte no fundo
 * (fica dentro do móvel, para o LED). Devolve os novos pontos para o eletricista.
 */
export function pontosEletricos(c, L) {
  const precisa = []
  const W = c.cama.bw + 2 * c.cama.c
  if (!c.cama.ausente && c.cama.c) {
    // acima do tampo: o nicho e a cômoda são mais altos que o criado
    const altura = (lado) => (c.cama.nicho ? c.cama.topo + 100 : c.cama.comoda?.lado === lado ? REGRAS.cama.formatos.alturaComoda + 100 : 650)
    precisa.push({ para: 'criado esquerdo', p: c.cama.p, s: c.cama.s0 + c.cama.c / 2, altura: altura('esq') })
    precisa.push({ para: 'criado direito', p: c.cama.p, s: c.cama.s0 + W - c.cama.c / 2, altura: altura('dir') })
  }
  if (!c.mesa.ausente) precisa.push({ para: 'mesa (acima do tampo)', p: c.mesa.p, s: (c.mesa.s0 + c.mesa.s1) / 2, altura: REGRAS.mesa.topo + 150 })
  if (!c.tv.ausente) precisa.push({ para: 'TV (atrás da tela)', p: c.tv.p, s: c.tv.eixo ?? (c.tv.s0 + c.tv.s1) / 2, altura: REGRAS.tv.tvDe + 300 })
  const novos = [], atendidos = []
  for (const n of precisa) {
    const ja = L.pontos.find((o) => o.letra === n.p.letra && Math.abs(o.x - n.s) <= REGRAS.tomadaPerto)
    if (ja) atendidos.push(`${n.para}: usa a ${ja.tipo} que já existe`)
    else novos.push({ tipo: 'tomada', para: n.para, parede: n.p.letra, x: Math.round(n.s), altura: n.altura, xz: n.p.mundo(n.s, 0) })
  }
  const recortes = L.pontos.filter((o) => o.letra === c.guarda.parede && o.x > c.guarda.s0 && o.x < c.guarda.s1)
    .map((o) => ({ tipo: o.tipo, x_no_movel: Math.round(o.x - c.guarda.s0), altura: o.altura, uso: 'recorte no fundo: a tomada fica dentro do guarda-roupa (LED, ferro, carregador)' }))
  return { novos, atendidos, recortes, existentes: L.pontos.map((o) => ({ tipo: o.tipo, parede: o.letra, x: o.x, altura: o.altura, xz: o.xz })) }
}

/** 3. Nota da combinação, com cada parcela à mostra. */
function nota(c, sol, L) {
  const P = REGRAS.pesos, g = sol.funcoes.find((x) => x.id === 'guardar_roupa')
  const parc = {
    guarda_roupa: c.guarda.ausente ? 0 : P.guarda * (Math.min(c.guarda.L, g.largura_desejada) - g.largura_min) / 100 * (c.guarda.L < g.largura_min ? 3 : 1),
    mesa: c.mesa.naoPedida ? 0 : c.mesa.ausente ? -P.semMesa : P.mesa * (Math.min(c.mesa.L, REGRAS.mesa.boa) - 1200) / 100,
    criados: c.cama.ausente || !c.cama.c ? 0 : P.criados * (c.cama.c - 400) / 50,
    tv_distancia: c.tv.ausente || c.tv.distancia == null ? 0 : c.tv.distancia < REGRAS.tv.distMin ? -P.tvPerto * (REGRAS.tv.distMin - c.tv.distancia) / 100 : c.tv.distancia > REGRAS.tv.distMax ? -P.tvRuim : P.tvBoa,
    cama_centrada: c.cama.ausente ? 0 : c.cama.noEixoDaJanela ? P.eixoJanela : -P.centro * Math.abs(c.cama.s - c.cama.p.comprimento / 2) / 100,
    vaos_mortos: -P.morto * (c.mortos = vaosMortos(c, L)).length,
    pontos: (c.pontos = pontosDaPlanta(c, L)).cobre.reduce((n, t) => n - (t.includes('recorte') ? P.recorte : P.cobreTomada), 0) + c.pontos.perto.length * P.tomadaUtil,
    cabeceira_baixa: c.cama.cabeceiraBaixa ? -P.cabeceiraBaixa : 0,
    tv_fora_do_eixo: -P.desvio * Math.abs(c.tv.desvio) / 100,
    cedeu: -P.cede * ['cama', 'guarda', 'mesa'].reduce((n, k) => n + c[k].cede.length, 0),
  }
  return { total: Math.round(Object.values(parc).reduce((s, v) => s + v, 0) * 10) / 10, parcelas: Object.fromEntries(Object.entries(parc).map(([k, v]) => [k, Math.round(v * 10) / 10])) }
}

/** Gera as combinações válidas e devolve as melhores (uma por arranjo de paredes). */
/** Mesa que não coube: some do quarto e a falta fica registrada (cede). */
const SEM_MESA = { tipo: 'mesa', ausente: true, parede: '-', s0: 0, s1: 0, L: 0, prof: 0, topo: 0, pe: [], usos: [], cede: ['sem mesa: não coube'] }
/** Mesa que o cliente não pediu: fica fora sem contar como cessão. */
const SEM_MESA_PEDIDA = { ...SEM_MESA, naoPedida: true, cede: [] }
/** Cama, TV ou guarda-roupa que o cliente tirou do pedido: fica fora sem contar como cessão. */
const tirado = (tipo) => ({ tipo, ausente: true, naoPedida: true, parede: '-', s: 0, s0: 0, s1: 0, L: 0, c: 0, bw: 0, prof: 0, topo: 0, desvio: 0, distancia: null, pe: [], usos: [], cede: [] })

/**
 * Gera o quarto. Quando nada cabe, cede na ordem combinada (uma cessão por vez, acumulando) e
 * diz o que cedeu; nunca devolve um quarto vazio sem explicar.
 */
export function gerar(planta, sol) {
  const base = gerarUma(planta, sol, {})
  if (base.melhores.length) return { ...base, cessoes: [] }
  const s = structuredClone(sol), opc = {}, feitas = []
  for (const [rotulo, aplicar, quando] of CESSOES) {
    if (quando && !quando(s)) continue
    const nome = typeof rotulo === 'function' ? rotulo(s) : rotulo
    aplicar(s, opc); feitas.push(nome)
    const r = gerarUma(planta, s, opc)
    if (!r.melhores.length) continue
    // só conta a cessão que a solução usou de fato (o resto foi só para abrir a busca)
    const c = r.melhores[0], f = (id) => sol.funcoes.find((x) => x.id === id)
    const usadas = feitas.filter((n) => (n.startsWith('mesa') ? !c.mesa.ausente && c.mesa.L < f('trabalhar').mesa.largura_min
      : n === 'sem mesa' && c.mesa.naoPedida ? false
      : n.startsWith('cama') ? !c.cama.ausente && c.cama.bw < f('dormir').cama.largura && n.includes(c.cama.bw === 1580 ? '1,58' : '1,38')
      : n.startsWith('guarda') ? !c.guarda.ausente && c.guarda.L < REGRAS.guarda.minCedido : c.mesa.ausente))
    return { ...r, cessoes: usadas, cessoesTentadas: feitas, recusasSemCeder: base.recusas }
  }
  return { ...base, cessoes: feitas }
}

const funcao = (s, id) => s.funcoes.find((x) => x.id === id)
const CESSOES = [
  ['mesa de 1,00 m (pedido: 1,20 m)', (s) => { if (funcao(s, 'trabalhar')) funcao(s, 'trabalhar').mesa.largura_min = 1000 }],
  ['cama queen, 1,58 m (pedido: king)', (s) => { funcao(s, 'dormir').cama = { tipo: 'queen', largura: 1580, comprimento: 1980 } }, (s) => funcao(s, 'dormir')?.cama.tipo === 'king'],
  [(s) => `cama de casal padrão, 1,38 m (pedido: ${funcao(s, 'dormir').cama.tipo})`, (s) => { funcao(s, 'dormir').cama = { tipo: 'casal', largura: 1380, comprimento: 1880 } }, (s) => funcao(s, 'dormir') && funcao(s, 'dormir').cama.tipo !== 'casal'],
  ['guarda-roupa a partir de 1,50 m', (s, o) => { o.guardaMin = 1500 }, (s) => !!funcao(s, 'guardar_roupa')],
  ['sem mesa', (s, o) => { o.semMesa = true }],
]

function gerarUma(planta, sol, opc) {
  const L = lerPlanta(planta)
  const recusas = {}
  const filtra = (lista) => lista.filter((it) => { const m = falhaNaPlanta(L, it); if (m) recusas[`${it.tipo}: ${m}`] = (recusas[`${it.tipo}: ${m}`] || 0) + 1; return !m })
  const cs = funcao(sol, 'dormir') ? filtra(camas(L, sol)) : [tirado('cama')]
  const gs = funcao(sol, 'guardar_roupa') ? filtra(guardaRoupas(L, sol, opc)) : [tirado('guarda')], ms = funcao(sol, 'trabalhar') ? [...filtra(mesas(L, sol)), ...(opc.semMesa ? [SEM_MESA] : [])] : [SEM_MESA_PEDIDA]
  const combos = []
  for (const cama of cs) {
    const tvs = !funcao(sol, 'ver_tv') ? [tirado('tv')] : cama.ausente ? tvsSoltas(L, sol) : tvDaCama(L, cama, sol) || []
    for (const tv of tvs) {
    if ((!tv.ausente && falhaNaPlanta(L, tv)) || !compativeis(cama, tv)) continue
    const gs2 = gs.filter((g) => compativeis(g, cama) && compativeis(g, tv))
    const ms2 = ms.filter((m) => compativeis(m, cama) && compativeis(m, tv))
    for (const g of gs2) for (const m of ms2) {
      if (!compativeis(g, m)) continue
      const c = { cama, tv, guarda: g, mesa: m }
      c.nota = nota(c, sol, L)
      combos.push(c)
    }
    }
  }
  combos.sort((a, b) => b.nota.total - a.nota.total)
  const vistos = new Set(), melhores = []
  let semCaminho = 0
  // com extras no pedido livre, guarda mais opções (também com a cama e o guarda-roupa em outro ponto da parede)
  const quantas = sol.opcoesParaExtras || 3
  const chave = (c) => `${c.cama.parede}${c.guarda.parede}${c.mesa.parede}` + (sol.opcoesParaExtras ? `|${c.cama.s0}|${c.guarda.s0}|${c.guarda.L}` : '')
  for (const c of combos) {
    const k = chave(c)
    if (vistos.has(k)) continue
    if (!acessivel(c, L).ok) { semCaminho++; continue }
    vistos.add(k); melhores.push(c)
    if (melhores.length === quantas) break
  }
  recusas['combinação: sem caminho da porta até a frente de algum móvel (só as melhores são testadas)'] = semCaminho
  return { L, melhores, total: combos.length, candidatos: { cama: cs.length, guarda: gs.length, mesa: ms.length }, recusas }
}

// ---------- 4. montagem ----------
// Acabamento por estilo: que peça leva a cor da frente (cor: 'frente') e quais puxadores.
// No industrial a madeira (freijó) fica nos painéis, tampos e nichos; o grafite só nas portas e gavetas.
let A_ = acabamento('claro')
export const METALON = { tipo: 'metalon', e: 18, tubo: 30, matPrat: 'mdf', fundoMet: false, portasMet: 0, rot: 0 }
const barra = (id, orient, x, y, z, L, tubo = 30) => ({ id, tipo: 'barra', orient, x, y, z, L, tubo, rot: 0 })
const pesPalito = (id, x, z, L, P, A) => ({ id, tipo: 'pes', x, y: 0, z, L, A, P, diam: 30, rot: 0 })
const GAV = { trilho: 'telescopico', n: 0 }
/** Papel de cor da peça: 'destaque' se o estilo pôs a cor de acento nela, senão o papel pedido. */
const tinta = (peca, padrao) => (A_.destaque?.includes(peca) ? 'destaque' : padrao)

/**
 * Painel de parede (cabeceira ou fundo da TV) no desenho do estilo:
 * ripado (padrão), liso (com raio no topo), batten (chapa lisa com réguas de 60 a cada ~400 e
 * travessa no alto, o "board and batten" americano), tabuas (tábuas largas deitadas com junta),
 * estofada (painel grosso de tecido com raio).
 */
function painelParede(pre, tipo, L, A, z, cor, raio = 0) {
  const P0 = { ...PAINEL, orient: 'vertical', y: 0, z, cor }
  if (tipo === 'liso' || tipo === 'estofada') {
    const P = tipo === 'estofada' ? 80 : 30
    return [{ ...P0, id: pre, x: 0, L, A, P, e: P, raio, cantos: raio ? 'frente' : 'todos' }]
  }
  // americano: estofado de tecido dentro de um quadro de madeira pintada (a moldura dá o ar clássico)
  if (tipo === 'estofadaQuadro') {
    const q = 70, Q = { ...P0, cor: 'frente', P: 40, e: 40 }
    return [{ ...P0, id: pre, x: q, y: q, L: L - 2 * q, A: A - 2 * q, P: 60, e: 60 },
      { ...Q, id: `${pre}qe`, x: 0, L: q, A }, { ...Q, id: `${pre}qd`, x: L - q, L: q, A },
      { ...Q, id: `${pre}qb`, x: q, L: L - 2 * q, A: q }, { ...Q, id: `${pre}qt`, x: q, y: A - q, L: L - 2 * q, A: q }]
  }
  if (tipo === 'batten') {
    const n = Math.max(2, Math.round(L / 400)), passo = (L - 60) / n
    return [{ ...P0, id: pre, x: 0, L, A, P: 12, e: 12 },
      ...Array.from({ length: n + 1 }, (_, i) => ({ ...P0, id: `${pre}r${i}`, x: i * passo, z: z + 12, L: 60, A: A - 90, P: 18, e: 18 })),
      { ...P0, id: `${pre}t`, x: 0, y: A - 90, z: z + 12, L, A: 90, P: 18, e: 18 }]
  }
  if (tipo === 'tabuas') {
    const h = REGRAS.estilo.tabua, n = Math.max(1, Math.round(A / h)), hh = A / n
    return Array.from({ length: n }, (_, i) => ({ ...P0, id: `${pre}b${i}`, x: 0, y: i * hh, L, A: hh - 6, P: 25, e: 25 }))
  }
  return [{ ...P0, id: pre, x: 0, L, A, P: 30, e: 30, ripado: true, ripaL: A_.ripaL, ripaV: A_.ripaV, raio, cantos: raio ? 'frente' : 'todos' }]
}

/**
 * Banco no pé da cama, um por estilo: estofado sobre pés (americano), tábua maciça sobre duas
 * laterais grossas (rústico) ou bloco de cantos redondos (orgânico). 400 de fundo, 450 de altura.
 */
function bancoPe(c, zc) {
  if (!c.banco && (!A_.bancoPe || c.semBanco)) return []
  const { folga, P, H } = REGRAS.cama.banco, L = c.bw - 200, x = c.c + 100, z = zc + c.bc + folga
  if ((A_.bancoPe || 'madeira') === 'madeira') return [
    { ...PAINEL, id: 'bt', orient: 'horizontal', x, y: H - 60, z, L, A: 60, P, e: 60, cor: 'madeira' },
    ...[x + 80, x + L - 140].map((xi, i) => ({ ...PAINEL, id: `bl${i}`, orient: 'lateral', x: xi, y: 0, z: z + 40, L: 60, A: H - 60, P: P - 80, e: 60, cor: 'madeira' })),
  ]
  if (A_.bancoPe === 'curvo') return [
    { ...PAINEL, id: 'bt', orient: 'horizontal', x, y: H - 80, z, L, A: 80, P, e: 80, raio: 180, cor: 'tecido' },
    // o bloco é uma caixa fechada de cantos redondos (painel de 370 não existe)
    { ...CAIXA, id: 'bb', tipo: 'caixa', x: x + 60, y: 0, z: z + 60, L: L - 120, A: H - 80, P: P - 120, R: 0, n: 0, raio: 120, cor: 'madeira' },
  ]
  return [
    { ...PAINEL, id: 'bt', orient: 'horizontal', x, y: H - 90, z, L, A: 90, P, e: 90, cor: 'tecido' },
    { ...PAINEL, id: 'bq', orient: 'horizontal', x, y: H - 130, z, L, A: 40, P, e: 40, cor: 'madeira' },
    pesPalito('bp', x, z, L, P, H - 130),
  ]
}

/** O banco no pé da cama deixa passar e abrir as portas e gavetas do que está na frente dele? */
export function bancoCabe(c, L) {
  const k = c.cama, B = REGRAS.cama.banco, a = k.s - k.bw / 2 + 100, b = k.s + k.bw / 2 - 100, fim = k.prof + B.folga + B.P
  const banco = { pe: [ret(k.p, a, b, k.prof, fim, 'banco')], usos: [ret(k.p, a, b, fim, fim + REGRAS.circulacao, 'frente do banco')] }
  return [c.tv, c.guarda, c.mesa, ...(c.extras || [])].every((o) => o.ausente || (!algum(o.pe, [...banco.pe, ...banco.usos]) && !algum(o.usos, banco.pe)))
}

/** O estrado largo do japandi, que corre por baixo dos criados, fecha a frente de algum móvel? */
function estradoAtrapalha(c) {
  const k = c.cama, lados = [[k.s0, k.s0 + k.c], [k.s1 - k.c, k.s1]].map(([a, b]) => ret(k.p, a, b, 0, k.prof, 'estrado'))
  return [c.tv, c.guarda, c.mesa, ...(c.extras || [])].some((o) => !o.ausente && (algum(o.usos, lados) || algum(o.pe, lados)))
}

/** Comprimento do tapete da cama: encurta até não entrar embaixo do rack (com o nicho, a cama anda e a folga é maior) nem no giro da porta. */
function tapeteQueCabe(c, L) {
  const R = REGRAS.cama.tapete, k = c.cama, w = Math.min(R.L, k.bw + 2 * k.c), ini = (k.recuo || 0) + REGRAS.cama.cabeceira + k.bc / 3
  const barra = [...(c.tv.ausente ? [] : c.tv.pe), ...(['L', 'tv'].includes(c.guarda.formato) ? c.guarda.pe : []), ...L.zonas.proibido.filter((z) => z.nome === 'giro da porta')]
  let P = R.P
  while (P > R.minimo && algum([ret(k.p, k.s - w / 2, k.s + w / 2, ini, ini + P + (k.recuo ? R.folgaNicho : R.folga))], barra)) P -= 50
  return P
}

function camaMovel(c, PE = 2700) {
  // a ponte, a cômoda e o nicho trocam os criados: o estrado largo do japandi só vale com os dois criados
  const estradoLargo = A_.estradoCriados && !c.estradoCurto && !c.ponte && !c.comoda && !c.nicho, comCriados = c.c && !c.ponte && !c.nicho
  const R = REGRAS.cama, RE = REGRAS.estilo, W = c.bw + 2 * c.c
  // cama e criados começam onde a cabeceira termina (o ripado sai 40 da parede, não 30)
  const cabL = c.ponte ? c.bw : A_.cabSoCama ? c.bw + 2 * RE.sobraCab : W, cabX = (W - cabL) / 2, z0 = c.recuo || 0
  const cab = painelParede('cab', A_.cab || 'ripado', cabL, c.nicho ? c.topo - 25 : c.topo, z0, A_.corCab ?? tinta('cabeceira', A_.painel), c.formato && c.formato !== 'reta' && c.formato !== 'comoda' ? 0 : A_.cabRaio).map((e) => ({ ...e, x: e.x + cabX }))
  const zc = Math.max(z0 + R.cabeceira, espessuraDe(cab)), Pc = R.profCriado - (zc - z0)
  const corCr = tinta('criados', A_.caixa)
  const criado = (id, x) => ({ ...CAIXA, ...GAV, id, tipo: 'gaveteiro', x, y: R.criadoDoChao, z: zc, L: c.c, A: R.alturaCriado - R.criadoDoChao, P: Pc, R: 0, G: 2, puxModelo: A_.puxGav || A_.pux, cor: corCr })
  // industrial: criado de metalon preto apoiado no chão, com tampo e prateleira de freijó
  const criadoMetalon = (id, x) => ({ ...METALON, id, x, y: 0, z: zc, L: c.c, A: R.alturaCriado, P: Pc, N: 1, tubo: 25 })
  // cômoda no chão (americano, rústico): 3 gavetas sobre rodapé, um pouco mais alta
  const criadoChao = (id, x) => ({ ...CAIXA, ...GAV, id, tipo: 'gaveteiro', x, y: 0, z: zc, L: c.c, A: RE.criadoChao, P: Pc, R: RE.rodape, G: 3, puxModelo: A_.puxGav || A_.pux, cor: corCr })
  // sobre pés palito (mid-century, japandi): caixa leve de 2 gavetas
  const criadoPes = (id, x) => [{ ...CAIXA, ...GAV, id, tipo: 'gaveteiro', x, y: RE.pes, z: zc, L: c.c, A: R.alturaCriado - RE.pes, P: Pc, R: 0, G: 2, puxModelo: A_.puxGav || A_.pux, cor: corCr }, pesPalito(`${id}p`, x, zc, c.c, Pc, RE.pes)]
  // japandi: os criados são bandejas baixas de gaveta sobre o próprio estrado, que corre a largura toda
  const criadoEstrado = (id, x) => ({ ...CAIXA, ...GAV, id, tipo: 'gaveteiro', x: x + 30, y: 150, z: zc + 30, L: c.c - 60, A: 200, P: Pc - 60, R: 0, G: 1, puxModelo: A_.puxGav || A_.pux, cor: corCr })
  const doEstilo = !comCriados ? [] : estradoLargo ? [criadoEstrado('cr1', 0), criadoEstrado('cr2', W - c.c)]
    : A_.criados === 'metalon' ? [criadoMetalon('cr1', 0), criadoMetalon('cr2', W - c.c)].flatMap((m, i) => [m, portaNosVaos(m, 1, `cp${i + 1}`)])
    : A_.criados === 'chao' ? [criadoChao('cr1', 0), criadoChao('cr2', W - c.c)]
      : A_.criados === 'pes' ? [...criadoPes('cr1', 0), ...criadoPes('cr2', W - c.c)]
        : [criado('cr1', 0), criado('cr2', W - c.c)]
  // com a cômoda, sai o criado do lado dela
  const saiu = c.comoda && (c.comoda.lado === 'esq' ? /^c[rp]1/ : /^c[rp]2/)
  const criados = [...(saiu ? doEstilo.filter((e) => !saiu.test(e.id)) : doEstilo),
    ...(c.comoda ? comoda(c, { A_, cor: corCr, z: zc, P: Pc, pesPalito }) : []), ...(c.ponte ? ponte(c, { A_, cor: corCr, torreMetalon }) : []),
    ...(c.nicho ? apoioDoNicho(c, espessuraDe(cab) - z0, tinta('cabeceira', A_.painel)) : []),
    ...(c.faixa ? ladosDaCabeceira(c, A_, painelParede, [cabX, cabX + cabL], tinta('cabeceira', A_.painel)) : [])]
  // a cabeceira pode ser só da largura da cama (estofada) ou da cama com os criados
  const els = [
    ...cab,
    // japandi: cama baixa sobre um estrado de madeira que parece flutuar (base preta recuada)
    ...(A_.camaPlataforma ? [
      // a base é uma caixa fechada de chapa (painel de 110 não existe)
      { ...CAIXA, id: 'cpb', tipo: 'caixa', x: (estradoLargo ? 0 : c.c) + 80, y: 0, z: zc + 80, L: (estradoLargo ? W : c.bw) - 160, A: 110, P: c.bc - 160, R: 0, n: 0, cor: 'contraste' },
      { ...PAINEL, id: 'cpt', orient: 'horizontal', x: estradoLargo ? 0 : c.c, y: 110, z: zc, L: estradoLargo ? W : c.bw, A: 40, P: c.bc, e: 40, cor: tinta('cama', 'madeira') },
    ] : []),
    { ...APARELHO, id: 'cama', ap: 'cama', x: c.c, y: A_.camaPlataforma ? 150 : 0, z: zc, L: c.bw, A: A_.camaPlataforma ? 330 : 550, P: c.bc },
    ...criados,
    ...(A_.pendentes && comCriados ? [0, W - c.c].map((x, i) => ({ ...APARELHO, id: `pd${i + 1}`, ap: 'pendente', ...(A_.lanterna ? { lanterna: true } : A_.cone ? { cone: true } : { domo: true }), x: x + (c.c - REGRAS.pendente.L) / 2, y: REGRAS.pendente.baixa, z: Math.max(zc + (Pc - REGRAS.pendente.L) / 2, REGRAS.cortina.prof + 20), L: REGRAS.pendente.L, A: PE - REGRAS.pendente.baixa, P: REGRAS.pendente.L })) : []),
    // americano: abajur sobre cada criado (a luz de leitura fica no próprio móvel)
    ...(A_.abajur && comCriados ? [0, W - c.c].map((x, i) => ({ ...APARELHO, id: `ab${i + 1}`, ap: 'abajur', x: x + (c.c - 300) / 2, y: c.comoda && (c.comoda.lado === 'esq') === !i ? REGRAS.cama.formatos.alturaComoda : A_.criados === 'chao' ? RE.criadoChao : A_.criados === 'metalon' ? R.alturaCriado : R.alturaCriado, z: zc + (Pc - 300) / 2, L: 300, A: 520, P: 300 })) : []),
    ...bancoPe(c, zc),
    // tapete sob 2/3 da cama, sobrando para o pé; dos lados não passa dos criados (a folha da porta varre rente ao chão)
    { ...APARELHO, id: 'tap', ap: 'tapete', x: (W - Math.min(R.tapete.L, W)) / 2, y: 0, z: zc + c.bc / 3, L: Math.min(R.tapete.L, W), A: 12, P: c.tapeteP || R.tapete.P },
  ]
  // o móvel começa onde começa a peça mais à esquerda (cômoda ou painel da parede inteira)
  const ini = c.faixa ? c.faixa.a - c.s0 : c.comoda?.lado === 'esq' ? c.c - c.comoda.w : 0, fim = c.faixa ? c.faixa.b - c.s0 : c.comoda?.lado === 'dir' ? c.c + c.bw + c.comoda.w : W
  if (ini) for (const e of els) e.x -= ini
  return { mv: { nome: c.c ? 'Cama do casal com criados' : 'Cama do casal', parede: c.parede, inicio_mm: c.s0 + ini, largura_mm: fim - ini, altura_mm: c.ponte?.topo || c.topo, profundidade_mm: c.prof, altura_do_chao_mm: 0, intencao: c.c ? 'Cama com cabeceira e criados' : 'Cama com cabeceira, sem criados (pedido do cliente)', porque: 'Motor: dormir.', atende: [], papel: 'focal' }, els }
}

/**
 * Cortina na parede da janela, um pouco mais larga que a janela. Do teto ao chão, ou, com a cama
 * sob a janela, do teto até o topo da cabeceira: a cabeceira fica encostada na parede.
 */
export function cortina(L, cama) {
  const j = L.pl.aberturas.find((o) => o.tipo === 'janela')
  if (!j) return null
  const p = L.ps[j.parede], R = REGRAS.cortina
  const s0 = Math.max(0, j.x - R.sobra), s1 = Math.min(p.comprimento, j.x + j.largura + R.sobra)
  const naCabeceira = cama && cama.parede === p.letra && s0 < cama.s1 && s1 > cama.s0
  const y = naCabeceira ? cama.topo : 0, A = L.pe - 20 - y
  return { mv: { nome: 'Cortina', parede: p.letra, inicio_mm: s0, largura_mm: s1 - s0, altura_mm: A, profundidade_mm: R.prof, altura_do_chao_mm: y, intencao: naCabeceira ? 'Cortina da janela, até a cabeceira' : 'Cortina da janela', porque: 'Motor: janela.', atende: [], papel: 'apoio' }, els: [{ ...APARELHO, id: 'cor', ap: 'cortina', x: 0, y: 0, z: 0, L: s1 - s0, A, P: R.prof }] }
}

/** Rack industrial: estrutura de metalon no chão, tampo e base de freijó e duas gavetas de grafite no meio. */
/** Divide o rack em módulos iguais de até `max` (rack longo não sai numa peça só). */
const modulosDoRack = (t, x0, max) => { const n = Math.ceil(t.rack / max), w = t.rack / n; return Array.from({ length: n }, (_, i) => ({ i, x: x0 + i * w, w, id: i ? `m${i + 1}` : '' })) }

function rackMetalon(t, R, x0) {
  const A = R.rackMetalon, tb = 30, P = t.prof - 30, yIn = 100 + tb + 18, hIn = A - 18 - tb - yIn
  return modulosDoRack(t, x0, R.formatos.modulo).flatMap((m) => {
    const gav = (id, x) => ({ ...CAIXA, id, tipo: 'gaveteiro', x, y: yIn, z: 30 + tb, L: m.w / 2 - tb, A: hIn, P: P - 2 * tb, R: 0, G: 1, trilho: 'telescopico', puxModelo: A_.puxGav || A_.pux, n: 0 })
    return [{ ...METALON, id: `rkm${m.id}`, x: m.x, y: 0, z: 30, L: m.w, A, P, N: 0, tubo: tb }, gav(`rk1${m.id}`, m.x + tb), gav(`rk2${m.id}`, m.x + m.w / 2)]
  })
}

/** Gaveteiros suspensos do rack, em módulos iguais, na altura dada. */
function rackSuspenso(t, x0, y, A, P, cor) {
  const n = Math.max(2, Math.round(t.rack / REGRAS.tv.formatos.gaveta)), w = t.rack / n
  return Array.from({ length: n }, (_, i) => ({ ...CAIXA, ...GAV, id: `rk${i + 1}`, tipo: 'gaveteiro', x: x0 + i * w, y, z: 30, L: w, A, P, R: 0, G: 1, puxModelo: A_.puxGav || A_.pux, cor }))
}

/** Rack da TV no estilo: metalon, aparador no chão, aparador sobre pés palito ou gaveteiros suspensos. */
function rackDaTv(t, x0) {
  const R = REGRAS.tv, RE = REGRAS.estilo, P = t.prof - 30, cor = tinta('rack', A_.caixa), max = R.formatos.modulo
  const portas = (w) => Math.max(2, Math.round(w / RE.portaRack))
  // rack raso fica suspenso em todos os estilos: com piso livre embaixo, o pé da cama não aperta
  if (t.formato === 'rasa') return rackSuspenso(t, x0, R.rackDe, R.rackAltura, P, cor)
  if (A_.rackLongo) return rackSuspenso(t, x0, 300, 320, P, cor)
  if (A_.rack === 'metalon') return rackMetalon(t, R, x0)
  // aparador no chão com portas (americano, rústico): guarda de verdade sob a TV
  if (A_.rack === 'chao') return modulosDoRack(t, x0, max).map((m) => ({ ...CAIXA, id: `rk${m.id}`, tipo: 'caixa', x: m.x, y: 0, z: 30, L: m.w, A: A_.rackA || RE.rackChao, P, R: RE.rodape, N: 1, n: portas(m.w), puxModelo: A_.pux, cor }))
  // aparador sobre pés palito (mid-century)
  if (A_.rack === 'pes') return modulosDoRack(t, x0, max).flatMap((m) => [{ ...CAIXA, id: `rk${m.id}`, tipo: 'caixa', x: m.x, y: RE.pes, z: 30, L: m.w, A: RE.rackPes, P, R: 0, N: 1, n: portas(m.w), puxModelo: A_.pux, cor }, pesPalito(`rkp${m.id}`, m.x, 30, m.w, P, RE.pes)])
  return rackSuspenso(t, x0, R.rackDe, R.rackAltura, P, cor)
}

/** Fundo da TV: cimento da obra numa peça só, ou painel de marcenaria em chapas iguais que cabem no MDF. */
function fundoDaTv(pn, topo) {
  // tijolinho cobre a parede inteira (paredeDeTijolinho); aqui só o painel de cimento ou o da marcenaria
  if (A_.tvSemPainel || A_.paredeTv === 'tijolo') return []
  if (A_.paredeTv) return [{ ...APARELHO, id: 'pn', ap: 'parede', rev: A_.paredeTv, x: pn.x, y: 0, z: 0, L: pn.L, A: topo, P: 30 }]
  const n = Math.ceil(pn.L / REGRAS.tv.formatos.chapa), w = pn.L / n
  const cor = A_.corTv === 'interno' ? undefined : A_.corTv ?? tinta('painelTv', A_.painel)
  return Array.from({ length: n }, (_, i) => painelParede(i ? `pn${i + 1}` : 'pn', A_.painelTv || A_.cab || 'ripado', w, topo, 0, cor, n > 1 ? 0 : A_.tvRaio || 0).map((e) => ({ ...e, x: e.x + pn.x + i * w }))).flat()
}

/** Torre ao lado da TV, no estilo da estante: portas embaixo e nichos em cima, na altura do painel. */
function torreDaTv(tr, topo) {
  const P = REGRAS.tv.prof, n = Math.max(3, Math.round(topo / 380) - 1), A = topo - (A_.estanteClassica ? 30 : 0)
  const els = A_.comp === 'metalon' ? estanteMetalon(tr.L, A, P, n, true) : estanteAberta(tr.L, A, P, n, 2)
  return els.map((e) => ({ ...e, id: `tt${e.id}`, x: e.x + tr.x }))
}

function tvMovel(t, pe = 2700) {
  const R = REGRAS.tv, topo = Math.min(t.topoDoPainel ?? R.topo, pe - REGRAS.guarda.folgaTeto)
  const pn = t.painel || { x: 0, L: t.L }, compacta = !t.rackX && t.rackX !== 0
  // mid-century e japandi: no painel compacto o rack é longo, quase da largura do painel
  if (compacta && (A_.aparadorLongo || A_.rackLongo)) t = { ...t, rack: t.L - 200 }
  const x0 = compacta ? (t.L - t.rack) / 2 : t.rackX, tvX = (t.eixo == null ? t.L / 2 : t.eixo - t.s0) - t.tvL / 2
  const fundo = fundoDaTv(pn, topo)
  // rack e TV saem do painel (o ripado tem 40) ou, sem painel, da própria parede; montados a 30, vão para lá
  const fz = espessuraDe(fundo), naFrente = (e) => ({ ...e, z: e.z - 30 + fz })
  const els = [...fundo, ...[...rackDaTv(t, x0), { ...APARELHO, id: 'tv', ap: 'tv', x: tvX, y: R.tvDe, z: 30, L: t.tvL, A: t.tvA, P: 50 }].map(naFrente), ...(t.torre ? torreDaTv(t.torre, topo) : [])]
  return { mv: { nome: 'Painel da TV', parede: t.parede, inicio_mm: t.s0, largura_mm: t.L, altura_mm: topo, profundidade_mm: t.torre ? R.prof : t.prof, altura_do_chao_mm: 0, intencao: 'TV de frente para a cama', porque: 'Motor: ver TV.', atende: [], papel: 'apoio' }, els }
}

/**
 * Estrutura da mesa no estilo: metalon (dois quadros), pernas (4 pernas quadradas de madeira e saia,
 * americano), pes (pés palito, mid-century), lateral (duas chapas grossas nas pontas, japandi e
 * rústico) ou chapa (pé de chapa e gaveteiro até o chão, o claro). Fora o claro, as gavetas ficam
 * suspensas sob o tampo e o chão fica livre para a cadeira.
 */
function estruturaMesa(m, P, R, quadro, RG) {
  const TP = A_.tampoE || 30, H = R.topo - TP, corT = tinta('tampo', A_.tampo), corG = tinta('mesaGav', A_.caixa)
  const susp = (x) => ({ ...CAIXA, ...GAV, id: 'gv', tipo: 'gaveteiro', x, y: H - RG.A, z: 0, L: RG.L, A: RG.A, P: P - 50, R: 0, G: 2, puxModelo: A_.puxGav || A_.pux, cor: corG })
  // a gaveta só entra se sobrar o vão das pernas para a cadeira (mesa cedida fica sem gaveta)
  const comGaveta = (a, b) => b - RG.L - a >= R.pernasLivres
  const comSusp = (els, a, b) => (comGaveta(a, b) ? { els: [...els, susp(b - RG.L)], livre: [a, b - RG.L] } : { els, livre: [a, b] })
  if (A_.mesa === 'metalon') return comSusp([...quadro('a', 0), ...quadro('b', m.L - 30)], 30, m.L - 30)
  if (A_.mesa === 'pernas') {
    const pq = REGRAS.estilo.perna, perna = (id, x, z) => ({ ...PAINEL, id, orient: 'lateral', x, y: 0, z, L: pq, A: H, P: pq, e: pq, cor: corT })
    const base = [perna('p1', 0, 0), perna('p2', m.L - pq, 0), perna('p3', 0, P - pq), perna('p4', m.L - pq, P - pq),
      { ...PAINEL, id: 'sa', orient: 'vertical', x: pq, y: H - 90, z: 0, L: m.L - 2 * pq, A: 90, P: 18, e: 18, cor: corT }]
    return A_.gavetaSaia ? { els: [...base, ...gavetaNaSaia()], livre: [pq, m.L - pq] } : comSusp(base, pq, m.L - pq)
    // americano: escrivaninha clássica, a gaveta rasa fica na própria saia da frente (nada pendurado sob o tampo)
    function gavetaNaSaia() {
      const gw = 520, xg = m.L - pq - 80 - gw, sf = (id, x0, x1) => ({ ...PAINEL, id, orient: 'vertical', x: x0, y: H - 110, z: P - 18, L: x1 - x0, A: 110, P: 18, e: 18, cor: corT })
      return [sf('sf1', pq, xg), sf('sf2', xg + gw, m.L - pq), { ...CAIXA, ...GAV, id: 'gv', tipo: 'gaveteiro', x: xg, y: H - 110, z: 60, L: gw, A: 110, P: P - 60, R: 0, G: 1, puxModelo: A_.puxGav || A_.pux, cor: corT }]
    }
  }
  if (A_.mesa === 'pes') return comSusp([pesPalito('pp', 0, 0, m.L, P, H)], 60, m.L - 60)
  if (A_.mesa === 'lateral') {
    const g = REGRAS.estilo.lateral
    return comSusp([{ ...PAINEL, id: 'la', orient: 'lateral', x: 0, y: 0, z: 0, L: g, A: H, P, e: g, cor: corT }, { ...PAINEL, id: 'lb', orient: 'lateral', x: m.L - g, y: 0, z: 0, L: g, A: H, P, e: g, cor: corT }], g, m.L - g)
  }
  const pe = (id, x) => ({ ...PAINEL, id, orient: 'lateral', x, y: 0, z: 0, L: 30, A: H, P, e: 30, cor: corT })
  // claro: gaveteiro até o chão; mesa curta troca o gaveteiro por um segundo pé
  if (!comGaveta(30, m.L)) return { els: [pe('pe', 0), pe('pe2', m.L - 30)], livre: [30, m.L - 30] }
  return { els: [pe('pe', 0), { ...CAIXA, ...GAV, id: 'gv', tipo: 'gaveteiro', x: m.L - 450, y: 0, z: 0, L: 450, A: H, P: P - 50, R: 0, G: 3, puxModelo: A_.puxGav || A_.pux, cor: corG }], livre: [30, m.L - 450] }
}

/** Vão das pernas da mesa embutida: do lado da estante até o apoio (gaveteiro ou lateral) da outra ponta. */
function livreDaEmbutida(m, emb) {
  const w = m.L >= 1300 ? 420 : E
  return emb.lado === 'esq' ? [0, m.L - w] : [w, m.L]
}

/** Cadeira no meio do vão livre das pernas; se o vão não cabe a cadeira, ela fica fora do tampo. */
function cadeiraDaMesa(P, [a, b]) {
  const L = 650, cabe = b - a >= L
  return { ...APARELHO, id: 'cad', ap: 'cadeiraescritorio', x: Math.round(a + (b - a - L) / 2), y: 0, z: cabe ? P - 150 : P, L, A: 1100, P: 650, rot: 180 }
}

const NOME_DA_MESA = { integrada: 'Escrivaninha junto do guarda-roupa', corrida: 'Bancada de trabalho', compacta: 'Escrivaninha compacta', penteadeira: 'Penteadeira' }

/** Apoio do estilo numa ponta só do tampo (a bancada corrida apoia o resto no gaveteiro e no armário). */
function peDaPonta(m, P, H, ponta, quadro) {
  const cor = tinta('tampo', A_.tampo), xs = (w) => (ponta === 'ini' ? 0 : m.L - w), pq = REGRAS.estilo.perna
  if (A_.mesa === 'metalon') return quadro('a', xs(30))
  if (A_.mesa === 'pes') return [pesPalito('pp', xs(60), 0, 60, P, H)]
  if (A_.mesa === 'pernas') return [0, P - pq].map((z, i) => ({ ...PAINEL, id: `p${i + 1}`, orient: 'lateral', x: xs(pq), y: 0, z, L: pq, A: H, P: pq, e: pq, cor }))
  const g = A_.mesa === 'lateral' ? REGRAS.estilo.lateral : 30
  return [{ ...PAINEL, id: 'pe', orient: 'lateral', x: xs(g), y: 0, z: 0, L: g, A: H, P, e: g, cor }]
}

function mesaMovel(m, emb = null) {
  const R = REGRAS.mesa, P = m.prof
  // industrial: tampo de freijó sobre dois pés em quadro de metalon; as gavetas ficam suspensas
  // sob o tampo (nada de metalon na frente de gaveta) e o chão fica livre para a cadeira
  const quadro = (k, x) => [barra(`pe${k}1`, 'vertical', x, 0, 0, R.topo - 30), barra(`pe${k}2`, 'vertical', x, 0, P - 30, R.topo - 30), barra(`pe${k}3`, 'profundidade', x, 0, 30, P - 60), barra(`pe${k}4`, 'profundidade', x, R.topo - 60, 30, P - 60)]
  const RG = REGRAS.mesa.gavetaSuspensa, TP = A_.tampoE || 30
  const acab = { A_, corTampo: tinta('tampo', A_.tampo), corGaveta: tinta('mesaGav', A_.caixa), pe: (x) => peDaPonta(m, P, R.topo - TP, x == null ? 'fim' : 'ini', quadro) }
  const arco = A_.arcoMesa && m.formato !== 'integrada', zArco = arco ? 30 : 0, doFormato = estruturaDoFormato(m, acab, R.topo - TP, zArco)
  const estrutura = doFormato || (emb ? { els: mesaEmbutida(m, P, R, emb), livre: livreDaEmbutida(m, emb) } : estruturaMesa(m, P, R, quadro, RG))
  const [xt, wt] = doFormato?.tampo || [0, m.L], [xp, wp] = doFormato?.posto || [xt, wt], sb = doFormato?.posto ? 0 : m.arco ?? 100, wArco = wp + 2 * sb
  const els = [
    ...(doFormato?.emenda ? [[xt, doFormato.emenda], [doFormato.emenda, xt + wt]] : [[xt, xt + wt]]).map(([a, b], i) => ({ ...PAINEL, id: i ? 'tp2' : 'tp', orient: 'horizontal', x: a, y: R.topo - TP, z: 0, L: b - a, A: TP, P, e: TP, cor: tinta('tampo', A_.tampo) })),
    // orgânico: a mesa fica dentro de um arco na parede, da mesma cor das frentes
    ...(arco ? painelParede('ar', 'liso', wArco, 2300, 0, 'frente', wArco / 2).map((e) => ({ ...e, x: e.x + xp - sb })) : []),
    ...estrutura.els,
    ...(m.avanco && !doFormato ? prateleirasDaMesa(m, acab.corTampo) : []),
    m.formato === 'penteadeira' ? espelhoDaPenteadeira(A_, m.L / 2, zArco) : { ...APARELHO, id: 'mon', ap: 'monitor', x: xp + (wp - 620) / 2, y: R.topo, z: 80, L: 620, A: 450, P: 200 },
    cadeiraDaMesa(P, estrutura.livre),
  ]
  return { mv: { nome: NOME_DA_MESA[m.formato] || 'Escrivaninha', parede: m.parede, inicio_mm: m.s0, largura_mm: m.L, altura_mm: m.integrada?.topo || R.topo, profundidade_mm: P, altura_do_chao_mm: 0, intencao: 'Mesa de trabalho para o dia todo', porque: 'Motor: trabalhar.', atende: [], papel: 'apoio' }, els }
}

/**
 * Americano: mesa embutida na estante. O tampo encosta na lateral da estante (sem perna desse lado),
 * apoia na outra ponta num gaveteiro de 3 gavetas sobre rodapé e ganha em cima duas prateleiras com
 * fundo na cor de acento, fechadas por uma lateral e pela mesma coroa da estante: vira um móvel só.
 * Mesa curta (menos de 1.300) não leva gaveteiro, para sobrar perna para a cadeira: leva uma lateral.
 */
function mesaEmbutida(m, P, R, emb) {
  const TP = A_.tampoE || 30, H = R.topo - TP, cor = tinta('tampo', A_.tampo)
  const far = (w) => (emb.lado === 'esq' ? m.L - w : 0), Pp = 300, yp0 = 1100
  const gw = m.L >= 1300 ? 420 : 0
  const apoio = gw
    ? { ...CAIXA, ...GAV, id: 'gp', tipo: 'gaveteiro', x: far(gw), y: 0, z: 0, L: gw, A: H, P, R: REGRAS.estilo.rodape, G: 3, puxModelo: A_.puxGav || A_.pux, cor: A_.caixa }
    : { ...PAINEL, id: 'la', orient: 'lateral', x: far(E), y: 0, z: 0, L: E, A: H, P, e: E, cor }
  const xl = far(E)
  return [apoio,
    { ...PAINEL, id: 'sf', orient: 'vertical', x: emb.lado === 'esq' ? 0 : gw || E, y: H - 90, z: P - 18, L: m.L - (gw || E), A: 90, P: 18, e: 18, cor },
    { ...PAINEL, id: 'hl', orient: 'lateral', x: xl, y: R.topo, z: 0, L: E, A: emb.A - R.topo, P: Pp, e: E, cor: A_.nicho },
    ...(A_.semFundoMesa ? [] : [{ ...PAINEL, id: 'hf', orient: 'vertical', x: 0, y: yp0, z: 0, L: m.L, A: emb.A - yp0, P: 6, e: 6, cor: A_.fundoBranco ? 'frente' : 'destaque' }]),
    ...(A_.prateleirasMesa === 1 ? [Math.round((yp0 + emb.A) / 2)] : [1250, 1650]).map((y, i) => ({ ...PAINEL, id: `hp${i}`, orient: 'horizontal', x: emb.lado === 'esq' ? 0 : E, y, z: A_.semFundoMesa ? 0 : 6, L: m.L - E, A: E, P: A_.semFundoMesa ? Pp : Pp - 6, e: E, cor: A_.nicho })),
    { ...PAINEL, id: 'hc', orient: 'horizontal', x: 0, y: emb.A, z: 0, L: m.L, A: 30, P: Pp + 20, e: 30, cor: A_.nicho },
  ]
}

/**
 * Estante de metalon do complemento. Ao lado da mesa (pedido do Pedro), os dois vãos de baixo
 * ganham porta: uma caixa de freijó com porta grafite encaixada entre os montantes, para guardar
 * o que não fica à mostra; os vãos de cima continuam abertos. A porta fica 2 mm à frente do
 * quadro, cobrindo a travessa do meio (metalon nunca passa na frente de porta ou gaveta).
 */
function estanteMetalon(L, A, P, n, fechaBaixo) {
  const est = { ...METALON, id: 'em', x: 0, y: 0, z: 0, L, A, P, N: n }
  return fechaBaixo && n >= 2 ? [est, portaNosVaos(est, 2, 'ep')] : [est]
}

/** Torre de metalon ao lado da cama: porta só no vão de baixo, para a primeira prateleira servir de criado. */
function torreMetalon(L, A, P) {
  const est = { ...METALON, id: 'em', x: 0, y: 0, z: 0, L, A, P, N: 5 }
  return [est, portaNosVaos(est, 1, 'ep')]
}

/** Caixa com porta nos k vãos de baixo de um móvel de metalon, 2 mm à frente do quadro. */
function portaNosVaos(m, k, id) {
  const t = m.tubo, e = m.e, base = 100, topo = m.A - e - t
  const y0 = base + t + e, y1 = base + (topo - base) * k / (m.N + 1)
  const portas = m.L - 2 * t > REGRAS.complemento.portaMax ? 2 : 1
  return { ...CAIXA, id, tipo: 'caixa', x: m.x + t, y: m.y + y0, z: m.z + t, L: m.L - 2 * t, A: y1 - y0, P: m.P - t + 2, R: 0, N: k > 1 ? 1 : 0, n: portas, puxModelo: A_.pux }
}

/** Estante aberta de chapas: laterais, base, tampo e prateleiras iguais. */
function estanteAberta(L, A, P, n, fecha = 0) {
  const lat = (x) => ({ ...PAINEL, id: `l${x}`, orient: 'lateral', x, y: 0, z: 0, L: E, A, P, e: E, cor: A_.nicho })
  const hor = (y, k) => ({ ...PAINEL, id: `h${k}`, orient: 'horizontal', x: E, y, z: 0, L: L - 2 * E, A: E, P, e: E, cor: A_.nicho })
  const vao = (A - 100 - E) / (n + 1)
  const base = [lat(0), lat(L - E), hor(100, 'b'), hor(A - E, 't'), ...Array.from({ length: n }, (_, k) => hor(100 + (k + 1) * vao, k))]
  // vãos de baixo fechados (k vãos): caixa com porta embutida entre as laterais
  // americano: estante clássica, com rodapé recuado na frente, fundo na cor de acento na parte aberta
  // e coroa no topo avançando 20 mm sobre a frente
  const classica = (y1) => !A_.estanteClassica ? [] : [
    { ...PAINEL, id: 'rp', orient: 'vertical', x: E, y: 0, z: P - 40, L: L - 2 * E, A: 100, P: E, e: E, cor: A_.nicho },
    { ...PAINEL, id: 'fd', orient: 'vertical', x: E, y: y1, z: 0, L: L - 2 * E, A: A - E - y1, P: 6, e: 6, cor: A_.fundoBranco ? 'frente' : 'destaque' },
    { ...PAINEL, id: 'co', orient: 'horizontal', x: 0, y: A, z: 0, L, A: 30, P: P + 20, e: 30, cor: A_.nicho },
  ]
  if (!fecha || n < fecha) return [...base, ...classica(100 + E)]
  const y0 = 100 + E, y1 = 100 + fecha * vao
  return [...base.filter((e) => !(e.orient === 'horizontal' && e.y > 100 && e.y < y1 - 1)), ...classica(y1 + E), { ...CAIXA, id: 'ep', tipo: 'caixa', x: E, y: y0, z: 0, L: L - 2 * E, A: y1 - y0, P, R: 0, N: fecha > 1 ? 1 : 0, n: L - 2 * E > REGRAS.complemento.portaMax ? 2 : 1, puxModelo: A_.pux, cor: A_.caixa }]
}

/**
 * Fecha a sobra no fim da mesa e do guarda-roupa: de 450 a 800 mm até a parede vira um complemento
 * útil (estante de nichos de 350 mm de fundo), se não bater em nada nem entrar na área de uso de outro.
 */
function complementos(c, L) {
  const R = REGRAS.complemento, out = []
  const outros = (k) => [...['cama', 'tv', 'guarda', 'mesa'].filter((x) => x !== k).map((x) => c[x]), ...(c.extras || [])]
  for (const [k, A, nome] of [...(c.mesa.ausente ? [] : [['mesa', 0, 'Estante de nichos ao lado da mesa']]), ...(c.guarda.ausente ? [] : [['guarda', c.guarda.topo, 'Prateleiras abertas no fim do guarda-roupa']])]) {
    const it = c[k], p = it.p
    const tj = A_.paredeTv === 'tijolo' && !c.tv.ausente && c.tv.p !== p ? c.tv.p : null
    for (let [s0, s1] of [[0, it.s0], [it.s1, p.comprimento]]) {
      if (tj) ({ s0, s1 } = longeDoTijolinho(p, s0, s1, Math.max(it.prof, R.prof), tj))
      const w = s1 - s0
      if (w < R.min - (tj ? TIJOLINHO : 0) || w > R.max) continue
      const pe = [ret(p, s0, s1, 0, R.prof, nome)]
      // ao lado da cama o complemento é baixo (não pesa sobre o criado); senão acompanha o vizinho
      const juntoCama = c.cama.pe.some((r) => Math.max(r.x0 - pe[0].x1, pe[0].x0 - r.x1, r.z0 - pe[0].z1, pe[0].z0 - r.z1) < R.pertoCama)
      // ao lado da mesa a planta escolhe o formato; junto do criado, um nicho na altura da cabeceira
      const formato = k === 'mesa' && !juntoCama ? formatoDaEstante(c, L, A_, [s0, s1]) : null
      const medidas = formato && medidasDaEstante(formato, c, L, A_), Aq = juntoCama ? Math.min(R.alturaBaixa, c.cama.topo) : medidas?.A ?? A
      // industrial: a sobra no fim do guarda-roupa vira parte dele (coluna aberta de freijó, mesma
      // altura e mesmo fundo), não mais um móvel de metalon solto ao lado de um móvel de 3 m
      const doGuarda = k === 'guarda' && !juntoCama
      const tenta = medidas?.fundos || (doGuarda ? [it.prof, R.prof] : [R.prof])
      let P = null, peOk = null
      for (const pp of tenta) {
        const pq = [ret(p, s0, s1, 0, pp, nome)]
        const novo = { tipo: 'complemento', pe: pq, usos: [], prof: pp, topo: Aq }, frente = [ret(p, s0, s1, pp, pp + REGRAS.frente.abrir, nome)]
        if (falhaNaPlanta(L, novo) || outros(k).some((o) => algum(o.pe, [...pq, ...frente]) || algum(o.usos, pq))) continue
        P = pp; peOk = pq
        break
      }
      if (!P) continue
      // industrial: ao lado do criado de metalon, um nicho de metalon mais alto amontoa o canto; a
      // sobra fica para a luminária de piso, que ilumina a leitura e não é mais um móvel
      // com pendente sobre o criado a luz já está resolvida: a sobra fica livre (passagem até a janela)
      if ((A_.pendentes || A_.abajur) && juntoCama) continue
      const luz = A_.luzPiso && juntoCama
      const nomeQ = formato === 'baixa' ? 'Banco baixo ao lado da mesa' : luz ? 'Luminária de piso ao lado do criado' : A_.compParede && k === 'mesa' ? 'Prateleiras de parede ao lado da mesa' : A_.compTabuas && k === 'mesa' ? 'Estante de tábuas ao lado da mesa' : Aq <= 450 ? 'Banco baixo ao lado da mesa' : juntoCama ? 'Nicho baixo ao lado do criado' : doGuarda ? 'Coluna aberta do guarda-roupa' : nome
      const mv = { parede: p.letra, inicio_mm: s0, largura_mm: w, altura_mm: Aq, profundidade_mm: P, altura_do_chao_mm: 0, porque: 'Motor: fecha a sobra.', atende: [], papel: 'apoio' }
      if (formato === 'torre' || formato === 'prateleiras') {
        const integrada = c.mesa.integrada || null, nomeF = formato === 'torre' ? 'Estante até o teto ao lado da mesa' : 'Armário baixo ao lado da mesa'
        const els = formato === 'torre'
          ? pecasDaTorre(w, { A: Aq, P, pe: L.pe, estilo: A_, integrada, ladoSolto: integrada ? null : s0 < c.mesa.s0 ? 'fim' : 'ini' }, { estanteAberta, estanteMetalon })
          : pecasDoArmarioBaixo(w, P, A_, tinta('tampo', A_.tampo))
        out.push({ mv: { ...mv, nome: nomeF, intencao: nomeF }, els: comRegua(els, w, s0 < c.mesa.s0 ? 'ini' : 'fim'), pe: peOk, formato })
        continue
      }
      const n = Aq <= 450 ? 0 : Math.max(1, Math.round(Aq / 380) - 1)
      const RL = REGRAS.luminaria
      const prat = !luz && formato !== 'baixa' && k === 'mesa' && (A_.compParede || A_.compTabuas)
      // mid-century: só prateleiras de parede sobre o chão livre; rústico: tábuas grossas em dois montantes de ferro
      const elsPrat = !prat ? null : A_.compParede
        ? [1000, 1350, 1700].map((y, i) => ({ ...PAINEL, id: `pp${i}`, orient: 'horizontal', x: 0, y, z: 0, L: w, A: 25, P: 250, e: 25, cor: A_.nicho }))
        : [...[60, w - 90].map((x, i) => barra(`mt${i}`, 'vertical', x, 0, P / 2 - 15, Aq)), ...[350, 800, 1250, 1700].map((y, i) => ({ ...PAINEL, id: `tb${i}`, orient: 'horizontal', x: 0, y, z: 0, L: w, A: 40, P, e: 40, cor: 'madeira' }))]
      const els = elsPrat || luz ? elsPrat || [{ ...APARELHO, id: 'lum', ap: 'luminaria', x: (w - RL.L) / 2, y: 0, z: (P - RL.P) / 2, L: RL.L, A: RL.A, P: RL.P }]
        : A_.comp === 'metalon' && !doGuarda ? estanteMetalon(w, Aq, P, n, k === 'mesa') : estanteAberta(w, Aq, P, n, k === 'mesa' && !juntoCama ? A_.fechaEstante || 0 : 0)
      out.push({ mv: { ...mv, nome: nomeQ, intencao: nomeQ }, els, pe: peOk, formato })
    }
  }
  return out
}

/** Combinação → arranjo e elementos no formato do montador. */
/** Espessura da plaqueta de tijolinho; os móveis da parede ficam 15 mm à frente dela (regra do Pedro, 16/12). */
const TIJOLINHO = 15

/**
 * Tijolinho na parede inteira da TV (regra do Pedro, 18/12: o tijolinho pega a parede toda), do chão ao teto.
 * Contorna portas e janelas (embaixo do peitoril e em cima da janela também leva) e para onde um móvel de
 * outra parede encosta nesta (atrás dele não aparece; acima dele continua).
 */
export function paredeDeTijolinho(L, q, outros = []) {
  const vaos = L.pl.aberturas.filter((o) => L.ps[o.parede]?.letra === q.letra)
    .map((o) => ({ s0: o.x, s1: o.x + o.largura, y0: o.peitoril || 0, y1: (o.peitoril || 0) + o.altura }))
  for (const mv of outros) {
    const p = L.ps.find((x) => x.letra === mv.parede)
    if (!p || p === q) continue
    const r = ret(p, mv.inicio_mm, mv.inicio_mm + mv.largura_mm, 0, mv.profundidade_mm)
    const loc = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].map(q.local)
    if (Math.min(...loc.map((v) => v[1])) >= TIJOLINHO) continue
    // móvel que chega a 100 mm do teto leva tampão até lá (regra do teto): o tijolinho para no teto também
    const y0 = mv.altura_do_chao_mm || 0, y1 = y0 + mv.altura_mm >= L.pe - 100 ? L.pe : y0 + mv.altura_mm
    vaos.push({ s0: Math.min(...loc.map((v) => v[0])), s1: Math.max(...loc.map((v) => v[0])), y0, y1 })
  }
  const cortes = [...new Set([0, q.comprimento, ...vaos.flatMap((v) => [v.s0, v.s1])])].filter((x) => x >= 0 && x <= q.comprimento).sort((a, b) => a - b)
  const pedacos = []
  for (let k = 0; k + 1 < cortes.length; k++) {
    const [a, b] = [cortes[k], cortes[k + 1]]
    const tampa = vaos.filter((v) => v.s0 < b - 1 && v.s1 > a + 1).map((v) => [Math.max(0, v.y0), Math.min(L.pe, v.y1)])
    for (const [y0, y1] of trechosLivres(0, L.pe, tampa)) pedacos.push([a, b, y0, y1])
  }
  const tom = A_.tomTijolo ? { tom: A_.tomTijolo } : {}
  const els = pedacos.filter(([a, b, y0, y1]) => b - a > 1 && y1 - y0 > 1).map(([a, b, y0, y1], i) => ({ ...APARELHO, id: `tj${i + 1}`, ap: 'parede', rev: 'tijolo', juntas: true, ...tom, x: a, y: y0, z: 0, L: b - a, A: y1 - y0, P: TIJOLINHO }))
  return { mv: { nome: 'Parede de tijolinho', parede: q.letra, inicio_mm: 0, largura_mm: q.comprimento, altura_mm: L.pe, profundidade_mm: TIJOLINHO, altura_do_chao_mm: 0, intencao: 'Tijolinho na parede inteira da TV', porque: 'Motor: estilo.', atende: [], papel: 'apoio' }, els }
}

/** Encurta o trecho [s0, s1] de um móvel da parede p para ele parar a 15 mm da parede de tijolinho q. */
function longeDoTijolinho(p, s0, s1, prof, q) {
  const fundo = (s) => Math.min(...[0, prof].map((d) => q.local(p.mundo(s, d))[1]))
  const noCanto = (s) => { const [a, d] = q.local(p.mundo(s, 0)); return a > -TIJOLINHO && a < q.comprimento + TIJOLINHO && d > -1 && d < TIJOLINHO }
  const ini = noCanto(s0), fim = noCanto(s1)
  for (let i = 0; ini && i < 3 && fundo(s0) < TIJOLINHO - 0.5; i++) s0 = Math.ceil(s0 + TIJOLINHO - fundo(s0))
  for (let i = 0; fim && i < 3 && fundo(s1) < TIJOLINHO - 0.5; i++) s1 = Math.floor(s1 - (TIJOLINHO - fundo(s1)))
  return { s0, s1, ini, fim }
}

/**
 * Parede inteira de tijolinho (Pedro, 18/12): o guarda-roupa e a mesa das paredes do canto saem 15 mm do canto
 * para o tijolinho passar ao lado deles. Andam inteiros quando há folga na outra ponta; senão encolhem.
 */
function abrirCantoDoTijolinho(c, L) {
  const q = c.tv.p
  for (const k of ['guarda', 'mesa']) {
    const it = c[k]
    if (it.ausente || !it.p || it.p === q) continue
    const t = longeDoTijolinho(it.p, it.s0, it.s1, it.prof, q)
    const d0 = t.s0 - it.s0, d1 = it.s1 - t.s1
    if (!d0 && !d1) continue
    const frente = k === 'guarda' ? REGRAS.frente.armario : REGRAS.frente.mesa
    const em = (s0, s1) => ({ ...it, s0, s1, L: s1 - s0, pe: [ret(it.p, s0, s1, 0, it.prof, it.pe[0].nome)], usos: [ret(it.p, s0, s1, it.prof, it.prof + frente, it.usos[0]?.nome)] })
    const outros = [...['cama', 'tv', 'guarda', 'mesa'].filter((x) => x !== k).map((x) => c[x]), ...(c.extras || [])].filter((o) => o && !o.ausente)
    const cabe = (n) => n.s0 >= 0 && n.s1 <= it.p.comprimento && !falhaNaPlanta(L, n) && !outros.some((o) => algum(o.pe || [], n.pe) || algum(o.usos || [], n.pe) || algum(o.pe || [], n.usos))
    const anda = d0 && !d1 ? em(it.s0 + d0, it.s1 + d0) : d1 && !d0 ? em(it.s0 - d1, it.s1 - d1) : null
    Object.assign(it, anda && cabe(anda) ? anda : { ...em(t.s0, t.s1), recuo: d0 + d1 }, { tijolo: { ini: t.ini, fim: t.fim } })
  }
}

/**
 * Guarda-roupa que termina na parede da cabeceira inteira: o painel ocuparia a frente das gavetas internas da ponta.
 * Elas ficam mais estreitas e uma régua fecha a diferença.
 */
function afastarGavetasDoPainel(c, m) {
  const g = c.guarda, q = c.cama.p, folga = REGRAS.cama.formatos.painel + 10
  if (g.p === q || !g.p) return
  const noPainel = (s) => { const [x, d] = q.local(g.p.mundo(s, g.prof)); return Math.abs(d) < 2 && x > c.cama.faixa.a - 30 && x < c.cama.faixa.b + 30 }
  m.arranjo.moveis.forEach((mv, i) => {
    if (mv.parede !== g.parede) return
    const [ini, fim] = [mv.inicio_mm, mv.inicio_mm + mv.largura_mm].map(noPainel)
    for (const e of [...m.moveis[i]]) {
      const naIni = ini && e.x < 30, naFim = fim && e.x + e.L > mv.largura_mm - 30
      if (e.tipo !== 'gaveteiro' || (!naIni && !naFim)) continue
      m.moveis[i].push({ ...PAINEL, id: `rg${e.id}`, orient: 'vertical', x: naIni ? e.x : e.x + e.L - folga, y: e.y, z: e.z + e.P - E, L: folga, A: e.A, P: E, e: E })
      Object.assign(e, { L: e.L - folga, x: naIni ? e.x + folga : e.x })
    }
  })
}

export function montar(c, L, estilo = 'claro') {
  A_ = acabamento(estilo)
  // (Pedro, 21/12) tijolinho só quando o cliente pede (item do pedido), em qualquer estilo; o industrial fica no cimento queimado
  if (c.tijolinho) A_ = { ...A_, paredeTv: 'tijolo' }
  if (L) formatarGuarda(c, L, A_)
  if (L) formatarMesa(c, L, A_, complementos(c, L))
  if (L && A_.arcoMesa && !c.mesa.ausente) c.mesa.arco = sobraDoArco(c, L, complementos(c, L))
  if (L) formatarTv(c, L, A_, complementos(c, L))
  if (L) formatarCama(c, L, complementos(c, L))
  if (L && !c.cama.ausente) Object.assign(c.cama, { tapeteP: tapeteQueCabe(c, L), semBanco: !bancoCabe(c, L), estradoCurto: estradoAtrapalha(c) })
  if (A_.paredeTv === 'tijolo' && !c.tv.ausente && L) abrirCantoDoTijolinho(c, L)
  const fgs = c.guarda.ausente ? [] : fichasDaGuarda(c.guarda, A_), fg = fgs[0] || null
  const el = L ? pontosEletricos(c, L) : null
  if (fg && el?.recortes.length) fg.estrutura.fundo.recortes = el.recortes
  c.eletrica = el
  const m = montarGuarda(fgs)
  if (L && c.cama.faixa && fg) afastarGavetasDoPainel(c, m)
  const comp = L ? complementos(c, L) : []
  if (L?.estanteFormato) avisarEstante(c, L, comp)
  c.mesa.avanco = avancoDasPrateleiras(c, comp)
  c.complementos = comp.map((x) => ({ formato: x.formato, nome: x.mv.nome, parede: x.mv.parede, largura: x.mv.largura_mm, pe: x.pe }))
  const ct = L ? cortina(L, c.cama.ausente ? null : c.cama) : null
  // mesa embutida (americano): só quando há estante ao lado da mesa, na mesma parede
  const est = comp.find((x) => x.mv.nome.startsWith('Estante') && x.mv.parede === c.mesa.parede)
  const emb = A_.mesaEmbutida && est && (c.mesa.formato || 'reta') === 'reta' ? { lado: est.mv.inicio_mm < c.mesa.s0 ? 'esq' : 'dir', A: Math.min(est.mv.altura_mm, REGRAS.complemento.alturaMesa) } : null
  const partes = [...(c.cama.ausente ? [] : [camaMovel(c.cama, L?.pe)]), ...(c.tv.ausente ? [] : [tvMovel(c.tv, L?.pe)]), ...(c.mesa.ausente ? [] : [mesaMovel(c.mesa, emb)]), ...comp, ...(ct ? [ct] : [])]
  // folhas do guarda-roupa com a moldura (ou o miolo) do estilo
  if (fg && (A_.molGuarda || A_.mioloGuarda)) for (const e of m.moveis.flat()) if (['caixa', 'porta'].includes(e.tipo) && e.n > 0) Object.assign(e, { frente: 'shaker', molModelo: A_.molGuarda || 'shaker-65', ...(A_.mioloGuarda ? { molMiolo: 'palhinha' } : {}) })
  // moldura do estilo em todas as frentes de caixa e gaveteiro (o guarda-roupa vem da ficha)
  if (A_.mol) for (const p of partes) for (const e of p.els) if (e.tipo === 'caixa' || e.tipo === 'gaveteiro') Object.assign(e, { frente: 'shaker', molModelo: A_.mol })
  // tijolinho na parede inteira da TV: o que está nessa parede anda 15 mm para a frente dele
  if (A_.paredeTv === 'tijolo' && !c.tv.ausente && L) {
    const letra = c.tv.p.letra, frente = (els) => { for (const e of els) e.z = (e.z || 0) + TIJOLINHO }
    for (const p of partes) if (p.mv.parede === letra) frente(p.els)
    m.arranjo.moveis.forEach((mv, i) => { if (mv.parede === letra) frente(m.moveis[i]) })
    partes.push(paredeDeTijolinho(L, c.tv.p, [...partes.map((p) => p.mv), ...m.arranjo.moveis]))
  }
  return {
    cores: { id: estilo, ...A_.cores, ...(A_.mioloGuarda ? { miolo: A_.mioloGuarda } : {}), ...(A_.testeira ? { contraste: A_.testeira } : {}), ...(A_.tecidos ? { tecidos: A_.tecidos } : {}) },
    ...(fg ? { ficha_guarda_roupa: fg } : {}),
    arranjo: { resumo: 'Motor sem IA', moveis: [...partes.map((x) => x.mv), ...m.arranjo.moveis] },
    moveis: [...partes.map((x) => x.els), ...m.moveis],
  }
}

/** Resumo legível da combinação (paredes, medidas e nota). */
export const resumo = (c) => ({
  cama: c.cama.ausente ? null : { parede: c.cama.parede, centro: c.cama.s, criados: c.cama.c, cabeceira: c.cama.topo },
  guarda_roupa: c.guarda.ausente ? null : { parede: c.guarda.parede, de: c.guarda.s0, ate: c.guarda.s1, largura: c.guarda.L },
  tv: c.tv.ausente ? null : { parede: c.tv.parede, de: Math.round(c.tv.s0), largura: c.tv.L, distancia_da_cama: c.tv.distancia },
  mesa: c.mesa.ausente ? null : { parede: c.mesa.parede, de: c.mesa.s0, largura: c.mesa.L },
  cedeu: ['cama', 'tv', 'guarda', 'mesa'].flatMap((k) => c[k].cede),
  vaos_mortos: c.mortos,
  pontos: c.pontos,
  nota: c.nota,
})
