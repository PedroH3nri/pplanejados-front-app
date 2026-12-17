// Opções do modo render (luz, qualidade, vista inicial), à parte do estúdio para o painel não carregar o path tracer.
import * as THREE from 'three'
import { direcao } from '../camera.js'

/** Amostras por qualidade e o que esperar de cada uma. */
export const QUALIDADES = {
  rascunho: { nome: 'Rascunho', n: 48, filtro: 2.6, info: 'Para conferir luz e ângulo. Poucos segundos.' },
  boa: { nome: 'Boa', n: 240, filtro: 1.6, info: 'Para mandar ao cliente. Cerca de 1 a 3 min num computador comum.' },
  maxima: { nome: 'Máxima', n: 800, filtro: 1, info: 'Para a proposta impressa. Vários minutos.' },
}

/** Luz do render: sol (cor, força, posição), céu (alto, força, baixo, força), lâmpadas, luz do teto (sem e com o teto fechado) e exposição. */
export const LUZES = {
  dia: { nome: 'Dia', info: 'Sol pela janela e céu claro.', sol: [0xfff1dc, 3.2, [-5200, 4300, 2600]], ceu: [[0.62, 0.72, 1.0], 1.6, [0.62, 0.66, 0.58], 0.6], luz: 1.6, teto: 0, fechado: 8, exp: 0.72 },
  tarde: { nome: 'Fim de tarde', info: 'Sol baixo e quente, sombras longas.', sol: [0xffb66b, 3.0, [-6000, 1500, 3800]], ceu: [[0.95, 0.66, 0.45], 0.9, [0.45, 0.4, 0.34], 0.4], luz: 2.5, teto: 0, fechado: 8, exp: 0.9 },
  noite: { nome: 'Noite', info: 'Lâmpadas e luz de teto acesas, céu escuro.', sol: [0x9fb4ff, 0, [-5200, 4300, 2600]], ceu: [[0.05, 0.07, 0.14], 0.4, [0.03, 0.03, 0.04], 0.2], luz: 9, teto: 14, fechado: 14, exp: 1.05 },
}

/** Vista inicial: a mesma direção da câmera do montador, de fora do ambiente, olhando o centro. */
export function vistaInicial(caixa, cam) {
  const centro = caixa.getCenter(new THREE.Vector3())
  const raio = Math.max(1500, caixa.getSize(new THREE.Vector3()).length() / 2)
  const d = cam ? direcao({ ...cam, pitch: Math.min(35, Math.max(8, cam.pitch)) }) : [0.55, 0.3, 0.78]
  const pos = centro.clone().add(new THREE.Vector3(...d).multiplyScalar(raio * 1.45))
  return { pos: pos.toArray().map(Math.round), alvo: [Math.round(centro.x), Math.round(Math.min(centro.y, 1100)), Math.round(centro.z)] }
}

/** Contorno do teto (x, z): o da planta desenhada ou o retângulo do cômodo medido; null sem ambiente. */
export function contornoDoTeto(amb) {
  if (amb?.planta?.cantos?.length >= 3) return amb.planta.cantos.map(([x, z]) => [x, z])
  if (amb?.L > 0 && amb?.P > 0) return [[0, 0], [amb.L, 0], [amb.L, amb.P], [0, amb.P]]
  return null
}
