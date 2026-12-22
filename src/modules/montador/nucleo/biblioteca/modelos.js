// Modelos 3D detalhados dos itens da casa, em mm: x de 0 a L (esquerda para a direita), y de 0 a A (do chão),
// z de 0 a P (do fundo para a frente; a frente do aparelho fica em z = P). Ocupam a mesma caixa envolvente dos
// volumes oficiais (aparelhos.js e o back), que continuam valendo para encaixe, batidas e exportação.
import * as THREE from 'three'
import { anel, bacia, caixa, cilindro, esfera, grupo, placa, prismaY, retArred, torno, tubo } from './formas.js'
import { MODELOS2 } from './modelosCasa.js'
import { gradeDaColmeia } from '../aparelhos.js'

/** Puxador em tubo com dois apoios, vertical (eixo y) ou horizontal (eixo x), na frente z. */
function puxadorTubo(mat, vertical, a0, a1, c, z, r = 8, afasta = 30) {
  const meio = (a0 + a1) / 2, comp = a1 - a0
  if (vertical) return grupo(cilindro(mat, 'y', c, meio, z + afasta, r, comp), cilindro(mat, 'z', c, a0 + 25, z + afasta / 2, r * 0.7, afasta), cilindro(mat, 'z', c, a1 - 25, z + afasta / 2, r * 0.7, afasta))
  return grupo(cilindro(mat, 'x', meio, c, z + afasta, r, comp), cilindro(mat, 'z', a0 + 25, c, z + afasta / 2, r * 0.7, afasta), cilindro(mat, 'z', a1 - 25, c, z + afasta / 2, r * 0.7, afasta))
}

/** Botão giratório: corpo cilíndrico com saia e marcador. */
function botaoGiro(cx, cy, z, r = 18, corpo = 'inox') {
  return grupo(cilindro('preto-fosco', 'z', cx, cy, z + 2, r + 4, 4), cilindro(corpo, 'z', cx, cy, z + 14, r, 22, 32, r * 0.92), caixa('preto-fosco', cx - 1.5, cx + 1.5, cy + r * 0.25, cy + r * 0.85, z + 25, z + 26.2))
}

// ---------- Cozinha ----------

/** Geladeira: duplex (freezer em cima), inverse (freezer embaixo) ou side by side (duas portas altas). */
export function geladeira({ L, A, P, modelo = 'duplex', acab = 'inox' }) {
  const g = grupo(), zf = P - 40, fol = 4, r = 10
  g.add(caixa(acab, 0, L, 60, A, 0, zf, 14))
  g.add(caixa('preto-fosco', 6, L - 6, 0, 60, 20, zf - 6, 4))
  for (let k = 0; k < 6; k++) g.add(caixa('borracha', 30 + k * ((L - 60) / 6), 30 + k * ((L - 60) / 6) + (L - 60) / 6 - 14, 14, 44, zf - 8, zf - 4))
  const porta = (x0, x1, y0, y1) => caixa(acab, x0, x1, y0, y1, zf, P, r)
  if (modelo === 'sidebyside') {
    const xm = Math.round(L * 0.42)
    g.add(porta(2, xm - fol / 2, 64, A - 2), porta(xm + fol / 2, L - 2, 64, A - 2))
    g.add(puxadorTubo(acab, true, A * 0.32, A * 0.86, xm - 34, P, 9), puxadorTubo(acab, true, A * 0.32, A * 0.86, xm + 34, P, 9))
    const dx0 = 60, dx1 = xm - 90, dy0 = A * 0.5, dy1 = A * 0.73
    g.add(caixa('preto-fosco', dx0, dx1, dy0, dy1, P - 2, P + 1, 14))
    g.add(caixa('inox-escovado', dx0 + 24, dx1 - 24, dy0 + 30, dy0 + 110, P - 30, P - 1, 8))
    g.add(caixa('visor', dx0 + 30, dx1 - 30, dy1 - 50, dy1 - 22, P + 1, P + 2, 3))
    return g
  }
  const embaixo = modelo === 'inverse', yc = embaixo ? Math.round(A * 0.36) : Math.round(A * 0.68)
  g.add(porta(2, L - 2, 64, yc - fol / 2), porta(2, L - 2, yc + fol / 2, A - 2))
  if (embaixo) {
    g.add(puxadorTubo(acab, false, 110, L - 110, yc - 70, P, 10))
    g.add(puxadorTubo(acab, true, yc + 100, A * 0.9, 50, P, 10))
  } else {
    g.add(puxadorTubo(acab, true, A * 0.28, yc - 90, 50, P, 9))
    g.add(puxadorTubo(acab, true, yc + 70, A * 0.94, 50, P, 9))
    const dx0 = L * 0.52, dx1 = L * 0.86, dy1 = yc - 120, dy0 = dy1 - 330
    g.add(caixa('preto-fosco', dx0, dx1, dy0, dy1, P - 2, P + 1, 16))
    g.add(caixa('inox-escovado', dx0 + 26, dx1 - 26, dy0 + 40, dy0 + 120, P - 34, P - 1, 8))
    g.add(caixa('visor', dx0 + 34, dx1 - 34, dy1 - 52, dy1 - 24, P + 1, P + 2, 3))
  }
  g.add(caixa('preto-fosco', L - 70, L - 20, A - 2, A + 4, zf + 4, zf + 30, 3))
  return g
}

