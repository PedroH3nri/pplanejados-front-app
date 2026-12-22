// Motor da cozinha (sem IA, das rodadas aprovadas). Lê a planta, marca as zonas (fria, molhada,
// seca e quente), escolhe a tipologia do estilo (linha, L, U, paralela, com ilha, península ou mesa),
// põe geladeira, cuba, cooktop e colunas pelas regras de calor, fluxo e ergonomia, dá nota com cada
// parcela à mostra e monta os móveis com as peças do montador.
import { afastarDoRevestimento, emEsquadro, recortarRevestimento, noComodo, opostaDe } from '../comum/comodo.js'
import { lerPlanta } from '../quarto/motor.js'
import { REGRAS } from './regras.js'
import { acabamentoCozinha } from './estilos.js'

const E = 18
const PAINEL_SOLTO = { tipo: 'painel', mat: 'mdf', raio: 0, cantos: 'todos', solta: false, ripado: false, ripaL: 40, ripaV: 20, ripaP: 25, borda: 'reta', rodabanca: 0, cooktop: 0, cuba: 'nenhum', rot: 0 }
const PAINEL = PAINEL_SOLTO
const CAIXA = { frente: 'lisa', molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', matPortas: 'mdf', matCaixa: 'mdf', e: E, D: 0, N: 0, fundo: true, raio: 0, ledCor: 'quente', ledAcion: 'interruptor', rot: 0 }
const APARELHO = { tipo: 'aparelho', escuro: false, chamine: false, domo: false, cols: 5, rows: 3, vazias: [], chaise: 'nenhuma', couro: false, rev: 'tijolo', rot: 0 }
const METALON = { tipo: 'metalon', e: 18, tubo: 30, matPrat: 'mdf', fundoMet: false, portasMet: 0, rot: 0 }
const GAV = { trilho: 'telescopico', n: 0 }

// ---------- geometria vista de cima ----------
const ret = (p, s0, s1, d0, d1, nome) => {
  const pts = [p.mundo(s0, d0), p.mundo(s1, d0), p.mundo(s0, d1), p.mundo(s1, d1)]
  return { nome, x0: Math.min(...pts.map((q) => q[0])), x1: Math.max(...pts.map((q) => q[0])), z0: Math.min(...pts.map((q) => q[1])), z1: Math.max(...pts.map((q) => q[1])) }
}
const cruza = (a, b) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.z0 < b.z1 - 1 && b.z0 < a.z1 - 1
const algum = (as, bs) => as.some((a) => bs.some((b) => cruza(a, b)))
const dentroDe = noComodo
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
// paredes da planta lida por último: k = 1 a seguinte, 3 a anterior, 2 a de frente (qualquer número de paredes)
let PS = []
const ad = (i, k) => {
  if (PS.length === 4 && !PS.pol) return (i + k) % 4
  if (k === 2) return opostaDe(PS, PS[i])?.i ?? null
  return (i + (k === 3 ? PS.length - 1 : k)) % PS.length
}

/** Intervalos de s da parede p que o retângulo r (mundo) ocupa na faixa de fundo 0..prof. */
function sombraNaParede(p, r, prof) {
  const cs = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].map((q) => p.local(q))
  const s0 = Math.min(...cs.map((q) => q[0])), s1 = Math.max(...cs.map((q) => q[0])), d0 = Math.min(...cs.map((q) => q[1])), d1 = Math.max(...cs.map((q) => q[1]))
  return d1 > 1 && d0 < prof - 1 && s1 > 1 && s0 < p.comprimento - 1 ? [Math.max(0, s0), Math.min(p.comprimento, s1)] : null
}
const subtrai = (ivs, [a, b]) => ivs.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > 1)))

/** 1. Leitura: a planta do quarto (zonas de porta e janela) + o que a cozinha precisa saber de cada parede. */
export function lerCozinha(planta) {
  const L = lerPlanta(planta)
  const R = REGRAS
  PS = Object.assign([...L.ps], { pol: !!L.caixa.pol })
  L.paredes = L.ps.map((p) => {
    // faixa da bancada (600) e faixa alta (620): o que sobra de cada parede
    let baixa = [[0, p.comprimento]], alta = [[0, p.comprimento]]
    for (const z of L.zonas.proibido) { const s = sombraNaParede(p, z, R.base.prof); if (s) baixa = subtrai(baixa, s) }
    for (const z of [...L.zonas.proibido, ...L.zonas.soBaixo]) { const s = sombraNaParede(p, z, R.alta.prof); if (s) alta = subtrai(alta, s) }
    const jan = L.pl.aberturas.filter((o) => o.tipo === 'janela' && L.ps[o.parede] === p).map((o) => [o.x, o.x + o.largura, o.peitoril, o.altura])
    for (const [a, b] of jan) alta = subtrai(alta, [a, b])
    const pts = (t) => L.pontos.filter((o) => o.tipo === t && o.letra === p.letra)
    return { p, letra: p.letra, i: p.i, baixa, alta, janelas: jan, agua: pts('agua')[0], gas: pts('gas')[0] }
  })
  L.paredeAgua = L.paredes.find((w) => w.agua) || L.paredes[0]
  return L
}

// ---------- 2. tipologias: que paredes viram bancada, colunas, e o que fica no meio ----------
/**
 * Braços da tipologia a partir da parede principal i (a da cuba). Cada braço é uma parede inteira
 * com o papel 'bancada' ou 'colunas'; o canto fica com o braço dono (o outro começa depois dele).
 */
function bracos(tip, i) {
  const B = (k, papel) => ({ i: k, papel })
  const out = []
  if (tip === 'linha+ilha' || tip === 'linha') out.push([B(i, 'bancada')])
  if (tip === 'colunas+ilha') for (const s of [1, 3]) out.push([B(i, 'bancada'), B(ad(i, s), 'colunas')])
  // (Pedro, 18/12) paredão longe do canto deixava o canto vazio: a bancada vira L e segue até encostar nas colunas
  if (tip === 'colunas+ilha') for (const s of [1, 3]) out.push([B(i, 'bancada'), { ...B(ad(i, s), 'bancada'), colunasNaPonta: true }])
  if (tip === 'L' || tip.startsWith('L+')) for (const s of [1, 3]) out.push([B(i, 'bancada'), B(ad(i, s), 'bancada')])
  if (tip === 'U+mesa') out.push([B(ad(i, 3), 'bancada'), B(i, 'bancada'), B(ad(i, 1), 'bancada')])
  if (tip === 'paralela') out.push([B(i, 'bancada'), B(ad(i, 2), 'colunas')])
  // fora do retângulo: braço só em parede de esquadro com a principal (ou de frente, na paralela)
  if (!PS.pol) return out
  return out.filter((bs) => bs.every((b) => b.i !== null && (b.i === i || b.i === ad(i, 2) || emEsquadro(PS[i], PS[b.i]))))
}
const meioDe = (tip) => (tip === 'L' || tip === 'linha' ? null : tip.endsWith('+ilha') ? 'ilha' : tip.endsWith('+peninsula') ? 'peninsula' : tip.endsWith('+mesa') || tip === 'paralela' ? 'mesa' : null)

/**
 * Trecho de cada braço: a faixa livre da parede, menos o canto do braço vizinho. Quem tem colunas no
 * canto é dono dele (a bancada encosta na lateral da coluna); entre duas bancadas, o braço que vem
 * antes no caminho é o dono e o outro começa a 600 (o quadrado do canto é do dono).
 */
function trechos(L, bs) {
  const R = REGRAS
  const ws = bs.map((b) => ({ ...b, w: L.paredes[b.i] }))
  for (const [k, b] of ws.entries()) {
    const p = b.w.p, livres = b.papel === 'colunas' ? b.w.alta : b.w.baixa
    // vizinhos de canto: a parede seguinte (i+1) encosta no fim; a anterior (i-1) no começo
    const fim = ws.find((o) => o.i === ad(b.i, 1)), ini = ws.find((o) => o.i === ad(b.i, 3))
    let s0 = 0, s1 = p.comprimento
    b.cantoIni = b.cantoFim = null
    b.cantoDeBancadaIni = b.cantoDeBancadaFim = false
    if (ini) {
      const dono = ini.papel !== b.papel ? (ini.papel === 'colunas' ? 'ele' : 'eu') : ws.indexOf(ini) < k ? 'ele' : 'eu'
      if (dono === 'ele') { s0 = ini.papel === 'colunas' ? R.alta.prof : R.base.prof; b.cantoDeBancadaIni = ini.papel === 'bancada' }
      else b.cantoIni = 'dono'
    }
    if (fim) {
      const dono = fim.papel !== b.papel ? (fim.papel === 'colunas' ? 'ele' : 'eu') : ws.indexOf(fim) < k ? 'ele' : 'eu'
      if (dono === 'ele') { s1 = p.comprimento - (fim.papel === 'colunas' ? R.alta.prof : R.base.prof); b.cantoDeBancadaFim = fim.papel === 'bancada' }
      else b.cantoFim = 'dono'
    }
    // o maior trecho livre que fica dentro de [s0, s1]; o canto só vale se o trecho chega nele
    const tr = livres.map(([a, c]) => [Math.max(a, s0), Math.min(c, s1)]).filter(([a, c]) => c - a > 0).sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0]
    if (!tr) return null
    b.s0 = tr[0]; b.s1 = tr[1]
    if (b.cantoIni && b.s0 > 1) b.cantoIni = null
    if (b.cantoFim && b.s1 < p.comprimento - 1) b.cantoFim = null
    // ponta solta (sem canto e sem vizinho): é onde podem ficar as colunas da bancada
    b.pontaIni = !ini && b.s0 >= 0
    b.pontaFim = !fim
    b.p = p
    b.letra = p.letra
  }
  // (Pedro, 18/12) canto que o paredão não alcança (porta ou janela no caminho) não fica vazio: a bancada vai até a parede
  for (const b of ws.filter((o) => o.papel === 'bancada')) {
    const ini = ws.find((o) => o.i === ad(b.i, 3)), fim = ws.find((o) => o.i === ad(b.i, 1))
    const livres = b.w.baixa
    if (ini?.papel === 'colunas' && !ini.cantoFim) {
      const tr = livres.find(([a, c]) => a <= b.s0 + 1 && c >= b.s0 - 1)
      if (tr && tr[0] < b.s0 - 1) { b.s0 = tr[0]; b.pontaIni = true; b.cantoDeBancadaIni = false }
    }
    if (fim?.papel === 'colunas' && !fim.cantoIni) {
      const tr = livres.find(([a, c]) => a <= b.s1 + 1 && c >= b.s1 - 1)
      if (tr && tr[1] > b.s1 + 1) { b.s1 = tr[1]; b.pontaFim = true; b.cantoDeBancadaFim = false }
    }
  }
  return ws
}

// ---------- 3. colunas: geladeira, despenseiro e torre quente ----------
const ALTAS = ['geladeira', 'despensa', 'torre']
/** Cessões em vigor na geração atual (a escada de cessões liga uma de cada vez). */
let OPC = {}
/** O que o cliente tirou no pedido (torre, despensa, lava-louças, lugar de comer, adega/café): fica fora sem contar como cessão. */
let PED = {}
let RODADA = Infinity
/** Ordens das colunas num bloco: geladeira nunca encosta na torre quente (despenseiro no meio). */
const ORDENS = [['geladeira', 'despensa', 'torre'], ['torre', 'despensa', 'geladeira']]

/** Onde as colunas podem ficar: bloco num braço de colunas, ou espalhadas nas pontas soltas das bancadas. */
function arranjosDeColunas(ws) {
  const R = REGRAS.alta, out = []
  const col = ws.find((b) => b.papel === 'colunas')
  const larg = (lista) => lista.reduce((s, t) => s + R[t], 0)
  const ALT = ALTAS.filter((t) => !(t === 'torre' && (OPC.semTorre || PED.semTorre)) && !(t === 'despensa' && PED.semDespensa))
  const ords = ORDENS.map((o) => o.filter((t) => ALT.includes(t)))
  if (col) {
    // sem despenseiro, a geladeira e a torre quente não encostam: uma em cada ponta do braço de colunas
    if (ALT.length === 2 && !ALT.includes('despensa')) {
      if (larg(ALT) + REGRAS.passo > col.s1 - col.s0) return out
      for (const [a, b] of ords) out.push([{ t: a, b: col, s0: col.s0, s1: col.s0 + R[a] }, { t: b, b: col, s0: col.s1 - R[b], s1: col.s1 }])
      return out
    }
    const W = larg(ALT)
    for (const ordem of ords) {
      for (let s = col.s0; s + W <= col.s1; s += REGRAS.passo) {
        // alinhado ao canto da bancada (paredão não fica solto no meio nem deixa o canto vazio);
        // longe do canto é a variante em L (colunasNaPonta). Sem canto (porta ou janela), numa das pontas.
        const noIni = Math.abs(s - col.s0) < 1, noFim = Math.abs(s + W - col.s1) < 1
        const enc = col.cantoIni || col.cantoFim ? (col.cantoIni && noIni) || (col.cantoFim && noFim) : noIni || noFim
        if (!enc) continue
        let x = s
        out.push(ordem.map((t) => { const it = { t, b: col, s0: x, s1: x + R[t] }; x += R[t]; return it }))
      }
    }
    return out
  }
  // bancada em L até as colunas: o bloco inteiro na ponta solta do braço, geladeira na ponta de fora
  const naPonta = ws.find((b) => b.colunasNaPonta)
  if (naPonta) {
    const lado = naPonta.pontaFim ? 'fim' : naPonta.pontaIni ? 'ini' : null
    if (!lado) return out
    const W = larg(ALT)
    for (const ordem of ords) {
      const seq = lado === 'fim' ? ordem : [...ordem].reverse()
      if (seq[lado === 'fim' ? seq.length - 1 : 0] !== 'geladeira' && ALT.includes('geladeira')) continue
      if (ALT.length === 2 && !ALT.includes('despensa')) return out
      let x = lado === 'ini' ? naPonta.s0 : naPonta.s1 - W
      if (x < naPonta.s0 - 1) return out
      out.push(seq.map((t) => { const it = { t, b: naPonta, s0: x, s1: x + R[t] }; x += R[t]; return it }))
      break
    }
    return out
  }
  // pontas soltas das bancadas: cada coluna vai para uma ponta; na ponta, a geladeira fica para fora
  const pontas = ws.flatMap((b) => [...(b.pontaIni ? [{ b, lado: 'ini' }] : []), ...(b.pontaFim ? [{ b, lado: 'fim' }] : [])])
  if (!pontas.length) return []
  // n pontas + 1 "fora" para o despenseiro (sem coluna de despensa, ela vira gavetões da ilha ou da bancada)
  const n = pontas.length
  for (let a = 0; a < n * n * (n + 1); a++) {
    const esc = [a % n, Math.floor(a / n) % (n + 1), Math.floor(a / n / (n + 1)) % n]
    const grupos = pontas.map((pt, k) => ({ ...pt, its: ALTAS.filter((t, j) => esc[j] === k && ALT.includes(t)) }))
    let ok = true
    const its = []
    for (const g of grupos) {
      if (!g.its.length) continue
      const ordem = ['geladeira', 'despensa', 'torre'].filter((t) => g.its.includes(t))
      if (ordem.includes('geladeira') && ordem.includes('torre') && !ordem.includes('despensa')) { ok = false; break }
      const W = larg(ordem)
      // a geladeira fica na ponta de fora (encostada na parede do fim), a torre perto da bancada
      let x = g.lado === 'ini' ? g.b.s0 : g.b.s1 - W
      const seq = g.lado === 'ini' ? ordem : [...ordem].reverse()
      for (const t of seq) { its.push({ t, b: g.b, s0: x, s1: x + R[t] }); x += R[t] }
    }
    const chave = its.map((x) => x.t + x.b.letra + x.s0).join()
    if (ok && !out.some((o) => o.map((x) => x.t + x.b.letra + x.s0).join() === chave)) out.push(its)
  }
  return out
}

