// Geometria do cômodo que os motores dividem: a caixa vista de cima e, quando a planta não é um retângulo
// (paredes em diagonal, canto recortado, L), o polígono do piso, para nenhuma peça sair do cômodo.
// Num retângulo a conta é a mesma de antes (só a caixa), e os motores geram igual às rodadas.

import { pecasNoAmbiente } from '../../geometria.js'

const TOL = 1

/** Os cantos formam um retângulo em esquadro (4 cantos, 2 valores de x e 2 de z)? */
export function cantosRetangulares(cantos) {
  if (cantos.length !== 4) return false
  const xs = new Set(cantos.map((c) => Math.round(c[0]))), zs = new Set(cantos.map((c) => Math.round(c[1])))
  return xs.size === 2 && zs.size === 2
}

/** Caixa do cômodo vista de cima; fora do retângulo leva também o polígono (pol) do piso. */
export function caixaDoComodo(cantos) {
  const xs = cantos.map((c) => c[0]), zs = cantos.map((c) => c[1])
  const caixa = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
  return cantosRetangulares(cantos) ? caixa : { ...caixa, pol: cantos.map((c) => [...c]) }
}

/** O ponto está dentro do polígono (raio horizontal)? */
function pontoNoPoligono(pol, x, z) {
  let dentro = false
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, zi] = pol[i], [xj, zj] = pol[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dentro = !dentro
  }
  return dentro
}

/** O segmento a-b entra no retângulo aberto r (Liang-Barsky)? */
function segmentoCortaRet([ax, az], [bx, bz], r) {
  let t0 = 0, t1 = 1
  const dx = bx - ax, dz = bz - az
  for (const [p, q] of [[-dx, ax - r.x0], [dx, r.x1 - ax], [-dz, az - r.z0], [dz, r.z1 - az]]) {
    if (Math.abs(p) < 1e-9) { if (q <= 0) return false; continue }
    const t = q / p
    if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t } else { if (t < t0) return false; if (t < t1) t1 = t }
  }
  return t1 - t0 > 1e-9
}

/** O retângulo (x0, x1, z0, z1) cabe inteiro no polígono, com 1 mm de tolerância como a caixa? */
export function retNoPoligono(pol, r) {
  const q = { x0: r.x0 + TOL, x1: r.x1 - TOL, z0: r.z0 + TOL, z1: r.z1 - TOL }
  if (q.x1 <= q.x0 || q.z1 <= q.z0) {
    const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2
    return pontoNoPoligono(pol, cx, cz)
  }
  if (![[q.x0, q.z0], [q.x1, q.z0], [q.x0, q.z1], [q.x1, q.z1]].every(([x, z]) => pontoNoPoligono(pol, x, z))) return false
  return !pol.some((a, i) => segmentoCortaRet(a, pol[(i + 1) % pol.length], q))
}

/** O retângulo fica dentro do cômodo (da caixa e, fora do retângulo, do polígono do piso)? */
export function noComodo(c, r) {
  if (!(r.x0 >= c.x0 - TOL && r.x1 <= c.x1 + TOL && r.z0 >= c.z0 - TOL && r.z1 <= c.z1 + TOL)) return false
  return !c.pol || retNoPoligono(c.pol, r)
}

/** Área do piso em m² (a do polígono quando a planta não é um retângulo). */
export function areaDoComodo(c) {
  if (!c.pol) return ((c.x1 - c.x0) * (c.z1 - c.z0)) / 1e6
  const n = c.pol.length
  return Math.abs(c.pol.reduce((s, a, i) => s + a[0] * c.pol[(i + 1) % n][1] - c.pol[(i + 1) % n][0] * a[1], 0)) / 2e6
}

