// Câmera do montador: órbita em torno do centro do projeto, zoom e enquadramento.
// Funções puras (sem three.js), para testar com vitest; a cena só aplica o resultado.

// (Pedro, 18/12) de 10% a 4.000%: afastar até ver o cômodo inteiro e chegar perto de uma dobradiça
export const ZOOM_MIN = 0.1
export const ZOOM_MAX = 40
export const PASSO_ZOOM = 1.15
export const PITCH_MAX = 89.9

/** Limita um valor ao intervalo [min, max]. */
const limitar = (v, min, max) => Math.min(max, Math.max(min, v))

/** Câmera inicial: vista de três quartos, zoom 100%. */
export function cameraInicial() {
  return { yaw: 24, pitch: 14, zoom: 1, centro: [400, 350, 175], raio: 600 }
}

/** Aplica um clique da roda do mouse: ~15% por clique, entre 10% e 4.000%. */
export function aplicarZoom(cam, cliques) {
  return { ...cam, zoom: limitar(cam.zoom * PASSO_ZOOM ** cliques, ZOOM_MIN, ZOOM_MAX) }
}

/** Gira a vista pelo arraste do mouse (graus por pixel do protótipo). */
export function girar(cam, dx, dy) {
  const yaw = ((cam.yaw - dx * 0.45 + 540) % 360) - 180
  return { ...cam, yaw, pitch: limitar(cam.pitch + dy * 0.35, -PITCH_MAX, PITCH_MAX) }
}

const escalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/**
 * Gira a vista em torno de um ponto fixo (o meio da seleção): o ponto fica parado na tela, mesmo
 * depois de zoom ou de arrastar a vista. Sem pivô, gira em torno do meio da tela.
 */
export function girarEmTorno(cam, dx, dy, pivo) {
  const novo = girar(cam, dx, dy)
  if (!pivo) return novo
  const a = eixosCamera(cam), b = eixosCamera(novo), fa = direcao(cam), fb = direcao(novo)
  const v = cam.centro.map((c, i) => c - pivo[i])
  const [x, y, z] = [escalar(v, a.dir), escalar(v, a.cima), escalar(v, fa)]
  return { ...novo, centro: pivo.map((p, i) => p + x * b.dir[i] + y * b.cima[i] + z * fb[i]) }
}

/** Meio da caixa que envolve as peças (o eixo do giro), ou null sem peças. */
export function meio(pecas) {
  const b = limites(pecas)
  return b ? [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2] : null
}

/** Caixa que envolve todas as peças, ou null quando não há peças. */
export function limites(pecas) {
  if (!pecas.length) return null
  return pecas.reduce(
    (m, p) => ({ x0: Math.min(m.x0, p.x0), x1: Math.max(m.x1, p.x1), y0: Math.min(m.y0, p.y0), y1: Math.max(m.y1, p.y1), z0: Math.min(m.z0, p.z0), z1: Math.max(m.z1, p.z1) }),
    { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity },
  )
}

/** Enquadra as peças: centro e raio da esfera que as envolve, com margem; o zoom volta a 100%. */
export function enquadrar(cam, pecas) {
  const b = limites(pecas)
  if (!b) return { ...cameraInicial(), yaw: cam.yaw, pitch: cam.pitch }
  const raio = 0.5 * Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) + 140
  return { ...cam, zoom: 1, centro: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], raio }
}

/** Precisa reenquadrar quando o projeto cresce, encolhe bastante ou sai da vista. */
export function precisaEnquadrar(cam, pecas) {
  const b = limites(pecas)
  if (!b) return false
  const raio = 0.5 * Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) + 140
  return raio > cam.raio * 1.02 || raio < cam.raio * 0.7
}

/** Direção da câmera (do centro para ela) a partir de yaw e pitch, em graus. */
export function direcao(cam) {
  const th = (cam.yaw * Math.PI) / 180, ph = (cam.pitch * Math.PI) / 180
  return [Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph)]
}

/** Vetores da tela no ambiente: direita e cima da câmera (unitários). */
export function eixosCamera(cam) {
  const d = direcao(cam)
  const f = [-d[0], -d[1], -d[2]]
  let dir = [-f[2], 0, f[0]]
  const n = Math.hypot(dir[0], dir[2]) || 1
  dir = [dir[0] / n, 0, dir[2] / n]
  const cima = [dir[1] * f[2] - dir[2] * f[1], dir[2] * f[0] - dir[0] * f[2], dir[0] * f[1] - dir[1] * f[0]]
  return { dir, cima }
}

