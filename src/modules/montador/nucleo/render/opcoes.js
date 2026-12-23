// Opções do modo render (luz, qualidade, vista inicial), à parte do estúdio para o painel não carregar o path tracer.
import * as THREE from 'three'
import { direcao } from '../camera.js'

/** Amostras por qualidade e o que esperar de cada uma. */
export const QUALIDADES = {
  rascunho: { nome: 'Rascunho', n: 48, info: 'Para conferir luz e ângulo. Poucos segundos.' },
  boa: { nome: 'Boa', n: 240, info: 'Para mandar ao cliente. Cerca de 1 a 3 min num computador comum.' },
  maxima: { nome: 'Máxima', n: 800, info: 'Para a proposta impressa. Vários minutos.' },
}

/**
 * Luz do render. ceu/sol: alto, horizonte e chão do céu e o sol (cor, força, posição). Dentro do cômodo:
 * spot (luz de cada spot no piso), janela (brilho do céu no vão), lampada e fita (pendentes e LED),
 * difusa (luz espalhada, para o móvel escuro não sumir),
 * corSala (cor dos spots e da luz espalhada). exp: mais clara ou mais escura que o normal (1).
 */
export const LUZES = {
  dia: { nome: 'Dia', info: 'Sol pela janela e céu claro.', sol: [0xfff1dc, 9, [-5200, 4300, 2600]], ceu: [[0.75, 1.0, 1.5], [1.5, 1.6, 1.7], [0.5, 0.48, 0.44]], spot: 0.35, janela: 7, corJanela: [0.92, 0.97, 1.06], lampada: 0.4, fita: 0.35, difusa: 0.35, corSala: 0xfffaf4, exp: 1.1 },
  tarde: { nome: 'Fim de tarde', info: 'Sol baixo e quente, sombras longas.', sol: [0xffc08a, 7, [-6000, 1900, 2600]], ceu: [[0.35, 0.4, 0.62], [1.4, 1.02, 0.74], [0.3, 0.26, 0.22]], spot: 0.7, janela: 2.2, corJanela: [1.12, 0.97, 0.82], lampada: 0.7, fita: 0.35, difusa: 0.6, corSala: 0xffebd2, exp: 1 },
  noite: { nome: 'Noite', info: 'Spots, pendentes e LED acesos, céu escuro.', sol: [0x9fb4ff, 0, [-5200, 4300, 2600]], ceu: [[0.012, 0.018, 0.04], [0.04, 0.05, 0.09], [0.02, 0.02, 0.025]], spot: 0.8, janela: 0.05, corJanela: [0.5, 0.65, 1.2], lampada: 0.7, fita: 0.6, difusa: 0.45, corSala: 0xfff0de, exp: 0.9 },
}

/** Piso do cômodo na foto: tamanho real que o mapa cobre (mm). */
export const PISOS = {
  porcelanato: { nome: 'Porcelanato', tam: 1800 },
  madeira: { nome: 'Madeira', tam: 1700 },
}

/**
 * Vista inicial, na mesma direção da câmera do montador. Com cômodo, já de dentro, na altura dos olhos e encostada
 * na parede de trás, como quem fotografa o ambiente; sem cômodo, de fora, olhando o centro.
 */
export function vistaInicial(caixa, cam, contorno = null) {
  const centro = caixa.getCenter(new THREE.Vector3())
  const d = cam ? direcao({ ...cam, pitch: Math.min(35, Math.max(8, cam.pitch)) }) : [0.55, 0.3, 0.78]
  const alvo = [Math.round(centro.x), Math.round(Math.min(centro.y, 1100)), Math.round(centro.z)]
  const dentro = contorno && pontoDeDentro(contorno, [centro.x, centro.z], [d[0], d[2]])
  if (dentro) return { pos: [Math.round(dentro[0]), 1500, Math.round(dentro[1])], alvo }
  const raio = Math.max(1500, caixa.getSize(new THREE.Vector3()).length() / 2)
  const pos = centro.clone().add(new THREE.Vector3(...d).multiplyScalar(raio * 1.45))
  return { pos: pos.toArray().map(Math.round), alvo }
}

/** Ponto a 250 mm da parede que fica na direção d a partir do centro; null se o cômodo for apertado demais para a foto. */
export function pontoDeDentro(contorno, [cx, cz], [dx, dz]) {
  const m = Math.hypot(dx, dz)
  if (m < 0.01) return null
  let t = Infinity
  for (let i = 0; i < contorno.length; i++) {
    const [ax, az] = contorno[i], [bx, bz] = contorno[(i + 1) % contorno.length]
    const ex = bx - ax, ez = bz - az, det = (dx * ez - dz * ex) / m
    if (Math.abs(det) < 1e-9) continue
    const k = ((ax - cx) * ez - (az - cz) * ex) / det, s = ((ax - cx) * dz - (az - cz) * dx) / m / det
    if (k > 0 && s >= 0 && s <= 1) t = Math.min(t, k)
  }
  return t === Infinity || t < 1200 ? null : [cx + (dx / m) * (t - 250), cz + (dz / m) * (t - 250)]
}

/** Contorno do teto (x, z): o da planta desenhada ou o retângulo do cômodo medido; null sem ambiente. */
export function contornoDoTeto(amb) {
  if (amb?.planta?.cantos?.length >= 3) return amb.planta.cantos.map(([x, z]) => [x, z])
  if (amb?.L > 0 && amb?.P > 0) return [[0, 0], [amb.L, 0], [amb.L, amb.P], [0, amb.P]]
  return null
}
