// Eletrodomésticos e objetos da casa desenhados com detalhe (puxador com apoios, visor, botões).
// Só volume de referência: ficam fora do plano de corte e do preço. Espelha
// app/modules/montador/services/aparelhos.py do back; os dois passam pelos mesmos casos.

export const MEDIDAS_PADRAO = {
  tv: { L: 1450, A: 840, P: 50 },
  sofa: { L: 2400, A: 850, P: 950 },
  parede: { L: 1500, A: 1000, P: 15 },
  tapete: { L: 2400, A: 12, P: 1700 },
  cama: { L: 1580, A: 550, P: 1980 },
  beliche: { L: 960, A: 1650, P: 1960 },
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
  churrasqueira: { L: 900, A: 1300, P: 600 },
  frigobar: { L: 480, A: 850, P: 500 },
  adega: { L: 595, A: 820, P: 570 },
  cafeteira: { L: 250, A: 380, P: 400 },
  mesa: { L: 1600, A: 750, P: 900 },
  cadeira: { L: 450, A: 900, P: 500 },
  secadora: { L: 600, A: 850, P: 600 },
  tanque: { L: 600, A: 850, P: 550 },
  varal: { L: 1200, A: 400, P: 500 },
  tabua: { L: 1200, A: 900, P: 380 },
  vaso: { L: 380, A: 780, P: 650 },
  box: { L: 900, A: 1900, P: 900 },
  toalheiro: { L: 600, A: 80, P: 100 },
  espelho: { L: 600, A: 600, P: 25 },
  poltrona: { L: 800, A: 850, P: 800 },
  mesacentro: { L: 1000, A: 400, P: 600 },
  mesalateral: { L: 450, A: 550, P: 450 },
  cadeiraescritorio: { L: 650, A: 1100, P: 650 },
  monitor: { L: 620, A: 450, P: 200 },
  luminaria: { L: 400, A: 1600, P: 400 },
  abajur: { L: 300, A: 520, P: 300 },
  cesto: { L: 350, A: 280, P: 300 },
  volume: { L: 600, A: 400, P: 600 },
  estofado: { L: 800, A: 420, P: 800 },
  ar: { L: 900, A: 300, P: 220 },
  cortina: { L: 2000, A: 2500, P: 100 },
}

/** Faixa de tamanho válida de cada aparelho (mín. e máx. de L, A e P, em mm); fora dela a IA corrige. */
export const FAIXAS_APARELHOS = {
  tv: { L: [700, 2000], A: [400, 1150], P: [30, 120] },
  sofa: { L: [1400, 4000], A: [700, 1000], P: [800, 2200] },
  cama: { L: [800, 2000], A: [350, 700], P: [1880, 2200] },
  beliche: { L: [880, 1100], A: [1450, 1800], P: [1880, 2100] },
  geladeira: { L: [550, 950], A: [1500, 2000], P: [600, 800] },
  fogao: { L: [500, 1000], A: [850, 950], P: [550, 700] },
  lavadora: { L: [550, 700], A: [800, 1000], P: [500, 700] },
  secadora: { L: [550, 700], A: [800, 1000], P: [500, 700] },
  lavalouca: { L: [450, 620], A: [800, 870], P: [500, 600] },
  churrasqueira: { L: [600, 1500], A: [900, 2400], P: [450, 800] },
  frigobar: { L: [400, 600], A: [450, 900], P: [400, 600] },
  adega: { L: [300, 700], A: [450, 1800], P: [500, 700] },
  mesa: { L: [800, 3000], A: [720, 780], P: [700, 1200] },
  cadeira: { L: [400, 600], A: [800, 1000], P: [450, 600] },
  tanque: { L: [450, 800], A: [750, 900], P: [400, 650] },
  varal: { L: [600, 2000], A: [200, 800], P: [300, 700] },
  vaso: { L: [350, 450], A: [700, 850], P: [550, 750] },
  box: { L: [700, 1600], A: [1800, 2200], P: [700, 1200] },
  poltrona: { L: [600, 1000], A: [700, 1100], P: [650, 950] },
  mesacentro: { L: [600, 1400], A: [300, 500], P: [400, 900] },
  mesalateral: { L: [350, 600], A: [450, 650], P: [350, 600] },
  cadeiraescritorio: { L: [550, 750], A: [950, 1300], P: [550, 750] },
  monitor: { L: [450, 900], A: [350, 600], P: [150, 250] },
  ar: { L: [700, 1200], A: [250, 350], P: [180, 300] },
  cortina: { L: [600, 6000], A: [300, 3200], P: [60, 200] },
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
  beliche: 'Beliche',
  churrasqueira: 'Churrasqueira',
  frigobar: 'Frigobar',
  adega: 'Adega climatizada',
  cafeteira: 'Cafeteira',
  mesa: 'Mesa de jantar',
  cadeira: 'Cadeira',
  secadora: 'Secadora',
  tanque: 'Tanque de piso',
  varal: 'Varal de teto',
  tabua: 'Tábua de passar',
  vaso: 'Vaso sanitário',
  box: 'Box com chuveiro',
  toalheiro: 'Toalheiro',
  espelho: 'Espelho redondo',
  poltrona: 'Poltrona',
  mesacentro: 'Mesa de centro',
  mesalateral: 'Mesa lateral',
  cadeiraescritorio: 'Cadeira de escritório',
  monitor: 'Monitor',
  luminaria: 'Luminária de piso',
  abajur: 'Abajur',
  cesto: 'Cesto de tecido',
  volume: 'Volume solto (bloco)',
  estofado: 'Estofado solto',
  ar: 'Ar-condicionado',
  cortina: 'Cortina',
}

/** Categorias do menu Adicionar: cada item da casa aparece em uma só, na ordem da lista. */
export const CATEGORIAS_APARELHOS = [
  { id: 'eletro', nome: 'Eletrodomésticos e eletrônicos', itens: ['geladeira', 'fogao', 'forno', 'micro', 'coifa', 'coifailha', 'lavalouca', 'lavadora', 'secadora', 'frigobar', 'adega', 'cafeteira', 'churrasqueira', 'ar', 'tv', 'monitor'] },
  { id: 'loucas', nome: 'Cubas, louças e banho', itens: ['cuba', 'cubadupla', 'tanque', 'vaso', 'box', 'toalheiro', 'espelho'] },
  { id: 'soltos', nome: 'Móveis soltos e assentos', itens: ['banqueta', 'cadeira', 'cadeiraescritorio', 'mesa', 'mesacentro', 'mesalateral', 'sofa', 'poltrona', 'estofado', 'cama', 'beliche'] },
  { id: 'luz', nome: 'Iluminação', itens: ['pendente', 'luminaria', 'abajur'] },
  { id: 'acessorios', nome: 'Acessórios e decoração', itens: ['vinhos', 'barra', 'cesto', 'tabua', 'varal', 'tapete', 'cortina', 'parede', 'volume'] },
]

/** Espaço atrás da cuba para a torneira de bancada (a cuba começa depois dele). */
export const ATRAS_DA_CUBA = 70