/** Cooktop de vidro preto: a gás (trempes de ferro fundido) ou de indução (só as marcas no vidro). */
export function cooktop({ L, A, P, bocas = 4, inducao = false, botoes = true }) {
  const g = grupo(), e = Math.min(A, 8)
  g.add(caixa('vidro-preto', 0, L, A - e, A, 0, P, 3))
  if (!inducao) g.add(caixa('preto-fosco', 0, L, 0, A - e, 20, P - 20, 2))
  const pos = bocas === 5 ? [[0.2, 0.3], [0.2, 0.72], [0.8, 0.3], [0.8, 0.72], [0.5, 0.5]] : [[0.27, 0.3], [0.73, 0.3], [0.27, 0.72], [0.73, 0.72]]
  pos.forEach(([fx, fz], i) => {
    const cx = L * fx, cz = P * fz, R = bocas === 5 && i === 4 ? 62 : i % 2 ? 44 : 54
    if (inducao) {
      g.add(anel('luz-fria', cx, A + 0.4, cz, R * 1.7, 0.8, 64), anel('luz-fria', cx, A + 0.4, cz, R * 1.2, 0.5, 64))
      return
    }
    g.add(cilindro('ferroFundido', 'y', cx, A + 4, cz, R * 0.95, 8, 40))
    g.add(anel('latao', cx, A + 8, cz, R * 0.62, 3, 40))
    g.add(cilindro('ferroFundido', 'y', cx, A + 11, cz, R * 0.42, 6, 32))
    const s = R * 1.65
    g.add(anel('ferroFundido', cx, A + 30, cz, s * 0.62, 5, 6))
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4, dx = Math.cos(ang), dz = Math.sin(ang)
      const t = tubo('ferroFundido', [[cx + dx * s * 0.2, A + 30, cz + dz * s * 0.2], [cx + dx * s * 0.62, A + 30, cz + dz * s * 0.62], [cx + dx * s * 0.95, A + 2, cz + dz * s * 0.95]], 5, 8)
      g.add(t)
    }
  })
  if (inducao) g.add(caixa('luz-fria', L * 0.35, L * 0.65, A + 0.2, A + 0.6, P - 50, P - 30, 2))
  // botões de girar em pé sobre o vidro, na faixa da frente
  else if (botoes) for (let k = 0; k < bocas; k++) {
    const x = L * (0.18 + (0.64 * k) / Math.max(1, bocas - 1))
    g.add(cilindro('preto-fosco', 'y', x, A + 1, P - 40, 18, 2, 32), cilindro('inox', 'y', x, A + 11, P - 40, 13, 18, 32, 12), caixa('preto-fosco', x - 1.5, x + 1.5, A + 20, A + 21, P - 51, P - 40))
  }
  return g
}

