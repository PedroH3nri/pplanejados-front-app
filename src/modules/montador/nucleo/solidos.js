// Formas que não são caixas (cantos curvos, puxadores, moldura shaker, miolo) como sólidos
// de faces (polígonos de pontos [x, y, z]). Mesmas formas do protótipo aprovado; o back usa só
// a caixa que envolve cada peça, e a prévia 3D desenha as faces.

import { modeloMoldura } from './catalogo.js'

/** Extruda o contorno (x, y) de z0 a z1 em faces. */
export function extZ(pol, z0, z1) {
  const f = [pol.map((q) => [q[0], q[1], z0]), pol.map((q) => [q[0], q[1], z1])]
  pol.forEach((q, k) => {
    const w = pol[(k + 1) % pol.length]
    f.push([[q[0], q[1], z0], [w[0], w[1], z0], [w[0], w[1], z1], [q[0], q[1], z1]])
  })
  return f
}

/** Retângulo com cantos arredondados (só os cantos citados em so, ou todos). */
export function retArred(u0, u1, v0, v1, rr, seg, so) {
  const o = []
  for (const [cu, cv, a0, nome] of [[u1 - rr, v1 - rr, 0, 'tr'], [u0 + rr, v1 - rr, 90, 'tl'], [u0 + rr, v0 + rr, 180, 'bl'], [u1 - rr, v0 + rr, 270, 'br']]) {
    if (so && !so.includes(nome)) {
      o.push([nome[1] === 'r' ? u1 : u0, nome[0] === 't' ? v1 : v0])
      continue
    }
    for (let k = 0; k <= seg; k++) {
      const a = ((a0 + (90 * k) / seg) * Math.PI) / 180
      o.push([cu + rr * Math.cos(a), cv + rr * Math.sin(a)])
    }
  }
  return o
}

/** Canto curvo em MDF flexível: 8 gomos entre os raios interno e externo, de 0 a P. */
export function cantoCurvo(cx, cy, a0, r, e, P) {
  const ri = Math.max(0, r - e), q = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]
  return Array.from({ length: 8 }, (_, k) => {
    const a = ((a0 + (90 * k) / 8) * Math.PI) / 180, a1 = ((a0 + (90 * (k + 1)) / 8) * Math.PI) / 180
    return extZ([q(r, a), q(r, a1), q(ri, a1), q(ri, a)], 0, P)
  })
}

/** Contorno 2D do puxador em (ao longo da borda, a partir da borda), com recuo interno. */
export function contornoPux(m, sc, r0, len, ins) {
  const H = m.H - 2 * ins, C = len - 2 * ins, rc = r0 + m.H / 2
  if (m.contorno === 'redondo') return Array.from({ length: 24 }, (_, k) => [sc + (H / 2) * Math.cos((k * Math.PI) / 12), rc + (H / 2) * Math.sin((k * Math.PI) / 12)])
  if (m.contorno === 'meia-lua') return Array.from({ length: 17 }, (_, k) => [sc + (C / 2) * Math.cos((Math.PI * k) / 16), r0 + Math.max(0.5, m.H - ins) * Math.sin((Math.PI * k) / 16)])
  const rr = m.contorno === 'oblongo' ? H / 2 - 0.01 : Math.min(4, H / 3)
  return retArred(sc - C / 2, sc + C / 2, rc - H / 2, rc + H / 2, rr, 3)
}