/** As colunas cabem na faixa alta da parede (janela e porta)? */
const colunasCabem = (its) => its.every((c) => c.b.w.alta.some(([a, b]) => c.s0 >= a - 1 && c.s1 <= b + 1))

// ---------- 4. bancada: cuba, lava-louças, cooktop e porta-temperos ----------
/** Faixa de bancada de cada braço depois das colunas: intervalos de s onde vão os módulos baixos. */
function faixas(L, ws, cols) {
  const R = REGRAS
  return ws.filter((b) => b.papel === 'bancada').map((b) => {
    let a = b.s0, c = b.s1
    // colunas encostadas em fila: corta da ponta para dentro até não sobrar coluna na faixa
    const its = cols.filter((x) => x.b === b)
    for (let mudou = true; mudou;) { mudou = false; for (const it of its) { if (Math.abs(it.s0 - a) < 1) { a = it.s1; mudou = true } else if (Math.abs(it.s1 - c) < 1) { c = it.s0; mudou = true } } }
    // canto do dono: quadrado + folga (o tampo cobre; nenhum aparelho no canto)
    const canto0 = b.cantoIni ? R.canto.quadrado + R.canto.folga : 0, canto1 = b.cantoFim ? R.canto.quadrado + R.canto.folga : 0
    // quem não é dono começa depois do canto do outro: folga de 100 para as frentes não baterem
    const folga0 = !b.cantoIni && !b.pontaIni && !cols.some((x) => x.b === b && Math.abs(x.s1 - a) < 1) ? R.canto.folga : 0
    const folga1 = !b.cantoFim && !b.pontaFim && !cols.some((x) => x.b === b && Math.abs(x.s0 - c) < 1) ? R.canto.folga : 0
    let livre0 = a + canto0 + folga0, livre1 = c - canto1 - folga1
    // r13 (Pedro): o canto em L é aproveitado: armário em L com uma porta em cada braço, abrindo para fora do canto
    // (dono: caixa do canto + fechamento de 50 + porta de 450; o outro braço: fechamento de 50 + porta de 450)
    const portasL = []
    if (RODADA >= 13) {
      const F = 50, W = 450
      if (canto0) { portasL.push([a + R.canto.quadrado + F, a + R.canto.quadrado + F + W, 'direita']); livre0 = a + R.canto.quadrado + F + W }
      else if (folga0 && b.cantoDeBancadaIni && Math.abs(a - R.base.prof) < 1) { portasL.push([a + F, a + F + W, 'direita']); livre0 = a + F + W }
      if (canto1) { portasL.push([c - R.canto.quadrado - F - W, c - R.canto.quadrado - F, 'esquerda']); livre1 = c - R.canto.quadrado - F - W }
      else if (folga1 && b.cantoDeBancadaFim && Math.abs(c - (b.p.comprimento - R.base.prof)) < 1) { portasL.push([c - F - W, c - F, 'esquerda']); livre1 = c - F - W }
    }
    // giro da porta do cômodo na frente da bancada: aquele trecho vira fechamento (sem gaveta abrindo no giro)
    if (RODADA >= 10) for (const z of L.zonas.proibido.filter((q) => q.nome === 'giro da porta')) {
      const s = sombraNaParede(b.p, z, R.base.prof + R.abertura.gaveta)
      if (!s) continue
      if (s[0] <= livre0 + 1) livre0 = Math.max(livre0, s[1] + R.canto.folga)
      else if (s[1] >= livre1 - 1) livre1 = Math.min(livre1, s[0] - R.canto.folga)
    }
    return { b, a, c, livre0, livre1, portasL }
  })
}

/** Folga entre módulos: 0 (encostado) ou pelo menos 150 (vira porta-temperos, bandejeiro ou gaveteiro). */
const folgaBoa = (g) => g < 1 || g >= REGRAS.modulo.minimo - 1

/** Posições de cuba + lava-louças e de cooktop + porta-temperos que respeitam as regras duras. */
function bancadas(L, ws, cols, est) {
  const R = REGRAS, M = R.modulo
  const fx = faixas(L, ws, cols)
  if (fx.some((f) => f.livre1 - f.livre0 < 0)) return []
  const wc = M.cuba[est.cuba], wk = M.cooktop[5]
  const out = []
  const posicoes = (f, w) => { const ps = []; for (let s = f.livre0; s + w <= f.livre1 + 1; s += R.passo) ps.push(s); return ps }
  const wl = PED.semLava ? 0 : M.lava
  for (const fc of fx) for (const sc of posicoes(fc, wc)) for (const lado of PED.semLava ? [1] : [-1, 1]) {
    const l0 = lado < 0 ? sc - wl : sc + wc
    if (l0 < fc.livre0 - 1 || l0 + wl > fc.livre1 + 1) continue
    const blocoCuba = [Math.min(sc, l0), Math.max(sc + wc, l0 + wl)]
    for (const fk of fx) for (const sk of posicoes(fk, wk)) for (const lt of [-1, 1]) {
      const t0 = lt < 0 ? sk - M.temperos : sk + wk
      if (t0 < fk.livre0 - 1 || t0 + M.temperos > fk.livre1 + 1) continue
      const blocoK = [Math.min(sk, t0), Math.max(sk + wk, t0 + M.temperos)]
      if (fk === fc && !(blocoK[0] >= blocoCuba[1] - 1 || blocoK[1] <= blocoCuba[0] + 1)) continue
      const mods = [
        { t: 'cuba', f: fc, s0: sc, s1: sc + wc }, ...(wl ? [{ t: 'lava', f: fc, s0: l0, s1: l0 + wl }] : []),
        { t: 'cooktop', f: fk, s0: sk, s1: sk + wk }, { t: 'temperos', f: fk, s0: t0, s1: t0 + M.temperos },
      ]
      const falha = falhaBancada(L, fx, mods, cols)
      if (falha) continue
      out.push({ fx, mods })
    }
  }
  return out
}

/** Regras duras da bancada; devolve o motivo ou null. */
function falhaBancada(L, fx, mods, cols) {
  const R = REGRAS
  for (const f of fx) {
    const ms = mods.filter((m) => m.f === f).sort((a, b) => a.s0 - b.s0)
    let x = f.livre0
    for (const m of ms) { if (!folgaBoa(m.s0 - x)) return 'vão morto'; x = m.s1 }
    if (!folgaBoa(f.livre1 - x)) return 'vão morto'
  }
  const k = mods.find((m) => m.t === 'cooktop'), c = mods.find((m) => m.t === 'cuba')
  // calor: cooktop longe de coluna e de parede de ponta (300 de bancada de cada lado)
  for (const lado of [0, 1]) {
    const borda = lado ? k.s1 : k.s0
    const fim = lado ? k.f.c : k.f.a
    const temColuna = cols.some((x) => x.b === k.f.b && Math.abs((lado ? x.s0 : x.s1) - fim) < 1)
    const ponta = lado ? k.f.b.pontaFim || temColuna : k.f.b.pontaIni || temColuna
    if (ponta && Math.abs(fim - borda) < R.calor.ladoCooktop) return 'cooktop sem 300 de bancada ao lado'
  }
  // cooktop nunca embaixo da janela (cortina, vento apaga a chama)
  for (const [a, b] of k.f.b.w.janelas) if (k.s1 > a - R.janela.folgaCooktop && k.s0 < b + R.janela.folgaCooktop) return 'cooktop sob a janela'
  // (rodada da planta do Pedro, 22/12) cuba sob janela baixa: nem a torneira mais baixa passa sob o peitoril
  const baixa = REGRAS.base.corpo + REGRAS.base.tampo + R.janela.folgaTorneira + R.janela.torneiraMin
  for (const [a, b, pt] of c.f.b.w.janelas) if (pt != null && pt < baixa && c.s1 > a && c.s0 < b) return 'cuba sob janela baixa (a torneira passa do peitoril)'
  // geladeira a pelo menos 150 de bancada do cooktop (no mesmo braço)
  const g = cols.find((x) => x.t === 'geladeira')
  if (g && g.b === k.f.b && Math.min(Math.abs(g.s0 - k.s1), Math.abs(k.s0 - g.s1)) < R.calor.geladeiraFogo) return 'geladeira encostada no cooktop'
  // cuba e cooktop: pelo menos 600 de bancada livre entre os dois quando estão no mesmo braço
  if (k.f === c.f) {
    const entre = k.s0 > c.s1 ? k.s0 - Math.max(c.s1, ...mods.filter((m) => m.t === 'lava' && m.s1 <= k.s0).map((m) => m.s1)) : c.s0 - Math.max(k.s1, ...mods.filter((m) => m.t === 'temperos' && m.s1 <= c.s0).map((m) => m.s1))
    if (Math.abs(k.s0 > c.s1 ? k.s0 - c.s1 : c.s0 - k.s1) < R.calor.geladeiraFogoBom) return 'cuba colada no cooktop'
    void entre
  }
  return null
}

// ---------- 5. meio: ilha, península ou mesa ----------
/** Pegada de cada braço: bancada inteira; braço de colunas só onde há coluna. */
const pegadas = (ws, cols, frente = 0) => ws.flatMap((b) => {
  if (b.papel !== 'colunas') return [ret(b.p, b.s0, b.s1, 0, REGRAS.base.prof + frente, 'bancada')]
  const its = cols.filter((x) => x.b === b)
  return its.length ? [ret(b.p, Math.min(...its.map((x) => x.s0)), Math.max(...its.map((x) => x.s1)), 0, REGRAS.alta.prof + frente, 'colunas')] : []
})
/** Ilha (ou península) paralela ao braço da cuba, com corredor de 1,0 a 1,2 m e banquetas do outro lado. */
function ilhas(L, ws, cols, principal, tipo) {
  const R = REGRAS.ilha, p = principal.p, out = []
  const fixos = pegadas(ws, cols)
  const frentes = pegadas(ws.filter((b) => b !== principal), cols, 1000)
  // a península encosta pela ponta s0 ou s1 na frente de outro braço de bancada
  const outros = ws.filter((b) => b !== principal && b.papel === 'bancada').map((b) => ret(b.p, b.s0, b.s1, 0, REGRAS.base.prof, 'b'))
  const encostaEm = (q) => outros.some((f) => cruza({ ...q, x0: q.x0 - 2, x1: q.x1 + 2, z0: q.z0 - 2, z1: q.z1 + 2 }, f))
  const toca0 = (pe) => { const [a] = p.local([pe.x0, pe.z0]); void a; return encostaEm(ret(p, sDe(pe, 0) - 5, sDe(pe, 0), dDe(pe, 0), dDe(pe, 1), 'p0')) }
  const toca1 = (pe) => encostaEm(ret(p, sDe(pe, 1), sDe(pe, 1) + 5, dDe(pe, 0), dDe(pe, 1), 'p1'))
  const sDe = (pe, k) => { const ss = [[pe.x0, pe.z0], [pe.x1, pe.z1]].map((q) => p.local(q)[0]); return k ? Math.max(...ss) : Math.min(...ss) }
  const dDe = (pe, k) => { const ds = [[pe.x0, pe.z0], [pe.x1, pe.z1]].map((q) => p.local(q)[1]); return k ? Math.max(...ds) : Math.min(...ds) }
  for (const cor of OPC.corredor900 ? [900, ...R.corredor] : R.corredor) for (let Li = R.Lmax; Li >= (OPC.ilhaMin || R.Lmin); Li -= 100) for (let s0 = 0; s0 + Li <= p.comprimento; s0 += 100) {
    const d0 = REGRAS.base.prof + cor, d1 = d0 + R.P
    const pe = ret(p, s0, s0 + Li, d0, d1, 'ilha')
    if (!dentroDe(L.caixa, pe)) continue
    // atrás das banquetas: 900 até a parede ou outro móvel
    const atras = ret(p, s0, s0 + Li, d1, d1 + R.atras, 'banquetas')
    if (!dentroDe(L.caixa, atras) || algum([atras], fixos)) continue
    if (algum([pe, atras], L.zonas.proibido)) continue
    // ponta: península encosta na frente de outro braço; ilha deixa 900 de passagem nas duas pontas
    const pontas = [ret(p, s0 - R.lado, s0, d0, d1, 'ponta'), ret(p, s0 + Li, s0 + Li + R.lado, d0, d1, 'ponta')]
    const encosta = pontas.map((q) => algum([q], fixos))
    if (tipo === 'peninsula') {
      if (!toca0(pe) && !toca1(pe)) continue
      if (algum([pe], fixos)) continue
    } else {
      if (encosta.some(Boolean) || pontas.some((q) => !dentroDe(L.caixa, q))) continue
      if (algum([pe], frentes)) continue
    }
    if (algum([pe], fixos) || algum([pe], cols.map((c) => ret(c.b.p, c.s0, c.s1, 0, REGRAS.alta.prof + 1000, 'frente coluna')))) continue
    // ponta livre: a ilha tem as duas; a península, a que não encosta (lá cabe uma banqueta de cabeceira)
    const livre = tipo === 'peninsula' ? (toca0(pe) ? 's1' : 's0') : 's1'
    const lado = Math.min(4, Math.floor(Li / R.banqueta))
    const lugares = Math.min(4, lado + 1)
    out.push({ tipo, p, s0, s1: s0 + Li, L: Li, d0, d1, corredor: cor, lugares, lado, livre, pe: [pe], usos: [atras, ret(p, s0, s0 + Li, d0 - cor, d0, 'corredor')] })
  }
  return out
}

/** Mesa de refeição para 4 no espaço que sobra: cadeiras nos lados compridos, nas duas direções. */
function mesas(L, ws, cols, principal) {
  const R = OPC.mesaPequena ? { ...REGRAS.mesa, L: 800, P: 800 } : REGRAS.mesa, out = []
  const ocup = pegadas(ws, cols, 900)
  for (const p of [principal.p, L.ps[ad(principal.i, 1)]]) for (let s0 = 0; s0 + R.L <= p.comprimento; s0 += 100) for (let d0 = 600; d0 + R.P <= 6000; d0 += 100) {
    const pe = ret(p, s0, s0 + R.L, d0, d0 + R.P, 'mesa')
    const cad = ret(p, s0, s0 + R.L, d0 - R.cadeira, d0 + R.P + R.cadeira, 'cadeiras')
    if (!dentroDe(L.caixa, cad) || algum([cad], ocup) || algum([cad, pe], L.zonas.proibido)) continue
    const folga = Math.min(pe.x0 - L.caixa.x0, L.caixa.x1 - pe.x1, pe.z0 - L.caixa.z0, L.caixa.z1 - pe.z1)
    out.push({ tipo: 'mesa', p, s0, s1: s0 + R.L, L: R.L, P: R.P, d0, d1: d0 + R.P, lugares: OPC.mesaPequena ? 2 : 4, folga, pe: [pe], usos: [cad] })
  }
  return out
}

