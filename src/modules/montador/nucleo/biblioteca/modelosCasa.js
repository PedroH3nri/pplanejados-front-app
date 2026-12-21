// Modelos detalhados do resto do catálogo (lavanderia, banho, sala, escritório, decoração), com os mesmos campos e a
// mesma caixa envolvente dos volumes de hoje (aparelhos.js): o motor e os projetos salvos continuam valendo.
import * as THREE from 'three'
import { anel, caixa, cilindro, circulo, elipsoide, esfera, grupo, malhaDe, prismaX, prismaY, prismaZ, retPts, torno, tubo } from './formas.js'
import { contornoCuba, contornoEspelho, CUBAS_BANHO } from '../aparelhos.js'
import { TONS_TIJOLO, TOM_TIJOLO_PADRAO } from '../catalogo.js'

const corpoDe = (el, padrao = 'inox') => el.acab || (el.escuro ? 'inox-preto' : padrao)
const metalDe = (el) => (el.metal === 'preto' ? 'preto-fosco' : 'inox')
const tecidoDe = (el) => (el.couro ? 'couro' : 'tecido-escuro')

/** Botão giratório com saia e marcador, virado para +z. */
function botao(cx, cy, z, r = 16, mat = 'inox') {
  return grupo(cilindro('preto-fosco', 'z', cx, cy, z + 2, r + 3, 4), cilindro(mat, 'z', cx, cy, z + 12, r, 18, 32, r * 0.9), caixa('preto-fosco', cx - 1.5, cx + 1.5, cy + r * 0.3, cy + r * 0.85, z + 21, z + 22))
}

/** Puxador em tubo com dois apoios. */
function puxador(mat, vertical, a0, a1, c, z, r = 7, af = 24) {
  const m = (a0 + a1) / 2, h = a1 - a0
  if (vertical) return grupo(cilindro(mat, 'y', c, m, z + af, r, h), cilindro(mat, 'z', c, a0 + 20, z + af / 2, r * 0.7, af), cilindro(mat, 'z', c, a1 - 20, z + af / 2, r * 0.7, af))
  return grupo(cilindro(mat, 'x', m, c, z + af, r, h), cilindro(mat, 'z', a0 + 20, c, z + af / 2, r * 0.7, af), cilindro(mat, 'z', a1 - 20, c, z + af / 2, r * 0.7, af))
}

/** Pirâmide reta entre dois retângulos (base em y0, topo em y1), para coifas. */
function tronco(mat, [x0, x1, z0, z1], y0, [u0, u1, w0, w1], y1) {
  const p = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [u0, y1, w0], [u1, y1, w0], [u1, y1, w1], [u0, y1, w1]].map((q) => new THREE.Vector3(...q))
  const t = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5], [0, 1, 5], [0, 5, 4]]
  // cada triângulo virado para fora (a frente inclinada sumia: estava com a face para dentro)
  const meio = p.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / 8)
  const tri = t.map(([a, b, c]) => {
    const n = new THREE.Vector3().subVectors(p[b], p[a]).cross(new THREE.Vector3().subVectors(p[c], p[a]))
    const centro = new THREE.Vector3().add(p[a]).add(p[b]).add(p[c]).multiplyScalar(1 / 3).sub(meio)
    return n.dot(centro) < 0 ? [a, c, b] : [a, b, c]
  })
  const geo = new THREE.BufferGeometry().setFromPoints(tri.flat().map((i) => p[i]))
  geo.computeVertexNormals()
  return malhaDe(geo, mat)
}

/** Filtro de alumínio com frisos e duas luzes por baixo da coifa (y = 0 é a face de baixo). */
function filtro(L, P, mat) {
  const g = grupo(caixa('aluminio', 18, L - 18, -2, 0.5, 18, P - 18, 2))
  for (let k = 1; k < 8; k++) g.add(caixa('inox-escovado', 18 + (k * (L - 36)) / 8 - 2, 18 + (k * (L - 36)) / 8 + 2, -3, -2, 22, P - 22))
  g.add(cilindro('luz', 'y', 70, -2, P - 65, 28, 3), cilindro('luz', 'y', L - 70, -2, P - 65, 28, 3))
  g.add(caixa(mat, 0, L, 0, 0.1, 0, 0.1))
  return g
}

/** Teclas da coifa na frente. */
function teclas(L, z, y0, y1) {
  const g = grupo(caixa('vidro-preto', L / 2 - 82, L / 2 + 82, y0, y1, z, z + 3, 2))
  for (let k = 0; k < 4; k++) g.add(cilindro('luz-fria', 'z', L / 2 - 57 + k * 38, (y0 + y1) / 2, z + 3.5, 5, 1))
  return g
}

// ---------- cozinha ----------

/** Coifa de parede: depurador fino (sem chaminé) ou pirâmide com duto de 300 até o teto. */
export function coifa(el) {
  const { L, A, P, chamine } = el, m = corpoDe(el)
  if (!chamine) return grupo(caixa(m, 0, L, 0, A, 0, P, 8), filtro(L, P, m), teclas(L, P, 20, A - 20))
  const hb = 110, hm = 150, cw = 300
  return grupo(
    caixa(m, 0, L, 0, hb, 0, P, 6),
    tronco(m, [4, L - 4, 0, P - 4], hb, [L / 2 - cw / 2 - 10, L / 2 + cw / 2 + 10, 0, 270], hb + hm),
    caixa(m, L / 2 - cw / 2, L / 2 + cw / 2, hb + hm, A, 0, 260, 3),
    caixa('inox-escovado', L / 2 - cw / 2 + 2, L / 2 + cw / 2 - 2, hb + hm + 8, hb + hm + 12, 258, 262, 1),
    filtro(L, P, m), teclas(L, P, 30, hb - 30),
  )
}

/** Coifa de ilha: corpo, pirâmide, duto quadrado até a laje, filtro, luzes e teclas. */
export function coifailha(el) {
  const { L, A, P } = el, m = corpoDe(el), ch = 280, cx = L / 2, cz = P / 2
  return grupo(caixa(m, 0, L, 0, 70, 0, P, 6), tronco(m, [6, L - 6, 6, P - 6], 70, [cx - ch / 2 - 10, cx + ch / 2 + 10, cz - ch / 2 - 10, cz + ch / 2 + 10], 190), caixa(m, cx - ch / 2, cx + ch / 2, 190, A, cz - ch / 2, cz + ch / 2, 3), filtro(L, P, m), teclas(L, P, 18, 52))
}

/** Frigobar: corpo arredondado, porta com puxador vertical e grade no rodapé. */
export function frigobar(el) {
  const { L, A, P } = el, m = corpoDe(el)
  const g = grupo(caixa(m, 0, L, 50, A, 0, P - 30, 12), caixa(m, 3, L - 3, 56, A - 3, P - 30, P, 10), caixa('preto-fosco', 6, L - 6, 0, 50, 20, P - 30, 4))
  for (let k = 0; k < 4; k++) g.add(caixa('borracha', 30 + k * ((L - 60) / 4), 30 + (k + 1) * ((L - 60) / 4) - 12, 14, 38, P - 34, P - 30))
  g.add(puxador(m, true, A - 330, A - 60, L - 50, P, 7, 22))
  return g
}