/** Cuba de inox com borda sobre o tampo, bacia(s) por baixo, válvula e torneira de bancada atrás. */
function cuba({ L, A, P, ap, fundo: fundoEl }, b) {
  const z0 = ATRAS_DA_CUBA, aba = 15, w = 1.2, fundo = fundoEl || -200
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
  const b = (g, x0, x1, y0, y1, z0, z1, pol) => out.push(pol ? [g, x0, x1, y0, y1, z0, z1, pol] : [g, x0, x1, y0, y1, z0, z1])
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

/** Garrafas deitadas na colmeia ou nos vãos do X, gargalo para a frente; casas vazias ficam sem garrafa. */
function vinhos(el, b) {
  const { P } = el, { r, grade, centros } = garrafasDaAdega(el)
  for (const [x0, x1, y0, y1] of grade) b('ap-madeira', x0, x1, y0, y1, 0, P)
  for (const [cx, cy] of centros) {
    for (const [g, f, z0, z1] of [['ap-garrafa', 1, 10, P - 120], ['ap-garrafa', 0.65, P - 120, P - 85], ['ap-garrafa', 0.38, P - 85, P - 30], ['ap-lacre', 0.42, P - 30, P]]) {
      b(g, cx - r * f, cx + r * f, cy - r * f, cy + r * f, z0, z1)
    }
  }
}

/** Raio da garrafa, divisórias que a adega traz e o centro de cada garrafa, na colmeia ou no X do móvel (xis). */
export function garrafasDaAdega(el) {
  const { L, A } = el, dv = el.div ?? 18, vazias = new Set(el.vazias || [])
  if (el.xis) return { r: RAIO_GARRAFA, grade: [], centros: garrafasNoXis(L, A, RAIO_GARRAFA, dv, el.cols || 3).flatMap((g, i) => (vazias.has(i) ? [] : g)) }
  const cols = el.cols || 5, rows = el.rows || 3, cw = (L - dv * (cols - 1)) / cols, rh = (A - dv * (rows - 1)) / rows
  const r = Math.min(RAIO_GARRAFA, cw / 2 - 4, rh / 2 - 4), centros = []
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (!vazias.has(i * cols + j)) centros.push([j * (cw + dv) + cw / 2, i * (rh + dv) + r])
  // (Pedro, 18/12) nada voando: sem colmeia do móvel (colmeia: false), a adega traz as próprias divisórias
  return { r, grade: el.colmeia === false ? [] : gradeDaColmeia(L, A, cols, rows, cw, rh, dv), centros }
}

const RAIO_GARRAFA = 37

/** Garrafas apoiadas em cada vão do X (baixo, direita, cima, esquerda), até max por vão: [[[x, y], ...], ...]. */
function garrafasNoXis(L, A, r, e, max) {
  const l = Math.hypot(L, A), c = L / l, s = A / l, d = r + e / 2, m = A / L, passo = 2 * r
  // no chão do vão, lado a lado, e a segunda fileira nos encontros da primeira
  const folga = (y) => (y + d / c) / m, n = Math.max(0, Math.min(max, 1 + Math.floor((L - 2 * folga(r)) / passo))), y2 = r + r * Math.sqrt(3)
  const baixo = Array.from({ length: n }, (_, i) => [L / 2 + (i - (n - 1) / 2) * passo, r])
  if (n > 1 && n < max && folga(y2) <= L / 2) baixo.push([L / 2, y2])
  // no V de cima, a primeira no fundo e as outras subindo pelas duas chapas
  const y0 = A / 2 + d / c, cima = [[L / 2, y0], [L / 2 - passo * c, y0 + passo * s], [L / 2 + passo * c, y0 + passo * s]].filter(([, y]) => y <= A - r).slice(0, max)
  // nos lados, da parede para o meio, deitadas na chapa que sobe
  const lado = Array.from({ length: max }, (_, k) => [r + k * passo * c, m * r + d / c + k * passo * s]).filter(([x, y]) => (A - m * x - y) * c >= d - 0.01)
  return [baixo, lado.map(([x, y]) => [L - x, y]), cima, lado]
}

/** Prateleiras entre as linhas e divisórias entre as colunas da colmeia: [x0, x1, y0, y1]. */
export function gradeDaColmeia(L, A, cols, rows, cw, rh, dv) {
  const out = []
  for (let i = 1; i < rows; i++) out.push([0, L, i * (rh + dv) - dv, i * (rh + dv)])
  for (let j = 1; j < cols; j++) out.push([j * (cw + dv) - dv, j * (cw + dv), 0, A])
  return out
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
  // modelo (protótipo da sala): 'baixo' = japandi, rente ao chão sobre base de madeira, braço baixo;
  // 'palito' = mid-century, pés de madeira altos e braço fino; 'moldura' = rústico, saia e braços com tampo de madeira
  const m = el.modelo || ''
  const { L, A, P } = el, ab = m === 'palito' ? 90 : m === 'baixo' ? 120 : 160, pe = m === 'palito' ? 200 : m === 'baixo' ? 60 : 120, sa = 220, enc = m === 'palito' ? 150 : 200
  const ch = el.chaise === 'esquerda' || el.chaise === 'direita'
  const pm = ch ? Math.min(P, el.profAss || 950) : P
  const cw = ch ? Math.min(L - 2 * ab - 400, el.chaiseL || 950) : 0
  const z0 = P - pm, feitas = []
  const c = (...caixa) => feitas.push(caixa)
  const bracoTopo = m === 'baixo' ? pe + 180 + 200 : m === 'palito' ? A - 220 : A - 120
  const pes = [[30, z0 + 30], [L - 60, z0 + 30], [30, P - 60], [L - 60, P - 60]].concat(ch ? [[30, 30], [cw - 60, 30]] : [])
  if (m === 'baixo') { c('ap-madeira', 20, L - 20, 0, pe, z0 + 20, P - 20); if (ch) c('ap-madeira', 20, cw - 20, 0, pe, 20, z0 + 20) }
  else for (const [x, z] of pes) c(m === 'palito' ? 'ap-madeira' : 'ap-pe', x, x + (m === 'palito' ? 40 : 30), 0, pe, z, z + (m === 'palito' ? 40 : 30))
  if (m === 'moldura') { c('ap-madeira', 0, L, pe - 60, pe + 60, z0 - 10, P + 10); if (ch) c('ap-madeira', 0, cw, pe - 60, pe + 60, -10, z0) }
  c('ap-tecido', 0, L, pe, pe + 180, z0, P)
  if (ch) c('ap-tecido', 0, cw, pe, pe + 180, 0, z0)
  c(m === 'moldura' ? 'ap-madeira' : 'ap-tecido', 0, ab, pe + 180, bracoTopo, ch ? 0 : z0, P)
  c(m === 'moldura' ? 'ap-madeira' : 'ap-tecido', L - ab, L, pe + 180, bracoTopo, z0, P)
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

/** Revestimento de parede em cimento queimado ou tijolinho; com juntas, tijolos de 230 × 60, junta de 8 rasa (2 mm), fiadas desencontradas. */
function parede(el, b) {
  if (el.rev === 'cimento' || !el.juntas) return b(el.rev === 'cimento' ? 'rev-cimento' : 'rev-tijolo', 0, el.L, 0, el.A, 0, el.P)
  const T = 230, H = 60, J = 8, zr = Math.max(1, el.P - 2)
  b('rev-junta', 0, el.L, 0, el.A, 0, zr)
  for (let y = J / 2, k = 0; y < el.A - 1; y += H + J, k++) {
    for (let x = k % 2 ? -(T + J) / 2 : 0; x < el.L; x += T + J) {
      const x0 = Math.max(0, x + J / 2), x1 = Math.min(el.L, x + J / 2 + T)
      if (x1 - x0 > 5) b('rev-tijolo', x0, x1, y, Math.min(el.A, y + H), zr, el.P)
    }
  }
}

/** Cama box: base, colchão, travesseiros na cabeceira (z = 0) e manta nos pés. */
function cama({ L, A, P }, b) {
  const base = A * 0.55, n = L >= 1200 ? 2 : 1, w = (L - 60 - 40 * (n - 1)) / n
  b('ap-tecido', 20, L - 20, 0, base, 20, P)
  b('ap-papel', 0, L, base, A, 0, P)
  for (let i = 0; i < n; i++) b('ap-papel', 30 + i * (w + 40), 30 + i * (w + 40) + w, A, A + 110, 40, 440)
  b('ap-tapete2', 0, L, A - 200, A + 15, P * 0.45, P)
}

/** Beliche comprado pronto (madeira ou metal, não é MDF): 4 colunas, duas camas, grade em cima e escada nos pés. */
function beliche({ L, A, P }, b) {
  const c = 60, y1 = 250, y2 = A - 480, colchao = 150
  for (const [x, z] of [[0, 0], [L - c, 0], [0, P - c], [L - c, P - c]]) b('ap-madeira', x, x + c, 0, A, z, z + c)
  for (const y of [y1, y2]) {
    b('ap-madeira', 0, L, y - 60, y, c, P - c)
    b('ap-papel', 30, L - 30, y, y + colchao, c + 10, P - c - 10)
    b('ap-papel', 60, L - 60, y + colchao, y + colchao + 100, c + 30, c + 430)
  }
  // grade de proteção da cama de cima nos dois lados longos e na cabeceira
  for (const x of [0, L - 40]) b('ap-madeira', x, x + 40, A - 60, A, c, P - c)
  b('ap-madeira', c, L - c, A - 60, A, 0, c)
  // escada nos pés
  for (let y = y1 + 200; y < y2 + colchao; y += 300) b('ap-madeira', c, L - c, y, y + 40, P - c, P)
}

/** Cesto de tecido de encaixar no nicho: corpo e a borda dobrada em cima. */
function cesto({ L, A, P }, b) {
  b('ap-cesto', 0, L, 0, A - 30, 0, P)
  b('ap-cesto2', 0, L, A - 30, A, 0, P)
}

/** Volume solto (bloco de madeira ou estofado): caixa cheia, de cantos redondos vista de cima. */
function volume({ L, A, P, raio = 0 }, b, g = 'ap-volume') {
  const r = Math.min(raio, L / 2 - 1, P / 2 - 1)
  if (r <= 0) return b(g, 0, L, 0, A, 0, P)
  solidoAp(b, g, [prismaY(retArredondado(L, P, r), 0, A)])
}

/** Estofado solto (sofá curvo, pufe): o volume no tecido do estilo. */
const estofado = (el, b) => volume(el, b, 'ap-tecido')

/** Retângulo L × P de cantos com raio r, no plano (x, z). */
function retArredondado(L, P, r, seg = 6) {
  const arco = (cx, cz, a0) => Array.from({ length: seg + 1 }, (_, k) => { const a = a0 + (k * Math.PI) / (2 * seg); return [cx + r * Math.cos(a), cz + r * Math.sin(a)] })
  return [...arco(L - r, P - r, 0), ...arco(r, P - r, Math.PI / 2), ...arco(r, r, Math.PI), ...arco(L - r, r, (3 * Math.PI) / 2)]
}

/** Tapete com a faixa interna em outro tom. */
function tapete({ L, A, P }, b) {
  b('ap-tapete', 0, L, 0, A, 0, P)
  b('ap-tapete2', 60, L - 60, A, A + 1, 60, P - 60)
}

/** Pendente: cúpula simples ou domo industrial em degraus com lâmpada aparente. */
function pendente({ L, A, P, domo, lanterna, cone }, b) {
  const c = L / 2, r = Math.min(L, P) / 2
  if (domo) {
    const zc = P / 2, h = 230
    b('ap-pe', c - 3, c + 3, h, A, zc - 3, zc + 3)
    for (const [f, y0, y1] of [[0.18, h - 40, h], [0.45, h - 90, h - 40], [0.75, h - 150, h - 90]]) b('ap-escuro', c - r * f, c + r * f, y0, y1, zc - r * f, zc + r * f)
    b('ap-escuro', c - r, c + r, h - 175, h - 150, zc - r, zc + r)
    b('ap-luz', c - 28, c + 28, h - 215, h - 150, zc - 28, zc + 28)
    return
  }
  // cone (mid-century): cúpula cônica em degraus, boca larga para baixo, luz aparente
  if (cone) {
    const zc = P / 2, h = 260
    b('ap-pe', c - 3, c + 3, h, A, zc - 3, zc + 3)
    for (const [f, y0, y1] of [[0.25, h - 40, h], [0.5, h - 110, h - 40], [0.75, h - 180, h - 110], [1, h - 230, h - 180]]) b('ap-cone', c - r * f, c + r * f, y0, y1, zc - r * f, zc + r * f)
    b('ap-luz', c - r * 0.6, c + r * 0.6, h - 236, h - 230, zc - r * 0.6, zc + r * 0.6)
    return
  }
  // lanterna de papel (japandi): globo de papel em camadas, mais largo no meio, com a luz dentro
  if (lanterna) {
    const zc = P / 2, h = 380
    b('ap-pe', c - 3, c + 3, h, A, zc - 3, zc + 3)
    for (const [f, y0, y1] of [[0.6, h - 50, h], [0.92, h - 130, h - 50], [1, h - 250, h - 130], [0.92, h - 330, h - 250], [0.6, h - 380, h - 330]]) b('ap-papel', c - r * f, c + r * f, y0, y1, zc - r * f, zc + r * f)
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

/** Churrasqueira pré-moldada de embutir: boca em tijolo refratário, grelha, braseiro e coifa em cima. */
function churrasqueira({ L, A, P }, b) {
  const boca = Math.min(600, A * 0.45), y0 = A * 0.25
  b('rev-tijolo', 0, L, 0, y0, 0, P)
  b('rev-tijolo', 0, 80, y0, y0 + boca, 0, P)
  b('rev-tijolo', L - 80, L, y0, y0 + boca, 0, P)
  b('ap-escuro', 80, L - 80, y0, y0 + boca, 0, 40)
  b('ap-escuro', 80, L - 80, y0, y0 + 60, 40, P - 40)
  b('ap-luz', 120, L - 120, y0 + 60, y0 + 75, 80, P - 80)
  for (let x = 110; x < L - 110; x += 60) b('ap-inox', x, x + 6, y0 + 300, y0 + 306, 60, P - 30)
  b('ap-inox', 100, L - 100, y0 + 300, y0 + 310, P - 40, P - 30)
  b('ap-escuro', 0, L, y0 + boca, y0 + boca + 60, 0, P)
  b('ap-escuro', L * 0.2, L * 0.8, y0 + boca + 60, A, P * 0.25, P * 0.75)
}

/** Frigobar: porta lisa com puxador embutido no alto e grade embaixo. */
function frigobar({ L, A, P }, b) {
  b('ap-corpo', 0, L, 0, A, 0, P - 30)
  b('ap-porta', 4, L - 4, 60, A - 4, P - 30, P)
  b('ap-inox', L - 60, L - 30, A - 250, A - 40, P, P + 22)
  b('ap-escuro', 20, L - 20, 15, 50, P - 30, P)
}

/** Adega climatizada: porta de vidro escuro com moldura, garrafas deitadas e luz. */
function adega({ L, A, P }, b) {
  b('ap-escuro', 0, L, 0, A, 0, P - 25)
  b('ap-inox', 0, L, 50, A, P - 25, P - 20)
  b('ap-vidro', 30, L - 30, 80, A - 30, P - 20, P - 15)
  const n = Math.max(2, Math.floor((A - 140) / 110))
  for (let i = 0; i < n; i++) {
    const y = 110 + i * 110
    b('ap-madeira', 40, L - 40, y, y + 12, 40, P - 40)
    for (let x = 60; x + 75 <= L - 50; x += 85) b('ap-garrafa', x, x + 75, y + 12, y + 87, 60, P - 60)
  }
  b('ap-luz', 40, L - 40, A - 30, A - 25, 60, P - 60)
  b('ap-inox', L - 50, L - 35, 200, A - 200, P - 15, P + 5)
}

/** Cafeteira de bancada: corpo, reservatório, bico e bandeja. */
function cafeteira({ L, A, P }, b) {
  b('ap-escuro', 0, L, 0, 20, 0, P)
  b('ap-escuro', 0, L, 20, A, 0, P * 0.45)
  b('ap-escuro', 0, L, A - 70, A, P * 0.45, P)
  b('ap-inox', L / 2 - 20, L / 2 + 20, A - 110, A - 70, P - 120, P - 80)
  b('ap-vidro', L * 0.25, L * 0.75, 20, A * 0.4, P * 0.55, P - 30)
  b('ap-visor', L * 0.3, L * 0.7, A - 50, A - 30, P, P + 2)
}

/** Mesa de jantar: tampo de madeira e quatro pés. */
function mesaJantar({ L, A, P }, b) {
  b('ap-madeira', 0, L, A - 40, A, 0, P)
  for (const [x, z] of [[60, 60], [L - 120, 60], [60, P - 120], [L - 120, P - 120]]) b('ap-pe', x, x + 60, 0, A - 40, z, z + 60)
}

/** Cadeira: assento estofado, encosto e pés. */
function cadeira({ L, A, P }, b) {
  const s = Math.min(460, A * 0.5)
  for (const [x, z] of [[20, 20], [L - 50, 20], [20, P - 50], [L - 50, P - 50]]) b('ap-madeira', x, x + 30, 0, s - 40, z, z + 30)
  b('ap-tecido', 10, L - 10, s - 40, s, 10, P - 10)
  b('ap-madeira', 20, L - 20, s, A, 10, 40)
  b('ap-tecido', 40, L - 40, s + 120, A - 60, 40, 60)
}

/** Secadora: como a lavadora, com porta de visor fumê e filtro de fiapos. */
function secadora({ L, A, P }, b) {
  const cx = L / 2, cy = (A - 120) / 2 + 40, zf = P - 20
  b('ap-corpo', 0, L, 0, A, 0, zf)
  b('ap-escuro', 0, L, A - 120, A, zf, P)
  b('ap-visor', 40, 220, A - 95, A - 35, P, P + 3)
  botao(b, L - 100, A - 60, P, 22)
  for (const [meio, peca, fundo] of [[210, 'ap-inox', 6], [175, 'ap-vidro', 9]]) b(peca, cx - meio, cx + meio, cy - meio, cy + meio, zf, P + fundo)
  b('ap-escuro', 40, L - 40, 10, 40, zf, P)
}

/** Tanque de piso: cuba de louça sobre coluna, com torneira de parede. */
function tanque({ L, A, P }, b) {
  b('ap-louca', L * 0.3, L * 0.7, 0, A - 250, P * 0.2, P * 0.7)
  b('ap-louca', 0, L, A - 250, A, 0, P)
  b('ap-escuro', 40, L - 40, A - 230, A, 40, P - 40)
  b('ap-inox', L / 2 - 12, L / 2 + 12, A + 80, A + 200, 0, 30)
  b('ap-inox', L / 2 - 8, L / 2 + 8, A + 170, A + 185, 30, 160)
}

/** Varal de teto: dois suportes e varetas de alumínio. */
function varal({ L, A, P }, b) {
  b('ap-inox', 0, 40, A - 40, A, 0, P)
  b('ap-inox', L - 40, L, A - 40, A, 0, P)
  b('ap-inox', 0, 40, 0, A - 40, P / 2 - 10, P / 2 + 10)
  b('ap-inox', L - 40, L, 0, A - 40, P / 2 - 10, P / 2 + 10)
  for (let z = 30; z + 12 <= P - 20; z += 80) b('ap-inox', 0, L, 0, 12, z, z + 12)
}

/** Tábua de passar aberta: tampo forrado e pés em X. */
function tabua({ L, A, P }, b) {
  b('ap-tecido', 0, L, A - 30, A, 0, P)
  b('ap-inox', 0, 160, A - 45, A - 30, 40, P - 40)
  b('ap-pe', L * 0.25, L * 0.25 + 20, 0, A - 30, 40, P - 40)
  b('ap-pe', L * 0.6, L * 0.6 + 20, 0, A - 30, 40, P - 40)
}

/** Vaso sanitário com caixa acoplada, em louça branca. */
function vaso({ L, A, P }, b) {
  const caixa = Math.min(200, P * 0.3), assento = Math.min(420, A * 0.55)
  b('ap-louca', L * 0.2, L * 0.8, 0, assento - 60, caixa, P - 60)
  b('ap-louca', L * 0.05, L * 0.95, assento - 60, assento - 20, caixa, P)
  b('ap-louca', L * 0.05, L * 0.95, assento - 20, assento, caixa, P)
  b('ap-louca', 0, L, assento - 60, A, 0, caixa)
  b('ap-inox', L / 2 - 25, L / 2 + 25, A, A + 6, caixa / 2 - 25, caixa / 2 + 25)
}

/** Box de vidro com chuveiro e piso do box. */
function box({ L, A, P }, b) {
  b('ap-louca', 0, L, 0, 20, 0, P)
  b('ap-cristal', 0, 10, 20, A, 0, P)
  b('ap-cristal', 10, L, 20, A, P - 10, P)
  b('ap-inox', 0, L, A - 30, A, P - 10, P)
  b('ap-inox', 20, L - 20, A - 30, A, P - 30, P - 10)
  b('ap-inox', L / 2 - 10, L / 2 + 10, A - 200, A + 100, 0, 30)
  b('ap-inox', L / 2 - 100, L / 2 + 100, A - 220, A - 200, 30, 230)
  b('ap-inox', L / 2 - 40, L / 2 + 40, 1000, 1080, 0, 40)
}

/** Toalheiro de barra com dois suportes. */
function toalheiro({ L, A, P }, b) {
  b('ap-inox', 0, 30, 0, A, 0, P)
  b('ap-inox', L - 30, L, 0, A, 0, P)
  b('ap-inox', 0, L, A / 2 - 10, A / 2 + 10, P - 25, P - 5)
}

/** Espelho redondo (desenhado em degraus) com moldura fina. */
function espelhoRedondo({ L, A, P }, b) {
  const n = 8
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, meia = Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * L / 2
    b('ap-espelho', L / 2 - meia, L / 2 + meia, (i * A) / n, ((i + 1) * A) / n, 0, P)
  }
}

/** Poltrona: base, assento, encosto e braços. */
function poltrona(el, b) {
  const { L, A, P } = el, pe = el.modelo === 'palito' ? 220 : el.modelo === 'baixo' ? 60 : 120, ab = el.modelo === 'palito' ? 80 : 140
  if (el.modelo === 'baixo') b('ap-madeira', 20, L - 20, 0, pe, 20, P - 20)
  else for (const [x, z] of [[30, 30], [L - 60, 30], [30, P - 60], [L - 60, P - 60]]) b(el.modelo === 'palito' || el.modelo === 'moldura' ? 'ap-madeira' : 'ap-pe', x, x + 30, 0, pe, z, z + 30)
  b('ap-tecido', 0, L, pe, pe + 260, 0, P)
  b('ap-tecido', 0, ab, pe + 260, A - 220, 0, P)
  b('ap-tecido', L - ab, L, pe + 260, A - 220, 0, P)
  b('ap-tecido', ab, L - ab, pe + 260, A, 0, 200)
  b('ap-tecido', ab + 4, L - ab - 4, pe + 260, pe + 360, 200, P - 4)
}

/** Mesa de centro (ou lateral): tampo de madeira sobre base preta. */
function mesaCentro({ L, A, P }, b) {
  b('ap-madeira', 0, L, A - 30, A, 0, P)
  b('ap-pe', 40, L - 40, 0, 30, 40, P - 40)
  for (const [x, z] of [[40, 40], [L - 70, 40], [40, P - 70], [L - 70, P - 70]]) b('ap-pe', x, x + 30, 30, A - 30, z, z + 30)
}

/** Cadeira de escritório: base giratória, assento, encosto e braços. */
function cadeiraEscritorio({ L, A, P }, b) {
  const s = 480
  b('ap-pe', 0, L, 0, 40, P / 2 - 20, P / 2 + 20)
  b('ap-pe', L / 2 - 20, L / 2 + 20, 0, 40, 0, P)
  b('ap-inox', L / 2 - 25, L / 2 + 25, 40, s - 60, P / 2 - 25, P / 2 + 25)
  b('ap-tecido', 40, L - 40, s - 60, s, 60, P - 40)
  b('ap-tecido', 70, L - 70, s + 60, A, 40, 90)
  b('ap-pe', 30, 60, s, s + 220, 120, P - 120)
  b('ap-pe', L - 60, L - 30, s, s + 220, 120, P - 120)
}

/** Monitor com tela fina, base e haste. */
function monitor({ L, A, P }, b) {
  b('ap-pe', L / 2 - 120, L / 2 + 120, 0, 12, 0, P)
  b('ap-pe', L / 2 - 20, L / 2 + 20, 12, A * 0.45, 20, 50)
  b('ap-escuro', 0, L, A * 0.25, A, 50, 75)
  b('ap-vidro', 8, L - 8, A * 0.25 + 15, A - 8, 75, 77)
}

/** Luminária de piso: base, haste e cúpula com luz. */
function luminaria({ L, A, P }, b) {
  b('ap-pe', 0, L, 0, 25, 0, P)
  b('ap-pe', L / 2 - 10, L / 2 + 10, 25, A - 300, P / 2 - 10, P / 2 + 10)
  b('ap-papel', 0, L, A - 300, A, 0, P)
  b('ap-luz', L * 0.25, L * 0.75, A - 310, A - 300, P * 0.25, P * 0.75)
}

/** Abajur de mesa: base torneada, haste e cúpula de tecido com luz por baixo. */
function abajur({ L, A, P }, b) {
  const c = L / 2, zc = P / 2, rb = L * 0.22
  b('ap-corpo', c - rb, c + rb, 0, A * 0.35, zc - rb, zc + rb)
  b('ap-pe', c - 6, c + 6, A * 0.35, A * 0.6, zc - 6, zc + 6)
  b('ap-papel', 0, L, A * 0.6, A, 0, P)
  b('ap-luz', L * 0.2, L * 0.8, A * 0.6 - 4, A * 0.6, P * 0.2, P * 0.8)
}

/** Ar-condicionado split de parede: corpo branco, aleta e visor. */
function arCondicionado({ L, A, P }, b) {
  b('ap-papel', 0, L, 0, A, 0, P)
  b('ap-corpo', 20, L - 20, 10, 50, P - 40, P + 2)
  b('ap-visor', L - 140, L - 60, A - 60, A - 45, P, P + 2)
}

/** Cortina em pregas, com trilho no alto. */
function cortina({ L, A, P }, b) {
  b('ap-inox', 0, L, A - 30, A, 0, 30)
  const n = Math.max(2, Math.round(L / 150)), w = L / n
  for (let i = 0; i < n; i++) b('ap-cortina', i * w, (i + 1) * w, 0, A - 30, i % 2 ? 20 : 40, i % 2 ? P - 20 : P)
}


// ---------- banheiro (protótipo do motor do banheiro) ----------
/** Metal dos metais sanitários: inox ou preto fosco (industrial). */
const metal = (el) => (el.metal === 'preto' ? 'ap-pe' : 'ap-inox')

/** Torneira de bancada (bica alta para cuba de apoio) ou de parede (sai da parede, z = 0). */
function torneiraBanho(b, el, x, yBase, alta, parede) {
  const m = metal(el)
  if (parede) {
    b(m, x - 30, x + 30, yBase, yBase + 60, 0, 20)
    b(m, x - 12, x + 12, yBase + 15, yBase + 40, 20, 170)
    b(m, x - 10, x + 10, yBase - 15, yBase + 15, 150, 170)
    return
  }
  const h = alta ? 300 : 170
  b(m, x - 25, x + 25, yBase, yBase + 15, 25, 75)
  b(m, x - 12, x + 12, yBase + 15, yBase + h, 38, 62)
  b(m, x - 11, x + 11, yBase + h - 22, yBase + h, 62, 170)
  b(m, x - 9, x + 9, yBase + h - 60, yBase + h - 22, 150, 170)
  b(m, x - 6, x + 6, yBase + h - 5, yBase + h + 40, 30, 70)
}

/**
 * Cuba de louça do banheiro. y = 0 é o topo da pedra; z = 0 encosta na parede.
 * modo: 'embutir' (bacia sob a pedra), 'semi' (avança 110 além da frente da pedra), 'apoio' (bacia sobre a pedra)
 * L = largura da bacia, P = fundo ocupado (com a torneira atrás), pedraP = fundo da pedra (para o semiencaixe).
 */
/**
 * Catálogo de cubas do banheiro (modelo): contorno visto de cima, tipo de instalação e altura da bacia.
 * O contorno é gerado com o mesmo número de pontos para qualquer encolhimento k, para formar a parede da bacia.
 */
export const CUBAS_BANHO = {
  retangular: { nome: 'Retangular', tipos: ['embutir', 'apoio'], H: 140 },
  quadrada: { nome: 'Quadrada', tipos: ['apoio'], H: 140 },
  redonda: { nome: 'Redonda', tipos: ['apoio'], H: 150 },
  oval: { nome: 'Oval', tipos: ['apoio'], H: 140 },
  organica: { nome: 'Orgânica', tipos: ['apoio'], H: 130 },
  semiesfera: { nome: 'Bacia (tigela)', tipos: ['apoio'], H: 160 },
}
const N_CONTORNO = 48
/** Contorno da cuba (pontos [x, z] no plano), centrado em (cx, cz), meia largura a, meio fundo c, encolhido k. */
export function contornoCuba(modelo, cx, cz, a, c, k = 0) {
  const out = [], A = a - k, C = c - k
  if (modelo === 'retangular' || modelo === 'quadrada') {
    const r = Math.max(4, Math.min(35, A - 1, C - 1) - k * 0.3), seg = N_CONTORNO / 4 - 1
    for (const [ux, uz, a0] of [[cx + A - r, cz + C - r, 0], [cx - A + r, cz + C - r, 90], [cx - A + r, cz - C + r, 180], [cx + A - r, cz - C + r, 270]])
      for (let j = 0; j <= seg; j++) { const t = ((a0 + (90 * j) / seg) * Math.PI) / 180; out.push([ux + r * Math.cos(t), uz + r * Math.sin(t)]) }
    return out
  }
  for (let i = 0; i < N_CONTORNO; i++) {
    const t = (2 * Math.PI * i) / N_CONTORNO
    let f = 1, fz = 1
    if (modelo === 'organica') { f = 1 + 0.07 * Math.sin(2 * t + 0.5) + 0.04 * Math.cos(3 * t); fz = 1 + 0.05 * Math.sin(t) }
    out.push([cx + A * f * Math.cos(t), cz + C * fz * Math.sin(t)])
  }
  return out
}
/** Prisma vertical de um polígono do plano (x, z) entre as alturas y0 e y1. */
function prismaY(pol, y0, y1) {
  const f = [pol.map((q) => [q[0], y0, q[1]]), pol.map((q) => [q[0], y1, q[1]])]
  pol.forEach((q, k) => { const w = pol[(k + 1) % pol.length]; f.push([[q[0], y0, q[1]], [w[0], y0, w[1]], [w[0], y1, w[1]], [q[0], y1, q[1]]]) })
  return f
}
/** Parede de bacia num sólido só, só com as faces de fora (sem cortes entre fatias, para o contorno sair liso):
 *  níveis de baixo para cima, cada um com o contorno de fora e o de dentro na altura y; a borda de cima fecha o anel. */
function bacia(niveis) {
  const f = [], n = niveis[0].ext.length, P = (q, y) => [q[0], y, q[1]]
  for (let i = 0; i + 1 < niveis.length; i++) {
    const a = niveis[i], b = niveis[i + 1]
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n
      f.push([P(a.ext[k], a.y), P(a.ext[k1], a.y), P(b.ext[k1], b.y), P(b.ext[k], b.y)])
      f.push([P(a.int[k1], a.y), P(a.int[k], a.y), P(b.int[k], b.y), P(b.int[k1], b.y)])
    }
  }
  const t = niveis[niveis.length - 1], u = niveis[0]
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n
    f.push([P(t.ext[k], t.y), P(t.ext[k1], t.y), P(t.int[k1], t.y), P(t.int[k], t.y)])
    f.push([P(u.int[k], u.y), P(u.int[k1], u.y), P(u.ext[k1], u.y), P(u.ext[k], u.y)])
  }
  return f
}
const caixaDe = (sols) => {
  const pts = sols.flat(2)
  return [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[1])), Math.min(...pts.map((q) => q[2])), Math.max(...pts.map((q) => q[2]))]
}
/** Peça sólida desenhada por faces (anéis e prismas), entregue ao montador com a caixa envolvente. */
const solidoAp = (b, g, sols) => b(g, ...caixaDe(sols), { solidos: sols })

