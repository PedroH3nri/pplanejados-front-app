// Formas básicas em mm (x da esquerda, y do chão, z do fundo para a frente), todas devolvendo malhas posicionadas.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { material } from './materiais.js'

/** Malha com sombra e o nome do material guardado (para trocar o acabamento depois). */
function malha(geo, mat, duplo = false) {
  const m = new THREE.Mesh(geo, material(mat, duplo))
  m.userData.mat = mat
  return m
}

/** Caixa de cantos arredondados ocupando [x0,x1]×[y0,y1]×[z0,z1]. */
export function caixa(mat, x0, x1, y0, y1, z0, z1, r = 0) {
  const L = x1 - x0, A = y1 - y0, P = z1 - z0
  const rr = Math.min(r, L / 2 - 0.01, A / 2 - 0.01, P / 2 - 0.01)
  const geo = rr > 0.3 ? new RoundedBoxGeometry(L, A, P, 3, rr) : new THREE.BoxGeometry(L, A, P)
  const m = malha(geo, mat)
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return m
}

/** Cilindro de raio r no eixo 'y', 'x' ou 'z', centrado em (cx, cy, cz) com comprimento h. */
export function cilindro(mat, eixo, cx, cy, cz, r, h, seg = 24, r2 = r) {
  const m = malha(new THREE.CylinderGeometry(r2, r, h, seg), mat)
  if (eixo === 'x') m.rotation.z = Math.PI / 2
  if (eixo === 'z') m.rotation.x = Math.PI / 2
  m.position.set(cx, cy, cz)
  return m
}

/** Peça de revolução em torno do eixo y a partir do perfil [[raio, altura], ...]. */
export function torno(mat, perfil, cx, y0, cz, seg = 40) {
  const m = malha(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(Math.max(0.01, r), y)), seg), mat, true)
  m.position.set(cx, y0, cz)
  return m
}

/** Tubo seguindo os pontos (curva suave), raio r. */
export function tubo(mat, pontos, r, seg = 48, fechado = false) {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)), fechado, 'centripetal')
  return malha(new THREE.TubeGeometry(curva, seg, r, 14, fechado), mat)
}

/** Anel (toro) deitado no plano xz, centrado em (cx, cy, cz). */
export function anel(mat, cx, cy, cz, R, r, seg = 40) {
  const m = malha(new THREE.TorusGeometry(R, r, 10, seg), mat)
  m.rotation.x = Math.PI / 2
  m.position.set(cx, cy, cz)
  return m
}

/** Esfera de raio r. */
export function esfera(mat, cx, cy, cz, r, seg = 24) {
  const m = malha(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat)
  m.position.set(cx, cy, cz)
  return m
}

/** Contorno de retângulo arredondado (largura w, fundo d) centrado na origem, como THREE.Shape/Path. */
export function retArred(w, d, r, ShapeOuPath = THREE.Shape) {
  const s = new ShapeOuPath(), x = -w / 2, y = -d / 2, rr = Math.min(r, w / 2, d / 2)
  s.moveTo(x + rr, y)
  s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr)
  s.lineTo(x + w, y + d - rr); s.quadraticCurveTo(x + w, y + d, x + w - rr, y + d)
  s.lineTo(x + rr, y + d); s.quadraticCurveTo(x, y + d, x, y + d - rr)
  s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y)
  return s
}

/** Placa deitada (plano xz) com contorno e furos, espessura e, topo em y1, centro (cx, cz). */
export function placa(mat, contorno, furos, cx, y1, cz, e, bisel = 0) {
  contorno.holes.push(...furos)
  const geo = new THREE.ExtrudeGeometry(contorno, { depth: e, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2, curveSegments: 12 })
  geo.rotateX(Math.PI / 2)
  const m = malha(geo, mat)
  m.position.set(cx, y1, cz)
  return m
}

/** Bacia (cuba) de cantos arredondados: parede de espessura w, borda no y=0 descendo até -h. */
export function bacia(mat, cx, cz, w, d, h, r, esp = 1.2) {
  const g = new THREE.Group()
  const fora = retArred(w, d, r), dentro = retArred(w - 2 * esp, d - 2 * esp, Math.max(1, r - esp), THREE.Path)
  g.add(placa(mat, fora, [dentro], cx, 0, cz, h - esp))
  g.add(placa(mat, retArred(w, d, r), [], cx, -(h - esp), cz, esp))
  return g
}

/** Junta várias malhas num grupo. */
export function grupo(...filhos) {
  const g = new THREE.Group()
  for (const f of filhos.flat()) if (f) g.add(f)
  return g
}

/** Prisma vertical: polígono [[x, z], ...] do plano xz, de y0 a y1 (furos opcionais), com bisel opcional nas bordas. */
export function prismaY(mat, pts, y0, y1, furos = [], bisel = 0) {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))
  for (const f of furos) s.holes.push(new THREE.Path(f.map(([x, z]) => new THREE.Vector2(x, z))))
  const b = Math.min(bisel, (y1 - y0) / 2 - 0.01)
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.5, y1 - y0 - 2 * Math.max(0, b)), bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: 16 })
  geo.rotateX(Math.PI / 2)
  geo.translate(0, y1 - Math.max(0, b), 0)
  return malhaDe(geo, mat)
}

/** Prisma de frente: polígono [[x, y], ...] do plano xy, de z0 a z1, com bisel opcional. */
export function prismaZ(mat, pts, z0, z1, bisel = 0, furos = []) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
  for (const f of furos) s.holes.push(new THREE.Path(f.map(([x, y]) => new THREE.Vector2(x, y))))
  const b = Math.min(bisel, (z1 - z0) / 2 - 0.01)
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.5, z1 - z0 - 2 * Math.max(0, b)), bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: 16 })
  geo.translate(0, 0, z0 + Math.max(0, b))
  return malhaDe(geo, mat)
}

/** Prisma de lado: perfil [[z, y], ...] (vista lateral) puxado em x de x0 a x1. */
export function prismaX(mat, pts, x0, x1, bisel = 0) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))
  const b = Math.min(bisel, (x1 - x0) / 2 - 0.01)
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.5, x1 - x0 - 2 * Math.max(0, b)), bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 3, curveSegments: 16 })
  geo.rotateY(-Math.PI / 2)
  geo.translate(x1 - Math.max(0, b), 0, 0)
  return malhaDe(geo, mat)
}

/** Malha a partir de uma geometria pronta. */
export function malhaDe(geo, mat, duplo = false) {
  return malha(geo, mat, duplo)
}

/** Círculo [[x, z], ...] de n pontos. */
export const circulo = (cx, cz, r, n = 40) => Array.from({ length: n }, (_, k) => [cx + r * Math.cos((2 * Math.PI * k) / n), cz + r * Math.sin((2 * Math.PI * k) / n)])

/** Retângulo de cantos redondos [[x, z], ...] entre x0..x1 e z0..z1. */
export function retPts(x0, x1, z0, z1, r, n = 6) {
  r = Math.max(0.5, Math.min(r, (x1 - x0) / 2 - 0.01, (z1 - z0) / 2 - 0.01))
  const out = []
  for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180], [x1 - r, z0 + r, 270]])
    for (let j = 0; j <= n; j++) { const t = ((a0 + (90 * j) / n) * Math.PI) / 180; out.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]) }
  return out
}

/** Elipsoide (esfera escalada) de semieixos rx, ry, rz. */
export function elipsoide(mat, cx, cy, cz, rx, ry, rz, seg = 24) {
  const m = esfera(mat, cx, cy, cz, 1, seg)
  m.scale.set(rx, ry, rz)
  return m
}
