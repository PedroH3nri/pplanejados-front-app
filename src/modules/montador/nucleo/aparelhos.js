// Eletrodomésticos e objetos da casa desenhados com detalhe (puxador com apoios, visor, botões).
// Só volume de referência: ficam fora do plano de corte e do preço. Espelha
// app/modules/montador/services/aparelhos.py do back; os dois passam pelos mesmos casos.

export const MEDIDAS_PADRAO = {
  tv: { L: 1450, A: 840, P: 50 },
  sofa: { L: 2400, A: 850, P: 950 },
  parede: { L: 1500, A: 1000, P: 15 },
  tapete: { L: 2400, A: 12, P: 1700 },
  cama: { L: 1580, A: 550, P: 1980 },
  geladeira: { L: 700, A: 1800, P: 700 },
  fogao: { L: 760, A: 900, P: 600 },
  forno: { L: 450, A: 300, P: 380 },
  micro: { L: 480, A: 290, P: 360 },
  coifa: { L: 600, A: 100, P: 480 },
  lavalouca: { L: 596, A: 815, P: 540 },
  lavadora: { L: 600, A: 850, P: 600 },
  coifailha: { L: 900, A: 1100, P: 600 },
  banqueta: { L: 420, A: 650, P: 420 },
  pendente: { L: 220, A: 1000, P: 220 },
  vinhos: { L: 564, A: 414, P: 480 },
  barra: { L: 800, A: 220, P: 110 },
  cuba: { L: 500, A: 320, P: 470 },
  cubadupla: { L: 800, A: 320, P: 500 },
}

export const NOMES_APARELHOS = {
  geladeira: 'Geladeira',
  fogao: 'Fogão de piso',
  forno: 'Forno elétrico',
  micro: 'Micro-ondas',
  coifa: 'Coifa (depurador)',
  lavalouca: 'Lava-louças',
  lavadora: 'Máquina de lavar',
  coifailha: 'Coifa de ilha',
  banqueta: 'Banqueta',
  pendente: 'Pendente',
  vinhos: 'Garrafas de vinho',
  barra: 'Barra de utensílios',
  cuba: 'Cuba da pia',
  cubadupla: 'Cuba dupla da pia',
  tv: 'TV de parede',
  sofa: 'Sofá',
  parede: 'Revestimento de parede',
  tapete: 'Tapete',
  cama: 'Cama',
}

/** Espaço atrás da cuba para a torneira de bancada (a cuba começa depois dele). */
export const ATRAS_DA_CUBA = 70

/** Cuba de inox com borda sobre o tampo, bacia(s) por baixo, válvula e torneira de bancada atrás. */
function cuba({ L, A, P, ap }, b) {
  const z0 = ATRAS_DA_CUBA, aba = 15, w = 1.2, fundo = -200
  b('ap-inox', 0, L, 0, 2, z0, z0 + aba)
  b('ap-inox', 0, L, 0, 2, P - aba, P)
  b('ap-inox', 0, aba, 0, 2, z0 + aba, P - aba)
  b('ap-inox', L - aba, L, 0, 2, z0 + aba, P - aba)
  const bacias = ap === 'cubadupla' ? [[aba + 2, L / 2 - 12], [L / 2 + 12, L - aba - 2]] : [[aba + 2, L - aba - 2]]
  if (bacias.length > 1) b('ap-inox', L / 2 - 12, L / 2 + 12, -2, 2, z0 + aba, P - aba)
  for (const [x0, x1] of bacias) {
    const zz0 = z0 + aba + 2, zz1 = P - aba - 2
    b('cuba', x0, x1, fundo, fundo + w, zz0, zz1)
    b('cuba', x0, x0 + w, fundo, 0, zz0, zz1)
    b('cuba', x1 - w, x1, fundo, 0, zz0, zz1)
    b('cuba', x0, x1, fundo, 0, zz0, zz0 + w)
    b('cuba', x0, x1, fundo, 0, zz1 - w, zz1)
    const cx = (x0 + x1) / 2, cz = (zz0 + zz1) / 2
    b('ap-escuro', cx - 22, cx + 22, fundo + w, fundo + w + 3, cz - 22, cz + 22)
    b('ap-inox', cx - 12, cx + 12, fundo + w + 3, fundo + w + 4, cz - 12, cz + 12)
  }
  const tx = ap === 'cubadupla' ? L * 0.3 : L / 2, bico = z0 + (P - z0) * 0.42
  b('ap-inox', tx - 28, tx + 28, 0, 30, 12, 64)
  b('ap-inox', tx - 14, tx + 14, 30, A - 22, 24, 52)
  b('ap-inox', tx - 12, tx + 12, A - 22, A, 24, bico)
  b('ap-inox', tx - 10, tx + 10, A - 70, A - 22, bico - 22, bico)
  b('ap-escuro', tx - 7, tx + 7, A - 72, A - 70, bico - 18, bico - 4)
  b('ap-inox', tx + 14, tx + 22, A - 120, A - 110, 30, 46)
  b('ap-inox', tx + 22, tx + 80, A - 118, A - 112, 34, 42)
}