// ---------- 5b. zonas de abertura e de uso ----------
/** Zona morta de cada porta, gaveta e geladeira e zona de uso da cuba e do cooktop (vista de cima). */
function aberturas(c, meio) {
  const R = REGRAS, Z = R.abertura, out = []
  const z = (b, s0, s1, d0, fundo, nome, tipo) => out.push({ nome, tipo, p: b.p, r: ret(b.p, s0, s1, d0, d0 + fundo, nome) })
  for (const x of c.cols) z(x.b, x.s0, x.s1, R.alta.prof, Z[x.t], x.t === 'geladeira' ? 'porta da geladeira' : x.t === 'torre' ? 'gavetas da torre' : 'porta do despenseiro', 'alta')
  for (const m of c.mods) {
    if (Z.uso[m.t]) z(m.f.b, m.s0, m.s1, R.base.prof, Z.uso[m.t], `uso da ${m.t === 'cuba' ? 'cuba' : 'cooktop'}`, 'uso')
    else z(m.f.b, m.s0, m.s1, R.base.prof, Z[m.t], m.t === 'lava' ? 'porta da lava-louças' : 'gavetas do porta-temperos', 'baixa')
  }
  // portas do armário em L do canto (r13)
  for (const f of c.fx) for (const [s0, s1] of f.portasL || []) z(f.b, s0, s1, R.base.prof, s1 - s0, 'porta do armário de canto', 'baixa')
  // o resto da bancada vira gaveteiros e portas: gaveta aberta em toda a faixa livre
  for (const f of c.fx) {
    let ivs = [[f.livre0, f.livre1]]
    for (const m of c.mods.filter((m) => m.f === f)) ivs = subtrai(ivs, [m.s0, m.s1])
    for (const [a, b] of ivs) if (b - a >= R.modulo.minimo) z(f.b, a, b, R.base.prof, Z.gaveta, 'gavetas da bancada', 'baixa')
  }
  // ilha e península: gavetas viradas para o corredor
  if (meio && meio.tipo !== 'mesa') out.push({ nome: 'gavetas da ilha', tipo: 'baixa', p: meio.p, ilha: true, r: ret(meio.p, meio.s0, meio.s1, meio.d0 - Z.gaveta, meio.d0, 'gavetas da ilha') })
  return out
}

/**
 * Península: o trecho da bancada vizinha que fica atrás dela vira canto cego (fechamento, sem gaveta),
 * com 100 de folga. Só vale encostada perto de uma ponta da faixa e sem cuba ou cooktop atrás.
 */
function fxComMeio(c, meio) {
  if (!meio || meio.tipo !== 'peninsula') return c.fx
  const pe = meio.pe[0], folga = REGRAS.canto.folga
  return c.fx.map((f) => {
    const s = sombraNaParede(f.b.p, { x0: pe.x0 - 3, x1: pe.x1 + 3, z0: pe.z0 - 3, z1: pe.z1 + 3 }, REGRAS.base.prof + 5)
    if (!s || f.b.p === meio.p) return f
    const [a, b] = s, ms = c.mods.filter((x) => x.f === f)
    if (b >= f.livre1 - folga) { const l1 = a - folga; if (ms.some((x) => x.s1 > l1 + 1) || l1 - f.livre0 < 0) return null; const g = l1 - Math.max(f.livre0, ...ms.map((x) => x.s1)); return folgaBoa(g) ? { ...f, livre1: l1 } : null }
    if (a <= f.livre0 + folga) { const l0 = b + folga; if (ms.some((x) => x.s0 < l0 - 1) || f.livre1 - l0 < 0) return null; const g = Math.min(f.livre1, ...ms.map((x) => x.s0)) - l0; return folgaBoa(g) ? { ...f, livre0: l0 } : null }
    return null
  })
}

/** As zonas de abertura e de uso estão livres? Devolve o motivo ou null. */
function falhaAbertura(L, c, meio) {
  const fx = fxComMeio(c, meio)
  if (fx.some((f) => !f)) return 'península na frente de gavetas, cuba ou cooktop'
  const zs = aberturas({ ...c, fx, mods: c.mods.map((x) => ({ ...x, f: fx[c.fx.indexOf(x.f)] })) }, meio)
  const giro = L.zonas.proibido.filter((q) => q.nome === 'giro da porta')
  const corpos = [...pegadas(c.ws, c.cols), ...(meio ? [...meio.pe, meio.usos[0]] : []), ...giro]
  for (const a of zs) {
    if (!dentroDe(L.caixa, a.r)) return `${a.nome} bate na parede`
    const bate = corpos.find((q) => cruza(a.r, q) && !(a.ilha && meio.pe.includes(q)))
    if (bate) return `${a.nome} bate em ${bate.nome === 'giro da porta' ? 'giro da porta do cômodo' : bate.nome}`
  }
  // em paredes perpendiculares: porta alta e zona de uso não podem cruzar a abertura do vizinho
  for (const a of zs) for (const b of zs) {
    if (a === b || a.ilha || b.ilha || a.p === b.p || Math.abs(a.p.i - b.p.i) === 2) continue
    if ((a.tipo === 'alta' || a.tipo === 'uso') && cruza(a.r, b.r)) return `${a.nome} cruza ${b.nome}`
  }
  return null
}

// ---------- 6. circulação ----------
/** Da porta, alguém (corredor de 700) chega à frente de cada zona de trabalho e aos lugares de comer. */
function acessivel(L, obst, alvos) {
  const G = 50, folga = REGRAS.circulacao / 2, b = L.caixa
  const nx = Math.ceil((b.x1 - b.x0) / G), nz = Math.ceil((b.z1 - b.z0) / G)
  const livre = new Uint8Array(nx * nz)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = b.x0 + (i + 0.5) * G, z = b.z0 + (j + 0.5) * G
    if (x - b.x0 < folga || b.x1 - x < folga || z - b.z0 < folga || b.z1 - z < folga) continue
    if (obst.some((r) => x > r.x0 - folga && x < r.x1 + folga && z > r.z0 - folga && z < r.z1 + folga)) continue
    livre[i * nz + j] = 1
  }
  const visto = new Uint8Array(nx * nz), fila = []
  for (const d of L.zonas.portas || []) {
    const [x, z] = d.p.mundo((d.s0 + d.s1) / 2, folga + G)
    const i = Math.floor((x - b.x0) / G), j = Math.floor((z - b.z0) / G)
    if (livre[i * nz + j]) { visto[i * nz + j] = 1; fila.push([i, j]) }
  }
  while (fila.length) {
    const [i, j] = fila.pop()
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, k = j + dj
      if (a < 0 || k < 0 || a >= nx || k >= nz || visto[a * nz + k] || !livre[a * nz + k]) continue
      visto[a * nz + k] = 1; fila.push([a, k])
    }
  }
  const chega = (r) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (!visto[i * nz + j]) continue; const x = b.x0 + (i + 0.5) * G, z = b.z0 + (j + 0.5) * G; if (x >= r.x0 - folga && x <= r.x1 + folga && z >= r.z0 - folga && z <= r.z1 + folga) return true } return false }
  const falta = alvos.filter((a) => !chega(a.r)).map((a) => a.nome)
  return { ok: !falta.length, falta }
}

// ---------- 7. nota ----------
const frenteDe = (b, s0, s1, prof = REGRAS.base.prof) => b.p.mundo((s0 + s1) / 2, prof)

/**
 * Preferências de ARRANJO do estilo (somam na nota): cada estilo puxa a cozinha para o seu jeito.
 *   cozinhaNaLateral: cooktop fora da parede da cuba (americano)
 *   cooktopNoEixo: cooktop no meio da sua bancada, com aéreos iguais dos dois lados (americano)
 *   colunasJuntas: todas as colunas num paredão só, encostadas (mid-century)
 *   cubaNoEixoJanela: cuba centrada na janela (orgânico)
 */
function preferencias(c, est, k, cuba) {
  const P = 8, perto = (d, tol) => (d <= tol ? P : -P * Math.min(1, (d - tol) / 600))
  let v = est.cozinhaNaLateral && k.f.b !== c.principal ? 6 : 0
  if (est.cooktopNoEixo) v += perto(Math.abs((k.s0 + k.s1) / 2 - (k.f.livre0 + k.f.livre1) / 2), 150)
  if (est.colunasJuntas) {
    const bs = new Set(c.cols.map((x) => x.b)), ord = [...c.cols].sort((a, b) => a.s0 - b.s0)
    v += bs.size === 1 && ord.every((x, i) => !i || Math.abs(x.s0 - ord[i - 1].s1) < 1) ? P : -P
  }
  if (est.cooktopComCuba) v += k.f.b === cuba.f.b ? P : -P // mid-century: cuba e cooktop na mesma parede, colunas na outra
  if (est.paredeDoCooktop) {
    // industrial: parede livre dos dois lados da coifa para as prateleiras suspensas de metalon (600 ou mais)
    const b = k.f.b, kc = (k.s0 + k.s1) / 2, bloq = [...b.w.janelas.map(([a, z]) => [a - 50, z + 50]), ...c.cols.filter((x) => x.b === b).map((x) => [x.s0, x.s1])]
    const esq = kc - 450 - Math.max(k.f.a, ...bloq.filter(([, z]) => z <= kc).map(([, z]) => z))
    const dir = Math.min(k.f.c, ...bloq.filter(([a]) => a >= kc).map(([a]) => a)) - (kc + 450)
    const falta = Math.max(0, 600 - esq) + Math.max(0, 600 - dir)
    v += falta ? -P * Math.min(1, falta / 600) : P
  }
  if (est.cubaNoEixoJanela) {
    const js = cuba.f.b.w.janelas
    v += js.length ? perto(Math.min(...js.map(([a, b]) => Math.abs((cuba.s0 + cuba.s1) / 2 - (a + b) / 2))), 100) : -P
  }
  return v
}

/** Nota da cozinha com cada parcela à mostra. */
function nota(L, c, est) {
  const P = REGRAS.pesos, R = REGRAS
  const m = (t) => c.mods.find((x) => x.t === t), cuba = m('cuba'), k = m('cooktop')
  const g = c.cols.find((x) => x.t === 'geladeira')
  const pg = frenteDe(g.b, g.s0, g.s1, R.alta.prof), pc = frenteDe(cuba.f.b, cuba.s0, cuba.s1), pk = frenteDe(k.f.b, k.s0, k.s1)
  const lados = [dist(pg, pc), dist(pc, pk), dist(pk, pg)]
  const fora = lados.reduce((n, l) => n + Math.max(0, R.triangulo.lado[0] - l, l - R.triangulo.lado[1]), 0)
  // preparo: bancada contínua entre cuba e cooktop (no mesmo braço); em braços diferentes, a soma das pontas até o canto
  let preparo
  if (cuba.f === k.f) {
    const [a, b] = cuba.s1 <= k.s0 ? [cuba, k] : [k, cuba]
    const meio = c.mods.filter((x) => x.f === cuba.f && x.s0 >= a.s1 - 1 && x.s1 <= b.s0 + 1 && (x.t === 'lava' || x.t === 'temperos'))
    preparo = b.s0 - a.s1 - meio.reduce((s, x) => s + (x.t === 'lava' ? 0 : x.s1 - x.s0), 0)
  } else preparo = 900 // em L: o canto é a bancada de preparo
  // fluxo: fria → molhada → seca → quente ao longo da parede (ou o espelho)
  const eixo = c.principal.p
  const u = (pt) => eixo.local(pt)[0]
  const seq = [u(pg), u(pc), u(pk)]
  const mono = (seq[0] <= seq[1] && seq[1] <= seq[2]) || (seq[0] >= seq[1] && seq[1] >= seq[2])
  // pontos: água e esgoto (caro mudar), gás (mais barato)
  const w = c.principal.w, ag = w.agua
  const dAgua = cuba.f.b.w === w && ag ? Math.abs((cuba.s0 + cuba.s1) / 2 - ag.x) : null
  const gw = L.paredes.find((x) => x.gas), dGas = gw && k.f.b.w === gw ? Math.abs((k.s0 + k.s1) / 2 - gw.gas.x) : null
  const janCuba = w.janelas.some(([a, b]) => cuba.f.b.w === w && (cuba.s0 + cuba.s1) / 2 > a && (cuba.s0 + cuba.s1) / 2 < b)
  // lados do cooktop e apoio da geladeira
  const ladoK = Math.min(...[k.s0 - k.f.livre0, k.f.livre1 - k.s1].map((x) => Math.min(x, R.calor.bomLadoCooktop)))
  const dGF = g.b === k.f.b ? Math.min(Math.abs(g.s0 - k.s1), Math.abs(k.s0 - g.s1)) : 2000
  const apoioG = c.fx.some((f) => f.b === g.b && (Math.abs(f.a - g.s1) < 1 || Math.abs(f.c - g.s0) < 1)) ? 1 : 0
  const parc = {
    tipologia: -P.tipologia * c.tipIdx,
    preparo: preparo >= 900 ? P.preparo * Math.min(preparo - 900, 600) / 100 : -P.preparoCurto * (900 - preparo) / 100,
    triangulo: fora ? -P.trianguloFora * fora / 300 : P.triangulo,
    fluxo: mono ? P.fluxo : -P.fluxo,
    agua: dAgua == null ? -P.aguaOutraParede : -P.agua * Math.max(0, dAgua - R.hidraulica.tolera) / 300,
    gas: dGas == null ? -P.gasOutraParede : -P.gas * Math.max(0, dGas - R.hidraulica.tolera) / 300,
    cuba_na_janela: janCuba ? P.janelaCuba : 0,
    lados_do_cooktop: P.ladoCooktop * (ladoK - R.calor.ladoCooktop) / 100,
    geladeira_longe_do_fogo: dGF >= R.calor.geladeiraFogoBom ? P.geladeiraFogo : -P.geladeiraFogo,
    apoio_da_geladeira: apoioG ? P.apoioGeladeira : 0,
    lugares: c.meio ? P.lugares * (Math.min(4, c.meio.lugares) - 4) : -P.lugares * 4,
    despenseiro: c.cols.some((x) => x.t === 'despensa') ? 0 : -8,
    preferencia_do_estilo: preferencias(c, est, k, cuba),
  }
  c.medidas = { triangulo: lados.map(Math.round), preparo: Math.round(preparo), fluxo: mono, agua_mm: dAgua == null ? 'outra parede' : Math.round(dAgua), gas_mm: dGas == null ? 'outra parede' : Math.round(dGas) }
  return { total: Math.round(Object.values(parc).reduce((s, v) => s + v, 0) * 10) / 10, parcelas: Object.fromEntries(Object.entries(parc).map(([k2, v]) => [k2, Math.round(v * 10) / 10])) }
}

// ---------- 8. geração ----------
/**
 * Escada de cessões, uma por vez e acumulando, só quando nada cabe com tudo o que foi pedido.
 * Cada degrau diz o que a cozinha perde; o resultado lista os degraus que precisou.
 */
const CESSOES = [
  ['ilha a partir de 1,2 m e corredor de 0,9 m', (o) => { o.ilhaMin = 1200; o.corredor900 = true }],
  ['mesa para 2 (0,8 × 0,8 m)', (o) => { o.mesaPequena = true }],
  ['outras tipologias além das do estilo (L, linha, paralela)', (o) => { o.outras = true }],
  ['sem torre quente: forno embaixo do cooktop e micro no alto', (o) => { o.semTorre = true }],
  ['sem lugar para comer na cozinha', (o) => { o.semMeio = true }],
]
const OUTRAS = ['L+mesa', 'paralela', 'linha+ilha', 'L', 'linha']

