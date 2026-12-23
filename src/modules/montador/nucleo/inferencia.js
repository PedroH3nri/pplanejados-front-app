// Encaixe automático (inferência do SketchUp) e Empurrar/Puxar sobre as caixas dos elementos.
// Funções puras: recebem caixas em mm e pontos já projetados na tela; a cena só desenha o resultado.

export const RAIO_ENCAIXE_PX = 12
export const TIPOS_ENCAIXE = {
  extremidade: { nome: 'Extremidade', prioridade: 0 },
  meio: { nome: 'Ponto médio', prioridade: 1 },
  aresta: { nome: 'Na aresta', prioridade: 2 },
}
export const NOMES_EIXO = { x: 'No eixo vermelho', y: 'No eixo azul', z: 'No eixo verde' }

/** Os 8 cantos da caixa. */
export function cantos(c) {
  const r = []
  for (const x of [c.x0, c.x1]) for (const y of [c.y0, c.y1]) for (const z of [c.z0, c.z1]) r.push([x, y, z])
  return r
}

/** As 12 arestas da caixa, como pares de pontos. */
export function arestas(c) {
  const k = cantos(c), r = []
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const dif = [0, 1, 2].filter((e) => k[i][e] !== k[j][e]).length
    if (dif === 1) r.push([k[i], k[j]])
  }
  return r
}

/** Pontos de encaixe das caixas: cantos (extremidade) e meio das arestas, com o elemento de origem. */
export function pontosDeEncaixe(caixas) {
  const r = []
  for (const { id, caixa } of caixas) {
    for (const p of cantos(caixa)) r.push({ p, tipo: 'extremidade', id })
    for (const [a, b] of arestas(caixa)) r.push({ p: a.map((v, i) => (v + b[i]) / 2), tipo: 'meio', id })
  }
  return r
}

/** Ponto mais próximo do segmento ab na tela; devolve o parâmetro t (0 a 1) e a distância em px. */
function pertoDoSegmento(m, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1
  const t = Math.min(1, Math.max(0, ((m.x - a.x) * vx + (m.y - a.y) * vy) / l2))
  return { t, d: Math.hypot(a.x + vx * t - m.x, a.y + vy * t - m.y) }
}

/**
 * Encaixe sob o mouse: primeiro extremidade, depois ponto médio, depois aresta (dentro do raio).
 * projetar(pt) devolve {x, y} em px; ignorar é a lista de ids que não contam (o que está sendo movido).
 */
export function encaixar(caixas, mouse, projetar, ignorar = [], raio = RAIO_ENCAIXE_PX) {
  const validas = caixas.filter((c) => !ignorar.includes(c.id))
  let melhor = null
  for (const ponto of pontosDeEncaixe(validas)) {
    const s = projetar(ponto.p), d = Math.hypot(s.x - mouse.x, s.y - mouse.y)
    if (d > raio) continue
    const pr = TIPOS_ENCAIXE[ponto.tipo].prioridade
    if (!melhor || pr < melhor.pr || (pr === melhor.pr && d < melhor.d)) melhor = { ...ponto, d, pr }
  }
  if (melhor) return { p: melhor.p, tipo: melhor.tipo, id: melhor.id }
  for (const { id, caixa } of validas) for (const [a, b] of arestas(caixa)) {
    const { t, d } = pertoDoSegmento(mouse, projetar(a), projetar(b))
    if (d <= raio * 0.6 && (!melhor || d < melhor.d)) melhor = { d, id, p: a.map((v, i) => v + (b[i] - v) * t) }
  }
  return melhor ? { p: melhor.p, tipo: 'aresta', id: melhor.id } : null
}

/**
 * Trava num eixo quando o mouse anda quase na direção dele na tela (até ~12°).
 * eixosTela: px por mm de x, y e z; devolve { eixo, mm } ou null.
 */
export function travarEixo(dx, dy, eixosTela, tolerancia = 0.21) {
  const dist = Math.hypot(dx, dy)
  if (dist < 6) return null
  let melhor = null
  for (const [i, eixo] of ['x', 'y', 'z'].entries()) {
    const [ax, ay] = eixosTela[i], tam = Math.hypot(ax, ay)
    if (tam < 1e-6) continue
    const cos = (dx * ax + dy * ay) / (dist * tam)
    const ang = Math.acos(Math.min(1, Math.abs(cos)))
    if (ang <= tolerancia && (!melhor || ang < melhor.ang)) melhor = { eixo, ang, mm: (dx * ax + dy * ay) / (tam * tam) }
  }
  return melhor ? { eixo: melhor.eixo, mm: melhor.mm } : null
}

