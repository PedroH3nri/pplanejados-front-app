// Geometria do montador para a prévia no navegador: elemento -> peças (caixas em mm).
// A fonte oficial é o back (app/modules/montador/services/geometria.py); os dois lados passam
// pelos mesmos casos de teste (casos/geometria.json). Código puro, sem Vue nem three.js.

/** Cria o acumulador de peças que numera cada grupo na ordem (lateral-1, lateral-2...). */
function acumulador() {
  const lista = []
  const contagem = {}
  const add = (g, x0, x1, y0, y1, z0, z1, meta) => {
    contagem[g] = (contagem[g] || 0) + 1
    lista.push({ id: `${g}-${contagem[g]}`, g, x0, x1, y0, y1, z0, z1, ...meta })
  }
  return { lista, add }
}

/** Devolve as peças do elemento sem giro. */
export function pecasDoElemento(el) {
  if (el.tipo === 'painel') return pecasPainel(el)
  if (el.tipo === 'caixa' || el.tipo === 'nicho') return pecasCaixa(el)
  if (el.tipo === 'metalon') return el.suspenso ? pecasMetalonSuspenso(el) : pecasMetalon(el)
  if (el.tipo === 'porta') return pecasPorta(el)
  if (el.tipo === 'gaveteiro') return pecasGaveteiro(el)
  if (el.tipo === 'gavetas') return pecasGavetas(el)
  throw new Error(`tipo de elemento sem geometria: ${el.tipo}`)
}

/** Devolve as peças já giradas em torno do eixo vertical (0, 90, 180 ou 270). */
export function pecasGiradas(el) {
  const pecas = pecasDoElemento(el)
  const rot = el.rot || 0
  if (!rot) return pecas
  const [largura, prof] = dimsBase(el)
  return pecas.map((p) => girar(p, rot, largura, prof))
}

/** Devolve as peças giradas e deslocadas para a posição do elemento no ambiente. */
export function pecasNoAmbiente(el) {
  const { x = 0, y = 0, z = 0 } = el
  return pecasGiradas(el).map((p) => deslocar(p, x, y, z))
}

/** Largura e profundidade da pegada do elemento antes do giro. */
function dimsBase(el) {
  if (el.tipo === 'painel' && el.orient === 'lateral') return [el.e, el.P]
  if (el.tipo === 'painel' && el.orient === 'vertical') return [el.L, el.e]
  if (el.tipo === 'porta') return [el.L, el.e ?? 18]
  if (el.tipo === 'gavetas') return [el.L, el.P + 18]
  return [el.L, el.P]
}

/** Gira um vetor (dx, dz) como o elemento (abertura de porta e gaveta). */
function girarVetor(dx, dz, rot) {
  if (rot === 90) return [dz, -dx]
  if (rot === 180) return [-dx, -dz]
  return [-dz, dx]
}

/** Gira os dados de abertura da peça junto com o elemento. */
function girarAbre(abre, rot, largura, prof) {
  if (!abre) return abre
  if (abre.tipo === 'desliza') {
    const [dx, dz] = girarVetor(abre.d[0], abre.d[2], rot)
    return { ...abre, d: [dx, abre.d[1], dz] }
  }
  const [px, pz] = girarPonto(abre.p[0], abre.p[2], rot, largura, prof)
  const [ax, az] = girarVetor(abre.eixo[0], abre.eixo[2], rot)
  return { ...abre, p: [px, abre.p[1], pz], eixo: [ax, abre.eixo[1], az] }
}

/** Soma o deslocamento nos dados de abertura. */
function moverAbre(abre, dx, dy, dz) {
  if (!abre || abre.tipo === 'desliza') return abre
  return { ...abre, p: [abre.p[0] + dx, abre.p[1] + dy, abre.p[2] + dz] }
}

/** Leva o ponto (x, z) para a posição girada na pegada largura x profundidade. */
function girarPonto(x, z, rot, largura, prof) {
  if (rot === 90) return [z, largura - x]
  if (rot === 180) return [largura - x, prof - z]
  return [prof - z, x]
}