/** Quatro pés palito a 40 mm dos cantos. */
export function caixasPes(el) {
  const d = el.diam || 30, r = 40, { L, A, P } = el
  return [[r, r], [L - r - d, r], [r, P - r - d], [L - r - d, P - r - d]].map(([x, z]) => ['ap-pe', x, x + d, 0, A, z, z + d])
}

/** Caixas [g, x0, x1, y0, y1, z0, z1] do aparelho, com os detalhes que o fazem parecer o que é. */
export function caixasAparelho(el) {
  let out = []
  const b = (g, x0, x1, y0, y1, z0, z1) => out.push([g, x0, x1, y0, y1, z0, z1])
  ;(DESENHOS[el.ap] || generico)(el, b)
  if (el.ap === 'sofa' && el.couro) out = out.map((c) => (c[0] === 'ap-tecido' ? ['ap-couro', ...c.slice(1)] : c))
  return out
}

/** Puxador em barra com dois apoios, vertical ou horizontal. */
function barra(b, vertical, a0, a1, c, z) {
  const w = 14, d = 26
  if (vertical) {
    b('ap-inox', c - w / 2, c + w / 2, a0, a1, z + d - 12, z + d)
    b('ap-inox', c - 5, c + 5, a0 + 20, a0 + 34, z, z + d)
    b('ap-inox', c - 5, c + 5, a1 - 34, a1 - 20, z, z + d)
  } else {
    b('ap-inox', a0, a1, c - w / 2, c + w / 2, z + d - 12, z + d)
    b('ap-inox', a0 + 20, a0 + 34, c - 5, c + 5, z, z + d)
    b('ap-inox', a1 - 34, a1 - 20, c - 5, c + 5, z, z + d)
  }
}

/** Botão redondo escuro com marcador de inox. */
function botao(b, x, y, z, r) {
  b('ap-escuro', x - r, x + r, y - r, y + r, z, z + 14)
  b('ap-inox', x - r * 0.35, x + r * 0.35, y + r * 0.2, y + r * 0.8, z + 14, z + 17)
}

/** Duplex inox: freezer em cima, dispenser na porta de baixo e grade no rodapé. */
function geladeira({ L, A, P }, b) {
  const yc = Math.round(A * 0.66), zf = P - 30
  b('ap-corpo', 0, L, 0, A, 0, zf)
  b('ap-escuro', 8, L - 8, 0, 70, zf, zf + 4)
  for (let k = 1; k < 4; k++) b('ap-pe', 20, L - 20, k * 16, k * 16 + 4, zf + 4, zf + 6)
  b('ap-borracha', 0, L, 70, A, zf, zf + 3)
  b('ap-porta', 2, L - 2, 74, yc - 4, zf + 3, P)
  b('ap-porta', 2, L - 2, yc + 4, A - 2, zf + 3, P)
  barra(b, true, Math.round(A * 0.3), yc - 80, 46, P)
  barra(b, true, yc + 60, Math.round(A * 0.93), 46, P)
  const dx0 = Math.round(L * 0.56), dx1 = Math.round(L * 0.86)
  b('ap-escuro', dx0, dx1, yc - 470, yc - 120, P, P + 2)
  b('ap-vidro', dx0 + 20, dx1 - 20, yc - 330, yc - 140, P + 2, P + 4)
  b('ap-inox', dx0 + 40, dx1 - 40, yc - 300, yc - 220, P + 2, P + 10)
  b('ap-visor', dx0 + 25, dx1 - 25, yc - 440, yc - 400, P + 2, P + 4)
  b('ap-inox', L - 90, L - 40, A - 60, A - 50, P, P + 2)
}

