// Desenhos 2D da produção: miniatura do móvel com a peça destacada (etiqueta e montagem)
// e o projeto do tampo de pedra para a marmoraria (vista de cima com cotas em mm).
// As cores ficam no CSS (tokens); aqui só sai geometria e o tipo de cada traço.

const FORA_DA_MINI = new Set(['dobradica', 'suporte-cabide', 'led', 'pistao', 'puxador', 'recorte', 'trilho', 'trilho-correr', 'perfil-porta', 'queimador'])
const K = 0.42, CX = 0.866 * K, CY = 0.5 * K

/** Projeção oblíqua usada na miniatura (x para a direita, y para cima, z na diagonal). */
const proj = (x, y, z) => [x - z * CX, -y + z * CY]

/** Três faces visíveis da caixa da peça: frente, topo e lado direito. */
const faces = (b) => [
  [[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]],
  [[b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]],
  [[b.x1, b.y0, b.z0], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x1, b.y1, b.z0]],
]
const pontos = (f) => f.map((q) => proj(...q).map((n) => n.toFixed(1)).join(',')).join(' ')
const chave = (p) => `${p.el}/${p.id}`

const cacheBase = new WeakMap()

/** Contorno do móvel inteiro (um caminho só) e a caixa da vista; guardado por lista de peças. */
function base(pecas) {
  if (cacheBase.has(pecas)) return cacheBase.get(pecas)
  const lista = pecas.filter((b) => !FORA_DA_MINI.has(b.g))
  let mnx = Infinity, mxx = -Infinity, mny = Infinity, mxy = -Infinity
  for (const b of lista) {
    for (const q of [[b.x0, b.y0, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1], [b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x0, b.y0, b.z1]]) {
      const [u, v] = proj(...q)
      mnx = Math.min(mnx, u); mxx = Math.max(mxx, u); mny = Math.min(mny, v); mxy = Math.max(mxy, v)
    }
  }
  const caminho = lista.flatMap((b) => faces(b).map((f) => `M${pontos(f).replaceAll(' ', 'L')}Z`)).join('')
  const pad = 12, w = mxx - mnx + 2 * pad, h = mxy - mny + 2 * pad
  const r = lista.length
    ? { vb: `${(mnx - pad).toFixed(0)} ${(mny - pad).toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}`, caminho, traco: (Math.max(w, h) / 160).toFixed(2) }
    : null
  cacheBase.set(pecas, r)
  return r
}

/** Miniatura: o móvel em traço leve e a peça pedida cheia (frente, topo e lado em tons do destaque). */
export function miniatura(pecas, el, id) {
  const b = base(pecas)
  if (!b) return null
  const alvo = pecas.find((p) => chave(p) === `${el}/${id}`)
  return { ...b, alvo: alvo ? faces(alvo).map(pontos) : [] }
}

const BORDA_FRENTE = { reta: 'borda reta polida', boleada: 'borda boleada', saia: 'meia-esquadria com saia de 40 mm' }