const funcaoDe = (sol, id) => sol?.funcoes?.find((f) => f.id === id)

/** O que a solicitação tirou da cozinha (o pedido do cliente); a solicitação padrão tem tudo. */
export function pedidoDaCozinha(sol) {
  if (!sol?.funcoes) return {}
  const ped = {
    semTorre: funcaoDe(sol, 'cozinhar')?.torre === false,
    semDespensa: !funcaoDe(sol, 'guardar'),
    semLava: !funcaoDe(sol, 'lavar')?.lava_loucas,
    semMeio: !funcaoDe(sol, 'comer'),
    semPersonalidade: !funcaoDe(sol, 'personalidade'),
    // (Pedro, 18/12) prioridade do cômodo: muda o que vai acima da janela (comodidade é o padrão)
    prioridade: ['armazenamento', 'minimalismo'].includes(sol.prioridade) ? sol.prioridade : null,
  }
  return Object.fromEntries(Object.entries(ped).filter(([, v]) => v))
}

/** Gera a cozinha no estilo; se nada couber, desce a escada de cessões. */
export { aberturas, falhaAbertura }
export function gerar(planta, sol, estilo, rodada = Infinity) {
  const est = acabamentoCozinha(estilo, rodada)
  OPC = {}
  PED = pedidoDaCozinha(sol)
  RODADA = rodada
  let r = gerarUma(planta, est)
  if (r.melhores.length) return { ...r, cessoes: [] }
  const feitas = [], recusasSemCeder = r.recusas
  for (const [nome, aplicar] of CESSOES) {
    aplicar(OPC); feitas.push(nome)
    r = gerarUma(planta, est)
    if (r.melhores.length) return { ...devolverCessoes(planta, est, feitas, r), recusasSemCeder }
  }
  return { ...r, cessoes: feitas, recusasSemCeder }
}

// (Pedro, 21/12) a escada acumula: a cessão que só destravou o degrau seguinte não pode ficar (ex.: sem torre
// quente quando o que faltava era o lugar para comer). Desfaz cada uma, a mais cara primeiro, e fica sem ela se ainda couber.
const DEVOLVER = [3, 2, 1, 0]
/** Desfaz as cessões que não fizeram falta para caber e gera de novo só com as necessárias. */
function devolverCessoes(planta, est, feitas, r) {
  let ficam = CESSOES.filter(([nome]) => feitas.includes(nome))
  for (const i of DEVOLVER) {
    const sem = ficam.filter((x) => x !== CESSOES[i])
    if (sem.length === ficam.length || !sem.length) continue
    OPC = {}
    for (const [, aplicar] of sem) aplicar(OPC)
    const r2 = gerarUma(planta, est)
    if (r2.melhores.length) { ficam = sem; r = r2 }
  }
  OPC = {}
  for (const [, aplicar] of ficam) aplicar(OPC)
  return { ...r, cessoes: ficam.map(([nome]) => nome) }
}

function gerarUma(planta, est) {
  const L = lerCozinha(planta)
  const recusas = {}, conta = (m) => { recusas[m] = (recusas[m] || 0) + 1 }
  const tentadas = [], todas = []
  let total = 0
  const tips = [...est.tipologias, ...(OPC.outras ? OUTRAS.filter((t) => !est.tipologias.includes(t)) : [])]
  for (const [tipIdx, tip] of tips.entries()) {
    const combos = []
    for (const principal of L.paredes) for (const bs of bracos(tip, principal.i)) {
      const ws = trechos(L, bs)
      if (!ws) { conta(`${tip}: braço sem trecho livre`); continue }
      const pri = ws.find((b) => b.i === principal.i)
      for (const cols of arranjosDeColunas(ws)) {
        if (!colunasCabem(cols)) { conta(`${tip}: coluna na janela ou na porta`); continue }
        const bcs = bancadas(L, ws, cols, est)
        if (!bcs.length) { conta(`${tip}: bancada sem lugar para cuba e cooktop`); continue }
        for (const bc of bcs) {
          const c = { tip, tipIdx: Math.min(tipIdx, est.tipologias.length), ws, principal: pri, cols, ...bc }
          // zonas de abertura e de uso entre os próprios móveis de parede (antes do meio)
          const fa = RODADA < 6 ? null : falhaAbertura(L, c, null)
          if (fa) { conta(`${tip}: ${fa}`); continue }
          c.nota = nota(L, c, est)
          combos.push(c)
        }
      }
    }
    combos.sort((a, b) => b.nota.total - a.nota.total)
    // o meio (ilha, península, mesa) e a circulação só nas melhores
    const tipoMeio = meioDe(tip), melhores = [], vistos = new Set()
    for (const c of combos.slice(0, 400)) {
      const chave = c.ws.map((b) => b.letra).join('') + c.cols.map((x) => x.t[0] + x.b.letra).join('')
      if (vistos.has(chave)) continue
      const meios = !tipoMeio || PED.semMeio ? [] : tipoMeio === 'mesa' ? mesas(L, c.ws, c.cols, c.principal).sort((a, b) => b.folga - a.folga) : ilhas(L, c.ws, c.cols, c.principal, tipoMeio).sort((a, b) => b.lugares - a.lugares || (est.corredor ? Math.abs(a.corredor - est.corredor) - Math.abs(b.corredor - est.corredor) : 0) || b.L - a.L || Math.abs(a.corredor - 1100) - Math.abs(b.corredor - 1100) || centro(a, c) - centro(b, c))
      // sem meio: só quando a tipologia não tem (L, linha) ou na última cessão
      const opcoes = [...(RODADA < 6 ? meios : meios.filter((mm) => { const f = falhaAbertura(L, c, mm); if (f) conta(`${tip}: ${f}`); return !f })).slice(0, 60), ...(!tipoMeio || OPC.semMeio || PED.semMeio ? [null] : [])]
      if (!opcoes.length) { conta(`${tip}: ${tipoMeio} não cabe`); continue }
      let achou = false
      for (const meio of opcoes) {
        const obst = [...pegadas(c.ws, c.cols), ...(meio ? meio.pe : [])]
        const alvos = [...c.mods.filter((m) => m.t === 'cuba' || m.t === 'cooktop').map((m) => ({ nome: m.t, r: ret(m.f.b.p, m.s0, m.s1, REGRAS.base.prof, REGRAS.base.prof + 300, m.t) })),
          ...c.cols.map((x) => ({ nome: x.t, r: ret(x.b.p, x.s0, x.s1, REGRAS.alta.prof, REGRAS.alta.prof + 300, x.t) })), ...(meio ? [{ nome: 'lugares', r: meio.usos[0] }] : [])]
        const fa = RODADA < 6 ? null : falhaAbertura(L, c, meio)
        if (fa) { conta(`${tip}: ${fa}`); continue }
        const ac = acessivel(L, obst, alvos)
        if (!ac.ok) { conta(`${tip}: sem caminho até ${ac.falta.join(', ')}`); continue }
        const fx2 = RODADA < 6 ? c.fx : fxComMeio(c, meio)
        const n2 = { ...c, fx: fx2, mods: c.mods.map((x) => ({ ...x, f: fx2[c.fx.indexOf(x.f)] })), meio, opc: { ...OPC }, ped: { ...PED } }
        n2.nota = nota(L, n2, est)
        melhores.push(n2); vistos.add(chave); achou = true
        break
      }
      if (achou && melhores.length >= 3) break
    }
    tentadas.push({ tipologia: tip, combinacoes: combos.length, validas: melhores.length, melhor_nota: melhores.length ? Math.max(...melhores.map((x) => x.nota.total)) : null })
    todas.push(...melhores)
    total += combos.length
  }
  todas.sort((a, b) => b.nota.total - a.nota.total)
  return { L, est, melhores: todas.slice(0, 5), tentadas, recusas, total }
}
const centro = (m, c) => Math.abs((m.s0 + m.s1) / 2 - (c.principal.s0 + c.principal.s1) / 2)

/** Resumo legível da cozinha escolhida. */
export const resumo = (c) => ({
  tipologia: c.tip,
  bracos: c.ws.map((b) => ({ parede: b.letra, papel: b.papel, de: Math.round(b.s0), ate: Math.round(b.s1) })),
  colunas: c.cols.map((x) => ({ o_que: x.t, parede: x.b.letra, de: x.s0, ate: x.s1 })),
  bancada: c.mods.map((m) => ({ o_que: m.t, parede: m.f.b.letra, de: m.s0, ate: m.s1 })),
  meio: c.meio ? { tipo: c.meio.tipo, parede: c.meio.p.letra, de: c.meio.s0, largura: c.meio.L, corredor: c.meio.corredor ?? null, lugares: c.meio.lugares } : null,
  medidas: c.medidas,
  cessoes: Object.keys(c.opc || {}),
  nota: c.nota,
})

// ---------- 9. montagem ----------
let A_ = null
/** Estado da montagem atual (cessões que mudam peças: forno sob o cooktop, micro no alto). */
let MONTA = {}
/** Base do estilo: pés (corpo sobe 150) ou rodapé recuado (dentro da caixa). */
const baseY = () => (A_.base === 'pes' ? { y: REGRAS.base.pes, A: REGRAS.base.corpo - REGRAS.base.pes, R: 0 } : { y: 0, A: REGRAS.base.corpo, R: REGRAS.base.rodape })
const pes = (id, x, z, L, P) => ({ id, tipo: 'pes', x, y: 0, z, L, A: REGRAS.base.pes, P, diam: 30, rot: 0 })

/** Módulo baixo de bancada no x (s da parede), com a frente para dentro do cômodo. */
function baixo(id, t, x, L, z = 0, rot = 0, cor = undefined) {
  const b = baseY(), P = REGRAS.base.prof - 20, comum = { id, x, y: b.y, z, L, A: b.A, P, R: b.R, rot, ...(cor ? { cor } : {}) }
  const els = A_.base === 'pes' ? [pes(`${id}p`, x, z, L, P)] : []
  if (t === 'lava') return [{ ...APARELHO, id, ap: 'lavalouca', x: x + (L - 596) / 2, y: 0, z, L: 596, A: REGRAS.base.corpo - 40, P: 570, rot, escuro: A_.escuro }]
  if (t === 'canto') return [...els, { ...CAIXA, ...comum, tipo: 'caixa', n: 0, N: 1 }]
  if (t === 'cuba') return [...els, { ...CAIXA, ...comum, tipo: 'caixa', n: L > 600 ? 2 : 1, N: 0, puxModelo: A_.puxPorta, ...(MONTA.rodada >= 19 ? { travessas: true } : {}) }]
  if (t === 'temperos' || L < REGRAS.modulo.gavMin) return [...els, { ...CAIXA, ...comum, tipo: 'caixa', n: 1, N: 3, puxModelo: A_.puxPorta }]
  // sem torre quente: o forno vai no nicho embaixo do cooktop, com uma gaveta rasa embaixo dele
  if (t === 'cooktop' && MONTA.semTorre) {
    const yf = REGRAS.base.corpo - 40 - 580
    // (Pedro, 18/12) nicho do forno na medida de embutir (600, vão de 564 para o forno de 560): a sobra do
    // módulo vira porta-temperos de cada lado (ou de um lado só, se não der 150 nos dois), nada de vão vazio
    const W = 600, sobra = L - W, lados = sobra >= 2 * REGRAS.modulo.minimo ? [sobra / 2, sobra / 2] : sobra >= REGRAS.modulo.minimo ? [0, sobra] : null
    const [e0, e1] = lados || [0, 0], wn = lados ? W : L, xn = x + e0, Ae = REGRAS.base.corpo - yf
    const tempero = (sufixo, xx, ww) => ({ ...CAIXA, ...comum, id: `${id}${sufixo}`, tipo: 'caixa', x: xx, y: yf, L: ww, A: Ae, R: 0, n: 1, N: 3, puxModelo: A_.puxPorta })
    return [...els, { ...CAIXA, ...GAV, ...comum, id: `${id}g`, tipo: 'gaveteiro', A: yf - b.y, G: 1, puxModelo: A_.pux },
      ...(e0 ? [tempero('t0', x, e0)] : []),
      { ...CAIXA, ...comum, id: `${id}n`, tipo: 'nicho', x: xn, y: yf, L: wn, A: Ae, R: 0, n: 0, N: 0, nichoEscuro: true },
      ...(e1 ? [tempero('t1', xn + wn, e1)] : []),
      { ...APARELHO, id: `${id}f`, ap: 'forno', x: xn + (wn - 560) / 2, y: yf + E, z: z + 20, L: 560, A: 580, P: 540, rot, escuro: A_.escuro }]
  }
  // gavetas no lugar de portas: gavetões embaixo do cooktop, 3 gavetas no resto
  return [...els, { ...CAIXA, ...GAV, ...comum, tipo: 'gaveteiro', G: t === 'cooktop' ? 2 : 3, puxModelo: A_.pux }]
}

/** Divide uma sobra de bancada em módulos de 300 a 900 (gaveteiros) ou um estreito (bandejeiro). */
function preencher(a, b) {
  const w = b - a, out = []
  if (w < 1) return out
  if (w < REGRAS.modulo.gavMin) return [{ t: 'temperos', s0: a, s1: b }]
  const n = Math.ceil(w / REGRAS.modulo.gavMax), passo = w / n
  for (let i = 0; i < n; i++) out.push({ t: 'gav', s0: a + i * passo, s1: a + (i + 1) * passo })
  return out
}

/**
 * Adega em colmeia (Pedro, 18/12: as garrafas voavam no nicho): divisórias e prateleiras de MDF no
 * nicho, casas de pelo menos 90 mm, e cada garrafa deitada numa casa, apoiada na prateleira.
 */
function adega(pre, x, y, L, A, P) {
  const casa = 90, cols = Math.max(1, Math.floor((L - E) / (casa + E))), rows = Math.max(1, Math.floor((A - E) / (casa + E)))
  return [{ ...CAIXA, id: `${pre}n`, tipo: 'nicho', x, y, z: 0, L, A, P, n: 0, D: cols - 1, N: rows - 1 },
    { ...APARELHO, id: `${pre}v`, ap: 'vinhos', x: x + E, y: y + E, z: 40, L: L - 2 * E, A: A - 2 * E, P: 500, cols, rows, div: E, colmeia: false }]
}