/** Cuba de modelo do catálogo: bacia de louça com parede de 12, fundo e ralo; de apoio (sobre a pedra) ou de embutir (sob a pedra, com aba). */
function cubaModelo(el, b) {
  const { L, P } = el, modelo = el.modelo, M = CUBAS_BANHO[modelo] || CUBAS_BANHO.retangular, z0 = 90, w = 12
  const quadra = modelo === 'quadrada' || modelo === 'redonda' || modelo === 'semiesfera'
  let a = L / 2, c = (P - z0) / 2
  if (quadra) a = c = Math.min(a, c)
  const cx = L / 2, cz = z0 + (P - z0) / 2, cont = (k) => contornoCuba(modelo === 'semiesfera' ? 'redonda' : modelo, cx, cz, a, c, k)
  const louca = (sols) => solidoAp(b, 'ap-louca', sols)
  if ((el.modo || 'apoio') === 'apoio') {
    const H = M.H
    if (modelo === 'semiesfera') {
      // tigela: paredes que abrem para cima, fundo pequeno
      const n = 6, fe = a * 0.45, niv = []
      for (let i = 0; i <= n; i++) { const k = fe * (1 - Math.sin((Math.PI / 2) * (i / n))), y = w + ((H - w) * i) / n; niv.push({ y, ext: cont(k), int: cont(k + w) }) }
      louca([prismaY(cont(fe), 0, w), bacia(niv)])
    } else louca([prismaY(cont(0), 0, w), bacia([{ y: w, ext: cont(0), int: cont(w) }, { y: H, ext: cont(0), int: cont(w) }])])
    b(metal(el), cx - 18, cx + 18, w, w + 3, cz - 18, cz + 18)
    if (el.torneiraParede) torneiraBanho(b, el, cx, H + 140, false, true)
    else torneiraBanho(b, { ...el }, cx, 0, true, false)
    return
  }
  // embutir: aba de 25 apoiada na pedra, bacia de 150 abaixo, fundo e ralo
  const aba = 25, fundo = -150
  louca([bacia([{ y: 0, ext: cont(0), int: cont(aba) }, { y: 5, ext: cont(0), int: cont(aba) }]), bacia([{ y: fundo + w, ext: cont(aba), int: cont(aba + w) }, { y: 0, ext: cont(aba), int: cont(aba + w) }]), prismaY(cont(aba + w), fundo, fundo + w)])
  b(metal(el), cx - 18, cx + 18, fundo + w, fundo + w + 3, cz - 18, cz + 18)
  if (el.torneiraParede) torneiraBanho(b, el, cx, 220, false, true)
  else torneiraBanho(b, el, cx, 0, false, false)
}