/** Fogão de piso: corpo inox, porta de vidro escuro com puxador, painel de botões e mesa com trempes. */
export function fogao({ L, A, P, acab = 'inox', bocas = 4 }) {
  const g = grupo(), zf = P - 20, mesa = A - 40
  for (const x of [40, L - 40]) for (const z of [60, zf - 60]) g.add(cilindro('borracha', 'y', x, 20, z, 18, 40))
  g.add(caixa(acab, 0, L, 40, mesa, 0, zf, 10))
  g.add(caixa('preto-fosco', 20, L - 20, 46, 110, zf - 2, zf + 2, 4))
  g.add(caixa(acab, 6, L - 6, 120, mesa - 150, zf, P - 4, 8))
  g.add(caixa('vidro-preto', 40, L - 40, 170, mesa - 210, P - 4, P, 10))
  g.add(puxadorTubo(acab, false, 80, L - 80, mesa - 180, P - 4, 9, 26))
  g.add(caixa('vidro-preto', 6, L - 6, mesa - 140, mesa - 20, zf, P - 2, 6))
  for (let k = 0; k < bocas + 1; k++) g.add(botaoGiro(70 + (k * (L - 140)) / bocas, mesa - 80, P - 2, 17, 'inox'))
  const topo = cooktop({ L, A: 8, P: zf, bocas, botoes: false })
  topo.position.y = mesa
  g.add(topo)
  g.add(caixa(acab, 0, L, mesa, A + 50, 0, 16, 4))
  return g
}

/** Forno elétrico de embutir: moldura inox, porta de vidro preto, painel com visor e dois botões. */
export function forno({ L, A, P, acab = 'inox' }) {
  const g = grupo(), zf = P - 22, ph = Math.min(95, A * 0.18)
  g.add(caixa('preto-fosco', 10, L - 10, 10, A - 10, 0, zf, 4))
  g.add(caixa(acab, 0, L, A - ph, A, zf, P - 2, 4))
  g.add(caixa('vidro-preto', 0, L, 0, A - ph - 4, zf, P, 8))
  g.add(caixa('preto-fosco', L * 0.12, L * 0.88, A * 0.18, A - ph - 90, P, P + 0.6, 12))
  g.add(puxadorTubo(acab, false, 40, L - 40, A - ph - 45, P, 9, 28))
  g.add(caixa('visor', L / 2 - 55, L / 2 + 55, A - ph / 2 - 14, A - ph / 2 + 14, P - 2, P - 1, 3))
  g.add(botaoGiro(L * 0.16, A - ph / 2, P - 2, Math.min(20, ph / 3.2)), botaoGiro(L * 0.84, A - ph / 2, P - 2, Math.min(20, ph / 3.2)))
  return g
}

/** Micro-ondas de embutir ou de bancada: vidro preto, janela, teclado com visor. */
export function micro({ L, A, P, acab = 'inox' }) {
  const g = grupo(), zf = P - 20, xk = L * 0.74
  g.add(caixa(acab, 0, L, 0, A, 0, zf, 14))
  g.add(caixa('vidro-preto', 4, xk - 3, 4, A - 4, zf, P, 8))
  g.add(caixa('preto-fosco', 40, xk - 50, 40, A - 40, P, P + 0.6, 18))
  g.add(caixa(acab, xk - 40, xk - 18, 50, A - 50, P, P + 8, 6))
  g.add(caixa('vidro-preto', xk + 3, L - 4, 4, A - 4, zf, P - 2, 6))
  g.add(caixa('visor', xk + 22, L - 22, A - 52, A - 26, P - 2, P - 1, 3))
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) g.add(cilindro('inox-escovado', 'z', xk + 32 + i * ((L - xk - 64) / 2), A - 90 - j * 34, P - 1, 8, 3))
  return g
}

/** Coifa de parede em pirâmide com chaminé até o teto (chamine) ou curta, filtro e teclas na frente. */
export function coifa({ L, A, P, acab = 'inox', chamine = false, teto = 2600, y = 1700 }) {
  const g = grupo(), base = 60, topoW = Math.max(260, L * 0.42), topoP = Math.min(P * 0.6, 280)
  g.add(caixa(acab, 0, L, 0, base, 0, P, 6))
  g.add(caixa('inox-escovado', 20, L - 20, -1, 1, 20, P - 20, 2))
  const pts = [[0, base, 0], [L, base, 0], [L, base, P], [0, base, P], [(L - topoW) / 2, A, 0], [(L + topoW) / 2, A, 0], [(L + topoW) / 2, A, topoP], [(L - topoW) / 2, A, topoP]]
  const v = (i) => new THREE.Vector3(...pts[i])
  const geo = new THREE.BufferGeometry()
  const tris = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5], [0, 1, 5], [0, 5, 4]]
  geo.setFromPoints(tris.flat().map(v))
  geo.computeVertexNormals()
  const corpo = new THREE.Mesh(geo, caixa(acab, 0, 1, 0, 1, 0, 1).material)
  corpo.userData.mat = acab
  g.add(corpo)
  const alto = chamine ? Math.max(200, teto - y - A) : 420
  g.add(caixa(acab, (L - topoW) / 2 + 10, (L + topoW) / 2 - 10, A, A + alto, 10, topoP - 10, 2))
  for (let k = 0; k < 4; k++) g.add(caixa('preto-fosco', L / 2 - 75 + k * 40, L / 2 - 75 + k * 40 + 28, 18, 40, P, P + 3, 2))
  g.add(caixa('luz', 60, 140, -2, 0, P * 0.4, P * 0.6, 3), caixa('luz', L - 140, L - 60, -2, 0, P * 0.4, P * 0.6, 3))
  return g
}