/** Colunas: geladeira em vão com tampões e respiro, despenseiro de porta inteira, torre quente na altura dos olhos. */
function coluna(it, pre) {
  const R = REGRAS, A = R.alta, x = it.s0, L = it.s1 - it.s0, P = A.prof, b = baseY(), topo = A.topo
  // (Pedro, 18/12) os tampões da geladeira vão até a frente das portas das colunas vizinhas (corpo + 18)
  // e a porta de cima fica no mesmo plano deles: nada fica para trás ou para fora no paredão
  const tamp = (id, xx) => ({ ...PAINEL, id, orient: 'lateral', x: xx, y: 0, z: 0, L: E, A: topo, P: P + E, e: E, cor: 'frente' })
  if (it.t === 'geladeira') {
    const G = R.geladeira, yIn = G.A + G.respiro
    const cima = A_.vinhos
      ? adega(pre, x + E, yIn, L - 2 * E, topo - yIn, P)
      : [{ ...CAIXA, id: `${pre}b`, tipo: 'caixa', x: x + E, y: yIn, z: 0, L: L - 2 * E, A: topo - yIn, P, n: 1, N: 0, cfgPortas: [{ lado: 'cima' }], puxModelo: A_.puxPorta }]
    return [tamp(`${pre}t1`, x), tamp(`${pre}t2`, x + L - E), { ...APARELHO, id: `${pre}g`, ap: 'geladeira', x: x + (L - G.L) / 2, y: 0, z: 0, L: G.L, A: G.A, P: G.P - 40, escuro: A_.escuro }, ...cima]
  }
  if (it.t === 'despensa') {
    // despenseiro: porta inteira do chão ao topo (puxador ao alcance); japandi: nicho do café no meio
    if (A_.cafe) {
      const y1 = R.base.corpo + R.base.tampo, y2 = 1500
      return [{ ...CAIXA, id: `${pre}a`, tipo: 'caixa', x, y: b.y, z: 0, L, A: y1 - b.y, P, R: b.R, n: 1, N: 1, puxModelo: A_.puxPorta }, ...(A_.base === 'pes' ? [pes(`${pre}p`, x, 0, L, P)] : []),
        { ...CAIXA, id: `${pre}c`, tipo: 'nicho', x, y: y1, z: 0, L, A: y2 - y1, P, n: 0, N: 0, led: 'embaixo', cor: 'madeira' },
        { ...APARELHO, id: `${pre}cf`, ap: 'cafeteira', x: x + (L - 250) / 2, y: y1 + E, z: 120, L: 250, A: 380, P: 400 },
        { ...CAIXA, id: `${pre}s`, tipo: 'caixa', x, y: y2, z: 0, L, A: topo - y2, P, n: 1, N: 2, puxModelo: A_.puxPorta }]
    }
    if (MONTA.semTorre) {
      // sem torre: o micro sobe para o despenseiro, com a base a 1.470 (porta de baixo inteira até ele)
      const T = R.torre, yM = T.micro.de, yP = yM + T.micro.A + 40
      MONTA.microFeito = true
      return [...(A_.base === 'pes' ? [pes(`${pre}p`, x, 0, L, P)] : []), { ...CAIXA, id: `${pre}d`, tipo: 'caixa', x, y: b.y, z: 0, L, A: yM - b.y, P, R: b.R, n: 1, N: 3, puxModelo: A_.puxPorta },
        { ...CAIXA, id: `${pre}nm`, tipo: 'nicho', x, y: yM, z: 0, L, A: yP - yM, P, n: 0, N: 0, nichoEscuro: true },
        { ...APARELHO, id: `${pre}m`, ap: 'micro', x: x + (L - 560) / 2, y: yM + E, z: 180, L: 560, A: T.micro.A - 20, P: 400, escuro: A_.escuro },
        { ...CAIXA, id: `${pre}s`, tipo: 'caixa', x, y: yP, z: 0, L, A: topo - yP, P, n: 1, N: 1, puxModelo: A_.puxPorta }]
    }
    return [...(A_.base === 'pes' ? [pes(`${pre}p`, x, 0, L, P)] : []), { ...CAIXA, id: `${pre}d`, tipo: 'caixa', x, y: b.y, z: 0, L, A: topo - b.y, P, R: b.R, n: 1, N: 5, puxModelo: A_.puxPorta }]
  }
  // torre quente: gavetas até a bancada, forno a 870, micro com a base a 1.470, porta de cima começando antes de 1.900
  const T = R.torre, yF = T.forno.de, yM = T.micro.de, yP = yM + T.micro.A + 40
  return [...(A_.base === 'pes' ? [pes(`${pre}p`, x, 0, L, P)] : []),
    { ...CAIXA, ...GAV, id: `${pre}g`, tipo: 'gaveteiro', x, y: b.y, z: 0, L, A: yF - b.y, P, R: b.R, G: 2, puxModelo: A_.pux },
    { ...CAIXA, id: `${pre}nf`, tipo: 'nicho', x, y: yF, z: 0, L, A: yM - yF, P, n: 0, N: 0, nichoEscuro: true },
    { ...APARELHO, id: `${pre}f`, ap: 'forno', x: x + (L - 560) / 2, y: yF + E, z: 40, L: 560, A: T.forno.A, P: 540, escuro: A_.escuro },
    { ...CAIXA, id: `${pre}nm`, tipo: 'nicho', x, y: yM, z: 0, L, A: yP - yM, P, n: 0, N: 0, nichoEscuro: true },
    { ...APARELHO, id: `${pre}m`, ap: 'micro', x: x + (L - 560) / 2, y: yM + E, z: 180, L: 560, A: T.micro.A - 20, P: 400, escuro: A_.escuro },
    A_.torreMetalon && MONTA.rodada < 13
      // industrial: em cima da torre, armário de metalon com portas de vidro em quadro de tubo e fundo de madeira
      ? { ...METALON, id: `${pre}s`, x, y: yP, z: 0, L, A: topo - yP, P, N: 1, portasMet: 1, fundoMet: false }
      : { ...CAIXA, id: `${pre}s`, tipo: 'caixa', x, y: yP, z: 0, L, A: topo - yP, P, n: 1, N: 1, puxModelo: A_.puxPorta }]
}

/** Testeira de contraste sobre colunas e aéreos: até 150, recuada 80. */
const testeira = (id, x, L, P) => ({ ...PAINEL, id, orient: 'vertical', x, y: REGRAS.alta.topo, z: P - REGRAS.aereo.recuoTesteira - E, L, A: REGRAS.pe - REGRAS.alta.topo, P: E, e: E, cor: 'contraste' })

/**
 * (Pedro, 18/12) o espaço acima da janela, pela prioridade do cômodo: armazenamento = armário com porta
 * basculante (puxador ao alcance da escada, exceção pedida por ele); comodidade = nicho aberto; minimalismo = livre.
 * Emenda os aéreos dos dois lados (a folga de 50 em volta da janela) e para no topo deles, com a testeira.
 */
function acimaDaJanela(pre, b, [l0, l1], els) {
  if (MONTA.prioridade === 'minimalismo') return []
  const R = REGRAS.aereo, out = []
  // (Pedro, 18/12) o que já está na linha dos aéreos (armários, canto em L, coifa): o toco que sobrou entre
  // ele e a janela (curto demais para um aéreo) entra no nicho/basculante, para não ficar vão
  const linha = els.filter((e) => e.y >= R.de - 1 && e.y < REGRAS.alta.topo - 1 && e.A > 100).map((e) => [e.x, e.x + e.L])
  for (const [i, [a2, b2, pt, al]] of b.w.janelas.entries()) {
    const esq = Math.max(l0, ...linha.map(([, f]) => f).filter((f) => f <= a2 - 49)), dir = Math.min(l1, ...linha.map(([s]) => s).filter((s) => s >= b2 + 49))
    const x0 = Math.max(l0, a2 - 50 - esq < 250 ? esq : a2 - 50), x1 = Math.min(l1, dir - (b2 + 50) < 250 ? dir : b2 + 50)
    const y = (pt || 0) + (al || REGRAS.pe) + 50, A = REGRAS.alta.topo - y
    if (x1 - x0 < 250 || A < 250 || y < R.de) continue
    const id = `${pre}${i}`, L = x1 - x0
    // basculante de até 1.000 de largura: janela larga leva dois, lado a lado
    const nb = Math.ceil(L / 1000)
    if (MONTA.prioridade === 'armazenamento') for (let j = 0; j < nb; j++) out.push({ ...CAIXA, id: `${id}b${j}`, tipo: 'caixa', x: x0 + (j * L) / nb, y, z: 0, L: L / nb, A, P: R.prof, n: 1, N: 0, cfgPortas: [{ lado: 'cima' }], puxModelo: A_.puxPorta })
    else out.push({ ...CAIXA, id, tipo: 'nicho', x: x0, y, z: 0, L, A, P: R.prof, n: 0, N: A >= 500 ? 1 : 0 })
    out.push(testeira(`${id}t`, x0, L, R.prof))
  }
  return out
}

/** Aéreos de um trecho [a, b]: fechados (com o bloco de vidro), prateleiras de metalon, tábuas ou nada. */
function aereos(pre, a, b, vidro) {
  const R = REGRAS.aereo, y = R.de, A = REGRAS.alta.topo - y, w = b - a
  if (w < 250) return []
  // prateleira aberta curta (toco ao lado da coifa ou da janela) não entra
  if (MONTA.rodada >= 10 && w < (A_.aereos === 'metalon' && MONTA.rodada >= 12 ? 300 : 500) && ['metalon', 'prateleira', 'abertos'].includes(A_.aereos)) return []
  // r13 (Pedro): metalon de piso no alto deixava "pé" sobrando; no aéreo é a prateleira pendurada no teto (sem pé)
  if (A_.aereos === 'metalon' && MONTA.rodada >= 13) return [{ ...METALON, id: pre, x: a, y, z: 0, L: w, A: REGRAS.pe - y, P: 300, N: 1, suspenso: true, prats: 3, vaoPrat: 350 }]
  if (A_.aereos === 'metalon') return [{ ...METALON, id: pre, x: a, y, z: 0, L: w, A: REGRAS.pe - y, P: 300, N: 1 }]
  // r20 (japandi): painel ripado de carvalho do tampo ao alto, com duas prateleiras de madeira maciça na frente (só em trecho de 700 ou mais; no curto, só o ripado)
  if (A_.aereos === 'prateleira' && A_.ripado) {
    const y0 = 1450, y1 = REGRAS.alta.topo
    return [{ ...PAINEL, id: `${pre}rp`, orient: 'vertical', x: a, y: y0, z: 0, L: w, A: y1 - y0, P: 40, e: 15, ripado: true, ripaL: 30, ripaV: 15, ripaP: 20, cor: 'madeira' },
      ...(w >= 700 ? [1600, 1950] : []).map((yy, i) => ({ ...PAINEL, id: `${pre}${i}`, orient: 'horizontal', x: a, y: yy, z: 35, L: w, A: 35, P: 240, e: 35, cor: 'madeira' }))]
  }
  if (A_.aereos === 'prateleira') return [{ ...PAINEL, id: pre, orient: 'horizontal', x: a, y: 1550, z: 0, L: w, A: 40, P: 260, e: 40, cor: 'madeira' }]
  if (A_.aereos === 'abertos') return [1550, 1950].map((yy, i) => ({ ...PAINEL, id: `${pre}${i}`, orient: 'horizontal', x: a, y: yy, z: 0, L: w, A: 45, P: 280, e: 45, cor: 'madeira' }))
  const n = Math.max(1, Math.round(w / 800)), passo = w / n
  if (MONTA.semTorre && !MONTA.microFeito && !vidro && passo >= 600) {
    MONTA.microFeito = true
    const yM = REGRAS.aereo.de
    return [{ ...CAIXA, id: `${pre}nm`, tipo: 'nicho', x: a, y: yM, z: 0, L: passo, A: 420, P: R.prof, n: 0, N: 0, nichoEscuro: true },
      { ...APARELHO, id: `${pre}m`, ap: 'micro', x: a + (passo - 480) / 2, y: yM + E, z: 0, L: 480, A: 290, P: 330, escuro: A_.escuro },
      { ...CAIXA, id: `${pre}ms`, tipo: 'caixa', x: a, y: yM + 420, z: 0, L: passo, A: A - 420, P: R.prof, n: passo > 600 ? 2 : 1, N: 1, puxModelo: A_.puxPorta },
      ...aereos(`${pre}r`, a + passo, b, vidro).filter((e) => !e.id.endsWith('t')), testeira(`${pre}t`, a, w, R.prof)]
  }
  return [...Array.from({ length: n }, (_, i) => {
    const L = passo, portas = L > 600 ? 2 : 1
    return { ...CAIXA, id: `${pre}${i}`, tipo: 'caixa', x: a + i * passo, y, z: 0, L, A, P: R.prof, n: portas, N: 2, puxModelo: A_.puxPorta, led: 'embaixo', ledCor: 'neutra',
      ...(vidro && (MONTA.rodada < 8 || n < 3 || (i > 0 && i < n - 1)) ? { cfgPortas: Array.from({ length: portas }, (_, k) => ({ lado: portas === 1 ? 'direita' : k ? 'direita' : 'esquerda', folha: 'vidro' })) } : {}) }
  }), testeira(`${pre}t`, a, w, R.prof)]
}

const REGUA_COIFA = 50

/**
 * Aéreo ao lado da caixa da coifa, peça por peça: o corpo vai até a caixa e, na frente, a régua fixa de 50 (lado da coifa)
 * e as portas no resto; a porta única abre para longe da caixa e das molduras.
 */
function aereoComRegua(id, cx, lado) {
  const F = REGUA_COIFA, x0 = lado === 'dir' ? cx.x : cx.x - F, x1 = x0 + cx.L + F, { y, A, P } = cx
  const PAINEL = { ...PAINEL_SOLTO, bloco: `b${id}` }
  const els = [
    { ...PAINEL, id: `${id}l0`, orient: 'lateral', x: x0, y, z: 0, L: E, A, P, e: E },
    { ...PAINEL, id: `${id}l1`, orient: 'lateral', x: x1 - E, y, z: 0, L: E, A, P, e: E },
    { ...PAINEL, id: `${id}ba`, orient: 'horizontal', x: x0 + E, y, z: 0, L: x1 - x0 - 2 * E, A: E, P, e: E },
    { ...PAINEL, id: `${id}to`, orient: 'horizontal', x: x0 + E, y: y + A - E, z: 0, L: x1 - x0 - 2 * E, A: E, P, e: E },
    { ...PAINEL, id: `${id}fu`, orient: 'vertical', x: x0 + E, y: y + E, z: 0, L: x1 - x0 - 2 * E, A: A - 2 * E, P: 6, e: 6 },
    ...Array.from({ length: cx.N || 0 }, (_, i) => ({ ...PAINEL, id: `${id}pr${i}`, orient: 'horizontal', x: x0 + E, y: y + E + ((A - 2 * E) * (i + 1)) / ((cx.N || 0) + 1), z: 6, L: x1 - x0 - 2 * E, A: E, P: P - 30, e: E })),
    { ...PAINEL, id: `${id}rg`, orient: 'vertical', x: lado === 'dir' ? x1 - F : x0, y, z: P, L: F, A, P: E, e: E, cor: 'frente' },
  ]
  const o0 = lado === 'dir' ? x0 : x0 + F, n = Math.max(1, cx.n || 1), w = cx.L / n
  for (let i = 0; i < n; i++) {
    const dob = n === 1 ? (lado === 'dir' ? 'esquerda' : 'direita') : i ? 'direita' : 'esquerda'
    els.push({ molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', id: `${id}po${i}`, tipo: 'porta', x: o0 + i * w + 2, y: y + 2, z: P, L: w - 4, A: A - 4, e: E, n: 1, R: 0, matPortas: 'mdf', frente: 'lisa', puxModelo: cx.puxModelo,
      cfgPortas: [{ lado: dob, dob: A > 900 ? 3 : 2, tipoDob: 'reta', ...(cx.cfgPortas?.[i]?.folha ? { folha: cx.cfgPortas[i].folha } : {}) }], rot: 0 })
  }
  if (cx.led) els.push({ ...APARELHO, id: `${id}led`, ap: 'ledbarra', x: x0 + 30, y: y - 6, z: P - 60, L: x1 - x0 - 60, A: 6, P: 30 })
  return els
}