function cubaBanho(el, b) {
  const { L, P } = el, modo = el.modo || 'embutir', z0 = 90, w = 12, cx = L / 2
  if (modo === 'apoio') {
    const H = 140, r = el.redonda
    const n = r ? 14 : 1
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, meia = r ? Math.sqrt(Math.max(0.05, 1 - (2 * t - 1) ** 2)) * (L / 2) : L / 2
      const za = z0 + (i * (P - z0)) / n, zb = z0 + ((i + 1) * (P - z0)) / n
      b('ap-louca', cx - meia, cx + meia, 0, 12, za, zb)
      if (i === 0) b('ap-louca', cx - meia, cx + meia, 12, H, za, za + w)
      if (i === n - 1) b('ap-louca', cx - meia, cx + meia, 12, H, zb - w, zb)
      b('ap-louca', cx - meia, cx - meia + w, 12, H, za, zb)
      b('ap-louca', cx + meia - w, cx + meia, 12, H, za, zb)
    }
    b(metal(el), cx - 18, cx + 18, 12, 15, (z0 + P) / 2 - 18, (z0 + P) / 2 + 18)
    if (el.torneiraParede) torneiraBanho(b, el, cx, H + 140, false, true)
    else torneiraBanho(b, { ...el }, cx, 0, true, false)
    return
  }
  const fundo = -150, zf = modo === 'semi' ? (el.pedraP || P) + 110 : P
  b('ap-louca', 0, L, -4, 4, z0, z0 + 20)
  b('ap-louca', 0, L, -4, 4, zf - 20, zf)
  b('ap-louca', 0, 20, -4, 4, z0, zf)
  b('ap-louca', L - 20, L, -4, 4, z0, zf)
  b('ap-louca', 20, L - 20, fundo, fundo + w, z0 + 20, zf - 20)
  b('ap-louca', 20, 20 + w, fundo, 0, z0 + 20, zf - 20)
  b('ap-louca', L - 20 - w, L - 20, fundo, 0, z0 + 20, zf - 20)
  b('ap-louca', 20, L - 20, fundo, 0, zf - 20 - w, zf - 20)
  if (modo === 'semi') b('ap-louca', 0, L, fundo - 10, 4, (el.pedraP || P) - 10, zf)
  b(metal(el), cx - 18, cx + 18, fundo + w, fundo + w + 3, (z0 + zf) / 2 - 18, (z0 + zf) / 2 + 18)
  if (el.torneiraParede) torneiraBanho(b, el, cx, 220, false, true)
  else torneiraBanho(b, el, cx, 0, false, false)
}