/** Adega climatizada: corpo preto, porta de vidro fumê com moldura inox, prateleiras de madeira com garrafas e luz. */
export function adega(el) {
  const { L, A, P } = el
  const g = grupo(caixa('preto-fosco', 0, L, 0, A, 0, P - 25, 8), caixa('preto-fosco', 4, L - 4, 0, 50, P - 25, P - 6, 3))
  g.add(prismaZ('inox', [...retPts(0, L, 50, A, 10)].map(([x, y]) => [x, y]), P - 25, P - 18, 0, [retPts(28, L - 28, 78, A - 28, 6)]))
  g.add(caixa('vidro-fume', 28, L - 28, 78, A - 28, P - 22, P - 18, 2))
  const n = Math.max(2, Math.floor((A - 140) / 110)), r = 36
  for (let i = 0; i < n; i++) {
    const y = 110 + i * 110
    g.add(caixa('madeira', 40, L - 40, y, y + 12, 40, P - 50, 2))
    for (let x = 60; x + 75 <= L - 50; x += 85) {
      const garrafa = grupo(torno('vidro-garrafa', [[0.01, 0], [r * 0.95, 0], [r, 6], [r, P * 0.55], [r * 0.5, P * 0.68], [r * 0.38, P * 0.74], [r * 0.38, P - 120], [0.01, P - 120]], 0, 0, 0, 20))
      garrafa.rotation.x = Math.PI / 2
      garrafa.position.set(x + 37, y + 12 + r, 50)
      g.add(garrafa)
    }
  }
  g.add(caixa('luz-fria', 40, L - 40, A - 32, A - 26, 60, P - 60, 2))
  g.add(puxador('inox', true, 220, A - 220, L - 44, P - 18, 6, 18))
  return g
}

/** Cafeteira expresso: corpo arredondado, grupo com porta-filtro, bandeja com grade, xícara e visor. */
export function cafeteira(el) {
  const { L, A, P } = el, m = corpoDe(el, 'preto-fosco')
  const g = grupo(caixa(m, 0, L, 0, 22, 0, P, 6), caixa(m, 0, L, 22, A, 0, P * 0.48, 14), caixa(m, 0, L, A - 75, A, P * 0.4, P, 14))
  g.add(caixa('inox-escovado', 10, L - 10, 22, 26, P * 0.5, P - 10, 2))
  for (let k = 0; k < 6; k++) g.add(caixa('preto-fosco', 16, L - 16, 26, 27, P * 0.52 + k * ((P * 0.42) / 6), P * 0.52 + k * ((P * 0.42) / 6) + 6))
  g.add(cilindro('inox', 'y', L / 2, A - 92, P - 110, 30, 34, 32))
  g.add(cilindro('preto-fosco', 'z', L / 2, A - 108, P - 60, 9, 110, 16))
  g.add(torno('louca', [[0.01, 0], [22, 0], [26, 4], [32, 52], [30, 52], [24, 6], [0.01, 6]], L / 2, 27, P - 110, 32))
  g.add(caixa('visor', L * 0.28, L * 0.72, A - 48, A - 30, P - 0.5, P + 0.5, 3))
  return g
}

/** Churrasqueira pré-moldada: base e laterais em tijolo, boca escura, braseiro aceso, grelha de varetas e coifa preta com chaminé. */
export function churrasqueira(el) {
  const { L, A, P } = el, boca = Math.min(600, A * 0.45), y0 = A * 0.25
  const g = grupo(caixa('refratario', 0, L, 0, y0, 0, P, 4), caixa('refratario', 0, 80, y0, y0 + boca, 0, P, 4), caixa('refratario', L - 80, L, y0, y0 + boca, 0, P, 4))
  for (let y = 70; y < y0; y += 70) g.add(caixa('junta', 0, L, y - 4, y, P - 0.5, P + 0.5))
  g.add(caixa('ferroFundido', 80, L - 80, y0, y0 + boca, 0, 40), caixa('ferroFundido', 80, L - 80, y0, y0 + 60, 40, P - 30, 3))
  for (let k = 0; k < 14; k++) g.add(esfera(k % 3 ? 'brasa' : 'ferroFundido', 120 + ((L - 240) * ((k * 37) % 14)) / 13, y0 + 66, 90 + ((P - 180) * ((k * 53) % 14)) / 13, 14 + (k % 4) * 3, 10))
  for (let x = 110; x < L - 110; x += 40) g.add(cilindro('inox', 'z', x, y0 + 303, (P + 30) / 2, 3, P - 90, 8))
  g.add(cilindro('inox', 'x', L / 2, y0 + 303, 60, 5, L - 200), cilindro('inox', 'x', L / 2, y0 + 303, P - 35, 5, L - 200))
  g.add(caixa('preto-fosco', 0, L, y0 + boca, y0 + boca + 60, 0, P, 4))
  g.add(tronco('preto-fosco', [0, L, 0, P], y0 + boca + 60, [L * 0.3, L * 0.7, P * 0.3, P * 0.7], y0 + boca + 260))
  g.add(caixa('preto-fosco', L * 0.32, L * 0.68, y0 + boca + 250, A, P * 0.32, P * 0.68, 3))
  return g
}

/** Barra de utensílios: tubo inox em suportes redondos, ganchos com espátula e concha, porta-rolo e cestinho aramado. */
export function barra(el) {
  const { L, A, P } = el, yb = A - 20
  const g = grupo(cilindro('inox', 'z', 10, yb, P / 2, 16, P, 24), cilindro('inox', 'z', L - 10, yb, P / 2, 16, P, 24), cilindro('inox', 'x', L / 2, yb, P - 22, 8, L, 24))
  for (const [f, tipo] of [[0.3, 'espatula'], [0.38, 'concha'], [0.46, 'espatula']]) {
    const x = L * f
    g.add(anel('inox', x, yb - 8, P - 22, 10, 2, 16))
    g.add(cilindro('preto-fosco', 'y', x, yb - 60, P - 22, 5, 80, 10))
    if (tipo === 'concha') g.add(torno('inox', [[0.01, 0], [30, 14], [36, 40], [34, 40], [28, 15], [0.01, 2]], x, yb - 140, P - 22, 24))
    else g.add(caixa('preto-fosco', x - 28, x + 28, yb - 165, yb - 100, P - 24, P - 20, 6))
  }
  g.add(cilindro('inox', 'y', 63, yb - 80, P - 22, 3, 140), cilindro('inox', 'y', 233, yb - 80, P - 22, 3, 140))
  g.add(cilindro('papel', 'x', 148, yb - 110, P - 55, 46, 156, 32))
  for (let k = 0; k <= 6; k++) g.add(cilindro('inox', 'y', L - 260 + (k * 200) / 6, 45, P - 13, 2, 90, 6))
  g.add(caixa('inox', L - 260, L - 60, 0, 4, P - 110, P - 10, 1), cilindro('inox', 'x', L - 160, 88, P - 13, 2.5, 200, 8))
  g.add(cilindro('inox', 'y', L - 163, (88 + yb) / 2, P - 22, 3, yb - 88))
  return g
}

// ---------- lavanderia ----------

/** Aro (toro) de pé, virado para +z, centrado em (cx, cy, z). */
function aroZ(mat, cx, cy, z, R, r) {
  const m = malhaDe(new THREE.TorusGeometry(R, r, 12, 64), mat)
  m.position.set(cx, cy, z)
  return m
}

/** Visor redondo de máquina de lavar: moldura, aro cromado, vidro e tambor escuro. */
function visor(cx, cy, z, R, vidro = 'vidro') {
  return grupo(cilindro('plastico', 'z', cx, cy, z + 2, R + 22, 4, 64), cilindro('preto-fosco', 'z', cx, cy, z - 6, R, 4, 64), cilindro(vidro, 'z', cx, cy, z + 6, R, 6, 64), aroZ('inox', cx, cy, z + 8, R + 8, 9))
}