/** Coifa do estilo sobre o cooktop: slim sob um basculante, chaminé inox, ou escondida numa caixa de MDF. */
function coifa(pre, k) {
  const c = (k.s0 + k.s1) / 2, L = 900, y = REGRAS.base.corpo + REGRAS.base.tampo + 650
  if (A_.coifa === 'chamine') return [{ ...APARELHO, id: pre, ap: 'coifa', chamine: true, x: c - L / 2, y, z: 0, L, A: REGRAS.pe - y, P: 480, escuro: A_.escuro }]
  if (A_.coifa === 'caixa') {
    // americano: a coifa some numa caixa pintada com moldura em cima (o "hood" da cozinha clássica)
    const W = L + 100, y1 = y + 100, P = A_.coifaFunda ? 620 : 500, topo = REGRAS.alta.topo - (A_.coifaFunda ? 60 : 0)
    // (Pedro, 18/12) as molduras terminam rente às laterais da caixa: passando para o lado, travavam a porta do aéreo vizinho
    // r13 (Pedro): a caixa não pode ser só enfeite; vira armário de 2 portas, com o duto da coifa passando no fundo
    if (MONTA.rodada >= 13) return [{ ...APARELHO, id: pre, ap: 'coifa', x: c - L / 2, y, z: 0, L, A: 100, P: 480, escuro: A_.escuro },
      { ...CAIXA, id: `${pre}a`, tipo: 'caixa', x: c - W / 2, y: y1, z: 0, L: W, A: topo - y1, P, n: 2, N: 1, puxModelo: A_.puxPorta, cfgPortas: [{ lado: 'esquerda' }, { lado: 'direita' }] },
      { ...PAINEL, id: `${pre}co`, orient: 'horizontal', x: c - W / 2, y: y1 - 40, z: 0, L: W, A: 40, P: P + 30, e: 40, cor: 'frente' },
      ...(A_.coifaFunda ? [{ ...PAINEL, id: `${pre}cr`, orient: 'horizontal', x: c - W / 2, y: REGRAS.alta.topo - 60, z: 0, L: W, A: 60, P: P + 40, e: 60, cor: 'frente' }] : []),
      testeira(`${pre}t`, c - W / 2, W, P)]
    return [{ ...APARELHO, id: pre, ap: 'coifa', x: c - L / 2, y, z: 0, L, A: 100, P: 480, escuro: A_.escuro },
      { ...PAINEL, id: `${pre}f`, orient: 'vertical', x: c - W / 2, y: y1, z: P - E, L: W, A: topo - y1, P: E, e: E, cor: 'frente' },
      { ...PAINEL, id: `${pre}l1`, orient: 'lateral', x: c - W / 2, y: y1, z: 0, L: E, A: topo - y1, P: P - E, e: E, cor: 'frente' },
      { ...PAINEL, id: `${pre}l2`, orient: 'lateral', x: c + W / 2 - E, y: y1, z: 0, L: E, A: topo - y1, P: P - E, e: E, cor: 'frente' },
      { ...PAINEL, id: `${pre}co`, orient: 'horizontal', x: c - W / 2, y: y1 - 40, z: 0, L: W, A: 40, P: P + 30, e: 40, cor: 'frente' },
      ...(A_.coifaFunda ? [{ ...PAINEL, id: `${pre}cr`, orient: 'horizontal', x: c - W / 2, y: REGRAS.alta.topo - 60, z: 0, L: W, A: 60, P: P + 40, e: 60, cor: 'frente' }] : []),
      testeira(`${pre}t`, c - W / 2, W, P)]
  }
  if (A_.coifa === 'painel') {
    const W = L + 60, y1 = y + 100, P = 480
    return [{ ...APARELHO, id: pre, ap: 'coifa', x: c - L / 2, y, z: 0, L, A: 100, P: 470, escuro: A_.escuro },
      { ...PAINEL, id: `${pre}f`, orient: 'vertical', x: c - W / 2, y: y1, z: P - E, L: W, A: REGRAS.pe - y1, P: E, e: E, cor: 'madeira' },
      ...[c - W / 2, c + W / 2 - E].map((x, i) => ({ ...PAINEL, id: `${pre}l${i}`, orient: 'lateral', x, y: y1, z: 0, L: E, A: REGRAS.pe - y1, P: P - E, e: E, cor: 'madeira' }))]
  }
  const yb = y + 100
  return [{ ...APARELHO, id: pre, ap: 'coifa', x: c - L / 2, y, z: 0, L, A: 100, P: 480, escuro: A_.escuro },
    { ...CAIXA, id: `${pre}b`, tipo: 'caixa', x: c - L / 2, y: yb, z: 0, L, A: REGRAS.alta.topo - yb, P: REGRAS.aereo.prof, n: 2, N: 1, puxModelo: A_.puxPorta, cfgPortas: [{ lado: 'cima' }, { lado: 'cima' }] },
    testeira(`${pre}t`, c - L / 2, L, REGRAS.aereo.prof)]
}

/**
 * r16 (Pedro, foto): armário de canto em L de verdade. Um corpo por braço, sem lateral no canto, então o miolo é um L
 * contínuo (prateleiras em L); na quina, um montante de 50 em cada braço e uma porta por braço, com a dobradiça do lado
 * de fora do canto. ini = o canto está no começo do trecho. corpo [x0, x1], frente aberta [f0, f1] (montante + porta).
 */
function armarioL(id, ini, x0, x1, f0, f1, y, A, P, R, nPrat, perna = null) {
  // r18 (Pedro): chapa em L. O dono do canto leva base, tampo e prateleiras numa peça só em L (perna = { p: até onde vai
  // o outro braço, medido da parede do dono }); o outro braço não leva essas peças, só lateral, fundo, rodapé e porta.
  // As chapas do armário formam um bloco só delas: o "Montar no vão" não junta com os vizinhos.
  const PAINEL = { ...PAINEL_SOLTO, bloco: `b${id}` }
  const F = 50, els = [], L_ = perna && perna.dono ? (w, dz = 0) => ({ formaL: { lado: ini ? 'ini' : 'fim', w, p: perna.p - dz } }) : () => ({})
  const pecaL = !(perna && !perna.dono)
  const lat = ini ? x1 - E : x0
  els.push({ ...PAINEL, id: `${id}la`, orient: 'lateral', x: lat, y, z: 0, L: E, A, P, e: E })
  if (pecaL) els.push({ ...PAINEL, id: `${id}ba`, orient: 'horizontal', x: x0, y: y + R, z: 0, L: x1 - x0, A: E, P, e: E, ...L_(P) })
  if (pecaL) els.push({ ...PAINEL, id: `${id}to`, orient: 'horizontal', x: x0, y: y + A - E, z: 0, L: x1 - x0, A: E, P, e: E, ...L_(P) })
  // (Pedro, 18/12: o render barrava) fundo e rodapé vão entre as laterais, sem entrar nelas
  const [d0, d1] = ini ? [x0, x1 - E] : [x0 + E, x1]
  els.push({ ...PAINEL, id: `${id}fu`, orient: 'vertical', x: d0, y: y + R, z: 0, L: d1 - d0, A: A - R, P: 6, e: 6 })
  if (pecaL) for (let i = 1; i <= nPrat; i++) els.push({ ...L_(P - 24, 6), ...PAINEL, id: `${id}pr${i}`, orient: 'horizontal', x: ini ? x0 : x0 + E, y: y + R + ((A - R) * i) / (nPrat + 1), z: 6, L: (ini ? x1 - E : x1) - (ini ? x0 : x0 + E), A: E, P: P - 30, e: E })
  if (R > 0) els.push({ ...PAINEL, id: `${id}ro`, orient: 'vertical', x: d0, y, z: P - 60, L: d1 - d0, A: R, P: E, e: E })
  // montante da quina (encosta no montante do outro braço) e a porta, dobradiça longe do canto
  // r17 (Pedro): sem montante na quina; o L fica limpo, só as laterais das pontas, e as portas vão até o canto
  const sem = MONTA.rodada >= 17
  const [m0, m1, p0, p1] = sem ? [0, 0, f0, f1] : ini ? [f0, f0 + F, f0 + F, f1] : [f1 - F, f1, f0, f1 - F]
  if (!sem) els.push({ ...PAINEL, id: `${id}mo`, orient: 'vertical', x: m0, y: y + R, z: P, L: m1 - m0, A: A - R, P: E, e: E, cor: 'frente' })
  // (Pedro, 18/12: o render barrava) no aéreo em L a porta do braço que não é dono para na frente da porta do dono
  const q = perna?.quina && !perna.dono ? E : 0
  els.push({ molLarg: 65, molProf: 4, molPerfil: 'reto', molMiolo: 'chapa', id: `${id}po`, tipo: 'porta', x: p0 + 2 + (ini ? q : 0), y: y + R + 2, z: P, L: p1 - p0 - 4 - q, A: A - R - 4, e: E, n: 1, R: 0, matPortas: 'mdf', frente: 'lisa', puxModelo: A_.puxPorta,
    cfgPortas: [{ lado: ini ? 'direita' : 'esquerda', dob: A - R > 1600 ? 4 : A - R > 900 ? 3 : 2, tipoDob: 'reta' }], rot: 0 })
  return els
}