/** Peças do puxador na face (u largura, v altura, t para fora); borda é o lado que abre. */
export function puxadorPecas(m, w, h, borda, sc, centro) {
  const lateral = borda === 'dir' || borda === 'esq'
  const comp = lateral ? h : w, inward = lateral ? w : h
  const uv = (s, r) => (borda === 'dir' ? [w - r, s] : borda === 'esq' ? [r, s] : borda === 'cima' ? [s, h - r] : [s, r])
  const ext = (pol, t0, t1) => {
    const p = (q, t) => [...uv(q[0], q[1]), t]
    const f = [pol.map((q) => p(q, t0)), pol.map((q) => p(q, t1))]
    pol.forEach((q, k) => {
      const n = pol[(k + 1) % pol.length]
      f.push([p(q, t0), p(n, t0), p(n, t1), p(q, t1)])
    })
    return f
  }
  const len = m.inteiro ? comp : m.contorno === 'redondo' ? m.H : m.C, s0 = m.inteiro ? comp / 2 : sc
  const r0 = centro ? inward / 2 - m.H / 2 : m.recuo
  if (m.forma === 'sobreposto' && m.furos > 0) {
    const rc = r0 + m.H / 2, pino = (s1) => contornoPux({ contorno: 'redondo', H: 10 }, s1, rc - 5, 10, 0)
    return [{ g: 'puxador', solidos: [ext(pino(s0 - m.furos / 2), 0, m.Pj - 10), ext(pino(s0 + m.furos / 2), 0, m.Pj - 10), ext(contornoPux({ ...m, contorno: 'oblongo' }, s0, r0, m.C, 0), m.Pj - 10, m.Pj)] }]
  }
  if (m.forma === 'sobreposto') return [{ g: 'puxador', solidos: [ext(contornoPux(m, s0, r0, len, -2), 0, 4), ext(contornoPux(m, s0, r0, len, 0), 4, m.Pj)] }]
  if (m.forma === 'perfil') {
    const L0 = s0 - len / 2, L1 = s0 + len / 2, r = (a, b) => [[L0, a], [L1, a], [L1, b], [L0, b]]
    return [{ g: 'puxador', solidos: [ext(r(r0, r0 + m.H), 0, 3), ext(r(r0 + m.H - 5, r0 + m.H), 3, m.Pj)] }]
  }
  if (m.forma === 'embutido') return [{ g: 'puxador', solidos: [ext(contornoPux(m, s0, r0, len, 0), 0, 1.5)] }, { g: 'recorte', solidos: [ext(contornoPux(m, s0, r0, len, 5), 1.5, 1.8)] }]
  if (m.forma === 'recorte') {
    const sol = [ext(contornoPux(m, s0, r0, len, 0), 0, 0.6)]
    if (m.inteiro && m.contorno === 'retangulo' && r0 > 0) {
      const L0 = s0 - len / 2, L1 = s0 + len / 2, pa = Math.min(m.H * 0.45, m.prof)
      sol.push(ext([[L0, r0], [L1, r0], [L1, r0 + pa], [L0, r0 + pa]], 0.6, 0.9))
    }
    return [{ g: 'recorte', solidos: sol }]
  }
  return []
}

/** Centro do puxador na porta: aéreo embaixo, balcão em cima, torre a 1 m do chão. */
export function alturaPuxador(y, A, py0, hD, comp) {
  const m = comp / 2 + 60
  if (hD < 2 * m) return hD / 2
  const v = y >= 1200 ? m : y + A <= 1100 ? hD - m : 1000 - y - py0
  return Math.min(hD - m, Math.max(m, v))
}

/** Porta baixa demais para o puxador em pé (comprimento + 60 mm de cada lado): ele vai deitado no alto, como na gaveta. */
export const puxadorDeitado = (hD, comp) => hD < comp + 120

const ret = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]

/** Sólido de uma parte do relevo: só a face de cima e as paredes das arestas citadas (as internas somem).
 * Pontos repetidos saem antes (no arco o lado de cima vira triângulo), senão a aresta sobra no contorno do 3D. */
function parte(ext, pol, t0, t1, arestas) {
  const limpo = [], idx = []
  pol.forEach((q, k) => {
    const ant = limpo[limpo.length - 1]
    if (!ant || Math.hypot(q[0] - ant[0], q[1] - ant[1]) > 0.01) {
      limpo.push(q)
      idx.push(k)
    } else idx[idx.length - 1] = k
  })
  if (limpo.length > 2 && Math.hypot(limpo[0][0] - limpo.at(-1)[0], limpo[0][1] - limpo.at(-1)[1]) <= 0.01) {
    limpo.pop()
    idx.pop()
  }
  if (limpo.length < 3) return []
  const manter = new Set(idx.map((k, i) => (arestas.includes(k) ? i : -1)).filter((i) => i >= 0))
  return ext(limpo, t0, t1).filter((_, i) => i === 1 || manter.has(i - 2))
}