/** Gira uma peça mantendo o canto mínimo da pegada em zero. */
function girar(p, rot, largura, prof) {
  const a = girarPonto(p.x0, p.z0, rot, largura, prof)
  const b = girarPonto(p.x1, p.z1, rot, largura, prof)
  const o = { ...p, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }
  if (p.abre) o.abre = girarAbre(p.abre, rot, largura, prof)
  return o
}

/** Chapa lateral, deitada ou de frente; a de frente pode ser ripada. */
function pecasPainel(el) {
  const { lista, add } = acumulador()
  if (el.orient === 'lateral') add('painel', 0, el.e, 0, el.A, 0, el.P)
  else if (el.orient === 'horizontal') add('painel', 0, el.L, 0, el.e, 0, el.P)
  else if (el.ripado) {
    const rl = el.ripaL ?? 40, rv = el.ripaV ?? 20, rp = el.ripaP ?? 25
    const n = Math.max(1, Math.floor((el.L + rv) / (rl + rv)))
    const sobra = (el.L - (n * rl + (n - 1) * rv)) / 2
    add('painel', 0, el.L, 0, el.A, 0, 15)
    for (let i = 0; i < n; i++) {
      const x = sobra + i * (rl + rv)
      add('ripa', x, x + rl, 0, el.A, 15, 15 + rp)
    }
  } else add('painel', 0, el.L, 0, el.A, 0, el.e)
  return lista
}

/** Corpo da caixa e, na caixa com portas, as portas de giro ou de correr. */
function pecasCaixa(el) {
  const ac = acumulador()
  corpoCaixa(ac.add, el, el.D || 0, el.N || 0)
  const n = el.tipo === 'caixa' ? el.n || 0 : 0
  if (n > 0 && el.abertura === 'correr') portasCorrer(ac.add, el)
  else if (n > 0) portasGiro(ac.add, el.L, el.A, el.P, el.e, el.R || 0, configs(el.cfgPortas, n))
  return ac.lista
}

/** Laterais, base, tampo, divisórias, prateleiras (recuo 20), rodapé (recuo 50) e fundo. */
function corpoCaixa(add, el, D, N) {
  const { L, A, P, e } = el
  const R = el.R || 0
  const vaos = D + 1
  const lv = (L - 2 * e - D * e) / vaos
  add('lateral', 0, e, 0, A, 0, P)
  add('lateral', L - e, L, 0, A, 0, P)
  add('basetampo', e, L - e, R, R + e, 0, P)
  add('basetampo', e, L - e, A - e, A, 0, P)
  for (let i = 0; i < D; i++) {
    const x = e + (i + 1) * lv + i * e
    add('divisoria', x, x + e, R + e, A - e, 0, P)
  }
  const gap = (A - R - 2 * e - N * e) / (N + 1)
  for (let v = 0; v < vaos; v++) {
    const x = e + v * (lv + e)
    for (let k = 0; k < N; k++) {
      const y = R + e + (k + 1) * gap + k * e
      add('prateleira', x + 1, x + lv - 1, y, y + e, 0, P - 20)
    }
  }
  if (R > 0) add('rodape', e, L - e, 0, R, P - 50 - e, P - 50)
  if (el.fundo ?? true) add('fundo', 2, L - 2, R + 2, A - 2, -3, 0)
}

/** Configuração de cada porta; o lado padrão abre para fora a partir do meio. */
export function configs(cfgs = [], n) {
  return Array.from({ length: n }, (_, i) => {
    const c = cfgs[i] || {}
    return { lado: c.lado || (i < n / 2 ? 'esquerda' : 'direita'), dob: c.dob ?? 0, tipoDob: c.tipoDob || 'reta', angulo: c.angulo || 110, amort: c.amort ?? true, folha: c.folha || 'chapa', pistao: c.pistao ?? true }
  })
}

/** Dobradiças recomendadas pela altura da porta (ou largura, no basculante). */
export const dobRecomendadas = (alt) => (alt <= 900 ? 2 : alt <= 1600 ? 3 : alt <= 2200 ? 4 : 5)