/** Fogão de piso: forno com vidro, painel de botões, mesa com trempes e pés. */
function fogao({ L, A, P }, b) {
  const zf = P - 10
  for (const [x0, x1] of [[20, 60], [L - 60, L - 20]]) b('ap-pe', x0, x1, 0, 40, 30, 70)
  for (const [x0, x1] of [[20, 60], [L - 60, L - 20]]) b('ap-pe', x0, x1, 0, 40, zf - 70, zf - 30)
  b('ap-corpo', 0, L, 40, A - 30, 0, zf)
  b('ap-escuro', 20, L - 20, 50, 100, zf, zf + 4)
  b('ap-inox', 30, L - 30, 110, A - 190, zf, zf + 3)
  b('ap-vidro', 70, L - 70, 150, A - 260, zf + 3, P)
  barra(b, false, 70, L - 70, A - 215, zf + 3)
  b('ap-escuro', 0, L, A - 140, A - 30, zf, P)
  for (let k = 0; k < 5; k++) botao(b, 70 + k * ((L - 140) / 4), A - 85, P, 18)
  b('cooktop', 0, L, A - 30, A - 18, 0, P)
  for (const [fx, fz] of [[0.27, 0.32], [0.73, 0.32], [0.27, 0.72], [0.73, 0.72]]) b('queimador', L * fx - 55, L * fx + 55, A - 18, A - 4, P * fz - 55, P * fz + 55)
  for (const fz of [0.12, 0.5, 0.88]) b('ap-escuro', 20, L - 20, A - 4, A + 8, P * fz - 6, P * fz + 6)
  for (const fx of [0.08, 0.5, 0.92]) b('ap-escuro', L * fx - 6, L * fx + 6, A - 4, A + 8, 20, P - 20)
  b('ap-inox', 0, L, A - 18, A + 90, 0, 18)
}

/** Forno de embutir: painel com visor e dois botões, porta de vidro preto com puxador. */
function forno({ L, A, P }, b) {
  const zf = P - 6, ph = Math.min(90, Math.round(A * 0.18))
  b('ap-inox', 0, L, 0, A, 0, zf)
  b('ap-escuro', 10, L - 10, A - ph, A - 8, zf, P)
  b('ap-visor', L / 2 - 50, L / 2 + 50, A - ph / 2 - 12, A - ph / 2 + 12, P, P + 2)
  botao(b, L * 0.15, A - ph / 2 - 4, P, Math.min(22, ph / 3))
  botao(b, L * 0.85, A - ph / 2 - 4, P, Math.min(22, ph / 3))
  b('ap-vidro', 10, L - 10, 10, A - ph - 6, zf, P)
  b('ap-escuro', 50, L - 50, 60, A - ph - 70, P, P + 1)
  barra(b, false, 40, L - 40, A - ph - 32, P)
}

/** Micro-ondas: porta de vidro com janela, teclado e visor ao lado. */
function micro({ L, A, P }, b) {
  const zf = P - 6, xk = Math.round(L * 0.72)
  b('ap-escuro', 0, L, 0, A, 0, zf)
  b('ap-vidro', 10, xk - 6, 10, A - 10, zf, P)
  b('ap-inox', 40, xk - 60, 40, A - 40, P, P + 1)
  b('ap-vidro', 46, xk - 66, 46, A - 46, P + 1, P + 2)
  b('ap-inox', xk - 40, xk - 22, 40, A - 40, P, P + 14)
  b('ap-borracha', xk, L - 10, 10, A - 10, zf, P)
  b('ap-visor', xk + 14, L - 24, A - 60, A - 30, P, P + 2)
  const tecla = (L - 10 - xk - 32) / 3
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      const bx = xk + 16 + c * tecla, by = A - 95 - r * 34
      b('ap-inox', bx, bx + tecla - 8, by - 22, by, P, P + 3)
    }
  }
}

/** Filtro de alumínio com frisos e as duas luzes por baixo da coifa. */
function filtroCoifa(b, L, P) {
  b('ap-escuro', 20, L - 20, -2, 0, 20, P - 20)
  for (let k = 1; k < 6; k++) {
    const x = 20 + k * ((L - 40) / 6)
    b('ap-inox', x - 3, x + 3, -4, -2, 24, P - 24)
  }
  b('ap-luz', 40, 100, -6, -2, P - 90, P - 40)
  b('ap-luz', L - 100, L - 40, -6, -2, P - 90, P - 40)
}