/** Milímetros por pixel da tela, com a vista ortográfica no zoom atual. */
export function mmPorPixel(cam, larg, alt) {
  const meia = cam.raio / cam.zoom, asp = larg / Math.max(1, alt)
  return (2 * meia) / Math.min(1, asp) / Math.max(1, alt)
}

/**
 * Eixo do giro quando não há móvel sob o cursor: o ponto do móvel mais perto do cursor na tela (x, y em px a
 * partir do meio). (Pedro, 23/12) girar em torno do meio da vista, que pode estar longe do móvel em
 * profundidade, fazia o móvel correr pela tela muito mais do que ao arrastar em cima dele.
 */
export function pivoPerto(cam, pecas, x, y, larg, alt) {
  const s = mmPorPixel(cam, larg, alt), { dir, cima } = eixosCamera(cam), f = direcao(cam)
  const alvo = [x * s, -y * s]
  let melhor = null
  for (const p of pecas) {
    const c = [(p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2].map((v, i) => v - cam.centro[i])
    const m = [(p.x1 - p.x0) / 2, (p.y1 - p.y0) / 2, (p.z1 - p.z0) / 2]
    const [a, b] = [dir, cima].map((e, i) => {
      const meia = e.reduce((t, v, k) => t + Math.abs(v) * m[k], 0), q = escalar(c, e)
      return limitar(alvo[i], q - meia, q + meia)
    })
    const longe = Math.hypot(a - alvo[0], b - alvo[1]), frente = escalar(c, f)
    // empate (peças uma atrás da outra): a que está na frente
    if (!melhor || longe < melhor.longe - 1 || (longe < melhor.longe + 1 && frente > melhor.frente)) melhor = { a, b, longe, frente }
  }
  return melhor && cam.centro.map((v, i) => v + dir[i] * melhor.a + cima[i] * melhor.b + f[i] * melhor.frente)
}

/** Arrasta a vista (pan): o ambiente acompanha o mouse, dx e dy em pixels. */
export function deslocar(cam, dx, dy, larg, alt) {
  const s = mmPorPixel(cam, larg, alt), { dir, cima } = eixosCamera(cam)
  return { ...cam, centro: cam.centro.map((c, i) => c - dir[i] * dx * s + cima[i] * dy * s) }
}

/**
 * (Pedro, 18/12) mouse no Mac com a chave "Uso trackpad" ligada: a roda tem que dar zoom. A roda do
 * mouse anda em linhas (deltaMode 1) ou em dentes de 120 (wheelDeltaY), só na vertical; o trackpad
 * manda passos pequenos e soltos, com deltaX junto.
 */
export function ehRodaDoMouse(ev) {
  if (ev.deltaMode === 1 || ev.deltaMode === 2) return true
  const w = ev.wheelDeltaY
  return !ev.deltaX && Number.isFinite(w) && w !== 0 && Math.abs(w) % 120 === 0
}

/**
 * O que a roda (ou o trackpad) faz: pinça (Ctrl) sempre aproxima; no trackpad, dois dedos arrastam a vista
 * e com Shift giram; no mouse, a roda aproxima. Devolve { tipo: 'zoom' | 'deslocar' | 'girar', ... }.
 */
export function gestoDaRoda(ev, trackpad) {
  if (ev.ctrlKey) return { tipo: 'zoom', cliques: -ev.deltaY / 40 }
  if (!trackpad || ehRodaDoMouse(ev)) {
    const dy = ev.deltaMode === 1 ? ev.deltaY * 40 : ev.deltaMode === 2 ? ev.deltaY * 800 : ev.deltaY
    return { tipo: 'zoom', cliques: Math.max(-3, Math.min(3, -dy / 120)) }
  }
  if (ev.shiftKey) return { tipo: 'girar', dx: -ev.deltaX || -ev.deltaY, dy: ev.deltaX ? -ev.deltaY : 0 }
  return { tipo: 'deslocar', dx: -ev.deltaX, dy: -ev.deltaY }
}

/** Zoom no cursor: o ponto sob o mouse (ox, oy a partir do meio da tela, em px) fica parado. */
export function zoomNoCursor(cam, cliques, ox, oy, larg, alt) {
  const novo = aplicarZoom(cam, cliques)
  if (novo.zoom === cam.zoom) return novo
  const s = mmPorPixel(cam, larg, alt), { dir, cima } = eixosCamera(cam)
  const k = 1 - cam.zoom / novo.zoom
  return { ...novo, centro: cam.centro.map((c, i) => c + (dir[i] * ox - cima[i] * oy) * s * k) }
}

/** Vistas padrão (teclas 1 a 7, como as Vistas padrão do SketchUp). */
export const VISTAS = {
  1: { nome: 'Isométrica', yaw: 35, pitch: 30 },
  2: { nome: 'Topo', yaw: 0, pitch: 89.9 },
  3: { nome: 'Frente', yaw: 0, pitch: 0 },
  4: { nome: 'Direita', yaw: 90, pitch: 0 },
  5: { nome: 'Trás', yaw: 180, pitch: 0 },
  6: { nome: 'Esquerda', yaw: -90, pitch: 0 },
  7: { nome: 'Baixo', yaw: 0, pitch: -89.9 },
}

/** Meio do caminho entre duas câmeras (t de 0 a 1), girando pelo lado mais curto. */
export function interpolar(a, b, t) {
  let dy = ((b.yaw - a.yaw + 540) % 360) - 180
  const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
  return { ...b, yaw: a.yaw + dy * e, pitch: a.pitch + (b.pitch - a.pitch) * e, zoom: a.zoom + (b.zoom - a.zoom) * e, centro: a.centro.map((c, i) => c + (b.centro[i] - c) * e), raio: a.raio + (b.raio - a.raio) * e }
}

/** A linha que sai do ponto na direção d (até a câmera) cruza a caixa? */
function tapa(c, ponto, d) {
  let t0 = 1, t1 = Infinity
  for (const [i, k] of [[0, 'x'], [1, 'y'], [2, 'z']]) {
    const a = c[`${k}0`] - ponto[i], b = c[`${k}1`] - ponto[i]
    if (Math.abs(d[i]) < 1e-6) {
      if (a >= 0 || b <= 0) return false
      continue
    }
    t0 = Math.max(t0, Math.min(a / d[i], b / d[i]))
    t1 = Math.min(t1, Math.max(a / d[i], b / d[i]))
  }
  return t0 < t1
}

/** Parte da caixa (0 a 1) que se vê da câmera, sem outra peça na frente: o meio e os oito cantos recuados. */
export function parteAVista(cam, caixa, outras) {
  const d = direcao(cam), em = (k, t) => caixa[`${k}0`] + (caixa[`${k}1`] - caixa[`${k}0`]) * t
  const pontos = [[0.5, 0.5, 0.5]]
  for (const x of [0.1, 0.9]) for (const y of [0.1, 0.9]) for (const z of [0.1, 0.9]) pontos.push([x, y, z])
  return pontos.filter(([x, y, z]) => !outras.some((o) => tapa(o, [em('x', x), em('y', y), em('z', z)], d))).length / pontos.length
}

const GIROS = [0, 25, -25, 50, -50, 80, -80, 120, -120, 160, -160]
const BOA_VISTA = 0.75

/**
 * Câmera que mostra a caixa de um elemento novo: gira só o necessário para nenhum móvel ficar na frente, afasta se
 * ele não couber na tela e o põe no meio. Devolve a própria câmera quando ele já aparece bem (naTela e livre).
 */
export function mostrarCaixa(cam, caixa, outras, naTela = false) {
  let melhor = null
  for (const pitch of [cam.pitch, 35, 60]) {
    for (const g of GIROS) {
      const c = { ...cam, yaw: ((cam.yaw + g + 540) % 360) - 180, pitch: Math.max(cam.pitch, pitch) }
      const parte = parteAVista(c, caixa, outras)
      if (!melhor || parte > melhor.parte + 1e-9) melhor = { c, parte }
      if (parte >= BOA_VISTA) break
    }
    if (melhor.parte >= BOA_VISTA) break
  }
  const girou = melhor.c.yaw !== cam.yaw || melhor.c.pitch !== cam.pitch
  if (naTela && !girou) return cam
  const meiaDiagonal = 0.5 * Math.hypot(caixa.x1 - caixa.x0, caixa.y1 - caixa.y0, caixa.z1 - caixa.z0) + 140
  return { ...melhor.c, zoom: Math.max(ZOOM_MIN, Math.min(cam.zoom, cam.raio / meiaDiagonal)), centro: meio([caixa]) }
}