/** Como a porta gira ao abrir: eixo e pivô na borda da dobradiça, 90° para fora. */
function giroPorta(lado, x, wd, py1, frenteZ) {
  if (lado === 'cima') return { tipo: 'giro', eixo: [1, 0, 0], p: [0, py1, frenteZ], ang: -90 }
  if (lado === 'esquerda') return { tipo: 'giro', eixo: [0, 1, 0], p: [x, 0, frenteZ], ang: -90 }
  return { tipo: 'giro', eixo: [0, 1, 0], p: [x + wd, 0, frenteZ], ang: 90 }
}

/** Portas sobrepostas (folga 2 mm, 3 mm entre elas), folha de vidro em perfil e dobradiças. */
function portasGiro(add, L, A, P, e, R, cfgs) {
  const n = cfgs.length
  const wd = (L - 4 - 3 * (n - 1)) / n, py0 = R + 2, py1 = A - 2
  cfgs.forEach((c, i) => {
    const x = 2 + i * (wd + 3)
    const meta = { porta: i + 1, semDob: c.dob === 0, abre: giroPorta(c.lado, x, wd, py1, P + e) }
    if (c.folha === 'vidro' || c.folha === 'espelho') {
      const f = 22
      add('porta', x + f, x + wd - f, py0 + f, py1 - f, P + e / 2 - 2, P + e / 2 + 2, { ...meta, folha: c.folha })
      add('perfil-porta', x, x + wd, py0, py1, P, P + e, meta)
    } else add('porta', x, x + wd, py0, py1, P, P + e, meta)
    for (let k = 0; k < c.dob; k++) add('dobradica', ...dobradica(c, k, x, wd, py0, py1, P, e), { porta: i + 1 })
  })
}

/** Caixa da dobradiça de caneco 35 mm fechada, nas coordenadas da dobradiça. */
function caixaDobradica(ov) {
  const xs = [0, 9, 4, 13, 5, ov + 2, -ov + 30, -ov + 14, -ov + 16, -ov + 29, -ov + 5, -ov + 40]
  return [Math.min(...xs), Math.max(...xs), -26, 26, -60, 0]
}

/** Caixa da k-ésima dobradiça, distribuída a 100 mm das pontas (80 no basculante). */
function dobradica(c, k, x, wd, py0, py1, P, e) {
  const [hx0, hx1, hy0, hy1, hz0, hz1] = caixaDobradica(e - 2)
  const { dob } = c, alt = py1 - py0
  if (c.lado === 'cima') {
    const xx = dob === 1 ? x + wd / 2 : x + 80 + ((wd - 160) * k) / (dob - 1), by = py1 - (e - 2)
    return [xx + hy0, xx + hy1, by - hx1, by - hx0, P + hz0, P + hz1]
  }
  const yy = dob === 1 ? py0 + alt / 2 : py0 + 100 + ((alt - 200) * k) / (dob - 1)
  if (c.lado === 'esquerda') {
    const bx = x + e - 2
    return [bx + hx0, bx + hx1, yy + hy0, yy + hy1, P + hz0, P + hz1]
  }
  const bx = x + wd - (e - 2)
  return [bx - hx1, bx - hx0, yy + hy0, yy + hy1, P + hz0, P + hz1]
}

/** Trilhos de alumínio em cima e embaixo e folhas alternando trilho de trás e da frente. */
function portasCorrer(add, el) {
  const { L, A, P, e, n } = el, R = el.R || 0, ov = 40
  const wd = (L - 4 + (n - 1) * ov) / n, py0 = R + 14, py1 = A - 24, prof = 2 * e + 14
  add('trilho-correr', 0, L, A - 22, A, P, P + prof)
  add('trilho-correr', 0, L, R, R + 12, P, P + prof)
  for (let i = 0; i < n; i++) {
    const z0 = P + 3 + (i % 2 === 1 ? e + 5 : 0), x = 2 + i * (wd - ov)
    const dx = (i < n - 1 ? 1 : -1) * (wd - ov)
    add('porta', x, x + wd, py0, py1, z0, z0 + e, { porta: i + 1, correr: i % 2 === 1 ? 'frente' : 'tras', abre: { tipo: 'desliza', d: [dx, 0, 0] } })
  }
}