/** Painel de botões no meio da frente da coifa. */
function teclasCoifa(b, L, P, y0, y1) {
  b('ap-escuro', L / 2 - 80, L / 2 + 80, y0, y1, P, P + 3)
  for (let k = 0; k < 4; k++) b('ap-inox', L / 2 - 70 + k * 38, L / 2 - 46 + k * 38, y0 + 15, y1 - 15, P + 3, P + 6)
}

/** Coifa de parede; com chaminé, sobe em degraus e duto de 300 mm até o teto. */
function coifa({ L, A, P, chamine }, b) {
  if (!chamine) {
    b('ap-inox', 0, L, 0, A, 0, P)
    filtroCoifa(b, L, P)
    teclasCoifa(b, L, P, 20, A - 20)
    return
  }
  const hb = 110, hm = 150, cw = 300
  b('ap-inox', 0, L, 0, hb, 0, P)
  b('ap-inox', L * 0.12, L * 0.88, hb, hb + hm / 2, 0, P * 0.8)
  b('ap-inox', L * 0.25, L * 0.75, hb + hm / 2, hb + hm, 0, P * 0.6)
  b('ap-inox', L / 2 - cw / 2, L / 2 + cw / 2, hb + hm, A, 0, 260)
  filtroCoifa(b, L, P)
  teclasCoifa(b, L, P, 25, hb - 25)
}

/** Garrafas deitadas na colmeia, gargalo para a frente; casas vazias ficam sem garrafa. */
function vinhos(el, b) {
  const { L, A, P } = el, cols = el.cols || 5, rows = el.rows || 3, dv = el.div ?? 18
  const cw = (L - dv * (cols - 1)) / cols, rh = (A - dv * (rows - 1)) / rows
  const r = Math.min(37, cw / 2 - 4, rh / 2 - 4), vazias = new Set(el.vazias || [])
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      if (vazias.has(i * cols + j)) continue
      const cx = j * (cw + dv) + cw / 2, cy = i * (rh + dv) + r + 2
      for (const [g, f, z0, z1] of [['ap-garrafa', 1, 10, P - 120], ['ap-garrafa', 0.65, P - 120, P - 85], ['ap-garrafa', 0.38, P - 85, P - 30], ['ap-lacre', 0.42, P - 30, P]]) {
        b(g, cx - r * f, cx + r * f, cy - r * f, cy + r * f, z0, z1)
      }
    }
  }
}

/** Barra de utensílios na parede: tubo inox, ganchos, porta-rolo e cestinho. */
function barraUtensilios({ L, A, P }, b) {
  const yb = A - 20
  b('ap-inox', 0, 20, yb - 20, yb + 20, 0, P)
  b('ap-inox', L - 20, L, yb - 20, yb + 20, 0, P)
  b('ap-inox', 0, L, yb - 8, yb + 8, P - 30, P - 14)
  for (const f of [0.3, 0.38, 0.46]) b('ap-inox', L * f - 3, L * f + 3, yb - 70, yb, P - 26, P - 18)
  b('ap-inox', 60, 66, yb - 150, yb, P - 26, P - 18)
  b('ap-inox', 230, 236, yb - 150, yb, P - 26, P - 18)
  b('ap-papel', 70, 226, yb - 160, yb - 60, P - 100, P - 10)
  b('ap-inox', L - 260, L - 60, 0, 6, P - 110, P - 10)
  b('ap-inox', L - 260, L - 254, 0, 90, P - 110, P - 10)
  b('ap-inox', L - 66, L - 60, 0, 90, P - 110, P - 10)
  b('ap-inox', L - 260, L - 60, 0, 90, P - 16, P - 10)
  b('ap-inox', L - 166, L - 160, 90, yb, P - 26, P - 18)
}

/** Lava-louças: porta inox com puxador, painel de controle no alto e rodapé escuro. */
function lavalouca({ L, A, P }, b) {
  const zf = P - 25
  b('ap-corpo', 0, L, 0, A, 0, zf)
  b('ap-escuro', 10, L - 10, 0, 90, zf, P - 20)
  b('ap-porta', 2, L - 2, 94, A - 84, zf, P)
  b('ap-escuro', 2, L - 2, A - 80, A - 4, zf, P)
  b('ap-visor', L - 170, L - 70, A - 56, A - 30, P, P + 2)
  for (let k = 0; k < 4; k++) botao(b, 50 + k * 50, A - 42, P, 12)
  barra(b, false, 60, L - 60, A - 120, P)
  b('ap-inox', L / 2 - 40, L / 2 + 40, 140, 150, P, P + 1)
}