/** Máquina de lavar de abrir na frente. */
export function lavadora(el) {
  const { L, A, P } = el, m = corpoDe(el, 'branco'), zf = P - 20, cx = L / 2, cy = (A - 120) / 2 + 40
  const g = grupo(caixa(m, 0, L, 0, A, 0, zf, 14), caixa(m, 2, L - 2, 4, A - 124, zf - 2, P - 6, 10), caixa('vidro-preto', 0, L, A - 120, A, zf - 2, P, 8))
  g.add(visor(cx, cy, P - 6, 165))
  g.add(caixa(m, 20, 170, A - 100, A - 40, P, P + 6, 6), botao(L - 110, A - 60, P, 24), caixa('visor', L - 250, L - 160, A - 75, A - 50, P, P + 1, 3))
  g.add(caixa('preto-fosco', 40, L - 40, 10, 40, zf - 6, P - 6, 4))
  return g
}

/** Secadora: como a lavadora, com visor fumê e filtro de fiapos. */
export function secadora(el) {
  const g = lavadora(el)
  g.add(caixa('plastico', el.L / 2 - 60, el.L / 2 + 60, 50, 62, el.P - 6, el.P, 4))
  g.traverse((o) => { if (o.isMesh && o.userData.mat === 'vidro') { o.material = caixa('vidro-fume', 0, 1, 0, 1, 0, 1).material; o.userData.mat = 'vidro-fume' } })
  return g
}

/** Lavadora de abrir em cima: gabinete, tampa de vidro com aro, painel traseiro alto com visor e botões. */
export function lavadoratopo(el) {
  const { L, A, P } = el, m = corpoDe(el, 'branco'), pt = 130, zt = pt + 20
  const g = grupo(caixa(m, 0, L, 0, A - 20, 0, P, 14), caixa('preto-fosco', 10, L - 10, 0, 70, P - 4, P + 1, 3), caixa(m, 0, L, A - 20, A + 150, 0, pt, 14))
  g.add(caixa(m, 15, L - 15, A - 20, A - 6, zt, P - 15, 6), caixa('vidro-fume', 70, L - 70, A - 6, A - 2, zt + 50, P - 70, 20), caixa('inox', L / 2 - 70, L / 2 + 70, A - 6, A - 1, P - 45, P - 30, 3))
  g.add(caixa('vidro-preto', 30, L - 30, A + 30, A + 125, pt - 2, pt + 4, 6), caixa('visor', L / 2 - 60, L / 2 + 60, A + 60, A + 100, pt + 4, pt + 5, 3))
  for (let k = 0; k < 3; k++) g.add(cilindro('luz-fria', 'z', 70 + k * 45, A + 78, pt + 4.5, 8, 1))
  g.add(botao(L - 90, A + 78, pt + 4, 24))
  return g
}

/** Torneira de parede (sai da parede em z = 0) a partir de (x, y). */
function torneiraParede(x, y, alcance = 170, mat = 'inox') {
  return grupo(cilindro(mat, 'z', x, y, 8, 30, 16, 32), cilindro(mat, 'z', x, y + 10, 16 + alcance / 2, 11, alcance, 24), cilindro(mat, 'y', x, y - 4, 10 + alcance, 10, 28, 24), cilindro(mat, 'x', x + 26, y + 36, 14, 5, 52), cilindro(mat, 'z', x, y + 36, 14, 9, 16, 20))
}

/** Tanque de piso: bacia de louça de cantos redondos sobre coluna, com esfregador na frente e torneira de parede. */
export function tanque(el) {
  const { L, A, P } = el, e = 22
  const g = grupo(prismaY('louca', retPts(L * 0.3, L * 0.7, P * 0.15, P * 0.7, 40), 0, A - 250, [], 6))
  g.add(prismaY('louca', retPts(0, L, 0, P, 40), A - 250, A, [retPts(e, L - e, e, P - e - 60, 30)], 4))
  g.add(prismaY('louca', retPts(e, L - e, e, P - e - 60, 30), A - 250, A - 230))
  for (let k = 0; k < 6; k++) g.add(caixa('louca', e + 6, L - e - 6, A - 228 + k * 12, A - 226 + k * 12, P - e - 60 + 2 + k * 9, P - e - 4 - 0, 3))
  g.add(cilindro('inox', 'y', L / 2, A - 228, (P - 60) / 2, 20, 3, 24))
  g.add(torneiraParede(L / 2, A + 160))
  return g
}

/** Tanque de frente aparente (fazenda) ou de pedra/concreto: bloco com bacia funda e torneira de parede. */
export function tanquefrente(el) {
  const { L, A, P, pedra } = el, mat = pedra ? 'concreto' : 'louca', e = 30
  const g = grupo(prismaY(mat, retPts(0, L, 0, P, 20), 0, A, [retPts(e, L - e, e, P - e, 14)], 3), prismaY(mat, retPts(e, L - e, e, P - e, 14), 0, 30))
  g.add(cilindro('inox', 'y', L / 2, 31, P / 2, 22, 3, 24), cilindro('preto-fosco', 'y', L / 2, 30.5, P / 2, 26, 1, 24))
  g.add(torneiraParede(L / 2, A + 170))
  return g
}

/** Varal de teto: suportes com roldana, varetas de alumínio e corda. */
export function varal(el) {
  const { L, A, P } = el
  const g = grupo()
  for (const x of [20, L - 20]) {
    g.add(caixa('branco', x - 20, x + 20, A - 16, A, P / 2 - 40, P / 2 + 40, 6))
    g.add(cilindro('branco', 'x', x, A - 34, P / 2, 22, 18, 24))
    g.add(cilindro('papel', 'y', x, (A - 40) / 2 + 20, P / 2, 2, A - 60, 6))
    g.add(caixa('branco', x - 20, x + 20, 12, 40, 10, P - 10, 6))
  }
  for (let z = 36; z + 12 <= P - 20; z += 80) g.add(cilindro('aluminio', 'x', L / 2, 26, z, 6, L - 30, 12))
  return g
}

/** Tábua de passar aberta: tampo forrado em bico, pés em X de tubo e apoio do ferro. */
export function tabua(el) {
  const { L, A, P } = el
  const pts = [[0, P * 0.15], [L * 0.72, 0], [L * 0.92, P * 0.15], [L, P / 2], [L * 0.92, P * 0.85], [L * 0.72, P], [0, P * 0.85]]
  const curva = new THREE.SplineCurve([...pts, pts[0]].map(([x, z]) => new THREE.Vector2(x, z))).getPoints(60).map((p) => [p.x, p.y])
  const g = grupo(prismaY('tecido', curva, A - 30, A, [], 6), caixa('aluminio', 0, 160, A - 45, A - 30, 40, P - 40, 4))
  for (const z of [50, P - 50]) {
    g.add(tubo('aluminio', [[L * 0.2, 0, z], [L * 0.65, A - 32, z]], 9, 4), tubo('aluminio', [[L * 0.68, 0, z], [L * 0.22, A - 32, z]], 9, 4))
    g.add(cilindro('borracha', 'x', L * 0.2, 8, z, 12, 40), cilindro('borracha', 'x', L * 0.68, 8, z, 12, 40))
  }
  return g
}