/** Move a peça (e o pivô da abertura). */
function deslocar(p, dx, dy, dz) {
  const o = { ...p, x0: p.x0 + dx, x1: p.x1 + dx, y0: p.y0 + dy, y1: p.y1 + dy, z0: p.z0 + dz, z1: p.z1 + dz }
  if (p.abre) o.abre = moverAbre(p.abre, dx, dy, dz)
  return o
}

/** Porta avulsa: a mesma porta sobreposta de uma caixa, sem a caixa. */
function pecasPorta(el) {
  const ac = acumulador()
  portasGiro(ac.add, el.L + 4, el.A + 4, 0, el.e ?? 18, 0, configs(el.cfgPortas, 1))
  return ac.lista.map((p) => deslocar(p, -2, -2, 0))
}

/** Caixa sem divisórias nem prateleiras e as gavetas no padrão de mercado. */
function pecasGaveteiro(el) {
  const ac = acumulador()
  corpoCaixa(ac.add, el, 0, 0)
  gavetas(ac.add, el.L, el.A, el.P, el.e, el.R || 0, el.G, el.trilho)
  return ac.lista
}

/** Medidas de cada gaveta: frente, trilho (250 a 550 que caiba) e folga do trilho. */
export function medidasGavetas(A, P, R, G, trilho) {
  const hf = (A - R - 4 - 3 * (G - 1)) / G
  const tl = [250, 300, 350, 400, 450, 500, 550].filter((t) => t <= P - 10).pop() || 0
  const folga = trilho === 'oculto' ? 21 : 12.5
  return Array.from({ length: G }, (_, k) => ({ k: k + 1, y0: R + 2 + k * (hf + 3), hf, trilhoY: R + 2 + k * (hf + 3) + 37, tl, folga }))
}

/** Frentes com 3 mm entre si, caixa da gaveta em 15 mm e trilho a 37 mm da base da frente. */
function gavetas(add, L, A, P, e, R, G, trilho) {
  for (const gv of medidasGavetas(A, P, R, G, trilho)) {
    const sai = { gaveta: gv.k, abre: { tipo: 'desliza', d: [0, 0, Math.max(0, gv.tl - 30)] } }
    add('frente', 2, L - 2, gv.y0, gv.y0 + gv.hf, P, P + e, sai)
    if (gv.tl <= 0) continue
    const xb0 = e + gv.folga, xb1 = L - e - gv.folga, yb = gv.y0 + 12, z0 = P - 2 - gv.tl, t = 15
    const y1 = yb + Math.max(60, gv.hf - 40), zf = P - 2
    add('gav-lateral', xb0, xb0 + t, yb, y1, z0, zf, sai)
    add('gav-lateral', xb1 - t, xb1, yb, y1, z0, zf, sai)
    add('gav-traseira', xb0 + t, xb1 - t, yb, y1, z0, z0 + t, sai)
    add('gav-traseira', xb0 + t, xb1 - t, yb, y1, zf - t, zf, sai)
    add('gav-fundo', xb0 + t, xb1 - t, yb, yb + 6, z0 + t, zf - t, sai)
    if (trilho === 'oculto') for (const x of [xb0 + 4, xb1 - 30]) add('trilho', x, x + 26, yb - 10, yb, z0, zf, { gaveta: gv.k })
    else for (const [a0, a1] of [[e, e + gv.folga], [L - e - gv.folga, L - e]]) add('trilho', a0, a1, gv.trilhoY - 22.5, gv.trilhoY + 22.5, z0, zf, { gaveta: gv.k })
  }
}

/** Gavetas num vão de chapas: as do gaveteiro sem a caixa, com a frente sobreposta ao vão. */
function pecasGavetas(el) {
  const ac = acumulador()
  gavetas(ac.add, el.L + 36, el.fy1 - el.fy0 + 4, el.P, 18, 0, el.G, el.trilho)
  return ac.lista.map((p) => deslocar(p, -18, el.fy0 - 2, 0)).map((p) => (p.g === 'frente' ? { ...p, x0: el.fx0, x1: el.fx1 } : p))
}