/** Contorno do espelho (pontos x, y) no formato pedido, dentro de L × A, encolhido k para dentro. */
export function contornoEspelho(formato, L, A, k = 0) {
  const W = L / 2 - k, H = A / 2 - k, cx = L / 2, cy = A / 2, n = 40, out = []
  if (formato === 'redondo' || formato === 'oval') for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n; out.push([cx + W * Math.cos(a), cy + H * Math.sin(a)]) }
  else if (formato === 'organico') for (let i = 0; i < n; i++) { const a = (2 * Math.PI * i) / n, f = 1 + 0.06 * Math.sin(2 * a + 0.6) + 0.03 * Math.cos(3 * a); out.push([cx + W * f * Math.cos(a), cy + H * (1 + 0.05 * Math.sin(a)) * Math.sin(a)]) }
  else if (formato === 'arco') {
    const r = W, yb = A - k - r
    out.push([cx - W, k], [cx + W, k])
    for (let i = 0; i <= 16; i++) { const a = (Math.PI * i) / 16; out.push([cx + r * Math.cos(a), yb + r * Math.sin(a)]) }
  } else {
    const r = formato === 'arredondado' ? Math.min(120, W - 1, H - 1) : 0
    if (!r) return [[k, k], [L - k, k], [L - k, A - k], [k, A - k]]
    for (const [ux, uy, a0] of [[L - k - r, A - k - r, 0], [k + r, A - k - r, 90], [k + r, k + r, 180], [L - k - r, k + r, 270]]) for (let j = 0; j <= 6; j++) { const a = ((a0 + 15 * j) * Math.PI) / 180; out.push([ux + r * Math.cos(a), uy + r * Math.sin(a)]) }
  }
  return out
}