/** Aquecedor a gás de passagem: gabinete branco arredondado, visor de chama, botões, canos e duto. */
export function aquecedor(el) {
  const { L, A, P, duto = 0 } = el
  const g = grupo(caixa('branco', 0, L, 0, A, 0, P, 18), caixa('vidro-preto', L / 2 - 34, L / 2 + 34, A * 0.42, A * 0.5, P - 1, P + 1, 4), caixa('brasa', L / 2 - 14, L / 2 + 14, A * 0.44, A * 0.47, P + 1, P + 1.5, 2))
  g.add(botao(L / 2 - 50, A * 0.25, P, 16, 'plastico'), botao(L / 2 + 50, A * 0.25, P, 16, 'plastico'), caixa('visor', 20, L - 20, A * 0.08, A * 0.13, P - 1, P + 1, 3))
  for (const [x, mat] of [[L * 0.25, 'cobre'], [L / 2, 'latao'], [L * 0.75, 'cobre']]) g.add(cilindro(mat, 'y', x, -60, P / 2, 10, 120, 16))
  if (duto > 0) g.add(cilindro('aluminio', 'y', L / 2, A + duto / 2, P / 2, 65, duto, 32))
  return g
}

// ---------- banho ----------

/** Torneira do banho: bica alta (cuba de apoio), baixa (embutir) ou de parede; inox ou preto. */
function torneiraBanho(el, x, yBase, alta, parede) {
  const m = metalDe(el)
  if (parede) return torneiraParede(x, yBase, 170, m)
  const h = alta ? 300 : 170
  return grupo(cilindro(m, 'y', x, yBase + 7, 50, 24, 14, 32), cilindro(m, 'y', x, yBase + 14 + (h - 30) / 2, 50, 12, h - 30, 24),
    tubo(m, [[x, yBase + h - 30, 50], [x, yBase + h - 4, 62], [x, yBase + h - 8, 120], [x, yBase + h - 40, 160]], 11, 24),
    cilindro(m, 'x', x + 20, yBase + h - 50, 50, 5, 30), caixa(m, x + 30, x + 70, yBase + h - 54, yBase + h - 46, 44, 56, 3))
}

/** Bacia de louça com o contorno dado: parede de 12 até H, fundo de 12, borda arredondada. */
function baciaContorno(fora, dentro, H, w = 12) {
  return grupo(prismaY('louca', fora, w, H, [dentro], 3), prismaY('louca', fora, 0, w, [], 3))
}

/** Cuba de modelo do catálogo (retangular, quadrada, redonda, oval, orgânica, tigela), de apoio ou de embutir. */
export function cubamodelo(el) {
  const { L, P } = el, modelo = el.modelo || 'retangular', M = CUBAS_BANHO[modelo] || CUBAS_BANHO.retangular, z0 = 90, w = 12
  const quadra = modelo === 'quadrada' || modelo === 'redonda' || modelo === 'semiesfera'
  let a = L / 2, c = (P - z0) / 2
  if (quadra) a = c = Math.min(a, c)
  const cx = L / 2, cz = z0 + (P - z0) / 2, cont = (k) => contornoCuba(modelo === 'semiesfera' ? 'redonda' : modelo, cx, cz, a, c, k)
  const g = grupo()
  if ((el.modo || 'apoio') === 'apoio') {
    const H = M.H
    if (modelo === 'semiesfera') g.add(torno('louca', [[a * 0.45, 0], [a * 0.5, 4], [a * 0.82, H * 0.3], [a * 0.98, H * 0.75], [a, H], [a - 8, H], [a * 0.88, H * 0.72], [a * 0.7, H * 0.3], [a * 0.42, w], [0.01, w]], cx, 0, cz, 64))
    else g.add(baciaContorno(cont(0), cont(w), H, w))
    g.add(cilindro(metalDe(el), 'y', cx, w + 1.5, cz, 18, 3, 24))
    g.add(el.torneiraParede ? torneiraBanho(el, cx, H + 140, false, true) : torneiraBanho(el, cx, 0, true, false))
    return g
  }
  const aba = 25, fundo = -150
  g.add(prismaY('louca', cont(0), 0, 5, [cont(aba)], 1.5), prismaY('louca', cont(aba), fundo + w, 0, [cont(aba + w)]), prismaY('louca', cont(aba), fundo, fundo + w))
  g.add(cilindro(metalDe(el), 'y', cx, fundo + w + 1.5, cz, 18, 3, 24))
  g.add(el.torneiraParede ? torneiraBanho(el, cx, 220, false, true) : torneiraBanho(el, cx, 0, false, false))
  return g
}

/** Cuba do banho de hoje (embutir, semiencaixe ou apoio; redonda ou retangular). */
export function cubabanho(el) {
  if ((el.modo || 'embutir') === 'apoio') return cubamodelo({ ...el, modelo: el.redonda ? 'oval' : 'retangular', modo: 'apoio' })
  if (el.modo !== 'semi') return cubamodelo({ ...el, modelo: 'retangular', modo: 'embutir' })
  const { L, P } = el, z0 = 90, zf = (el.pedraP || P) + 110, w = 12, fundo = -150
  const g = grupo(prismaY('louca', retPts(0, L, z0, zf, 30), fundo - 10, 4, [retPts(20, L - 20, z0 + 20, zf - 20, 24)], 3), prismaY('louca', retPts(20, L - 20, z0 + 20, zf - 20, 24), fundo, fundo + w))
  g.add(cilindro(metalDe(el), 'y', L / 2, fundo + w + 1.5, (z0 + zf) / 2, 18, 3, 24))
  g.add(el.torneiraParede ? torneiraBanho(el, L / 2, 220, false, true) : torneiraBanho(el, L / 2, 0, false, false))
  return g
}

/** Espelho do banheiro: formato, moldura (madeira ou preta) e luz de LED atrás. */
export function espelhobanho(el) {
  const { L, A, P } = el, f = el.formato || 'ret', mol = el.moldura || 'nenhuma', bm = el.molduraL || 25
  const g = grupo()
  if (el.led) g.add(prismaZ('luz', contornoEspelho(f, L, A, 20), 0, 2))
  if (mol !== 'nenhuma') g.add(prismaZ(mol === 'madeira' ? 'madeira' : 'preto-fosco', contornoEspelho(f, L, A, 0), 6, P - 2, 2, [contornoEspelho(f, L, A, bm)]))
  const k = mol !== 'nenhuma' ? bm : 0
  g.add(prismaZ('espelho', contornoEspelho(f, L, A, k), mol !== 'nenhuma' ? P - 6 : 6, P - 1, 1))
  return g
}

/** Espelho redondo simples com moldura fina. */
export function espelho(el) {
  return espelhobanho({ ...el, formato: 'redondo', moldura: 'preta', molduraL: 10 })
}

/** Chuveiro de teto (haste, braço e ducha quadrada fina) e registro, na parede z = 0. */
function chuveiro(m, cs, base = 0, topo = 2200) {
  const t = base + topo
  return grupo(cilindro(m, 'y', cs, t - 75, 10, 10, 150, 20), tubo(m, [[cs, t - 10, 10], [cs, t, 60], [cs, t, 260]], 10, 12), caixa(m, cs - 120, cs + 120, t - 35, t - 15, 180, 420, 6), caixa('preto-fosco', cs - 112, cs + 112, t - 36, t - 34, 188, 412, 4), cilindro(m, 'z', cs, base + 1135, 10, 40, 20, 40), botaoBox(m, cs, base + 1135))
}
const botaoBox = (m, x, y) => cilindro(m, 'z', x, y, 30, 14, 20, 24)