/** Lava-louças de piso ou de embutir: porta inox, painel em cima e puxador em barra. */
export function lavalouca({ L, A, P, acab = 'inox', embutida = false }) {
  const g = grupo(), zf = P - 30
  if (embutida) {
    g.add(caixa('madeira', 0, L, 0, 90, zf - 60, zf - 42, 2), caixa(acab, 0, L, 94, A, 0, zf + 8, 4), caixa('madeira', 2, L - 2, 94, A - 2, zf + 12, P, 3))
    g.add(puxadorTubo('preto-fosco', false, L / 2 - 80, L / 2 + 80, A - 60, P, 6, 24))
    return g
  }
  g.add(caixa('preto-fosco', 0, L, 0, 90, 30, zf - 20, 4))
  g.add(caixa(acab, 0, L, 90, A, 0, zf, 6))
  g.add(caixa(acab, 2, L - 2, 94, A - 80, zf, P, 6))
  g.add(caixa('preto-fosco', 2, L - 2, A - 78, A - 4, zf, P - 4, 4))
  g.add(caixa('visor', L * 0.6, L * 0.78, A - 48, A - 34, P - 4, P - 3, 2))
  for (let k = 0; k < 4; k++) g.add(cilindro('inox-escovado', 'z', 60 + k * 38, A - 41, P - 3.5, 8, 2))
  g.add(puxadorTubo(acab, false, 90, L - 90, A - 120, P, 8, 24))
  return g
}

/** Torneira de bancada: bica alta curva (gourmet com mola, ou bica lisa), em (cx, 0, cz) virada para +z. */
export function torneira({ alca = 260, alcance = 220, gourmet = false, mat = 'inox' }, cx = 0, cz = 0) {
  const g = grupo()
  g.add(cilindro(mat, 'y', cx, 14, cz, 26, 28, 32))
  g.add(cilindro(mat, 'y', cx, 28 + alca * 0.3, cz, 15, alca * 0.6, 32))
  const top = 28 + alca * 0.6
  const curva = [[cx, top - 10, cz], [cx, top + 60, cz], [cx, alca + 60, cz + alcance * 0.25], [cx, alca + 50, cz + alcance * 0.7], [cx, alca - 20, cz + alcance]]
  g.add(tubo(mat, curva, gourmet ? 9 : 12, 48))
  if (gourmet) {
    const mola = []
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, ang = t * Math.PI * 2 * 11, y = 40 + t * (top - 30)
      mola.push([cx + Math.cos(ang) * 20, y, cz + Math.sin(ang) * 20])
    }
    g.add(tubo(mat, mola, 2.4, 360))
  }
  g.add(cilindro(mat, 'y', cx, alca - 40, cz + alcance, 17, 40, 32, 14))
  g.add(cilindro('preto-fosco', 'y', cx, alca - 61, cz + alcance, 12, 2))
  g.add(cilindro(mat, 'x', cx + 32, top - 40, cz, 7, 40), caixa(mat, cx + 48, cx + 120, top - 34, top - 26, cz - 7, cz + 7, 3))
  return g
}