/** Espelho do banheiro: formato (ret, redondo, oval, arco, arredondado, organico), moldura e luz de LED atrás. */
function espelhoBanho(el, b) {
  const { L, A, P } = el, f = el.formato || 'ret', mol = el.moldura || 'nenhuma', bm = el.molduraL || 25
  if (el.led) b('ap-luz', 20, L - 20, 20, A - 20, 0, 2, contornoEspelho(f, L, A, 20))
  if (mol !== 'nenhuma') b(mol === 'madeira' ? 'ap-madeira' : 'ap-pe', 0, L, 0, A, 6, P - 4, contornoEspelho(f, L, A, 0))
  const k = mol !== 'nenhuma' ? bm : 0
  // sem LED atrás: o espelho (e a moldura) fica colado em 2 tiras de fita dupla face de 6 mm, encostadas na parede
  if (!el.led) for (const [x, y] of [[L / 2 - 60, A * 0.2], [L / 2 - 60, A * 0.7]]) b('ap-pe', x, x + 120, y, y + 20, 0, 6)
  b('ap-espelho', k, L - k, k, A - k, mol !== 'nenhuma' ? P - 4 : 6, P, contornoEspelho(f, L, A, k))
}

/** Box: piso de pedra, chuveiro e registro na parede do fundo, vidro na frente (fixo + correr) e na lateral sem parede. */
function boxBanho(el, b) {
  const { L, A, P } = el, m = metal(el), vid = 'ap-cristal'
  b('ap-louca', 0, L, 0, 15, 0, P)
  if (el.ladoVidro === 'esq' || el.ladoVidro === 'ambos') b(vid, 0, 8, 15, A, 0, P)
  if (el.ladoVidro === 'dir' || el.ladoVidro === 'ambos') b(vid, L - 8, L, 15, A, 0, P)
  const meio = L / 2, porta = el.porta === 'esq' ? [0, meio + 40] : [meio - 40, L]
  b(vid, el.porta === 'esq' ? meio : 0, el.porta === 'esq' ? L : meio, 15, A, P - 8, P)
  b(vid, porta[0], porta[1], 15, A, P - 22, P - 14)
  b(m, 0, L, A - 30, A, P - 30, P)
  // puxador do vidro de correr
  const xp = el.porta === 'esq' ? 60 : L - 80
  b(m, xp, xp + 20, 900, 1300, P - 40, P - 22)
  // chuveiro (haste e cabeça) e registro no fundo; ralo linear
  const cs = el.chuveiroX ?? L / 2
  b(m, cs - 8, cs + 8, 2050, 2200, 0, 20)
  b(m, cs - 8, cs + 8, 2190, 2205, 20, 260)
  b(m, cs - 120, cs + 120, 2165, 2190, 180, 420)
  b(m, cs - 35, cs + 35, 1100, 1170, 0, 30)
  b('ap-escuro', 80, L - 80, 15, 17, P - 160, P - 100)
  // nicho embutido na alvenaria (fundo do box), base a 1.200
  if (el.nicho) {
    const nx = el.nicho.x, nw = el.nicho.L, ny = el.nicho.y || 1200, nh = el.nicho.A || 300
    b('ap-louca', nx, nx + nw, ny - 15, ny, 0, 90)
    b('ap-louca', nx, nx + nw, ny + nh, ny + nh + 15, 0, 20)
    b('ap-louca', nx - 15, nx, ny - 15, ny + nh + 15, 0, 20)
    b('ap-louca', nx + nw, nx + nw + 15, ny - 15, ny + nh + 15, 0, 20)
    b('ap-corpo', nx, nx + nw, ny, ny + nh, 0, 2)
    b('ap-louca', nx, nx + nw, ny + nh / 2 - 6, ny + nh / 2, 0, 80)
    if (el.nicho.led) b('ap-luz', nx + 20, nx + nw - 20, ny + nh - 8, ny + nh, 2, 60)
  }
}