/** Box com chuveiro (piso, vidro lateral e frontal, perfis). */
export function boxbanho(el) {
  const { L, A, P } = el, m = metalDe(el)
  const g = grupo(caixa('louca', 0, L, 0, 15, 0, P, 3))
  if (el.ladoVidro === 'esq' || el.ladoVidro === 'ambos') g.add(caixa('vidro', 0, 8, 15, A, 0, P, 1))
  if (el.ladoVidro === 'dir' || el.ladoVidro === 'ambos') g.add(caixa('vidro', L - 8, L, 15, A, 0, P, 1))
  const meio = L / 2, porta = el.porta === 'esq' ? [0, meio + 40] : [meio - 40, L]
  g.add(caixa('vidro', el.porta === 'esq' ? meio : 0, el.porta === 'esq' ? L : meio, 15, A, P - 8, P, 1), caixa('vidro', porta[0], porta[1], 15, A, P - 22, P - 14, 1))
  g.add(caixa(m, 0, L, A - 30, A, P - 30, P, 3), caixa(m, 0, L, 15, 30, P - 24, P, 2))
  const xp = el.porta === 'esq' ? 70 : L - 70
  g.add(puxador(m, true, 900, 1300, xp, P - 14, 8, 14))
  g.add(chuveiro(m, el.chuveiroX ?? L / 2, 0, el.topoChuveiro ?? 2200))
  g.add(caixa(m, 80, L - 80, 15, 17, P - 160, P - 100, 2), caixa('preto-fosco', 90, L - 90, 16, 17.5, P - 150, P - 110, 1))
  if (el.nicho) {
    const nx = el.nicho.x, nw = el.nicho.L, ny = el.nicho.y || 1200, nh = el.nicho.A || 300
    g.add(caixa('louca', nx - 15, nx + nw + 15, ny - 15, ny, 0, 90, 3), caixa('louca', nx - 15, nx + nw + 15, ny + nh, ny + nh + 15, 0, 20, 3), caixa('louca', nx - 15, nx, ny, ny + nh, 0, 20), caixa('louca', nx + nw, nx + nw + 15, ny, ny + nh, 0, 20))
    g.add(caixa('cimento', nx, nx + nw, ny, ny + nh, 0, 2), caixa('louca', nx, nx + nw, ny + nh / 2 - 6, ny + nh / 2, 0, 80, 2))
    if (el.nicho.led) g.add(caixa('luz', nx + 20, nx + nw - 20, ny + nh - 8, ny + nh, 2, 60, 2))
  }
  return g
}

/** Box simples de hoje (vidro lateral à esquerda). */
export function box(el) {
  return boxbanho({ ...el, ladoVidro: 'esq', porta: 'dir', topoChuveiro: el.A + 90 })
}

/** Vaso com caixa acoplada: bacia arredondada, assento e tampa, caixa com botão. */
export function vaso(el) {
  const { L, A, P } = el, cx = (L * 0.02 + L * 0.98) / 2, caixaP = Math.min(200, P * 0.3), as = Math.min(420, A * 0.55)
  const oval = (x0, x1, z0, z1) => { const pts = []; const rx = (x1 - x0) / 2, rz = (z1 - z0) / 2, ccx = (x0 + x1) / 2, ccz = (z0 + z1) / 2; for (let i = 0; i < 48; i++) { const t = (2 * Math.PI * i) / 48, s = Math.sin(t) > 0 ? 1 : 0.82; pts.push([ccx + rx * Math.cos(t) * (Math.sin(t) < 0 ? 1 : 0.92 + 0.08 * Math.cos(t) ** 2), ccz + rz * Math.sin(t) * s]) } return pts }
  const g = grupo(prismaY('louca', oval(L * 0.22, L * 0.78, caixaP + 20, P - 70), 0, as - 70, [], 12))
  g.add(prismaY('louca', oval(L * 0.06, L * 0.94, caixaP - 10, P - 2), as - 70, as - 26, [oval(L * 0.2, L * 0.8, caixaP + 40, P - 50)], 8))
  g.add(prismaY('branco', oval(L * 0.05, L * 0.95, caixaP, P), as - 26, as - 8, [oval(L * 0.24, L * 0.76, caixaP + 50, P - 60)], 6))
  g.add(prismaY('branco', oval(L * 0.05, L * 0.95, caixaP, P), as - 8, as, [], 4))
  g.add(caixa('louca', L * 0.02, L * 0.98, as - 70, A, 0, caixaP, 22), caixa('louca', L * 0.04, L * 0.96, A - 2, A + 6, 2, caixaP + 6, 6))
  g.add(cilindro('inox', 'y', cx, A + 8, caixaP / 2, 24, 4, 32))
  return g
}

/** Vaso do banheiro de hoje com ducha higiênica e papeleira ao lado. */
export function vasobanho(el) {
  const { L, A } = el, m = metalDe(el)
  const g = vaso({ ...el, A: A + 30 })
  const s = el.acessorios === 'esq' ? -1 : 1, xd = s > 0 ? L + 140 : -140
  g.add(cilindro(m, 'z', xd, 580, 12, 22, 24, 24), tubo(m, [[xd, 580, 24], [xd, 560, 40], [xd + 10 * s, 500, 46]], 6, 10), cilindro(m, 'y', xd + 10 * s, 470, 46, 12, 70, 16))
  const xp = s > 0 ? L + 180 : -180
  g.add(cilindro(m, 'z', xp - 70, 690, 6, 14, 12, 20), cilindro(m, 'x', xp, 690, 40, 5, 150, 12), cilindro('papel', 'x', xp, 690, 40, 58, 110, 32))
  return g
}

/** Toalheiro de barra com flanges redondas e toalha dobrada. */
export function toalheiro(el) {
  const { L, A, P } = el
  return grupo(cilindro('inox', 'z', 15, A / 2, 4, 22, 8, 32), cilindro('inox', 'z', L - 15, A / 2, 4, 22, 8, 32), cilindro('inox', 'z', 15, A / 2, P / 2, 8, P, 16), cilindro('inox', 'z', L - 15, A / 2, P / 2, 8, P, 16), cilindro('inox', 'x', L / 2, A / 2, P - 15, 9, L - 20, 20),
    caixa('tecido', L * 0.2, L * 0.8, A / 2 - 300, A / 2 + 12, P - 29, P - 1, 10))
}

/** Ripado de parede: ripas verticais de madeira com bordas suaves. */
export function ripadoparede(el) {
  const { L, A, P, ripaL = 40, ripaV = 20 } = el
  const g = grupo()
  for (let x = 0; x + ripaL <= L + 1; x += ripaL + ripaV) g.add(caixa('madeira', x, x + ripaL, 0, A, 0, P, 3))
  return g
}

/** Fita de LED: perfil de alumínio com difusor aceso. */
export function ledbarra(el) {
  const { L, A, P } = el
  return grupo(caixa('aluminio', 0, L, 0, A, 0, P * 0.6, 1), caixa('luz', 0, L, 0, A, P * 0.6, P, 1))
}

// ---------- sala, quarto e jantar ----------