/** Cuba de inox de embutir (simples ou dupla) com borda sobre o tampo e torneira atrás. */
export function cubaInox({ L, A, P, dupla = false, gourmet = false, fundo: fundoEl }) {
  const fundo = fundoEl ? Math.abs(fundoEl) : 200
  const g = grupo(), z0 = 70, aba = 18, pp = P - z0
  const fora = retArred(L, pp, 10), furos = []
  const bacias = dupla ? [[aba + (L / 2 - aba - 8) / 2, L / 2 - aba - 8], [L / 2 + 8 + (L / 2 - aba - 8) / 2, L / 2 - aba - 8]] : [[L / 2, L - 2 * aba]]
  for (const [cx, w] of bacias) furos.push(transl(retArred(w, pp - 2 * aba, 30, THREE.Path), cx - L / 2, 0))
  g.add(placa('inox-escovado', fora, furos, L / 2, 1.5, z0 + pp / 2, 1.5, 0.6))
  for (const [cx, w] of bacias) {
    const b = bacia('inox-escovado', cx, z0 + pp / 2, w, pp - 2 * aba, fundo, 30)
    g.add(b)
    g.add(cilindro('inox', 'y', cx, -fundo + 2, z0 + pp * 0.62, 22, 3, 32), cilindro('preto-fosco', 'y', cx, -fundo + 1.5, z0 + pp * 0.62, 26, 1.5, 32))
  }
  g.add(torneira({ alca: Math.max(200, A - 80), alcance: pp * 0.45, gourmet }, dupla ? L * 0.5 : L / 2, 36))
  return g
}

/** Translada um THREE.Path (contorno de furo) em x e y. */
function transl(path, dx, dy) {
  const pts = path.getPoints(12).map((p) => new THREE.Vector2(p.x + dx, p.y + dy))
  return new THREE.Path(pts)
}

// ---------- Banho ----------

/** Cuba de louça de apoio: redonda (bacia torneada), oval ou retangular, com válvula e torneira bica alta. */
export function cubaApoio({ L, P, formato = 'redonda', H = 140 }) {
  const g = grupo(), cx = L / 2, cz = 70 + (P - 70) / 2
  if (formato === 'redonda') {
    const R = Math.min(L, P - 70) / 2
    g.add(torno('louca', [[R * 0.42, 0], [R * 0.48, 4], [R * 0.78, H * 0.25], [R * 0.96, H * 0.7], [R, H], [R - 8, H], [R * 0.9, H * 0.68], [R * 0.7, H * 0.28], [R * 0.4, 14], [0.01, 12]], cx, 0, cz, 64))
  } else {
    const w = L, d = P - 70, r = formato === 'oval' ? Math.min(w, d) / 2 - 1 : 40
    const fora = retArred(w, d, r), dentro = retArred(w - 24, d - 24, Math.max(4, r - 12), THREE.Path)
    g.add(placa('louca', fora, [dentro], cx, H, cz, H - 12, 1.5), placa('louca', retArred(w, d, r), [], cx, 12, cz, 12, 1.5))
  }
  g.add(cilindro('inox', 'y', cx, 15, cz, 20, 3, 32))
  const t = torneira({ alca: H + 180, alcance: Math.min(140, (P - 70) * 0.45) }, cx, 30)
  g.add(t)
  return g
}

// ---------- Iluminação ----------