/** Vaso sanitário com caixa acoplada, tampa, botão; ducha higiênica e papeleira ao lado. */
function vasoBanho(el, b) {
  const { L, A, P } = el, caixa = 190, assento = 420, m = metal(el)
  b('ap-louca', L * 0.22, L * 0.78, 0, assento - 70, caixa + 40, P - 90)
  b('ap-louca', L * 0.06, L * 0.94, assento - 70, assento - 25, caixa, P)
  b('ap-louca', L * 0.04, L * 0.96, assento - 25, assento, caixa, P + 5)
  b('ap-louca', L * 0.02, L * 0.98, assento - 70, A, 0, caixa)
  b('ap-louca', L * 0.06, L * 0.94, A, A + 30, 0, caixa + 15)
  b(m, L / 2 - 30, L / 2 + 30, A + 30, A + 36, caixa / 2 - 25, caixa / 2 + 25)
  // ducha higiênica (registro e gatilho) e papeleira na parede, do lado indicado
  const s = el.acessorios === 'esq' ? -1 : 1, xd = s > 0 ? L + 120 : -160
  b(m, xd, xd + 40, 560, 600, 0, 40)
  b(m, xd + 10, xd + 30, 470, 560, 30, 60)
  // junto (pouco lugar ao lado): papeleira encostada na louça, acima da ducha, até 200 além dela
  const xp = el.acessoriosJunto ? (s > 0 ? L + 40 : -200) : s > 0 ? L + 100 : -260
  b(m, xp, xp + 160, 680, 700, 0, 80)
  b('ap-papel', xp + 20, xp + 140, 600, 690, 20, 120)
}

/** Ripado de parede (atrás do vaso): ripas verticais. */
function ripadoParede({ L, A, P, ripaL = 40, ripaV = 20 }, b) {
  for (let x = 0; x + ripaL <= L + 1; x += ripaL + ripaV) b('ap-madeira', x, x + ripaL, 0, A, 0, P)
}

/** Fita de LED (faixa de luz). */
function ledBarra({ L, A, P }, b) { b('ap-luz', 0, L, 0, A, 0, P) }


/** Máquina de lavar de abrir em cima: gabinete, tampa de vidro com aro, painel traseiro alto com visor e botões. */
function lavadoraTopo({ L, A, P }, b) {
  const pt = 130, zt = pt + 20
  b('ap-corpo', 0, L, 0, A - 20, 0, P)
  b('ap-escuro', 10, L - 10, 0, 70, P - 4, P + 1)
  b('ap-corpo', 0, L, A - 20, A, 0, pt)
  b('ap-porta', 15, L - 15, A - 20, A - 6, zt, P - 15)
  b('ap-vidro', 70, L - 70, A - 6, A - 2, zt + 50, P - 70)
  b('ap-inox', L / 2 - 70, L / 2 + 70, A - 6, A - 1, P - 45, P - 30)
  b('ap-corpo', 0, L, A, A + 150, 0, pt)
  b('ap-escuro', 30, L - 30, A + 30, A + 125, pt, pt + 4)
  b('ap-visor', L / 2 - 60, L / 2 + 60, A + 60, A + 100, pt + 4, pt + 6)
  for (let k = 0; k < 3; k++) botao(b, 70 + k * 45, A + 78, pt + 4, 12)
  botao(b, L - 90, A + 78, pt + 4, 24)
}

/** Aquecedor a gás de passagem: gabinete branco, visor de chama, comandos, entrada de gás e água e duto até o teto. */
function aquecedor({ L, A, P, duto = 0 }, b) {
  b('ap-louca', 0, L, 0, A, 0, P)
  b('ap-escuro', L / 2 - 30, L / 2 + 30, A * 0.42, A * 0.5, P, P + 2)
  botao(b, L / 2 - 50, A * 0.25, P, 16)
  botao(b, L / 2 + 50, A * 0.25, P, 16)
  b('ap-escuro', 20, L - 20, A * 0.08, A * 0.13, P, P + 2)
  for (const x of [L * 0.25, L / 2, L * 0.75]) b('ap-inox', x - 10, x + 10, -120, 0, P / 2 - 10, P / 2 + 10)
  const d = 130
  if (duto > 0) b('ap-inox', L / 2 - d / 2, L / 2 + d / 2, A, A + duto, P / 2 - d / 2, P / 2 + d / 2)
}

/** Tanque de frente aparente (fazenda) ou de pedra/concreto: bloco com bacia funda e torneira de parede. */
function tanqueFrente({ L, A, P, pedra }, b) {
  const g = pedra ? 'ap-concreto' : 'ap-louca', e = 30
  b(g, 0, L, 0, 30, 0, P)
  b(g, 0, L, 0, A, P - e, P)
  b(g, 0, L, 0, A, 0, e)
  b(g, 0, e, 0, A, e, P - e)
  b(g, L - e, L, 0, A, e, P - e)
  b('ap-escuro', e, L - e, 28, 32, e, P - e)
  b('ap-inox', L / 2 - 20, L / 2 + 20, 30, 34, P / 2 - 20, P / 2 + 20)
  b('ap-inox', L / 2 - 12, L / 2 + 12, A + 120, A + 230, 0, 30)
  b('ap-inox', L / 2 - 8, L / 2 + 8, A + 200, A + 215, 30, 170)
}


// ---------- home office (protótipo do motor sem IA, 14/12) ----------
/** Polígono de retângulo com cantos arredondados no plano (x, z). */
function retXZ(x0, x1, z0, z1, r, n = 4) {
  const out = []
  r = Math.min(r, (x1 - x0) / 2 - 1, (z1 - z0) / 2 - 1)
  for (const [cx, cz, a0] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 90], [x0 + r, z0 + r, 180], [x1 - r, z0 + r, 270]])
    for (let j = 0; j <= n; j++) { const t = ((a0 + (90 * j) / n) * Math.PI) / 180; out.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]) }
  return out
}
/** Círculo no plano (x, z). */
const circuloXZ = (cx, cz, r, n = 14) => Array.from({ length: n }, (_, k) => [cx + r * Math.cos((2 * Math.PI * k) / n), cz + r * Math.sin((2 * Math.PI * k) / n)])

/** Cadeira de escritório: base de 5 pés com rodízios, cubo, pistão, mecanismo, assento estofado arredondado,
 *  encosto curvo de tela com apoio lombar, braços com apoio. Encosto do lado z = 0 (como a cadeira de escritório). */