/** Um braço de bancada: módulos baixos, tampo de pedra com cuba e cooktop, aéreos, coifa e detalhes. */
function bracoBancada(c, f, k) {
  const b = f.b, mods = c.mods.filter((m) => m.f === f).sort((x, y) => x.s0 - y.s0)
  // sequência de módulos da faixa toda: canto, folgas, módulos fixos e as sobras preenchidas
  const seq = []
  const pL = (f.portasL || []).map(([s0, s1, lado]) => ({ t: 'portaL', s0, s1, lado }))
  const pIni = pL.find((p) => p.lado === 'direita'), pFim = pL.find((p) => p.lado === 'esquerda')
  if (b.cantoIni) seq.push({ t: 'canto', s0: f.a, s1: f.a + REGRAS.canto.quadrado }, { t: 'folga', s0: f.a + REGRAS.canto.quadrado, s1: pIni ? pIni.s0 : f.livre0 }, ...(pIni ? [pIni] : []))
  else if (pIni) seq.push({ t: 'folga', s0: f.a, s1: pIni.s0 }, pIni)
  else if (f.livre0 > f.a + 1) seq.push({ t: 'folga', s0: f.a, s1: f.livre0 })
  let x = f.livre0
  for (const m of mods) { seq.push(...preencher(x, m.s0), { t: m.t, s0: m.s0, s1: m.s1 }); x = m.s1 }
  seq.push(...preencher(x, f.livre1))
  if (b.cantoFim) seq.push(...(pFim ? [pFim] : []), { t: 'folga', s0: pFim ? pFim.s1 : f.livre1, s1: f.c - REGRAS.canto.quadrado }, { t: 'canto', s0: f.c - REGRAS.canto.quadrado, s1: f.c })
  else if (pFim) seq.push(pFim, { t: 'folga', s0: pFim.s1, s1: f.c })
  else if (f.livre1 < f.c - 1) seq.push({ t: 'folga', s0: f.livre1, s1: f.c })
  const els = []
  seq.forEach((m, i) => {
    // r17: o fechamento do canto também sai (o armário em L ocupa a quina inteira, sem divisão)
    if (MONTA.rodada >= 17 && m.t === 'folga' && seq.some((q) => q.t === 'portaL' && (q.lado === 'direita' ? m.s1 <= q.s0 + 1 : m.s0 >= q.s1 - 1) && Math.abs((q.lado === 'direita' ? q.s0 - m.s1 : m.s0 - q.s1)) < 700)) return
    if (m.t === 'folga') { const bb = baseY(); els.push({ ...PAINEL, id: `${k}f${i}`, orient: 'vertical', x: m.s0, y: bb.y, z: REGRAS.base.prof - 20 - E, L: m.s1 - m.s0, A: bb.A, P: E, e: E, cor: 'frente' }); return }
    if (m.t === 'portaL' && MONTA.rodada >= 16) {
      // r16: armário em L com miolo contínuo; o dono leva o quadrado do canto no corpo (sem caixa cega)
      const bb = baseY(), P = REGRAS.base.prof - 20, ini = m.lado === 'direita', dono = ini ? b.cantoIni : b.cantoFim
      const x0 = ini ? (dono ? f.a : f.a - 20) : m.s0 - (MONTA.rodada >= 17 ? 0 : 50), x1 = ini ? m.s1 : (dono ? f.c : f.c + 20)
      if (A_.base === 'pes') els.push(pes(`${k}b${i}p`, x0, 0, x1 - x0, P))
      els.push(...armarioL(`${k}b${i}`, ini, x0, x1, ini ? m.s0 - 50 : m.s0, ini ? m.s1 : m.s1 + 50, bb.y, bb.A, P, bb.R, 1, MONTA.rodada >= 18 ? { dono, p: REGRAS.base.prof + 500 - E } : null)); return
    }
    if (MONTA.rodada >= 16 && (m.t === 'canto' || m.t === 'folga') && seq.some((q) => q.t === 'portaL' && (q.lado === 'direita' ? m.s1 <= q.s0 + 1 : m.s0 >= q.s1 - 1) && Math.abs((q.lado === 'direita' ? q.s0 - m.s1 : m.s0 - q.s1)) < 700)) return
    if (m.t === 'portaL') { els.push(...baixo(`${k}b${i}`, 'canto', m.s0, m.s1 - m.s0).map((e) => (e.tipo === 'caixa' ? { ...e, n: 1, puxModelo: A_.puxPorta, cfgPortas: [{ lado: m.lado }] } : e))); return }
    els.push(...baixo(`${k}b${i}`, m.t, m.s0, m.s1 - m.s0))
  })
  // tampo: a faixa inteira, com rodabanca; cuba e cooktop furados no lugar dos módulos
  const cuba = mods.find((m) => m.t === 'cuba'), ck = mods.find((m) => m.t === 'cooktop')
  els.push({ ...PAINEL, id: `${k}tp`, orient: 'horizontal', x: f.a, y: REGRAS.base.corpo, z: 0, L: f.c - f.a, A: REGRAS.base.tampo, P: REGRAS.base.prof + 20, mat: 'pedra', pedra: A_.pedra, e: REGRAS.base.tampo, rodabanca: 100,
    cooktop: ck ? 5 : 0, cooktopX: ck ? (ck.s0 + ck.s1) / 2 - f.a : 0, cuba: cuba ? A_.cuba : 'nenhum', cubaX: cuba ? (cuba.s0 + cuba.s1) / 2 - f.a : 0 })
  // r19 (polimento): a cuba aparece de verdade, com borda, bacia(s), válvula e torneira, no recorte do tampo
  if (cuba && MONTA.rodada >= 19) {
    const dupla = A_.cuba === 'dupla', w = dupla ? 780 : 470, d = dupla ? 400 : 370, Lc = w + 34, xc = (cuba.s0 + cuba.s1) / 2 - Lc / 2
    // torneira sob a janela: mais baixa que o peitoril (30 de folga) para a folha abrir; senão a de 320
    const topo = REGRAS.base.corpo + REGRAS.base.tampo
    const jan = b.w.janelas.find(([a2, b2]) => xc < b2 && xc + Lc > a2), At = jan ? Math.max(150, Math.min(320, (jan[2] || 0) - topo - 30)) : 320
    els.push({ ...APARELHO, id: `${k}cu`, ap: dupla ? 'cubadupla' : 'cuba', x: xc, y: topo, z: 320 - d / 2 - 85, L: Lc, A: At, P: d + 100 })
  }
  // revestimento entre a bancada e os aéreos (industrial: cimento queimado; tijolinho se o cliente pedir)
  // (Pedro, 16/12) parede de tijolinho: 15 mm sobre a parede, acima da rodabanca; o que fica na frente dele anda 15 mm
  const rvY = REGRAS.base.corpo + REGRAS.base.tampo + 100
  // (Pedro, 18/12) o revestimento nunca cobre a janela: em volta dela, só embaixo do peitoril e em cima
  const rvs = A_.parede ? recortarRevestimento({ ...APARELHO, id: `${k}rv`, ap: 'parede', rev: A_.parede, juntas: A_.parede === 'tijolo' && MONTA.rodada >= 19, x: f.a, y: rvY, z: 0, L: f.c - f.a, A: REGRAS.pe - rvY, P: 15 },
    b.w.janelas.map(([a2, b2, pt, al]) => [a2, b2, pt || 0, (pt || 0) + (al || REGRAS.pe)])) : []
  els.push(...rvs)
  // aéreos: nunca na janela, nem sobre o cooktop (coifa); o canto do outro braço fica livre de 350
  let livres = [[b.cantoIni ? f.a : b.pontaIni || c.cols.some((x2) => x2.b === b && Math.abs(x2.s1 - f.a) < 1) ? f.a : f.a - REGRAS.base.prof + REGRAS.aereo.prof, b.cantoFim ? f.c : b.pontaFim || c.cols.some((x2) => x2.b === b && Math.abs(x2.s0 - f.c) < 1) ? f.c : f.c + REGRAS.base.prof - REGRAS.aereo.prof]]
  livres = livres.map(([a2, c2]) => [Math.max(0, a2), Math.min(b.p.comprimento, c2)])
  const linhaDosAereos = [...livres[0]]
  // canto em L dos aéreos fechados: o dono do canto não põe porta atrás do aéreo do outro braço.
  // O trecho de 350 + 100 vira canto cego (painel fixo na frente, mesmo acabamento), encostado nos dois.
  const fechados = !['metalon', 'prateleira', 'abertos'].includes(A_.aereos)
  if (MONTA.rodada >= 11 && MONTA.rodada < 13 && fechados) {
    const C = REGRAS.aereo.prof + REGRAS.canto.folga, Ra = REGRAS.aereo
    const cego = (id, x) => [{ ...PAINEL, id, orient: 'vertical', x, y: Ra.de, z: Ra.prof - E, L: C, A: REGRAS.alta.topo - Ra.de, P: E, e: E, cor: 'frente' }, testeira(`${id}t`, x, C, Ra.prof)]
    if (b.cantoIni && livres[0][0] <= f.a + 1) { els.push(...cego(`${k}cg0`, f.a)); livres[0][0] = f.a + C }
    if (b.cantoFim && livres[0][1] >= f.c - 1) { els.push(...cego(`${k}cg1`, f.c - C)); livres[0][1] = f.c - C }
  }
  for (const [a2, b2] of b.w.janelas) livres = subtrai(livres, [a2 - 50, b2 + 50])
  // a coifa ocupa o meio; com 50 de folga de cada lado da caixa (americano/rústico: caixa de 1.000)
  // r11: sem vão entre armários: os aéreos encostam na caixa da coifa (só a chaminé solta fica com o vão dela)
  const meiaCoifa = MONTA.rodada >= 11 ? { caixa: 500, painel: 480, slim: 450, chamine: 450 }[A_.coifa] ?? 450 : MONTA.rodada >= 9 ? (A_.coifa === 'caixa' ? 550 : 500) : 450
  if (ck) livres = subtrai(livres, [(ck.s0 + ck.s1) / 2 - meiaCoifa, (ck.s0 + ck.s1) / 2 + meiaCoifa])
  // r13 (Pedro): o canto em L dos aéreos também é aproveitado. Dono: caixa do canto (350, por dentro) + fechamento 50 +
  // porta de 450 abrindo para fora do canto; o outro braço: fechamento 50 + porta de 450. As duas portas dão no mesmo L.
  if (MONTA.rodada >= 13 && fechados && livres.length) {
    const Ra = REGRAS.aereo, F = 50, W = 450, Pq = Ra.prof, A = REGRAS.alta.topo - Ra.de
    const porta = (id, x, lado) => ({ ...CAIXA, id, tipo: 'caixa', x, y: Ra.de, z: 0, L: W, A, P: Pq, n: 1, N: 2, puxModelo: A_.puxPorta, led: 'embaixo', ledCor: 'neutra', cfgPortas: [{ lado }] })
    const fecha = (id, x) => ({ ...PAINEL, id, orient: 'vertical', x, y: Ra.de, z: Pq - E, L: F, A, P: E, e: E, cor: 'frente' })
    const ini = b.cantoIni ? f.a : b.cantoDeBancadaIni ? f.a - REGRAS.base.prof + Pq : null
    if (ini != null && Math.abs(livres[0][0] - Math.max(0, ini)) < 1 && livres[0][1] - livres[0][0] >= (b.cantoIni ? Pq : 0) + F + W) {
      const x0 = livres[0][0], q = b.cantoIni ? Pq : 0
      if (MONTA.rodada >= 16) els.push(...armarioL(`${k}lL0`, true, x0, x0 + q + F + W, x0 + q, x0 + q + F + W, Ra.de, A, Pq, 0, 2, MONTA.rodada >= 18 ? { dono: q > 0, p: Pq + F + W - E, quina: true } : null), testeira(`${k}lt0`, x0, q + F + W, Pq))
      else {
      if (q) els.push({ ...CAIXA, id: `${k}lq0`, tipo: 'caixa', x: x0, y: Ra.de, z: 0, L: q, A, P: Pq, n: 0, N: 2 })
      els.push(fecha(`${k}lf0`, x0 + q), porta(`${k}lp0`, x0 + q + F, 'direita'), testeira(`${k}lt0`, x0, q + F + W, Pq))
      }
      livres[0][0] = x0 + q + F + W
    }
    const L1 = livres[livres.length - 1], fim = b.cantoFim ? f.c : b.cantoDeBancadaFim ? f.c + REGRAS.base.prof - Pq : null
    if (fim != null && Math.abs(L1[1] - Math.min(b.p.comprimento, fim)) < 1 && L1[1] - L1[0] >= (b.cantoFim ? Pq : 0) + F + W) {
      const x1 = L1[1], q = b.cantoFim ? Pq : 0
      if (MONTA.rodada >= 16) els.push(...armarioL(`${k}lL1`, false, x1 - q - F - W, x1, x1 - q - F - W, x1 - q, Ra.de, A, Pq, 0, 2, MONTA.rodada >= 18 ? { dono: q > 0, p: Pq + F + W - E, quina: true } : null), testeira(`${k}lt1`, x1 - q - F - W, q + F + W, Pq))
      else {
      if (q) els.push({ ...CAIXA, id: `${k}lq1`, tipo: 'caixa', x: x1 - q, y: Ra.de, z: 0, L: q, A, P: Pq, n: 0, N: 2 })
      els.push(fecha(`${k}lf1`, x1 - q - F), porta(`${k}lp1`, x1 - q - F - W, 'esquerda'), testeira(`${k}lt1`, x1 - q - F - W, q + F + W, Pq))
      }
      L1[1] = x1 - q - F - W
    }
    livres = livres.filter(([a2, b2]) => b2 - a2 >= 250)
  }
  // (Pedro, 18/12) a caixa da coifa e as molduras saem 150 a 300 mm à frente do aéreo: porta encostada nelas abre sem folga.
  // Régua de 50 mm (fechamento na linha das portas) entre a caixa e o aéreo vizinho, como no canto em L; não é vão.
  // 14:00: a régua solta deixava um vão atrás dela; o aéreo vizinho vai até a caixa e a régua é a frente fixa dele.
  const reguas = []
  if (ck && A_.coifa === 'caixa' && fechados) {
    const cc = (ck.s0 + ck.s1) / 2, F = REGUA_COIFA
    livres = livres.map(([a2, b2]) => {
      if (Math.abs(b2 - (cc - meiaCoifa)) < 1 && b2 - F - a2 >= 250) { reguas.push({ x: b2 - F, lado: 'dir' }); b2 -= F }
      if (Math.abs(a2 - (cc + meiaCoifa)) < 1 && b2 - F - a2 >= 250) { reguas.push({ x: a2, lado: 'esq' }); a2 += F }
      return [a2, b2]
    })
  }
  // vidro: um bloco só, no trecho mais longe do cooktop (nunca sobre ele)
  const longe = ck ? [...livres].sort((p, q) => Math.abs((q[0] + q[1]) / 2 - (ck.s0 + ck.s1) / 2) - Math.abs((p[0] + p[1]) / 2 - (ck.s0 + ck.s1) / 2))[0] : livres[0]
  const usaVidro = A_.vidro && !c.vidroUsado && longe && longe[1] - longe[0] >= 600
  if (usaVidro) c.vidroUsado = true
  livres.forEach((tr, i) => els.push(...aereos(`${k}a${i}`, tr[0], tr[1], usaVidro && tr === longe)))
  for (const [i, rg] of reguas.entries()) {
    const j = els.findIndex((e) => e.tipo === 'caixa' && e.y === REGRAS.aereo.de && Math.abs(rg.lado === 'dir' ? e.x + e.L - rg.x : e.x - rg.x - REGUA_COIFA) < 1)
    if (j >= 0) els.splice(j, 1, ...aereoComRegua(`${k}rg${i}${rg.lado[0]}`, els[j], rg.lado))
    els.push(testeira(`${k}rg${i}t`, rg.x, REGUA_COIFA, REGRAS.aereo.prof))
  }
  // a coifa (e o armário sobre ela) já conta como vizinho da janela, para o nicho emendar nela
  const daCoifa = ck ? coifa(`${k}cf`, ck) : []
  // (Pedro, 21/12) a prioridade do cômodo vale em todos os estilos, também nos de aéreos abertos (metalon, tábuas)
  els.push(...acimaDaJanela(`${k}jn`, b, linhaDosAereos, [...els, ...daCoifa]))
  els.push(...daCoifa)
  // barra de utensílios ao lado do cooktop, do lado do preparo
  if (ck && A_.barra) {
    const lado = cuba && (cuba.s0 + cuba.s1) / 2 < ck.s0 ? -1 : 1, bx = lado < 0 ? ck.s0 - 50 - 800 : ck.s1 + 50
    // r14 (Pedro): a janela também é zona morta para acessório de parede (a barra não pode terminar fixada na janela)
    const naJanela = (x, Lb) => b.w.janelas.some(([a2, b2]) => x < b2 + 50 && x + Lb > a2 - 50)
    const cabe = (x, Lb = 800) => x > f.a && x + Lb < f.c && (MONTA.rodada < 14 || !naJanela(x, Lb))
    if (MONTA.rodada < 14) { if (cabe(bx)) els.push({ ...APARELHO, id: `${k}br`, ap: 'barra', x: bx, y: 1150, z: 0, L: 800, A: 220, P: 110 }) }
    else {
      // lado do preparo primeiro, depois o outro; 800 ou 600 de barra
      const op = []
      for (const Lb of [800, 600]) for (const l of [lado, -lado]) op.push([l < 0 ? ck.s0 - 50 - Lb : ck.s1 + 50, Lb])
      const ok = op.find(([x, Lb]) => cabe(x, Lb))
      if (ok) els.push({ ...APARELHO, id: `${k}br`, ap: 'barra', x: ok[0], y: 1150, z: 0, L: ok[1], A: 220, P: 110 })
    }
  }
  for (const rv of rvs) afastarDoRevestimento(els, rv)
  return { mv: { nome: `Bancada da parede ${b.letra}`, parede: b.letra, inicio_mm: 0, largura_mm: b.p.comprimento, altura_mm: REGRAS.pe, profundidade_mm: REGRAS.base.prof, altura_do_chao_mm: 0, intencao: 'Bancada', porque: 'Motor: lavar, preparar e cozinhar.', atende: [], papel: 'focal' }, els }
}

/** Ilha ou península: gavetas do lado de quem cozinha, banquetas do outro, pendentes em cima. */
function ilhaMovel(m) {
  const R = REGRAS, P0 = R.base.prof, els = [], L = m.L, cor = m.tipo === 'mesa' ? undefined : A_.ilha.cor
  const n = Math.max(2, Math.round(L / 800)), w = L / n
  const ponta = A_.ilha.forma === 'metalon' ? 600 : 0
  for (let i = 0; i < n; i++) {
    const x = m.s0 + i * w
    if (ponta && i === n - 1) { els.push({ ...METALON, id: `il${i}`, x, y: 0, z: m.d0, L: w, A: R.base.corpo, P: P0 - 20, N: 1 }); continue }
    els.push(...baixo(`il${i}`, 'gav', x, w, m.d0, 180, cor))
  }
  const curva = A_.ilha.forma === 'curva'
  // r13 (Pedro): ilha curva com o tampo centrado no corpo; corpo de 500 no meio do tampo e pontas em meia-lua
  const centrada = curva && m.tipo === 'ilha' && MONTA.rodada >= 13
  const Pb = 500, zb = (m.d0 + m.d1) / 2 - Pb / 2
  if (centrada) for (const e of els) if (e.id.startsWith('il')) Object.assign(e, { z: zb, P: e.tipo === 'pes' ? Pb - 40 : Pb })
  // fechamento do lado das banquetas
  els.push({ ...PAINEL, id: 'ilf', orient: 'vertical', x: m.s0, y: 0, z: centrada ? zb + Pb : m.d0 + P0 - 20, L, A: R.base.corpo, P: E, e: E, cor: cor || 'frente' })
  const madeira = A_.ilha.forma === 'mesa'
  const tampo = { ...PAINEL, id: 'ilt', orient: 'horizontal', x: m.s0 - 20, y: R.base.corpo, z: m.d0 - 20, L: L + 40, A: madeira ? 40 : R.base.tampo, P: m.d1 - m.d0 + 20, e: madeira ? 40 : R.base.tampo, raio: curva ? 450 : 0, cantos: 'todos',
    ...(madeira ? { cor: 'madeira' } : { mat: 'pedra', pedra: A_.pedra }) }
  if (curva && m.tipo === 'peninsula') {
    // península: só a ponta livre é curva; a que encosta na bancada fica reta
    const r = 450, Lr = L + 20 - r
    const reto = m.livre === 's1' ? { ...tampo, x: m.s0, L: Lr, raio: 0 } : { ...tampo, x: m.s0 + r, L: Lr, raio: 0 }
    const ponta = { ...tampo, id: 'ilt2', x: m.livre === 's1' ? m.s0 + Lr - r : m.s0 - 20, L: 2 * r, raio: r }
    els.push(reto, ponta)
  } else if (centrada) els.push({ ...tampo, x: m.s0 - 120, L: L + 240, z: m.d0, P: m.d1 - m.d0, raio: Math.floor((m.d1 - m.d0) / 2) })
  else els.push(tampo)
  // banquetas: no lado comprido, 600 por lugar; o que faltar vai na cabeceira (ponta livre)
  const nb = Math.min(m.lado, m.lugares), passo = L / nb
  for (let i = 0; i < nb; i++) els.push({ ...APARELHO, id: `ilb${i}`, ap: 'banqueta', x: m.s0 + passo * (i + 0.5) - 210, y: 0, z: m.d1 - 250, L: 420, A: 650, P: 420 })
  if (m.lugares > nb) els.push({ ...APARELHO, id: 'ilbc', ap: 'banqueta', x: m.livre === 's1' ? m.s1 - 120 : m.s0 - 300, y: 0, z: (m.d0 + m.d1) / 2 - 210, L: 420, A: 650, P: 420 })
  // industrial: prateleira de metalon pendurada no teto sobre a ilha (o "suspenso" do Pedro); os pendentes ficam nas pontas
  if (A_.suspensaIlha && m.tipo === 'ilha') {
    const Ls = Math.min(1800, L - 800), xs = m.s0 + (L - Ls) / 2, ys = 1950, Ps = 350
    els.push({ ...METALON, id: 'ils', x: xs, y: ys, z: (m.d0 + m.d1) / 2 - Ps / 2, L: Ls, A: R.pe - ys, P: Ps, N: 1, suspenso: true, prats: 2, vaoPrat: 350 })
    els.push(...pendentes({ ...m, s0: m.s0, L: L - Ls }, 1750).slice(0, 1), ...pendentes({ ...m, s0: xs + Ls, L: L - Ls }, 1750).slice(0, 1).map((p) => ({ ...p, id: 'pd9' })))
  } else els.push(...pendentes(m, 1650))
  return { mv: { nome: m.tipo === 'peninsula' ? 'Península' : 'Ilha', parede: m.p.letra, inicio_mm: 0, largura_mm: m.p.comprimento, altura_mm: R.pe, profundidade_mm: m.d1, altura_do_chao_mm: 0, intencao: 'Preparo e refeições', porque: 'Motor: comer.', atende: [], papel: 'apoio' }, els }
}