/** Comprimento de a até b, em mm. */
export const distancia = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])

/** Qual campo do elemento cresce quando a face do eixo do ambiente é empurrada ou puxada (null: não muda). */
export function campoDoEixo(el, eixo) {
  let campos = ['L', 'A', 'P']
  if (el.tipo === 'porta') campos = ['L', 'A', 'e']
  else if (el.tipo === 'barra') campos = { horizontal: ['L', null, null], vertical: [null, 'L', null], profundidade: [null, null, 'L'] }[el.orient || 'horizontal']
  else if (el.tipo === 'painel') campos = { horizontal: ['L', 'e', 'P'], lateral: ['e', 'A', 'P'], vertical: ['L', 'A', 'e'], inclinada: [null, null, 'P'] }[el.orient]
  if ((el.rot || 0) % 180) campos = [campos[2], campos[1], campos[0]]
  return campos[{ x: 0, y: 1, z: 2 }[eixo]]
}

/** Menor medida aceita para um campo (espessura e comprimentos). */
const MINIMO = { e: 3, L: 20, A: 20, P: 20 }

/**
 * Empurrar/Puxar a face (eixo e lado: +1 a face de cima/direita/frente, -1 a oposta) em delta mm.
 * Puxar para fora (delta > 0) cresce; a face oposta fica parada. Devolve o patch do elemento ou { erro }.
 */
export function empurrarPuxar(el, eixo, lado, delta) {
  const campo = campoDoEixo(el, eixo)
  if (!campo) return { erro: el.tipo === 'painel' ? 'Na chapa inclinada, mude o comprimento e a inclinação no painel da esquerda.' : 'Esta medida da barra é a bitola do tubo: mude no painel da esquerda.' }
  const novo = Math.round(el[campo] + delta)
  if (novo < MINIMO[campo]) return { erro: `Ficaria com ${novo} mm: o mínimo é ${MINIMO[campo]} mm.` }
  const patch = { [campo]: novo }
  if (lado < 0) patch[eixo] = Math.round(el[eixo] - delta)
  if (eixo === 'y' && patch.y < 0) return { erro: 'Passaria do chão.' }
  return { patch, campo }
}

/** Face da caixa como 4 pontos (para destacar na tela), pelo eixo e o lado. */
export function faceDaCaixa(c, eixo, lado) {
  const v = lado > 0 ? c[`${eixo}1`] : c[`${eixo}0`]
  if (eixo === 'x') return [[v, c.y0, c.z0], [v, c.y1, c.z0], [v, c.y1, c.z1], [v, c.y0, c.z1]]
  if (eixo === 'y') return [[c.x0, v, c.z0], [c.x1, v, c.z0], [c.x1, v, c.z1], [c.x0, v, c.z1]]
  return [[c.x0, c.y0, v], [c.x1, c.y0, v], [c.x1, c.y1, v], [c.x0, c.y1, v]]
}

/** Retângulo da caixa projetada na tela (min/max dos 8 cantos). */
export function retanguloNaTela(c, projetar) {
  const ps = cantos(c).map(projetar)
  const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y)
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

/**
 * Seleção por janela do SketchUp: arrastando para a direita pega só o que fica inteiro dentro;
 * para a esquerda (cruzando) pega também o que encosta na janela.
 */
export function selecaoPorJanela(caixas, janela, projetar) {
  const cruzando = janela.x1 < janela.x0
  const j = { x0: Math.min(janela.x0, janela.x1), x1: Math.max(janela.x0, janela.x1), y0: Math.min(janela.y0, janela.y1), y1: Math.max(janela.y0, janela.y1) }
  return caixas.filter(({ caixa }) => {
    const r = retanguloNaTela(caixa, projetar)
    if (cruzando) return r.x1 >= j.x0 && r.x0 <= j.x1 && r.y1 >= j.y0 && r.y0 <= j.y1
    return r.x0 >= j.x0 && r.x1 <= j.x1 && r.y0 >= j.y0 && r.y1 <= j.y1
  }).map((c) => c.id)
}

/** Lê o que foi digitado na caixa de medidas ("600", "1,5", "-20", "90°") como número, ou null. */
export function lerMedida(texto) {
  const t = String(texto).trim().replace(/\s*(mm|°)$/i, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  return Number(t)
}