/** Máquina de lavar de abrir na frente: corpo, painel com botões, aro e visor redondo. */
function lavadora({ L, A, P }, b) {
  const cx = L / 2, cy = (A - 120) / 2 + 40, zf = P - 20
  b('ap-corpo', 0, L, 0, A, 0, zf)
  b('ap-escuro', 0, L, A - 120, A, zf, P)
  b('ap-inox', 20, 180, A - 100, A - 30, P, P + 4)
  for (let k = 0; k < 3; k++) botao(b, L - 160 + k * 50, A - 60, P, 12)
  for (const [meio, peca, fundo] of [[210, 'ap-inox', 6], [180, 'ap-escuro', 8], [150, 'ap-visor', 10]]) b(peca, cx - meio, cx + meio, cy - meio, cy + meio, zf, P + fundo)
  b('ap-escuro', 40, L - 40, 10, 40, zf, P)
}

/** Coifa de ilha: corpo inox, filtro, luzes, botões e duto até a laje. */
function coifaIlha({ L, A, P }, b) {
  const ch = 280, cx = L / 2, cz = P / 2
  b('ap-escuro', 20, L - 20, 0, 8, 20, P - 20)
  for (let k = 1; k < 6; k++) {
    const x = 20 + k * ((L - 40) / 6)
    b('ap-inox', x - 3, x + 3, -2, 0, 24, P - 24)
  }
  b('ap-luz', 50, 110, -4, 0, P / 2 - 30, P / 2 + 30)
  b('ap-luz', L - 110, L - 50, -4, 0, P / 2 - 30, P / 2 + 30)
  b('ap-inox', 0, L, 8, 70, 0, P)
  b('ap-inox', 120, L - 120, 70, 190, 80, P - 80)
  b('ap-inox', cx - ch / 2, cx + ch / 2, 190, A, cz - ch / 2, cz + ch / 2)
  b('ap-escuro', 30, 190, 20, 52, P, P + 4)
  for (let k = 0; k < 4; k++) b('ap-inox', 40 + k * 38, 64 + k * 38, 28, 44, P + 4, P + 7)
}

/** Banqueta com assento estofado, encosto, quatro pés e travessas. */
function banqueta({ L, A, P }, b) {
  const d = 28, r = 40
  b('ap-madeira', 0, L, A - 45, A - 15, 0, P)
  b('ap-tecido', 12, L - 12, A - 15, A, 12, P - 12)
  b('ap-madeira', 30, L - 30, A + 40, A + 150, P - 24, P)
  b('ap-pe', 50, 70, A, A + 40, P - 22, P - 6)
  b('ap-pe', L - 70, L - 50, A, A + 40, P - 22, P - 6)
  for (const [x, z] of [[r, r], [L - r - d, r], [r, P - r - d], [L - r - d, P - r - d]]) b('ap-pe', x, x + d, 0, A - 45, z, z + d)
  b('ap-pe', r, L - r, 280, 296, r + 6, r + 22)
  b('ap-pe', r, L - r, 280, 296, P - r - 22, P - r - 6)
}

/** TV de parede: moldura fina, tela de vidro escuro e suporte atrás. */
function tv({ L, A, P }, b) {
  b('ap-escuro', 0, L, 0, A, 12, P)
  b('ap-vidro', 10, L - 10, 14, A - 10, P, P + 1)
  b('ap-pe', L / 2 - 150, L / 2 + 150, A / 2 - 100, A / 2 + 100, 0, 12)
  b('ap-luz', L / 2 - 6, L / 2 + 6, 4, 9, P, P + 1)
}