/** Sofá reto ou em L, com os modelos de hoje (baixo, palito, moldura), almofadas arredondadas e pés reais. */
export function sofa(el) {
  const m = el.modelo || ''
  const { L, A, P } = el, ab = m === 'palito' ? 90 : m === 'baixo' ? 120 : 160, pe = m === 'palito' ? 200 : m === 'baixo' ? 60 : 120, sa = 220, enc = m === 'palito' ? 150 : 200
  const ch = el.chaise === 'esquerda' || el.chaise === 'direita'
  const pm = ch ? Math.min(P, el.profAss || 950) : P
  const cw = ch ? Math.min(L - 2 * ab - 400, el.chaiseL || 950) : 0
  const z0 = P - pm, t = tecidoDe(el), out = []
  const c = (mat, x0, x1, y0, y1, za, zb, r = 0) => out.push([mat, x0, x1, y0, y1, za, zb, r])
  const bracoTopo = m === 'baixo' ? pe + 380 : m === 'palito' ? A - 220 : A - 120
  const pes = [[30, z0 + 30], [L - 60, z0 + 30], [30, P - 60], [L - 60, P - 60]].concat(ch ? [[30, 30], [cw - 60, 30]] : [])
  if (m === 'baixo') { c('madeira', 20, L - 20, 0, pe, z0 + 20, P - 20, 6); if (ch) c('madeira', 20, cw - 20, 0, pe, 20, z0 + 20, 6) }
  else for (const [x, z] of pes) c(m === 'palito' ? 'palito' : 'pe', x, x + (m === 'palito' ? 40 : 30), 0, pe, z, z + (m === 'palito' ? 40 : 30))
  if (m === 'moldura') { c('madeira', 0, L, pe - 60, pe + 60, z0 - 10, P + 10, 8); if (ch) c('madeira', 0, cw, pe - 60, pe + 60, -10, z0, 8) }
  c(t, 0, L, pe, pe + 180, z0, P, 24)
  if (ch) c(t, 0, cw, pe, pe + 180, 0, z0 + 20, 24)
  c(m === 'moldura' ? 'madeira' : t, 0, ab, pe + 150, bracoTopo, ch ? 0 : z0, P, m === 'moldura' ? 8 : 40)
  c(m === 'moldura' ? 'madeira' : t, L - ab, L, pe + 150, bracoTopo, z0, P, m === 'moldura' ? 8 : 40)
  const xs = ch ? cw : ab, n = Math.max(ch ? 1 : 2, Math.round((L - ab - xs) / 700)), w = (L - ab - xs) / n
  if (ch) c(t, ab + 4, cw - 4, pe + 170, pe + 180 + sa / 2, 4, P - enc, 45)
  for (let i = 0; i < n; i++) c(t, xs + i * w + 4, xs + (i + 1) * w - 4, pe + 170, pe + 180 + sa / 2, z0 + 4, P - enc + 10, 45)
  const xb = [ab].concat(ch ? [cw] : []).concat(Array.from({ length: n }, (_, i) => xs + (i + 1) * w))
  for (let i = 0; i < n + (ch ? 1 : 0); i++) c(t, xb[i] + 6, xb[i + 1] - 6, pe + 200, A, P - enc, P - 30, 55)
  c(t, ab - 10, L - ab + 10, pe + 170, A - 60, P - 40, P, 30)
  const g = grupo()
  for (const [mat, x0, x1, y0, y1, za, zb, r] of out) {
    const [a, b2] = el.chaise === 'direita' ? [L - x1, L - x0] : [x0, x1]
    if (mat === 'palito') g.add(cilindro('madeira', 'y', (a + b2) / 2, (y0 + y1) / 2, (za + zb) / 2, 20, y1 - y0, 16, 12))
    else if (mat === 'pe') g.add(cilindro('preto-fosco', 'y', (a + b2) / 2, (y0 + y1) / 2, (za + zb) / 2, 15, y1 - y0, 16))
    else g.add(caixa(mat, a, b2, y0, y1, za, zb, r))
  }
  return g
}

/** Poltrona: base, assento, braços e encosto arredondados; pés palito, baixos de madeira ou pretos. */
export function poltrona(el) {
  const { L, A, P } = el, pe = el.modelo === 'palito' ? 220 : el.modelo === 'baixo' ? 60 : 120, ab = el.modelo === 'palito' ? 80 : 140, t = tecidoDe(el)
  const g = grupo()
  if (el.modelo === 'baixo') g.add(caixa('madeira', 20, L - 20, 0, pe, 20, P - 20, 6))
  else for (const [x, z] of [[45, 45], [L - 45, 45], [45, P - 45], [L - 45, P - 45]]) g.add(el.modelo === 'palito' || el.modelo === 'moldura' ? cilindro('madeira', 'y', x, pe / 2, z, 18, pe, 16, 11) : cilindro('preto-fosco', 'y', x, pe / 2, z, 15, pe, 16))
  g.add(caixa(t, 0, L, pe, pe + 260, 0, P, 30), caixa(t, 0, ab, pe + 230, A - 220, 0, P, 45), caixa(t, L - ab, L, pe + 230, A - 220, 0, P, 45), caixa(t, ab - 10, L - ab + 10, pe + 230, A, 0, 220, 55), caixa(t, ab + 4, L - ab - 4, pe + 240, pe + 370, 200, P - 4, 45))
  return g
}

/** Estofado solto (pufe, sofá curvo): volume de cantos redondos com borda macia. */
export function estofado(el) {
  const { L, A, P, raio = 0 } = el
  return grupo(prismaY('tecido-escuro', retPts(0, L, 0, P, Math.max(20, Math.min(raio, L / 2 - 1, P / 2 - 1)), 10), 0, A, [], Math.min(30, A / 3)))
}

/** Mesa de jantar: tampo de madeira de borda chanfrada e quatro pés cônicos. */
export function mesa(el) {
  const { L, A, P } = el
  const g = grupo(caixa('madeira', 0, L, A - 40, A, 0, P, 6), caixa('madeira', 80, L - 80, A - 110, A - 40, 80, P - 80, 3))
  for (const [x, z] of [[90, 90], [L - 90, 90], [90, P - 90], [L - 90, P - 90]]) g.add(cilindro('madeira', 'y', x, (A - 40) / 2, z, 30, A - 40, 20, 20))
  return g
}

/** Cadeira: pés de madeira afinando, assento estofado arredondado e encosto curvo. */
export function cadeira(el) {
  const { L, A, P } = el, s = Math.min(460, A * 0.5)
  const g = grupo()
  for (const [x, z] of [[35, 35], [L - 35, 35], [35, P - 35], [L - 35, P - 35]]) g.add(cilindro('madeira', 'y', x, (s - 40) / 2, z, 16, s - 40, 16, 11))
  g.add(caixa('madeira', 10, L - 10, s - 48, s - 36, 10, P - 10, 4), caixa('tecido-escuro', 14, L - 14, s - 38, s, 14, P - 14, 16))
  g.add(cilindro('madeira', 'y', 35, (s + A) / 2, 32, 14, A - s, 16), cilindro('madeira', 'y', L - 35, (s + A) / 2, 32, 14, A - s, 16))
  const arco = []
  for (let k = 0; k <= 16; k++) { const x = 25 + ((L - 50) * k) / 16; arco.push([x, 22 + ((x - L / 2) ** 2) / 1800]) }
  g.add(prismaY('madeira', [...arco, ...arco.slice().reverse().map(([x, z]) => [x, z + 22])], A - 150, A, [], 4))
  return g
}

/** Cadeira de escritório: base de 5 pés com rodízios, pistão, assento, encosto de tela curvo e braços (encosto em z = 0). */
export function cadeiraescritorio(el) {
  const { L, A, P } = el, cx = L / 2, cz = P / 2 + 20, R = Math.min(L, P) / 2 - 30, s = 480
  const g = grupo()
  for (let k = 0; k < 5; k++) {
    const t = (k * 2 * Math.PI) / 5 + Math.PI / 2, ux = Math.cos(t), uz = Math.sin(t)
    g.add(tubo('preto-fosco', [[cx + ux * 30, 100, cz + uz * 30], [cx + ux * R * 0.6, 84, cz + uz * R * 0.6], [cx + ux * (R - 8), 70, cz + uz * (R - 8)]], 14, 8))
    const rx = cx + ux * (R - 8), rz = cz + uz * (R - 8)
    g.add(cilindro('borracha', 'x', rx, 28, rz, 28, 36, 20).rotateY(t), cilindro('preto-fosco', 'y', rx, 60, rz, 8, 16, 8))
  }
  g.add(cilindro('preto-fosco', 'y', cx, 108, cz, 48, 40, 32, 36), cilindro('inox', 'y', cx, (128 + s - 75) / 2, cz, 20, s - 203, 24))
  g.add(caixa('preto-fosco', cx - 120, cx + 120, s - 75, s - 48, cz - 110, cz + 120, 8))
  g.add(prismaY('tecido-escuro', retPts(55, L - 55, 95, P - 25, 70), s - 48, s + 30, [], 18))
  g.add(caixa('preto-fosco', cx - 35, cx + 35, s - 60, s + 160, 70, 110, 10))
  const arcoPts = (z0, esp) => { const fora = [], dentro = []; for (let k = 0; k <= 16; k++) { const x = 70 + ((L - 140) * k) / 16, dz = (x - cx) ** 2 / 1800; fora.push([x, z0 + dz]); dentro.push([x, z0 + dz + esp]) } return [...fora, ...dentro.reverse()] }
  g.add(prismaY('preto-fosco', arcoPts(40, 26), s + 90, A, [], 6), prismaY('tecido-escuro', arcoPts(62, 18), s + 140, s + 300, [], 6))
  for (const x of [72, L - 72]) g.add(cilindro('preto-fosco', 'y', x, s + 115, P / 2, 14, 190, 12), caixa('borracha', x - 26, x + 26, s + 210, s + 236, 170, P - 120, 10))
  return g
}

