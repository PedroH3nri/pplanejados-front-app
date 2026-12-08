// Câmera do montador: órbita em torno do centro do projeto, zoom e enquadramento.
// Funções puras (sem three.js), para testar com vitest; a cena só aplica o resultado.

export const ZOOM_MIN = 0.5
export const ZOOM_MAX = 8
export const PASSO_ZOOM = 1.11
export const PITCH_MAX = 70

/** Limita um valor ao intervalo [min, max]. */
const limitar = (v, min, max) => Math.min(max, Math.max(min, v))

/** Câmera inicial: vista de três quartos, zoom 100%. */
export function cameraInicial() {
  return { yaw: 24, pitch: 14, zoom: 1, centro: [400, 350, 175], raio: 600 }
}

/** Aplica um clique da roda do mouse: ~11% por clique, entre 50% e 800%. */
export function aplicarZoom(cam, cliques) {
  return { ...cam, zoom: limitar(cam.zoom * PASSO_ZOOM ** cliques, ZOOM_MIN, ZOOM_MAX) }
}

/** Gira a vista pelo arraste do mouse (graus por pixel do protótipo). */
export function girar(cam, dx, dy) {
  const yaw = ((cam.yaw - dx * 0.45 + 540) % 360) - 180
  return { ...cam, yaw, pitch: limitar(cam.pitch + dy * 0.35, 0, PITCH_MAX) }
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