/**
 * Faixa em volta (quadro) entre o retângulo de fora e o de dentro, recuado w; os cantos de dentro podem ser
 * arredondados (raio) ou em arco no topo. Feita de peças convexas (a cena triangula cada face em leque).
 */
export function anel(ext, [x0, x1, y0, y1], w, t0, t1, cantos = 'retos', raio = 0) {
  const xi0 = x0 + w, xi1 = x1 - w, yi0 = y0 + w, yi1 = y1 - w
  if (xi1 - xi0 < 1 || yi1 - yi0 < 1) return [parte(ext, ret(x0, x1, y0, y1), t0, t1, [0, 1, 2, 3])]
  const meia = (xi1 - xi0) / 2
  const rTopo = cantos === 'arco' ? Math.min(meia, yi1 - yi0) : cantos === 'redondos' ? Math.min(raio, meia, (yi1 - yi0) / 2) : 0
  const rBase = cantos === 'redondos' ? rTopo : 0
  const r = { bl: rBase, br: rBase, tr: rTopo, tl: rTopo }
  const pecas = [
    parte(ext, [[x0, y0], [x1, y0], [xi1 - r.br, yi0], [xi0 + r.bl, yi0]], t0, t1, [0, 2]),
    parte(ext, [[x1, y0], [x1, y1], [xi1, yi1 - r.tr], [xi1, yi0 + r.br]], t0, t1, [0, 2]),
    parte(ext, [[x1, y1], [x0, y1], [xi0 + r.tl, yi1], [xi1 - r.tr, yi1]], t0, t1, [0, 2]),
    parte(ext, [[x0, y1], [x0, y0], [xi0, yi0 + r.bl], [xi0, yi1 - r.tl]], t0, t1, [0, 2]),
  ]
  // Cantos arredondados: leque de triângulos do canto de fora até o arco de dentro.
  for (const [nome, ox, oy, cx, cy, a0] of [['br', x1, y0, xi1 - r.br, yi0 + r.br, 270], ['tr', x1, y1, xi1 - r.tr, yi1 - r.tr, 0], ['tl', x0, y1, xi0 + r.tl, yi1 - r.tl, 90], ['bl', x0, y0, xi0 + r.bl, yi0 + r.bl, 180]]) {
    const rr = r[nome]
    if (rr < 1) continue
    const n = Math.max(4, Math.round(rr / 8))
    const ponto = (k) => {
      const a = ((a0 + (90 * k) / n) * Math.PI) / 180
      return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]
    }
    // Ordem anti-horária, como os trapézios: a face de cima fica para fora e o contorno não marca a emenda.
    for (let k = 0; k < n; k++) pecas.push(parte(ext, [[ox, oy], ponto(k + 1), ponto(k)], t0, t1, [1]))
  }
  return pecas.filter((p) => p.length)
}

/** Canais fresados (ripado ou frisos): faixas altas entre canais rebaixados, com margem lisa opcional. */
function canais(ext, [x0, x1, y0, y1], e, pr, m) {
  const mg = Math.min(m.margem || 0, (x1 - x0) / 2 - 20, (y1 - y0) / 2 - 20)
  const out = mg > 0 ? anel(ext, [x0, x1, y0, y1], mg, e - pr, e) : []
  const [a0, a1, b0, b1] = mg > 0 ? [x0 + mg, x1 - mg, y0 + mg, y1 - mg] : [x0, x1, y0, y1]
  const vertical = m.sentido !== 'horizontal'
  const [c0, c1] = vertical ? [a0, a1] : [b0, b1]
  const canal = Math.max(2, m.canal || 8)
  const n = Math.max(1, Math.round((c1 - c0) / Math.max(canal + 4, m.passo || 30)) - 1)
  const sp = (c1 - c0) / (n + 1)
  const cortes = [c0, ...Array.from({ length: n }, (_, k) => [c0 + sp * (k + 1) - canal / 2, c0 + sp * (k + 1) + canal / 2]).flat(), c1]
  for (let k = 0; k < cortes.length; k += 2) {
    const [u0, u1] = [cortes[k], cortes[k + 1]]
    if (u1 - u0 < 1) continue
    out.push(parte(ext, vertical ? ret(u0, u1, b0, b1) : ret(a0, a1, u0, u1), e - pr, e, [0, 1, 2, 3]))
  }
  return out
}