/** Alturas das travessas (do chão) e espessura da prateleira da estrutura de piso. */
export function niveisMetalon(el) {
  const e = el.matPrat === 'vidro' ? 8 : el.e
  const base = 100, topo = el.A - e - el.tubo, N = el.N || 0
  const ys = [base]
  for (let k = 1; k <= N; k++) ys.push(base + (topo - base) * k / (N + 1))
  ys.push(topo)
  return { ys, e }
}

/** Estrutura de metalon de piso com prateleiras, fundo opcional e portas de quadro. */
function pecasMetalon(el) {
  const { L, A, P } = el, t = el.tubo
  const { ys, e } = niveisMetalon(el)
  const { lista, add } = acumulador()
  for (const [x0, z0] of [[0, 0], [L - t, 0], [0, P - t], [L - t, P - t]]) add('montante', x0, x0 + t, 0, A, z0, z0 + t)
  for (const y of ys) {
    add('travessa-fr', t, L - t, y, y + t, 0, t)
    add('travessa-fr', t, L - t, y, y + t, P - t, P)
    add('travessa-lat', 0, t, y, y + t, t, P - t)
    add('travessa-lat', L - t, L, y, y + t, t, P - t)
    add('prat-met', t, L - t, y + t, y + t + e, el.fundoMet ? t + 15 : t, P - t)
  }
  if (el.fundoMet) add('fundo-met', t, L - t, 0, A, t, t + 15)
  portasMetalon(el, add)
  return lista
}

/** Portas com quadro de tubo de 20 mm, folha de vidro ou chapa, e puxador vertical. */
function portasMetalon(el, add) {
  const n = el.portasMet || 0, q = 20, fg = 3, A = el.A
  if (!n) return
  const wd = (el.L - fg * (n + 1)) / n, z0 = el.P + 2, z1 = z0 + q
  for (let i = 0; i < n; i++) {
    const x0 = fg + i * (wd + fg), x1 = x0 + wd
    add('quadro-met', x0, x0 + q, 0, A, z0, z1)
    add('quadro-met', x1 - q, x1, 0, A, z0, z1)
    add('quadro-met', x0 + q, x1 - q, 0, q, z0, z1)
    add('quadro-met', x0 + q, x1 - q, A - q, A, z0, z1)
    if (el.folhaMet === 'chapa') add('miolo-met', x0 + q, x1 - q, q, A - q, z0 + 3, z0 + 18)
    else add('vidro-met', x0 + q, x1 - q, q, A - q, z0 + 8, z0 + 12)
    const esquerda = n > 1 && i < n / 2
    const hx = esquerda ? x1 - q - 30 : x0 + q + 18, hy = A > 900 ? 950 : A / 2
    add('puxador', hx, hx + 12, Math.max(q, hy - 110), Math.min(A - q, hy + 110), z1, z1 + 30)
  }
}

/** Prateleira pendurada no teto: quadros de montantes com travessas e prateleiras de madeira. */
function pecasMetalonSuspenso(el) {
  const { L, A, P } = el, t = el.tubo, te = el.e || 18
  const n = Math.max(1, el.prats || 3), vao = el.vaoPrat || 350
  const ys = Array.from({ length: n }, (_, i) => i * vao)
  const k = Math.max(2, Math.ceil(L / 900) + 1)
  const { lista, add } = acumulador()
  for (let i = 0; i < k; i++) {
    const xq = i * (L - t) / (k - 1)
    add('montante', xq, xq + t, 0, A, 0, t)
    add('montante', xq, xq + t, 0, A, P - t, P)
    for (const y of ys) add('travessa-lat', xq, xq + t, y, y + t, t, P - t)
  }
  for (const y of ys) {
    add('travessa-fr', t, L - t, y, y + t, P - t, P)
    add('prat-met', 0, L, y + t, y + t + te, t, P - t)
  }
  return lista
}