/** Cadeira do home office (o mesmo desenho, encosto em z = 0). */
export const cadeirahome = cadeiraescritorio

/** Mesa de centro ou lateral: tampo de madeira de borda suave sobre armação de tubo preto. */
export function mesacentro(el) {
  const { L, A, P } = el
  const g = grupo(caixa('madeira', 0, L, A - 30, A, 0, P, 8))
  for (const [x, z] of [[40, 40], [L - 40, 40], [40, P - 40], [L - 40, P - 40]]) g.add(cilindro('preto-fosco', 'y', x, (A - 30) / 2, z, 12, A - 30, 12))
  g.add(caixa('preto-fosco', 40, L - 40, 60, 72, 34, 46, 4), caixa('preto-fosco', 40, L - 40, 60, 72, P - 46, P - 34, 4), caixa('preto-fosco', 34, 46, 60, 72, 40, P - 40, 4), caixa('preto-fosco', L - 46, L - 34, 60, 72, 40, P - 40, 4))
  return g
}

/** Cama box: base estofada, colchão de borda redonda, travesseiros fofos e manta dobrada nos pés. */
export function cama(el) {
  const { L, A, P } = el, base = A * 0.55, n = L >= 1200 ? 2 : 1, w = (L - 60 - 40 * (n - 1)) / n
  const g = grupo(caixa('tecido-escuro', 20, L - 20, 60, base, 20, P, 14))
  for (const [x, z] of [[60, 60], [L - 60, 60], [60, P - 40], [L - 60, P - 40]]) g.add(cilindro('madeira', 'y', x, 30, z, 18, 60, 16, 14))
  g.add(caixa('lencol', 0, L, base, A, 0, P, 40))
  for (let i = 0; i < n; i++) g.add(caixa('lencol', 30 + i * (w + 40), 30 + i * (w + 40) + w, A - 10, A + 110, 40, 440, 50))
  g.add(caixa('manta', -6, L + 6, A - 200, A + 15, P * 0.62, P + 6, 18), caixa('manta', -4, L + 4, A + 15, A + 30, P * 0.62, P * 0.72, 8))
  return g
}

/** Beliche de madeira maciça comprado pronto: colunas, estrados com colchão e travesseiro, grade em cima e escada nos pés. */
export function beliche(el) {
  const { L, A, P } = el, c = 60, y1 = 250, y2 = A - 480, colchao = 150, g = grupo()
  for (const [x, z] of [[0, 0], [L - c, 0], [0, P - c], [L - c, P - c]]) g.add(caixa('madeira', x, x + c, 0, A, z, z + c, 8))
  for (const y of [y1, y2]) {
    g.add(caixa('madeira', 0, L, y - 60, y, c, P - c, 6))
    g.add(caixa('lencol', 30, L - 30, y, y + colchao, c + 10, P - c - 10, 40))
    g.add(caixa('lencol', 70, L - 70, y + colchao - 10, y + colchao + 100, c + 30, c + 430, 50))
    g.add(caixa('manta', 24, L - 24, y + colchao - 40, y + colchao + 12, P * 0.6, P - c - 4, 16))
  }
  // grade da cama de cima: régua dupla nos lados longos e na cabeceira
  for (const x of [0, L - 40]) for (const y of [A - 60, A - 200]) g.add(caixa('madeira', x, x + 40, y, y + 40, c, P - c, 6))
  g.add(caixa('madeira', c, L - c, A - 260, A, 0, 40, 6))
  // escada nos pés: degraus redondos entre as colunas
  for (let y = y1 + 200; y < y2 + colchao; y += 300) g.add(cilindro('madeira', 'x', L / 2, y + 20, P - c / 2, 18, L - 2 * c, 16))
  return g
}

/** Tapete de borda arredondada com a faixa interna em outro tom. */
export function tapete(el) {
  const { L, A, P } = el
  return grupo(prismaY('tapete', retPts(0, L, 0, P, 30), 0, A, [], Math.min(3, A / 3)), prismaY('tapete2', retPts(60, L - 60, 60, P - 60, 20), A, A + 1))
}

/** Cortina em ondas (prega americana) com trilho e ponteiras. */
export function cortina(el) {
  const { L, A, P } = el, n = Math.max(2, Math.round(L / 150)), amp = (P - 30) / 2
  const pts = []
  for (let i = 0; i <= n * 12; i++) { const x = (L * i) / (n * 12); pts.push([x, P / 2 + 10 + amp * Math.sin((i / 12) * Math.PI * 2)]) }
  const forma = [...pts, ...pts.slice().reverse().map(([x, z]) => [x, z + 3])]
  return grupo(prismaY('cortina', forma, 0, A - 40), cilindro('preto-fosco', 'x', L / 2, A - 18, 18, 12, L, 16), esfera('preto-fosco', -6, A - 18, 18, 18, 16), esfera('preto-fosco', L + 6, A - 18, 18, 18, 16))
}

/** Revestimento de parede: tijolinho (com juntas, fiadas desencontradas) ou cimento queimado. */
export function parede(el) {
  const g = grupo()
  if (el.rev === 'cimento') return grupo(caixa('cimento', 0, el.L, 0, el.A, 0, el.P, 1))
  const tom = TONS_TIJOLO[el.tom] ? el.tom : TOM_TIJOLO_PADRAO
  if (!el.juntas) return grupo(caixa(`tijolo-${tom}`, 0, el.L, 0, el.A, 0, el.P, 1))
  const T = 230, H = 60, J = 8, zr = Math.max(1, el.P - 2)
  g.add(caixa(`junta-${tom}`, 0, el.L, 0, el.A, 0, zr))
  for (let y = J / 2, k = 0; y < el.A - 1; y += H + J, k++) for (let x = k % 2 ? -(T + J) / 2 : 0; x < el.L; x += T + J) {
    const x0 = Math.max(0, x + J / 2), x1 = Math.min(el.L, x + J / 2 + T)
    if (x1 - x0 > 5) g.add(caixa(`tijolo-${tom}`, x0, x1, y, Math.min(el.A, y + H), zr, el.P, 2))
  }
  return g
}

/** Cesto de tecido: corpo de cantos redondos, borda dobrada e alças vazadas. */
export function cesto(el) {
  const { L, A, P } = el
  return grupo(prismaY('cesto', retPts(0, L, 0, P, 30), 0, A - 30, [retPts(8, L - 8, 8, P - 8, 24)], 4), prismaY('cesto', retPts(8, L - 8, 8, P - 8, 24), 0, 8), prismaY('cesto2', retPts(-3, L + 3, -3, P + 3, 32), A - 30, A, [retPts(10, L - 10, 10, P - 10, 24)], 6),
    caixa('preto-fosco', L / 2 - 40, L / 2 + 40, A - 70, A - 50, P - 1, P + 1, 8))
}