/** Projeto do tampo visto de cima: pedra, parede, rodabanca, saia, recortes e cotas em cadeia. */
export function desenhoTampo(pd) {
  const L = pd.largura, P = pd.profundidade, e = pd.espessura, M = 260
  const vx = -M, vy = -150, vw = L + 2 * M, vh = P + 400
  const pos = (x, y) => ({ left: `${(100 * (x - vx) / vw).toFixed(2)}%`, top: `${(100 * (y - vy) / vh).toFixed(2)}%` })
  const rects = [], linhas = [], rotulos = []
  const fio = (x1, y1, x2, y2, tipo) => linhas.push({ x1, y1, x2, y2, tipo })
  const num = (v) => Math.round(v).toLocaleString('pt-BR')
  const cotaH = (x1, x2, y, ref) => {
    if (x2 - x1 < 1) return
    fio(x1, y, x2, y, 'cota')
    for (const x of [x1, x2]) { fio(x, ref, x, y + 15, 'aux'); fio(x - 10, y + 10, x + 10, y - 10, 'cota') }
    rotulos.push({ texto: num(x2 - x1), tipo: 'cota', estilo: pos((x1 + x2) / 2, y - 6) })
  }
  const cotaV = (y1, y2, x, ref) => {
    if (y2 - y1 < 1) return
    fio(x, y1, x, y2, 'cota')
    for (const y of [y1, y2]) { fio(ref, y, x + 15, y, 'aux'); fio(x - 10, y + 10, x + 10, y - 10, 'cota') }
    rotulos.push({ texto: num(y2 - y1), tipo: 'cota vertical', estilo: pos(x + 10, (y1 + y2) / 2) })
  }
  rects.push({ x: 0, y: 0, w: L, h: P, tipo: 'pedra' })
  fio(-60, -12, L + 60, -12, 'parede')
  rotulos.push({ texto: 'PAREDE', tipo: 'nota', estilo: pos(L / 2, -60) })
  if (pd.rodabanca) {
    rects.push({ x: 0, y: 0, w: L, h: e, tipo: 'hachura' })
    rotulos.push({ texto: `Rodabanca ${pd.rodabanca} mm de altura`, tipo: 'nota', estilo: pos(L * 0.78, -60) })
  }
  if (pd.borda === 'saia') rects.push({ x: 0, y: P - e, w: L, h: e, tipo: 'hachura' })
  if (pd.ponta_esquerda_na_parede) fio(-12, -60, -12, P + 20, 'parede')
  if (pd.ponta_direita_na_parede) fio(L + 12, -60, L + 12, P + 20, 'parede')
  rotulos.push({ texto: `FRENTE · ${BORDA_FRENTE[pd.borda] || BORDA_FRENTE.reta}`, tipo: 'nota', estilo: pos(L / 2, P + 205) })
  for (const r of pd.recortes) {
    const x0 = r.cx - r.w / 2, z0 = r.cz - r.d / 2
    rects.push({ x: x0, y: z0, w: r.w, h: r.d, tipo: 'recorte', rx: r.tipo === 'cuba' ? 20 : 0 })
    fio(r.cx - 30, r.cz, r.cx + 30, r.cz, 'aux')
    fio(r.cx, r.cz - 30, r.cx, r.cz + 30, 'aux')
    rotulos.push({ texto: `${r.tipo === 'cooktop' ? 'Recorte cooktop' : 'Recorte cuba'} ${r.w} × ${r.d}`, tipo: 'recorte', estilo: pos(r.cx, r.cz + 55) })
    const xc = x0 + r.w + 45
    cotaV(0, z0, xc, x0 + r.w)
    cotaV(z0, z0 + r.d, xc, x0 + r.w)
    cotaV(z0 + r.d, P, xc, x0 + r.w)
  }
  const xs = [0, ...[...pd.recortes].sort((a, b) => a.cx - b.cx).flatMap((r) => [r.cx - r.w / 2, r.cx + r.w / 2]), L]
  for (let i = 0; i < xs.length - 1; i++) cotaH(xs[i], xs[i + 1], P + 70, P)
  cotaH(0, L, P + 150, P)
  cotaV(0, P, L + 120, L)
  return { vb: `${vx} ${vy} ${vw} ${vh}`, proporcao: `${vw} / ${vh}`, rects, linhas, rotulos }
}

// ---------- vista da peça (tela que o QR da etiqueta abre) ----------
const TOCA = 1
const centro = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2]

/** Peças que encostam na peça pedida (caixas que se tocam ou se cruzam), sem ela mesma. */
export function encaixes(pecas, el, id) {
  const lista = pecas.filter((b) => !FORA_DA_MINI.has(b.g))
  const a = lista.find((p) => chave(p) === `${el}/${id}`)
  if (!a) return []
  const cruza = (b, e0, e1) => a[e0] <= b[e1] + TOCA && b[e0] <= a[e1] + TOCA
  return lista.filter((b) => b !== a && cruza(b, 'x0', 'x1') && cruza(b, 'y0', 'y1') && cruza(b, 'z0', 'z1'))
}