/** Centro do piso visto de cima (o do polígono quando a planta não é um retângulo). */
export function centroDoComodo(c) {
  if (!c.pol) return [(c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2]
  const n = c.pol.length
  let a = 0, cx = 0, cz = 0
  for (let i = 0; i < n; i++) {
    const [x0, z0] = c.pol[i], [x1, z1] = c.pol[(i + 1) % n], k = x0 * z1 - x1 * z0
    a += k; cx += (x0 + x1) * k; cz += (z0 + z1) * k
  }
  return [cx / (3 * a), cz / (3 * a)]
}

/** Parede vizinha de p: k = 1 a seguinte, k = -1 a anterior (qualquer número de paredes). */
export const vizinhaDe = (ps, p, k) => ps[(((ps.indexOf(p) + k) % ps.length) + ps.length) % ps.length]

const direcao = (p) => { const a = p.mundo(0, 0), b = p.mundo(1, 0); return [b[0] - a[0], b[1] - a[1]] }

/** As duas paredes estão em esquadro uma com a outra? */
export const emEsquadro = (p, q) => Math.abs(direcao(p)[0] * direcao(q)[0] + direcao(p)[1] * direcao(q)[1]) < 0.1

/**
 * Parede em frente a p: paralela, virada para ela e de frente (as duas se veem). Num retângulo é a de índice
 * i + 2; fora dele, a mais próxima dessas, ou null quando nenhuma parede fica de frente.
 */
export function opostaDe(ps, p) {
  if (ps.length === 4 && ps.every((q, i) => emEsquadro(q, ps[(i + 1) % 4]))) return ps[(ps.indexOf(p) + 2) % 4]
  const [ux, uz] = direcao(p)
  let melhor = null
  for (const q of ps) {
    if (q === p) continue
    const [vx, vz] = direcao(q)
    if (ux * vx + uz * vz > -0.99) continue
    const a = p.local(q.mundo(0, 0)), b = p.local(q.mundo(q.comprimento, 0))
    const s0 = Math.max(0, Math.min(a[0], b[0])), s1 = Math.min(p.comprimento, Math.max(a[0], b[0]))
    if (s1 - s0 < 300 || a[1] <= 0) continue
    if (!melhor || a[1] < melhor.d) melhor = { q, d: a[1] }
  }
  return melhor?.q || null
}

/** Distância de p até a parede em frente (a largura do cômodo vista de p); sem parede em frente, a caixa. */
export function larguraDe(ps, p, caixa) {
  const q = opostaDe(ps, p)
  if (q) return Math.abs(p.local(q.mundo(0, 0))[1])
  const pts = caixa.pol || [[caixa.x0, caixa.z0], [caixa.x1, caixa.z1]]
  return Math.max(...pts.map((c) => p.local(c)[1]))
}

/**
 * Célula de partida da grade de circulação (a da porta). Fora do retângulo a frente da porta pode cair rente a
 * uma parede em diagonal: aí vale a célula livre mais perto dela, a até 'raio' células.
 */
export function celulaDaPorta(caixa, livre, nx, nz, i0, k0, raio = 12) {
  if (i0 >= 0 && k0 >= 0 && i0 < nx && k0 < nz && livre[i0 * nz + k0]) return [i0, k0]
  if (!caixa.pol) return null
  let melhor = null
  for (let i = Math.max(0, i0 - raio); i <= Math.min(nx - 1, i0 + raio); i++) for (let k = Math.max(0, k0 - raio); k <= Math.min(nz - 1, k0 + raio); k++) {
    const d = (i - i0) ** 2 + (k - k0) ** 2
    if (livre[i * nz + k] && d <= raio * raio && (!melhor || d < melhor.d)) melhor = { d, ik: [i, k] }
  }
  return melhor?.ik || null
}

/** Distância do ponto ao segmento a-b. */
function distanciaAoSegmento(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - ax - t * dx, z - az - t * dz)
}

/**
 * Uma pessoa (o quadrado r da grade de circulação) passa aqui? No retângulo é o quadrado dentro da caixa; fora
 * dele, o centro no piso e as paredes a pelo menos meia largura, para a passagem ao longo de uma parede em
 * diagonal valer a mesma medida da reta.
 */