/** Pendente: cabo do teto, canopla e cúpula (cone de metal, domo industrial ou globo de vidro) com lâmpada acesa. */
export function pendente(el) {
  const { L, A } = el, acab = el.acab || 'preto-fosco', cupula = el.cupula || (el.domo ? 'domo' : el.cone ? 'cone' : el.lanterna ? 'lanterna' : 'simples')
  const g = grupo(), R = L / 2, cx = R, cz = R
  g.add(cilindro(acab, 'y', cx, A - 12, cz, 50, 24, 40))
  const hc = cupula === 'globo' ? R * 2 : cupula === 'domo' ? R * 0.75 : cupula === 'lanterna' ? 380 : cupula === 'simples' ? 200 : R * 1.2
  g.add(cilindro('preto-fosco', 'y', cx, (A + hc) / 2, cz, 2, A - hc - 24, 8))
  if (cupula === 'lanterna') {
    const perfil = []
    for (let i = 0; i <= 20; i++) { const t = i / 20; perfil.push([R * (0.55 + 0.45 * Math.sin(Math.PI * t)) * (1 + 0.025 * Math.cos(t * Math.PI * 18)), t * hc]) }
    g.add(torno('papel', perfil, cx, 0, cz, 48), esfera('luz', cx, hc / 2, cz, 34, 20))
    for (const y of [0, hc]) g.add(anel('preto-fosco', cx, y, cz, R * 0.55, 2, 40))
  } else if (cupula === 'simples') {
    g.add(cilindro(acab, 'y', cx, hc - 20, cz, R * 0.35, 40, 40), torno(acab, [[R, 8], [R * 0.96, hc - 46], [R * 0.36, hc - 40]], cx, 0, cz, 64), cilindro('luz', 'y', cx, 6, cz, R - 15, 4, 48))
  } else if (cupula === 'globo') {
    g.add(cilindro('latao', 'y', cx, hc + 10, cz, 22, 30, 32))
    g.add(esfera('vidro', cx, R, cz, R * 0.98, 48))
    g.add(esfera('luz', cx, R, cz, 26, 24))
  } else if (cupula === 'domo') {
    const perfil = []
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * (Math.PI / 2); perfil.push([Math.sin(a) * R, hc - Math.cos(a) * 0 - (1 - Math.cos(a)) * hc]) }
    perfil.reverse()
    g.add(torno(acab, [...perfil.map(([r, y]) => [Math.max(r, 18), y]), [18, hc + 10]], cx, 0, cz, 64))
    g.add(esfera('luz', cx, hc * 0.25, cz, 32, 24))
  } else {
    g.add(torno(acab, [[R, 0], [R - 1, 2], [24, hc], [14, hc + 30]], cx, 0, cz, 64))
    g.add(torno('latao', [[R - 3, 1], [26, hc - 3]], cx, 0, cz, 64))
    g.add(esfera('luz', cx, hc * 0.35, cz, 30, 24))
  }
  return g
}

/** Luminária de piso: base redonda, haste e cúpula de tecido; acende. */
export function luminaria({ L, A, acab = 'preto-fosco' }) {
  const g = grupo(), R = L / 2
  g.add(torno(acab, [[0.01, 0], [R * 0.6, 0], [R * 0.62, 8], [R * 0.55, 22], [20, 26], [0.01, 26]], R, 0, R, 48))
  g.add(cilindro(acab, 'y', R, A * 0.42, R, 9, A * 0.8, 16))
  const h = A * 0.2
  g.add(torno('tecido', [[R * 0.98, A - h], [R * 0.78, A]], R, 0, R, 64))
  g.add(esfera('luz', R, A - h * 0.55, R, 36, 24))
  return g
}

/** Abajur: base de cerâmica torneada e cúpula de tecido em tambor. */
export function abajur({ L, A }) {
  const g = grupo(), R = L / 2, hb = A * 0.55
  g.add(torno('ceramica', [[0.01, 0], [R * 0.4, 0], [R * 0.46, 6], [R * 0.6, hb * 0.35], [R * 0.52, hb * 0.75], [R * 0.2, hb * 0.94], [R * 0.14, hb], [0.01, hb]], R, 0, R, 48))
  g.add(cilindro('latao', 'y', R, hb + 40, R, 6, 80, 12))
  g.add(torno('tecido', [[R, A * 0.6], [R * 0.82, A]], R, 0, R, 64))
  g.add(esfera('luz', R, A * 0.72, R, 26, 20))
  return g
}

// ---------- Eletrônicos e acessórios ----------

/** TV de parede: tela de vidro preto com borda fina e base de alumínio atrás. */
export function tv({ L, A, P }) {
  const g = grupo()
  g.add(caixa('preto-fosco', L * 0.2, L * 0.8, A * 0.2, A * 0.8, 0, P - 12, 10))
  g.add(caixa('plastico', 0, L, 0, A, P - 14, P - 2, 6))
  g.add(caixa('tela', 6, L - 6, 6, A - 6, P - 2, P, 3))
  g.add(caixa('luz-fria', L / 2 - 6, L / 2 + 6, 2, 3, P - 1, P, 1))
  return g
}