/** Frente com moldura fresada na própria chapa, no desenho do modelo do cadastro (quadro, quadro duplo, canais). */
export function molduraSolidos(x0, x1, y0, y1, e, s, ext) {
  const m = modeloMoldura(s)
  const pr = Math.max(1, Math.min(m.prof || 4, e - 6))
  const fora = [x0, x1, y0, y1]
  const base = ext(ret(x0, x1, y0, y1), 0, e - pr)
  if (m.desenho === 'canais') return [base, ...canais(ext, fora, e, pr, m)]
  const W = Math.min(m.larg || 65, (x1 - x0) / 2 - 20, (y1 - y0) / 2 - 20)
  if (W <= 0) return [ext(ret(x0, x1, y0, y1), 0, e)]
  const perfil = m.perfil || 'reto', passo = perfil === 'chanfrado' ? pr : pr * 0.6
  const quadro = perfil === 'reto'
    ? anel(ext, fora, W, e - pr, e, m.cantos, m.raio)
    : [...anel(ext, fora, W, e - pr / 2, e, m.cantos, m.raio), ...anel(ext, fora, W + passo, e - pr, e - pr / 2, m.cantos, m.raio)]
  if (m.desenho !== 'duplo') return [base, ...quadro]
  const d = W + (m.vao || 20), f = m.filete || 10
  const dentro = [x0 + d, x1 - d, y0 + d, y1 - d]
  const filete = dentro[1] - dentro[0] > 2 * f + 20 && dentro[3] - dentro[2] > 2 * f + 20 ? anel(ext, dentro, f, e - pr, e, m.cantos, Math.max(0, (m.raio || 0) - d + W)) : []
  return [base, ...quadro, ...filete]
}

/** Moldura de 4 réguas e miolo (palhinha, vidro, perfurada) num rebaixo por trás. */
export function quadroMiolo(x0, x1, y0, y1, e, s, ext) {
  const W = Math.min(modeloMoldura(s).larg || 65, (x1 - x0) / 2 - 20, (y1 - y0) / 2 - 20)
  const q = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]
  const th = { palhinha: 2, vidro: 4, perfurado: 6 }[s.molMiolo] || 3, z0 = Math.max(2, e - 10 - th)
  return {
    miolo: [ext(q(x0 + W - 8, x1 - W + 8, y0 + W - 8, y1 - W + 8), z0, z0 + th)],
    reguas: [q(x0, x0 + W, y0, y1), q(x1 - W, x1, y0, y1), q(x0 + W, x1 - W, y0, y0 + W), q(x0 + W, x1 - W, y1 - W, y1)].map((pol, k) => ({ solidos: [ext(pol, 0, e)], regua: k < 2 ? 'montante' : 'travessa' })),
  }
}

/** Caixa que envolve todos os pontos dos sólidos. */
export function envolvente(solidos) {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
  for (const sol of solidos) for (const f of sol) for (const q of f) {
    b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0])
    b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1])
    b[4] = Math.min(b[4], q[2]); b[5] = Math.max(b[5], q[2])
  }
  return b
}

/** Aplica uma função a cada ponto dos sólidos. */
export const mapearSolidos = (solidos, fn) => solidos.map((sol) => sol.map((f) => f.map(fn)))
