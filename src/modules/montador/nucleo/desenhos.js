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