/** Sofá reto ou em L (chaise à esquerda ou à direita), com pés, assentos, encostos e braços. */
function sofa(el, b) {
  const { L, A, P } = el, ab = 160, pe = 120, sa = 220, enc = 200
  const ch = el.chaise === 'esquerda' || el.chaise === 'direita'
  const pm = ch ? Math.min(P, el.profAss || 950) : P
  const cw = ch ? Math.min(L - 2 * ab - 400, el.chaiseL || 950) : 0
  const z0 = P - pm, feitas = []
  const c = (...caixa) => feitas.push(caixa)
  const pes = [[30, z0 + 30], [L - 60, z0 + 30], [30, P - 60], [L - 60, P - 60]].concat(ch ? [[30, 30], [cw - 60, 30]] : [])
  for (const [x, z] of pes) c('ap-pe', x, x + 30, 0, pe, z, z + 30)
  c('ap-tecido', 0, L, pe, pe + 180, z0, P)
  if (ch) c('ap-tecido', 0, cw, pe, pe + 180, 0, z0)
  c('ap-tecido', 0, ab, pe + 180, A - 120, ch ? 0 : z0, P)
  c('ap-tecido', L - ab, L, pe + 180, A - 120, z0, P)
  const xs = ch ? cw : ab, n = Math.max(ch ? 1 : 2, Math.round((L - ab - xs) / 700)), w = (L - ab - xs) / n
  if (ch) c('ap-tecido', ab + 4, cw - 4, pe + 180, pe + 180 + sa / 2, 4, P - enc)
  for (let i = 0; i < n; i++) {
    const x = xs + i * w
    c('ap-tecido', x + 4, x + w - 4, pe + 180, pe + 180 + sa / 2, z0, P - enc)
  }
  const xb = [ab].concat(ch ? [cw] : []).concat(Array.from({ length: n }, (_, i) => xs + (i + 1) * w))
  for (let i = 0; i < n + (ch ? 1 : 0); i++) c('ap-tecido', xb[i] + 6, xb[i + 1] - 6, pe + 180, A, P - enc, P - 20)
  c('ap-tecido', ab, L - ab, pe + 180, A - 60, P - 20, P)
  for (const [g, x0, x1, y0, y1, za, zb] of feitas) {
    if (el.chaise === 'direita') b(g, L - x1, L - x0, y0, y1, za, zb)
    else b(g, x0, x1, y0, y1, za, zb)
  }
}

/** Revestimento de parede em tijolinho ou cimento queimado. */
function parede(el, b) {
  b(el.rev === 'cimento' ? 'rev-cimento' : 'rev-tijolo', 0, el.L, 0, el.A, 0, el.P)
}

/** Cama box: base, colchão, travesseiros na cabeceira (z = 0) e manta nos pés. */
function cama({ L, A, P }, b) {
  const base = A * 0.55, n = L >= 1200 ? 2 : 1, w = (L - 60 - 40 * (n - 1)) / n
  b('ap-tecido', 20, L - 20, 0, base, 20, P)
  b('ap-papel', 0, L, base, A, 0, P)
  for (let i = 0; i < n; i++) b('ap-papel', 30 + i * (w + 40), 30 + i * (w + 40) + w, A, A + 110, 40, 440)
  b('ap-tapete2', 0, L, A - 200, A + 15, P * 0.45, P)
}

/** Tapete com a faixa interna em outro tom. */
function tapete({ L, A, P }, b) {
  b('ap-tapete', 0, L, 0, A, 0, P)
  b('ap-tapete2', 60, L - 60, A, A + 1, 60, P - 60)
}

/** Pendente: cúpula simples ou domo industrial em degraus com lâmpada aparente. */
function pendente({ L, A, P, domo }, b) {
  const c = L / 2, r = Math.min(L, P) / 2
  if (domo) {
    const zc = P / 2, h = 230
    b('ap-pe', c - 3, c + 3, h, A, zc - 3, zc + 3)
    for (const [f, y0, y1] of [[0.18, h - 40, h], [0.45, h - 90, h - 40], [0.75, h - 150, h - 90]]) b('ap-escuro', c - r * f, c + r * f, y0, y1, zc - r * f, zc + r * f)
    b('ap-escuro', c - r, c + r, h - 175, h - 150, zc - r, zc + r)
    b('ap-luz', c - 28, c + 28, h - 215, h - 150, zc - 28, zc + 28)
    return
  }
  const h = 200
  b('ap-pe', c - 3, c + 3, h, A, P / 2 - 3, P / 2 + 3)
  b('ap-escuro', c - r * 0.35, c + r * 0.35, h - 40, h, P / 2 - r * 0.35, P / 2 + r * 0.35)
  b('ap-escuro', c - r, c + r, 8, h - 40, P / 2 - r, P / 2 + r)
  b('ap-luz', c - r + 15, c + r - 15, 0, 8, P / 2 - r + 15, P / 2 + r - 15)
}

/** Volume inox com rodapé escuro. */
function generico({ L, A, P }, b) {
  b('ap-inox', 0, L, 0, A, 0, P)
  b('ap-escuro', 0, L, 0, 12, P - 70, P)
}

const DESENHOS = { cuba, cubadupla: cuba, geladeira, fogao, forno, micro, coifa, vinhos, barra: barraUtensilios, lavalouca, lavadora, coifailha: coifaIlha, banqueta, tv, sofa, parede, tapete, pendente, cama }