// ---------- eletrônicos e escritório ----------

/** Monitor: tela fina com borda mínima, haste e base oval. */
export function monitor(el) {
  const { L, A, P } = el, cx = L / 2
  return grupo(prismaY('preto-fosco', retPts(cx - 120, cx + 120, 0, P, 50), 0, 12, [], 3), caixa('preto-fosco', cx - 22, cx + 22, 12, A * 0.55, 22, 48, 8), caixa('preto-fosco', cx - 160, cx + 160, A * 0.3, A - 30, 48, 60, 12), caixa('plastico', 0, L, A * 0.25, A, 60, 75, 6), caixa('tela', 6, L - 6, A * 0.25 + 12, A - 6, 75, 76.5, 2))
}

/** Monitor do home office com a tela acesa (barra, documento e vídeo). */
export function monitorhome(el) {
  const { L, A } = el, cx = L / 2
  return grupo(prismaY('aluminio', retPts(cx - 130, cx + 130, 10, 190, 60), 0, 14, [], 3), caixa('aluminio', cx - 28, cx + 28, 14, 330, 30, 62, 10), caixa('aluminio', cx - 40, cx + 40, 290, 330, 30, 84, 8),
    caixa('plastico', cx - 170, cx + 170, 170, A - 60, 84, 104, 14), caixa('plastico', 0, L, 110, A, 104, 122, 6), caixa('tela-acesa', 8, L - 8, 118, A - 8, 122, 123.5, 2),
    caixa('tela-doc', 40, L * 0.55, 160, A - 30, 123.5, 124.5, 2), caixa('vidro-preto', L * 0.58, L - 40, A * 0.55, A - 30, 123.5, 124.5, 2), caixa('luz-fria', 8, L - 8, 118, 134, 123.5, 124))
}

/** Teclado de perfil baixo com teclas soltas, barra de espaço e mouse ao lado. */
export function teclado(el) {
  const { L, A, P } = el, tw = L - 110
  const g = grupo(caixa('aluminio', 0, tw, 0, 12, 0, P, 6))
  const lin = 5, col = 14, gx = (tw - 24) / col, gz = (P - 24) / lin
  for (let i = 0; i < lin; i++) for (let j = 0; j < col; j++) {
    if (i === lin - 1 && j > 3 && j < 10) { if (j === 4) g.add(caixa('tecla', 12 + j * gx + 2, 12 + 10 * gx - 2, 12, A, 12 + i * gz + 2, 12 + (i + 1) * gz - 2, 2)); continue }
    g.add(caixa('tecla', 12 + j * gx + 2, 12 + (j + 1) * gx - 2, 12, A, 12 + i * gz + 2, 12 + (i + 1) * gz - 2, 2))
  }
  g.add(elipsoide('tecla', L - 35, 0, P / 2, 32, 34, 56))
  return g
}

/** Luminária de mesa articulada: base redonda, braço em dois lances com juntas e cúpula com luz. */
export function luminariamesa(el) {
  const { L, A, P } = el, cx = L / 2, junta = [cx, A - 120, 70], ponta = [cx, A - 120, P - 90]
  return grupo(torno('preto-fosco', [[0.01, 0], [70, 0], [72, 8], [62, 22], [0.01, 22]], cx, 0, 70, 40), tubo('preto-fosco', [[cx, 22, 70], junta], 7, 4), esfera('preto-fosco', ...junta, 14), tubo('preto-fosco', [junta, ponta], 6, 4), esfera('preto-fosco', ...ponta, 12),
    torno('preto-fosco', [[75, 0], [74, 4], [30, 70], [18, 80]], cx, A - 192, P - 75, 40), esfera('luz', cx, A - 172, P - 75, 22, 16))
}

/** Impressora multifuncional: corpo, tampa do scanner, painel inclinado com visor, bandeja com folhas e gaveta. */
export function impressora(el) {
  const { L, A, P } = el, m = el.escuro ? 'plastico' : 'branco'
  const g = grupo(caixa(m, 0, L, 0, A - 60, 0, P, 12), caixa('plastico', 0, L, A - 60, A - 20, 0, P - 40, 8), caixa(m, 0, L, A - 22, A, 0, P - 40, 8))
  g.add(caixa('plastico', L * 0.55, L - 10, A - 92, A - 60, P - 40, P + 6, 6), caixa('visor', L * 0.6, L * 0.78, A - 85, A - 67, P + 5.5, P + 6.5, 2))
  for (const x of [L * 0.84, L * 0.92]) g.add(cilindro('luz-fria', 'z', x, A - 76, P + 6, 6, 2))
  g.add(caixa('plastico', 20, L - 20, A * 0.45, A * 0.45 + 30, P - 4, P + 1, 6), caixa('papel', 40, L - 40, A * 0.45 + 6, A * 0.45 + 12, P - 120, P + 60, 1))
  g.add(caixa('plastico', 15, L - 15, 10, 70, P - 2, P + 3, 6), caixa('inox', L / 2 - 40, L / 2 + 40, 48, 56, P + 3, P + 9, 3))
  return g
}

/** Caneca e caderno sobre a mesa. */
export function apoiomesa(el) {
  const { L, P } = el
  return grupo(caixa('tecido-escuro', 0, 210, 0, 14, 0, 290, 4), caixa('papel', 6, 204, 14, 16, 6, 284, 1), torno('louca', [[0.01, 0], [40, 0], [42, 4], [42, 100], [38, 100], [38, 8], [0.01, 8]], L - 50, 0, P / 2, 40), anel('louca', L - 50 + 50, 55, P / 2, 22, 6, 24).rotateX(Math.PI / 2))
}

/** Ar-condicionado split de parede: corpo de frente curva, aleta, grade de cima e visor. */
export function ar(el) {
  const { L, A, P } = el
  const perfil = [[0, 0], [P * 0.55, 0], [P * 0.9, A * 0.12], [P, A * 0.45], [P * 0.92, A * 0.85], [P * 0.7, A], [0, A]]
  return grupo(prismaX('branco', perfil, 0, L, 10), caixa('branco', 20, L - 20, 12, 30, P * 0.55, P * 0.92, 4), caixa('borracha', 30, L - 30, 2, 8, 20, P * 0.5, 2), caixa('visor', L - 140, L - 60, A * 0.55, A * 0.6, P - 4, P - 2, 3))
}

/** Volume solto: bloco de cantos suaves (o montador aplica a textura do móvel). */
export function volume(el) {
  const { L, A, P, raio = 0 } = el
  return grupo(prismaY('madeira', retPts(0, L, 0, P, Math.max(4, Math.min(raio, L / 2 - 1, P / 2 - 1))), 0, A, [], 3))
}

export const MODELOS2 = { coifa, coifailha, frigobar, adega, cafeteira, churrasqueira, barra, lavadora, secadora, lavadoratopo, tanque, tanquefrente, varal, tabua, aquecedor, cubamodelo, cubabanho, espelhobanho, espelho, boxbanho, box, vaso, vasobanho, toalheiro, ripadoparede, ledbarra, sofa, poltrona, estofado, mesa, cadeira, cadeiraescritorio, cadeirahome, mesacentro, mesalateral: mesacentro, cama, beliche, tapete, cortina, parede, cesto, monitor, monitorhome, teclado, luminariamesa, impressora, apoiomesa, ar, volume }