export function pessoaNoComodo(c, r) {
  if (!c.pol) return noComodo(c, r)
  const x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, meia = Math.min(r.x1 - r.x0, r.z1 - r.z0) / 2
  return pontoNoPoligono(c.pol, x, z) && c.pol.every((a, i) => distanciaAoSegmento(x, z, a, c.pol[(i + 1) % c.pol.length]) >= meia - TOL)
}

/**
 * Máscara da grade (células de G mm a partir do canto da caixa) onde uma pessoa de 2 × folga passa sem bater
 * em parede. Guardada na caixa: a busca confere a circulação de muitas combinações na mesma planta.
 */
export function mascaraDoComodo(c, G, folga) {
  const chave = `${G}/${folga}`
  c.mascaras ||= new Map()
  if (c.mascaras.has(chave)) return c.mascaras.get(chave)
  const nx = Math.ceil((c.x1 - c.x0) / G), nz = Math.ceil((c.z1 - c.z0) / G), m = new Uint8Array(nx * nz)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = c.x0 + (i + 0.5) * G, z = c.z0 + (j + 0.5) * G
    m[i * nz + j] = pessoaNoComodo(c, { x0: x - folga, x1: x + folga, z0: z - folga, z1: z + folga }) ? 1 : 0
  }
  c.mascaras.set(chave, m)
  return m
}

/** Trechos de [x0, x1] que sobram fora dos vãos ocupados (ex.: reforço sob o tampo sem passar pelo gaveteiro). */
export function trechosLivres(x0, x1, ocupados) {
  const out = []
  let a = x0
  for (const [o0, o1] of [...ocupados].sort((p, q) => p[0] - q[0])) {
    if (o0 > a) out.push([a, Math.min(o0, x1)])
    a = Math.max(a, o1)
  }
  if (a < x1) out.push([a, x1])
  return out.filter(([p, q]) => q - p > 1)
}

/** Até onde as peças saem da parede (z máximo): um painel ripado tem as ripas sobre a base, além do P dele. */
export const espessuraDe = (els) => Math.max(0, ...els.flatMap((el) => pecasNoAmbiente(el).map((q) => q.z1)))

/** Corta um revestimento de parede em pedaços em volta dos vãos [s0, s1, y0, y1] (janela, porta): nunca cobre a abertura. */
export function recortarRevestimento(rv, vaos) {
  const dentro = vaos.filter(([a, b, y0, y1]) => a < rv.x + rv.L - 1 && b > rv.x + 1 && y0 < rv.y + rv.A - 1 && y1 > rv.y + 1)
  if (!dentro.length) return [rv]
  const cortes = [...new Set([rv.x, rv.x + rv.L, ...dentro.flatMap(([a, b]) => [a, b])])].filter((x) => x >= rv.x && x <= rv.x + rv.L).sort((a, b) => a - b)
  const out = []
  for (let k = 0; k + 1 < cortes.length; k++) {
    const [a, b] = [cortes[k], cortes[k + 1]]
    const tampa = dentro.filter(([s0, s1]) => s0 < b - 1 && s1 > a + 1).map(([, , y0, y1]) => [y0, y1])
    for (const [y0, y1] of trechosLivres(rv.y, rv.y + rv.A, tampa)) if (b - a > 1) out.push({ ...rv, id: `${rv.id}${out.length || ''}`, x: a, y: y0, L: b - a, A: y1 - y0 })
  }
  return out
}

/** Tijolinho atrás do móvel: o que começa na altura dele e passa por trás anda para a frente até a face do revestimento. */
export function afastarDoRevestimento(els, rv) {
  const face = rv.z + rv.P
  for (const el of els) {
    if (el === rv || el.y < rv.y - 1) continue
    const atras = pecasNoAmbiente(el).filter((q) => q.x0 < rv.x + rv.L - 1 && q.x1 > rv.x + 1 && q.y0 < rv.y + rv.A - 1 && q.y1 > rv.y + 1)
    const z0 = Math.min(...atras.map((q) => q.z0))
    if (atras.length && z0 < face - 0.5) el.z += face - z0
  }
}