/** Seis faces da caixa da peça. */
const seisFaces = (b) => {
  const v = (x, y, z) => [x ? b.x1 : b.x0, y ? b.y1 : b.y0, z ? b.z1 : b.z0]
  return [[0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0], [0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0], [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1], [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0]]
    .map((f) => [v(f[0], f[1], f[2]), v(f[3], f[4], f[5]), v(f[6], f[7], f[8]), v(f[9], f[10], f[11])])
}

/**
 * Móvel em 3D simples (SVG) com a peça pedida em destaque: gira em volta do eixo vertical e, explodido,
 * afasta cada peça do meio do móvel. Devolve a caixa da vista e os polígonos de trás para a frente.
 */
export function vistaDaPeca(pecas, el, id, { giro = 0.6, explodido = false } = {}) {
  const lista = pecas.filter((b) => !FORA_DA_MINI.has(b.g))
  if (!lista.length) return null
  const perto = new Set(encaixes(pecas, el, id).map(chave))
  const ext = (k0, k1) => [Math.min(...lista.map((b) => b[k0])), Math.max(...lista.map((b) => b[k1]))]
  const [x0, x1] = ext('x0', 'x1'), [y0, y1] = ext('y0', 'y1'), [z0, z1] = ext('z0', 'z1')
  const meio = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]
  const cs = Math.cos(giro), sn = Math.sin(giro), ct = Math.cos(0.45), st = Math.sin(0.45)
  const tela = ([x, y, z]) => {
    const X = (x - meio[0]) * cs - (z - meio[2]) * sn, Z = (x - meio[0]) * sn + (z - meio[2]) * cs, Y = y - meio[1]
    return [X, -Y * ct + Z * st, Z * ct + Y * st]
  }
  // explodido: cada peça se afasta do meio do próprio elemento (a caixa abre no lugar)
  const meios = new Map()
  for (const b of lista) { const m = meios.get(b.el) || [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]; meios.set(b.el, [Math.min(m[0], b.x0), Math.max(m[1], b.x1), Math.min(m[2], b.y0), Math.max(m[3], b.y1), Math.min(m[4], b.z0), Math.max(m[5], b.z1)]) }
  const polys = []
  for (const b of lista) {
    const m = meios.get(b.el), c = centro(b), mc = [(m[0] + m[1]) / 2, (m[2] + m[3]) / 2, (m[4] + m[5]) / 2]
    const d = explodido ? c.map((v, i) => (v - mc[i]) * 0.5) : [0, 0, 0]
    const tipo = chave(b) === `${el}/${id}` ? 'alvo' : perto.has(chave(b)) ? 'perto' : 'resto'
    for (const f of seisFaces(b)) {
      const ps = f.map(([x, y, z]) => tela([x + d[0], y + d[1], z + d[2]]))
      polys.push({ tipo, prof: ps.reduce((s, q) => s + q[2], 0) / 4, pontos: ps.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' '), ps })
    }
  }
  polys.sort((a, b) => a.prof - b.prof)
  const us = polys.flatMap((p) => p.ps.map((q) => q[0])), vs = polys.flatMap((p) => p.ps.map((q) => q[1]))
  const r = Math.max(Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs)) * 0.56
  const cu = (Math.max(...us) + Math.min(...us)) / 2, cv = (Math.max(...vs) + Math.min(...vs)) / 2
  return { vb: `${(cu - r).toFixed(0)} ${(cv - r).toFixed(0)} ${(2 * r).toFixed(0)} ${(2 * r).toFixed(0)}`, traco: (r / 120).toFixed(2), polys: polys.map(({ tipo, pontos: p }) => ({ tipo, pontos: p })) }
}