/** Pendentes do estilo sobre a ilha ou a mesa. */
function pendentes(m, y) {
  if (!A_.pendentes) return []
  const n = m.L >= 2200 ? 3 : 2, passo = m.L / n, Lp = 300
  const tipo = A_.pendentes === 'lanterna' ? { lanterna: true } : A_.pendentes === 'cone' ? { cone: true } : { domo: true }
  return Array.from({ length: n }, (_, i) => ({ ...APARELHO, id: `pd${i}`, ap: 'pendente', ...tipo, x: m.s0 + passo * (i + 0.5) - Lp / 2, y, z: (m.d0 + m.d1) / 2 - Lp / 2, L: Lp, A: REGRAS.pe - y, P: Lp }))
}

/** Mesa de refeição para 4 (mesa do estilo, cadeiras dos dois lados compridos). */
function mesaMovel(m) {
  const R = { ...REGRAS.mesa, L: m.L, P: m.P || REGRAS.mesa.P }, els = []
  if (A_.mesaPes) {
    // mid-century: tampo de nogueira sobre pés palito
    els.push({ ...PAINEL, id: 'mt', orient: 'horizontal', x: m.s0, y: 720, z: m.d0, L: R.L, A: 30, P: R.P, e: 30, cor: 'madeira', raio: 60 }, { id: 'mp', tipo: 'pes', x: m.s0 + 60, y: 0, z: m.d0 + 60, L: R.L - 120, A: 720, P: R.P - 120, diam: 35, rot: 0 })
  } else if (A_.mesaTabua) {
    els.push({ ...PAINEL, id: 'mt', orient: 'horizontal', x: m.s0, y: 700, z: m.d0, L: R.L, A: 50, P: R.P, e: 50, cor: 'madeira' })
    for (const [i, x] of [m.s0 + 150, m.s0 + R.L - 210].entries()) els.push({ ...PAINEL, id: `mp${i}`, orient: 'lateral', x, y: 0, z: m.d0 + 100, L: 60, A: 700, P: R.P - 200, e: 60, cor: 'madeira' })
  } else els.push({ ...APARELHO, id: 'mt', ap: 'mesa', x: m.s0, y: 0, z: m.d0, L: R.L, A: 750, P: R.P })
  // r20 (Pedro): na mesa de tábua os pés são chapas 100 para dentro; a cadeira entra só 80 sob o tampo, senão atravessa o pé
  const entra = A_.mesaTabua && MONTA.rodada >= 20 ? 80 : 250
  for (let i = 0; i < m.lugares / 2; i++) {
    const x = m.s0 + R.L * (i + 0.5) / (m.lugares / 2) - 225
    els.push({ ...APARELHO, id: `mc${i}`, ap: 'cadeira', x, y: 0, z: m.d0 + entra - 500, L: 450, A: 900, P: 500 })
    if (!(A_.banco && MONTA.rodada >= 20)) els.push({ ...APARELHO, id: `md${i}`, ap: 'cadeira', x, y: 0, z: m.d1 - entra, L: 450, A: 900, P: 500, rot: 180 })
  }
  // r20 (japandi): banco de tábua num dos lados compridos, no lugar das cadeiras
  if (A_.banco && MONTA.rodada >= 20) {
    const Lb = R.L - 200, zb = m.d1 - 60
    els.push({ ...PAINEL, id: 'mb', orient: 'horizontal', x: m.s0 + 100, y: 420, z: zb, L: Lb, A: 40, P: 340, e: 40, cor: 'madeira' })
    for (const [i, x] of [m.s0 + 180, m.s0 + 100 + Lb - 130].entries()) els.push({ ...PAINEL, id: `mbp${i}`, orient: 'lateral', x, y: 0, z: zb + 30, L: 50, A: 420, P: 280, e: 50, cor: 'madeira' })
  }
  els.push(...pendentes(m, 1650))
  return { mv: { nome: 'Mesa de refeição', parede: m.p.letra, inicio_mm: 0, largura_mm: m.p.comprimento, altura_mm: REGRAS.pe, profundidade_mm: m.d1, altura_do_chao_mm: 0, intencao: 'Refeições', porque: 'Motor: comer.', atende: [], papel: 'apoio' }, els }
}

/** Pontos que a cozinha pede: água e esgoto na cuba, gás no cooktop, tomadas de cada aparelho. */
export function pontosDaCozinha(c, L) {
  const R = REGRAS, novos = [], atendidos = []
  const pede = (tipo, para, b, s, altura) => {
    const ja = L.pontos.find((o) => o.tipo === tipo && o.letra === b.letra && Math.abs(o.x - s) <= R.hidraulica.tolera && (tipo !== 'tomada' || Math.abs(o.altura - altura) <= 400))
    if (ja) atendidos.push(`${para}: usa o ponto que já existe`)
    else novos.push({ tipo, para, parede: b.letra, x: Math.round(s), altura, xz: b.p.mundo(s, 0) })
  }
  const m = (t) => c.mods.find((x) => x.t === t), cuba = m('cuba'), k = m('cooktop'), lv = m('lava')
  pede('agua', 'cuba', cuba.f.b, (cuba.s0 + cuba.s1) / 2, 600)
  pede('esgoto', 'cuba', cuba.f.b, (cuba.s0 + cuba.s1) / 2, 500)
  pede('gas', 'cooktop', k.f.b, (k.s0 + k.s1) / 2, 500)
  pede('tomada', 'acendimento do cooktop', k.f.b, (k.s0 + k.s1) / 2 + 200, 600)
  pede('tomada', 'coifa', k.f.b, (k.s0 + k.s1) / 2, 2200)
  if (lv) pede('tomada', 'lava-louças', lv.f.b, (lv.s0 + lv.s1) / 2, 300)
  for (const x of c.cols) {
    if (x.t === 'geladeira') pede('tomada', 'geladeira', x.b, (x.s0 + x.s1) / 2, 2000)
    if (x.t === 'torre') { pede('tomada', 'forno (20 A)', x.b, (x.s0 + x.s1) / 2, 2000); pede('tomada', 'micro-ondas', x.b, (x.s0 + x.s1) / 2 + 150, 2000) }
    if (x.t === 'despensa' && A_.cafe) pede('tomada', 'cafeteira', x.b, (x.s0 + x.s1) / 2, 1200)
  }
  return { novos, atendidos, recortes: [], existentes: L.pontos.map((o) => ({ tipo: o.tipo, parede: o.letra, x: o.x, altura: o.altura, xz: o.xz })) }
}

/** Zonas de trabalho no mapa (fria, molhada, seca, quente), para a planta da página. */
function ocupacao(c) {
  const R = REGRAS, out = []
  const zona = { geladeira: 'fria', despensa: 'seca', torre: 'quente', cuba: 'molhada', lava: 'molhada', cooktop: 'quente', temperos: 'quente' }
  for (const x of c.cols) out.push({ tipo: x.t, zona: zona[x.t], pe: [ret(x.b.p, x.s0, x.s1, 0, R.alta.prof, x.t)], usos: [ret(x.b.p, x.s0, x.s1, R.alta.prof, R.alta.prof + 1000, 'frente')] })
  for (const f of c.fx) out.push({ tipo: 'bancada', zona: 'seca', pe: [ret(f.b.p, f.a, f.c, 0, R.base.prof, 'bancada')], usos: [] })
  for (const m of c.mods) out.push({ tipo: m.t, zona: zona[m.t], pe: [ret(m.f.b.p, m.s0, m.s1, 0, R.base.prof, m.t)], usos: [ret(m.f.b.p, m.s0, m.s1, R.base.prof, R.base.prof + 1000, 'frente')] })
  if (c.meio) out.push({ tipo: c.meio.tipo, zona: 'refeicao', pe: c.meio.pe, usos: c.meio.usos.slice(0, 1) })
  return out
}

/** Combinação → arranjo e elementos no formato do montador. */
export function montar(c, L, estilo, rodada = Infinity) {
  A_ = acabamentoCozinha(estilo, rodada)
  MONTA = { semTorre: !!(c.opc?.semTorre || c.ped?.semTorre), prioridade: c.ped?.prioridade || 'comodidade', rodada }
  // sem o canto com personalidade no pedido: nem adega sobre a geladeira, nem nicho do café no despenseiro
  if (c.ped?.semPersonalidade) A_ = { ...A_, vinhos: false, cafe: false }
  // (Pedro, 21/12) tijolinho só quando o cliente pede (item do pedido), em qualquer estilo; o industrial fica no cimento queimado
  if (c.tijolinho) A_ = { ...A_, parede: 'tijolo' }
  c.vidroUsado = false
  // colunas antes das bancadas: o micro prefere o despenseiro ao aéreo
  const partes = [], colunas = []
  // colunas: um móvel por parede, com a testeira corrida
  for (const b of c.ws) {
    const its = c.cols.filter((x) => x.b === b)
    if (!its.length) continue
    const els = its.flatMap((x, i) => coluna(x, `c${i}`))
    if (rodada >= 15) {
      // r15 (Pedro): uma testeira por grupo de colunas encostadas; não atravessa a bancada até o outro grupo
      const ord = [...its].sort((a, b) => a.s0 - b.s0), grupos = []
      for (const x of ord) { const g = grupos[grupos.length - 1]; if (g && Math.abs(x.s0 - g[1]) < 1) g[1] = x.s1; else grupos.push([x.s0, x.s1]) }
      grupos.forEach(([a, z], i) => els.push(testeira(`ct${i}`, a, z - a, REGRAS.alta.prof)))
    } else {
      const s0 = Math.min(...its.map((x) => x.s0)), s1 = Math.max(...its.map((x) => x.s1))
      els.push(testeira('ct', s0, s1 - s0, REGRAS.alta.prof))
    }
    colunas.push({ mv: { nome: `Colunas da parede ${b.letra}`, parede: b.letra, inicio_mm: 0, largura_mm: b.p.comprimento, altura_mm: REGRAS.pe, profundidade_mm: REGRAS.alta.prof, altura_do_chao_mm: 0, intencao: 'Geladeira, despensa e torre quente', porque: 'Motor: conservar, guardar e cozinhar.', atende: [], papel: 'apoio' }, els })
  }
  c.fx.forEach((f, i) => partes.push(bracoBancada(c, f, `b${i}`)))
  partes.push(...colunas)
  if (c.meio) partes.push(c.meio.tipo === 'mesa' ? mesaMovel(c.meio) : ilhaMovel(c.meio))
  // r14 (Pedro): a testeira contorna o móvel (frente + laterais até a parede), sem fresta para pó em cima dos armários
  if (rodada >= 14) {
    const eTesteira = (e) => e.tipo === 'painel' && e.cor === 'contraste' && e.orient === 'vertical' && e.y >= REGRAS.alta.topo - 1
    const todas = partes.flatMap((p) => p.els.filter(eTesteira).map((t) => ({ t, parede: p.mv.parede })))
    for (const p of partes) for (const t of p.els.filter(eTesteira)) {
      // só fecha a ponta exposta: onde a testeira vizinha (mesma parede, mesma profundidade) não continua
      const segue = (x) => todas.some((o) => o.t !== t && o.parede === p.mv.parede && Math.abs(o.t.z - t.z) < 2 && o.t.x - 2 <= x && o.t.x + o.t.L + 2 >= x)
      for (const [i, x] of [[0, t.x], [1, t.x + t.L - E]]) if (!segue(i ? t.x + t.L + 1 : t.x - 1)) p.els.push({ ...PAINEL, id: `${t.id}l${i}`, orient: 'lateral', x, y: t.y, z: 0, L: E, A: t.A, P: t.z, e: E, cor: 'contraste' })
    }
  }
  if (A_.mol) for (const p of partes) for (const e of p.els) if ((e.tipo === 'caixa' || e.tipo === 'gaveteiro' || e.tipo === 'porta') && (!A_.molSoBaixos || (e.y || 0) < REGRAS.base.corpo)) Object.assign(e, { frente: 'shaker', molModelo: A_.mol })
  c.eletrica = pontosDaCozinha(c, L)
  // câmera: do lado oposto ao centro das frentes de trabalho (as colunas e bancadas ficam de frente)
  const cx = (L.caixa.x0 + L.caixa.x1) / 2, cz = (L.caixa.z0 + L.caixa.z1) / 2
  const fr = c.ws.map((b) => b.p.mundo((b.s0 + b.s1) / 2, 300))
  const vx = cx - fr.reduce((s2, q) => s2 + q[0], 0) / fr.length, vz = cz - fr.reduce((s2, q) => s2 + q[1], 0) / fr.length
  const bruto = ((Math.atan2(vx, vz) * 180) / Math.PI + 360) % 360
  // vista em diagonal (as duas paredes de trabalho aparecem); uma parede só: quase de frente
  const yaw = c.ws.length === 1 ? Math.round(bruto / 5) * 5 : (Math.round((bruto - 45) / 90) * 90 + 45 + 360) % 360
  const camera = { yaw, pitch: c.ws.length >= 3 ? 42 : 32 }
  return {
    camera,
    cores: { id: estilo, ...A_.cores, ...(A_.testeiraCor ? { contraste: A_.testeiraCor } : {}), ...(A_.tecidos ? { tecidos: A_.tecidos } : {}) },
    arranjo: { resumo: 'Motor sem IA (cozinha)', moveis: partes.map((x) => x.mv) },
    moveis: partes.map((x) => x.els),
    ocupacao: ocupacao(c),
    aberturas: rodada >= 6 ? aberturas(c, c.meio).map((a) => ({ nome: a.nome, tipo: a.tipo, r: a.r })) : null,
  }
}