/** Garrafas deitadas na colmeia (colunas, linhas, divisória, casas vazias), gargalo para a frente: vidro verde, cápsula e rótulo. */
export function vinhos(el) {
  const { L, A, P } = el, cols = el.cols || 5, rows = el.rows || 3, dv = el.div ?? 18
  const cw = (L - dv * (cols - 1)) / cols, rh = (A - dv * (rows - 1)) / rows
  const r = Math.min(37, cw / 2 - 4, rh / 2 - 4), vazias = new Set(el.vazias || []), c = P - 10
  const perfil = [[0.01, 0], [r * 0.92, 0], [r, 6], [r, c - 120], [r * 0.9, c - 104], [r * 0.5, c - 80], [r * 0.38, c - 60], [r * 0.36, c - 8], [r * 0.42, c - 4], [r * 0.4, c], [0.01, c]]
  const g = grupo()
  if (el.colmeia !== false) for (const [x0, x1, y0, y1] of gradeDaColmeia(L, A, cols, rows, cw, rh, dv)) g.add(caixa('madeira', x0, x1, y0, y1, 0, P, 1))
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    if (vazias.has(i * cols + j)) continue
    const garrafa = grupo(torno('vidro-garrafa', perfil, 0, 0, 0, 28), torno('lacre', [[r * 0.42, c - 34], [r * 0.42, c + 0.6]], 0, 0, 0, 20), torno('rotulo', [[r + 0.6, (c - 120) * 0.35], [r + 0.6, (c - 120) * 0.8]], 0, 0, 0, 28))
    garrafa.rotation.x = Math.PI / 2
    garrafa.position.set(j * (cw + dv) + cw / 2, i * (rh + dv) + r, 10)
    g.add(garrafa)
  }
  return g
}

/** Banqueta: com encosto (padrão, assento estofado sobre madeira, pés e travessas) ou redonda (modelo 'redonda'). */
export function banqueta(el) {
  const { L, A, P } = el, acab = el.acab || 'preto-fosco'
  const g = grupo()
  if (el.modelo === 'redonda') {
    const cx = L / 2, cz = P / 2, R = Math.min(L, P) / 2 - 40
    g.add(torno('madeira', [[0.01, A - 40], [R - 6, A - 40], [R, A - 34], [R, A - 6], [R - 6, A], [0.01, A]], cx, 0, cz, 48))
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4, ct = Math.cos(a), st = Math.sin(a)
      g.add(tubo(acab, [[cx + ct * R * 0.55, A - 40, cz + st * R * 0.55], [cx + ct * (L / 2 - 14), 0, cz + st * (P / 2 - 14)]], 11, 4))
    }
    g.add(anel(acab, cx, A * 0.32, cz, R * 0.82, 7, 48))
    return g
  }
  g.add(caixa('madeira', 0, L, A - 45, A - 15, 0, P, 6), caixa('tecido-escuro', 10, L - 10, A - 18, A, 10, P - 10, 12))
  for (const [x, z] of [[54, 54], [L - 54, 54], [54, P - 54], [L - 54, P - 54]]) g.add(cilindro(acab, 'y', x, (A - 45) / 2, z, 13, A - 45, 16))
  g.add(cilindro(acab, 'x', L / 2, 288, 54, 8, L - 108), cilindro(acab, 'x', L / 2, 288, P - 54, 8, L - 108))
  g.add(cilindro(acab, 'y', 60, A + 20, P - 14, 9, 40), cilindro(acab, 'y', L - 60, A + 20, P - 14, 9, 40))
  const arco = []
  for (let k = 0; k <= 16; k++) { const x = 30 + ((L - 60) * k) / 16; arco.push([x, P - 26 + ((x - L / 2) ** 2) / 2400]) }
  g.add(prismaY('madeira', [...arco, ...arco.slice().reverse().map(([x, z]) => [x, z + 22])], A + 40, A + 150, [], 4))
  return g
}

/** Modelos detalhados por tipo de aparelho (o resto continua com o volume de caixas). */
const comAcab = (fn) => (el) => fn({ ...el, acab: el.acab || (el.escuro ? 'inox-preto' : 'inox') })
const MODELOS1 = { geladeira, cooktop, fogao, forno, micro, coifa, lavalouca, cuba: (el) => cubaInox(el), cubadupla: (el) => cubaInox({ ...el, dupla: true }), cubaapoio: cubaApoio, pendente, luminaria, abajur, tv, vinhos, banqueta }
for (const k of ['geladeira', 'fogao', 'forno', 'micro', 'lavalouca']) MODELOS1[k] = comAcab(MODELOS1[k])
delete MODELOS1.coifa
export const MODELOS = { ...MODELOS1, ...MODELOS2 }