function cadeiraHome({ L, A, P }, b) {
  const cx = L / 2, cz = P / 2 + 20, R = Math.min(L, P) / 2 - 30, s = 480
  for (let k = 0; k < 5; k++) {
    const t = (k * 2 * Math.PI) / 5 + Math.PI / 2, ux = Math.cos(t), uz = Math.sin(t), nx = -uz, nz = ux
    const pol = [[cx + nx * 26, cz + nz * 26], [cx + ux * R + nx * 15, cz + uz * R + nz * 15], [cx + ux * R - nx * 15, cz + uz * R - nz * 15], [cx - nx * 26, cz - nz * 26]]
    solidoAp(b, 'ap-pe', [prismaY(pol, 62, 92)])
    const rx = cx + ux * (R - 8), rz = cz + uz * (R - 8)
    solidoAp(b, 'ap-borracha', [prismaY(circuloXZ(rx, rz, 26, 10), 6, 60)])
    b('ap-pe', rx - 8, rx + 8, 55, 66, rz - 8, rz + 8)
  }
  solidoAp(b, 'ap-pe', [prismaY(circuloXZ(cx, cz, 48), 80, 130)])
  solidoAp(b, 'ap-inox', [prismaY(circuloXZ(cx, cz, 22, 10), 130, s - 75)])
  b('ap-pe', cx - 120, cx + 120, s - 75, s - 48, cz - 110, cz + 120)
  b('ap-pe', cx + 120, cx + 200, s - 70, s - 60, cz + 40, cz + 52)
  solidoAp(b, 'ap-tecido', [prismaY(retXZ(55, L - 55, 95, P - 25, 70), s - 48, s + 30)])
  // haste do encosto e encosto curvo (arco de 9 segmentos), lombar mais grossa
  b('ap-pe', cx - 35, cx + 35, s - 60, s + 160, 70, 110)
  const arco = (y0, y1, ext, g) => {
    const n = 9, rr = 900, z0 = 40, out = [], inn = []
    for (let k = 0; k <= n; k++) {
      const x = 70 + ((L - 140) * k) / n, dz = (x - cx) ** 2 / (2 * rr)
      out.push([x, z0 + dz]); inn.push([x, z0 + dz + 28 + ext])
    }
    solidoAp(b, g, [prismaY([...out, ...inn.reverse()], y0, y1)])
  }
  arco(s + 90, A - 30, 0, 'ap-escuro')
  arco(s + 140, s + 300, 22, 'ap-tecido')
  b('ap-pe', 85, L - 85, A - 30, A, 40, 75)
  // braços
  for (const x of [58, L - 88]) {
    b('ap-pe', x, x + 30, s + 20, s + 210, P / 2 - 15, P / 2 + 15)
    b('ap-borracha', x - 12, x + 42, s + 210, s + 236, 170, P - 120)
  }
}

/** Monitor de 27": base oval, haste com regulagem, caixa traseira, moldura fina e tela acesa com janelas abertas. */
function monitorHome({ L, A, P }, b) {
  const cx = L / 2
  solidoAp(b, 'ap-pe', [prismaY(retXZ(cx - 130, cx + 130, 10, 190, 60), 0, 14)])
  b('ap-pe', cx - 28, cx + 28, 14, 330, 30, 62)
  b('ap-pe', cx - 40, cx + 40, 290, 330, 30, 84)
  b('ap-escuro', cx - 170, cx + 170, 170, A - 60, 84, 104)
  b('ap-escuro', 0, L, 110, A, 104, 122)
  b('ap-vidro', 8, L - 8, 126, A - 8, 122, 124)
  // conteúdo da tela: barra de tarefas, uma janela de documento e uma de vídeo
  b('ap-visor', 8, L - 8, 126, 142, 124, 125)
  b('ap-papel', 40, L * 0.55, 160, A - 30, 124, 125)
  b('ap-borracha', L * 0.58, L - 40, A * 0.55, A - 30, 124, 125)
  b('ap-luz', L / 2 - 4, L / 2 + 4, 114, 119, 122, 123)
}

/** Teclado de perfil baixo com as fileiras de teclas e mouse ao lado. */
function teclado({ L, A, P }, b) {
  const tw = L - 110
  b('ap-corpo', 0, tw, 0, 14, 0, P)
  const lin = 5, col = 14, gx = (tw - 24) / col, gz = (P - 24) / lin
  for (let i = 0; i < lin; i++) for (let j = 0; j < col; j++) {
    if (i === lin - 1 && j > 3 && j < 10) { if (j === 4) b('ap-papel', 12 + j * gx + 2, 12 + 10 * gx - 2, 14, A, 12 + i * gz + 2, 12 + (i + 1) * gz - 2); continue }
    b('ap-papel', 12 + j * gx + 2, 12 + (j + 1) * gx - 2, 14, A, 12 + i * gz + 2, 12 + (i + 1) * gz - 2)
  }
  solidoAp(b, 'ap-corpo', [prismaY(retXZ(L - 70, L, P / 2 - 55, P / 2 + 55, 30), 0, 34)])
  b('ap-escuro', L - 37, L - 33, 34, 36, P / 2 - 50, P / 2 - 15)
}

/** Luminária de mesa articulada: base redonda, braço em dois lances e cúpula com luz por baixo. */
function luminariaMesa({ L, A, P }, b) {
  const cx = L / 2
  solidoAp(b, 'ap-pe', [prismaY(circuloXZ(cx, 70, 70), 0, 22)])
  b('ap-pe', cx - 8, cx + 8, 22, A - 120, 62, 78)
  b('ap-pe', cx - 14, cx + 14, A - 135, A - 105, 55, 85)
  b('ap-pe', cx - 7, cx + 7, A - 126, A - 112, 78, P - 90)
  solidoAp(b, 'ap-pe', [prismaY(circuloXZ(cx, P - 75, 75), A - 190, A - 112)])
  solidoAp(b, 'ap-luz', [prismaY(circuloXZ(cx, P - 75, 58), A - 194, A - 190)])
}

/** Impressora multifuncional: corpo, tampa do scanner, painel com visor e botões, bandeja de saída com folhas e gaveta de papel. */
function impressora({ L, A, P, escuro }, b) {
  b('ap-corpo', 0, L, 0, A - 60, 0, P)
  b('ap-escuro', 0, L, A - 60, A, 0, P - 40)
  b('ap-corpo', 4, L - 4, A - 20, A - 4, 4, P - 44)
  b('ap-escuro', L * 0.55, L - 10, A - 90, A - 60, P - 40, P + 6)
  b('ap-visor', L * 0.6, L * 0.78, A - 84, A - 66, P + 6, P + 7)
  for (const x of [L * 0.82, L * 0.9]) botao(b, x, A - 75, P + 6, 7)
  b('ap-escuro', 20, L - 20, A * 0.45, A * 0.45 + 40, P - 4, P + 1)
  b('ap-papel', 40, L - 40, A * 0.45 + 6, A * 0.45 + 12, P - 120, P + 60)
  b('ap-escuro', 15, L - 15, 10, 70, P - 2, P + 3)
  b('ap-inox', L / 2 - 40, L / 2 + 40, 50, 58, P + 3, P + 10)
}

/** Caneca e caderno: o que fica na mesa de quem trabalha. */
function apoioMesa({ L, A, P }, b) {
  b('ap-tecido', 0, 210, 0, 14, 0, 290)
  b('ap-papel', 6, 204, 14, 16, 6, 284)
  solidoAp(b, 'ap-louca', [prismaY(circuloXZ(L - 50, P / 2, 42, 12), 0, 100)])
}

const DESENHOS = { cesto, volume, estofado, cadeirahome: cadeiraHome, monitorhome: monitorHome, teclado, luminariamesa: luminariaMesa, impressora, apoiomesa: apoioMesa, lavadoratopo: lavadoraTopo, aquecedor, tanquefrente: tanqueFrente, ledbarra: ledBarra, cubabanho: cubaBanho, cubamodelo: cubaModelo, espelhobanho: espelhoBanho, boxbanho: boxBanho, vasobanho: vasoBanho, ripadoparede: ripadoParede, cuba, cubadupla: cuba, geladeira, fogao, forno, micro, coifa, vinhos, barra: barraUtensilios, lavalouca, lavadora, coifailha: coifaIlha, banqueta, tv, sofa, parede, tapete, pendente, cama, beliche, churrasqueira, frigobar, adega, cafeteira, mesa: mesaJantar, cadeira, secadora, tanque, varal, tabua, vaso, box, toalheiro, espelho: espelhoRedondo, poltrona, mesacentro: mesaCentro, mesalateral: mesaCentro, cadeiraescritorio: cadeiraEscritorio, monitor, luminaria, abajur, ar: arCondicionado, cortina }
