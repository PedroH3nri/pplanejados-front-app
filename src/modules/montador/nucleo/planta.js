// Geometria da planta do cômodo: paredes, ângulos, teto, trechos livres e piso. Tudo em mm.
// Cantos no sentido horário visto de cima (x à direita, z para a frente); a parede i vai do canto i
// ao seguinte. "Esquerda" é a de quem olha a parede de dentro do cômodo.
// Espelha app/modules/montador/services/planta.py do back; os dois passam por casos/planta.json.

export const BALCAO_ATE = 950
export const AEREO_DESDE = 1500
export const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const GIRO_PERPENDICULAR = -0.99

/** Arredonda a 0,1 mm, meio para cima (igual ao back), sem -0. */
export const r1 = (v) => Math.round(v * 10) / 10 + 0

/** Planta com os valores padrão do contrato preenchidos. */
export function normalizar(p) {
  return {
    versao: 1,
    pe_direito: 2700,
    espessura: 150,
    ...p,
    alturas: { ...(p.alturas || {}) },
    aberturas: (p.aberturas || []).map((o) => ({ peitoril: 0, lado: 'esq', abre: 'dentro', ...o })),
    pilares: [...(p.pilares || [])],
    pontos: (p.pontos || []).map((q) => ({ obs: '', ...q })),
    detalhes: [...(p.detalhes || [])],
    moveis: [...(p.moveis || [])],
    internas: (p.internas || []).map((w) => ({ espessura: 100, ...w })),
    colunas: (p.colunas || []).map((c) => ({ formato: 'ret', ...c })),
  }
}

/** Parede i: cantos a e b, direção u, normal n para fora e comprimento. */
function parede(i, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], comprimento = Math.hypot(dx, dz), c = comprimento || 1
  const u = [dx / c, dz / c], n = [u[1], -u[0]]
  /** Ponto a x mm do canto esquerdo, recuado 'dentro' mm para dentro do cômodo. */
  const ponto = (x, dentro = 0) => [a[0] + u[0] * x - n[0] * dentro, a[1] + u[1] * x - n[1] * dentro]
  return { i, a, b, u, n, comprimento, ponto }
}

/** Paredes do polígono, do canto i ao seguinte. */
export const paredes = (cantos) => cantos.map((a, i) => parede(i, a, cantos[(i + 1) % cantos.length]))

/** Área do piso em mm² (positiva no sentido horário visto de cima). */
export function area(cantos) {
  const n = cantos.length
  return cantos.reduce((s, c, i) => s + c[0] * cantos[(i + 1) % n][1] - cantos[(i + 1) % n][0] * c[1], 0) / 2
}

/** Ângulo no canto i, medido por dentro do cômodo (90 = esquadro). */
export function anguloInterno(cantos, i) {
  const ps = paredes(cantos), p = ps[(i - 1 + ps.length) % ps.length].u, u = ps[i].u
  return 180 - (Math.atan2(p[0] * u[1] - p[1] * u[0], p[0] * u[0] + p[1] * u[1]) * 180) / Math.PI
}

/** Muda o comprimento da parede i; a próxima parede paralela no sentido oposto absorve. */
export function mudarComprimento(cantos, i, novo) {
  const ps = paredes(cantos), n = cantos.length, u = ps[i].u, d = novo - ps[i].comprimento
  let fim = null
  for (let k = 1; k < n; k++) {
    const q = ps[(i + k) % n].u
    if (q[0] * u[0] + q[1] * u[1] < GIRO_PERPENDICULAR) { fim = (i + k) % n; break }
  }
  const out = cantos.map((c) => [...c])
  let j = (i + 1) % n
  while (!(j === 0 && fim === null)) {
    out[j] = [out[j][0] + u[0] * d, out[j][1] + u[1] * d]
    if (j === fim) break
    j = (j + 1) % n
  }
  return out.map(([x, z]) => [r1(x), r1(z)])
}

/** Só os cantos entre duas paredes que não fecham o cômodo têm ângulo digitado. */
export const anguloEditavel = (n, i) => i >= 1 && i <= n - 2

/** Muda o ângulo do canto i girando as paredes seguintes; a última parede fecha o cômodo. */
export function mudarAngulo(cantos, i, graus) {
  if (!anguloEditavel(cantos.length, i)) throw new Error('o ângulo deste canto sai das outras paredes')
  const a = ((anguloInterno(cantos, i) - graus) * Math.PI) / 180
  const [cx, cz] = cantos[i], cos = Math.cos(a), sin = Math.sin(a)
  const out = cantos.map((c, j) => {
    if (j <= i) return [...c]
    const dx = c[0] - cx, dz = c[1] - cz
    return [cx + dx * cos - dz * sin, cz + dx * sin + dz * cos]
  })
  return out.map(([x, z]) => [r1(x), r1(z)])
}

/** Pé-direito no canto i (o padrão quando o canto não tem altura própria). */
export function alturaCanto(planta, i) {
  const h = planta.alturas?.[i % planta.cantos.length]
  return h ?? planta.pe_direito ?? 2700
}

/** Altura do teto na parede, a x mm do canto esquerdo (teto inclinado entre cantos). */
export function teto(planta, iParede, x) {
  const p = paredes(planta.cantos)[iParede]
  const h0 = alturaCanto(planta, iParede), h1 = alturaCanto(planta, iParede + 1)
  return h0 + (h1 - h0) * (Math.max(0, Math.min(p.comprimento, x)) / p.comprimento)
}

/** Trechos da parede que sobram fora dos blocos. */
function livres(comprimento, blocos) {
  const bs = blocos
    .map(([a, b]) => [Math.max(0, a), Math.min(comprimento, b)])
    .filter(([a, b]) => b > a)
    .sort((p, q) => p[0] - q[0] || p[1] - q[1])
  const out = []
  let c = 0
  for (const [a, b] of bs) {
    if (a > c + 1) out.push([r1(c), r1(a)])
    c = Math.max(c, b)
  }
  if (comprimento > c + 1) out.push([r1(c), r1(comprimento)])
  return out
}

/** Trechos livres para balcão e aéreo e a altura livre até o teto, numa parede. */
export function trechosLivres(planta, iParede) {
  const p = paredes(planta.cantos)[iParede], balcao = [], aereo = []
  for (const o of (planta.aberturas || []).filter((o) => o.parede === iParede)) {
    const peitoril = o.peitoril || 0, topo = o.tipo === 'janela' ? peitoril + o.altura : o.altura
    if (o.tipo !== 'janela' || peitoril < BALCAO_ATE) balcao.push([o.x, o.x + o.largura])
    if (topo > AEREO_DESDE) aereo.push([o.x, o.x + o.largura])
  }
  for (const pi of (planta.pilares || []).filter((pi) => pi.parede === iParede)) {
    balcao.push([pi.x, pi.x + pi.largura])
    aereo.push([pi.x, pi.x + pi.largura])
  }
  const tetoBaixo = (planta.detalhes || [])
    .filter((d) => d.parede === iParede && (d.tipo === 'viga' || d.tipo === 'rebaixo'))
    .map((d) => Math.min(teto(planta, iParede, d.x), teto(planta, iParede, d.x + d.largura)) - d.altura)
  const livre = Math.min(alturaCanto(planta, iParede), alturaCanto(planta, iParede + 1), ...tetoBaixo)
  return { balcao: livres(p.comprimento, balcao), aereo: livres(p.comprimento, aereo), altura_livre: r1(livre) }
}

/** Planta retangular equivalente ao ambiente antigo (largura, lateral e pé-direito). */
export const retangular = (largura, profundidade, peDireito) =>
  normalizar({ cantos: [[0, 0], [largura, 0], [largura, profundidade], [0, profundidade]], pe_direito: peDireito })

/** Largura, profundidade e pé-direito máximo que envolvem a planta (para o ambiente antigo). */
export function caixa(planta) {
  const xs = planta.cantos.map((c) => c[0]), zs = planta.cantos.map((c) => c[1])
  const hs = planta.cantos.map((_, i) => alturaCanto(planta, i))
  return [r1(Math.max(...xs)), r1(Math.max(...zs)), r1(Math.max(...hs))]
}

/** Distância do ponto ao segmento da parede. */
export function distanciaParede(p, [x, z]) {
  const dx = x - p.a[0], dz = z - p.a[1]
  const t = Math.max(0, Math.min(p.comprimento, dx * p.u[0] + dz * p.u[1]))
  return Math.hypot(x - (p.a[0] + p.u[0] * t), z - (p.a[1] + p.u[1] * t))
}

/** O ponto (x, z) do piso está dentro do cômodo (com folga em mm até as paredes). */
export function dentro(planta, x, z, folga = 0) {
  const cs = planta.cantos, n = cs.length
  let d = false
  for (let i = 0; i < n; i++) {
    const [x0, z0] = cs[i], [x1, z1] = cs[(i + 1) % n]
    if ((z0 > z) !== (z1 > z) && x < x0 + ((z - z0) * (x1 - x0)) / (z1 - z0)) d = !d
  }
  if (d || folga <= 0) return d
  return Math.min(...paredes(cs).map((p) => distanciaParede(p, [x, z]))) <= folga
}

/** Meia largura do ponto (pelo tamanho que ocupa) ou da peça da hidráulica (box, tanque). */
export const meiaLarguraPonto = (pt) => (pt.ocupa ? pt.ocupa.largura : pt.largura || 0) / 2

/** Problema da planta (mesmas regras do back) ou null se ela é válida. */
export function problema(planta) {
  const cs = planta.cantos || [], n = cs.length
  if (n < 3) return 'A planta precisa de pelo menos 3 paredes.'
  const ps = paredes(cs)
  const curta = ps.find((p) => p.comprimento < 10)
  if (curta) return `A parede ${LETRAS[curta.i]} está curta demais.`
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      if (cruza(ps[i].a, ps[i].b, ps[j].a, ps[j].b)) return `As paredes ${LETRAS[i]} e ${LETRAS[j]} estão cruzando.`
    }
  }
  if (area(cs) <= 0) return 'Os cantos precisam ir no sentido horário.'
  for (const [nome, lista] of [['abertura', planta.aberturas], ['pilar', planta.pilares], ['ponto', planta.pontos], ['detalhe', planta.detalhes]]) {
    for (const o of lista || []) {
      const p = ps[o.parede]
      if (!p) return `Um ${nome} está numa parede que não existe.`
      const alem = nome === 'ponto' ? meiaLarguraPonto(o) : o.largura || 0 // ponto e peça da hidráulica: x no centro
      if (o.x + alem > p.comprimento + 1) return `Um ${nome} passa do fim da parede ${LETRAS[o.parede]}.`
      if (nome === 'ponto' && o.x - alem < -1) return `Um ponto passa do começo da parede ${LETRAS[o.parede]}.`
    }
  }
  const tetoEntre = (i, x0, x1) => Math.min(teto(planta, i, x0), teto(planta, i, x1))
  for (const o of planta.aberturas || []) {
    const topo = o.tipo === 'janela' ? (o.peitoril || 0) + o.altura : o.altura
    if (topo > tetoEntre(o.parede, o.x, o.x + o.largura) + 1) return `${o.tipo === 'janela' ? 'A janela' : o.tipo === 'porta' ? 'A porta' : 'O vão'} da parede ${LETRAS[o.parede]} passa do teto.`
  }
  for (const d of planta.detalhes || []) {
    if ((d.tipo === 'viga' || d.tipo === 'rebaixo') && d.altura >= tetoEntre(d.parede, d.x, d.x + d.largura)) return `${d.tipo === 'viga' ? 'A viga' : 'O rebaixo'} da parede ${LETRAS[d.parede]} desce até o chão.`
  }
  for (const pt of planta.pontos || []) {
    if (!pt.ocupa) continue
    const meia = pt.ocupa.altura / 2, l = meiaLarguraPonto(pt)
    if (pt.y - meia < -1) return `Um ponto da parede ${LETRAS[pt.parede]} passa do chão.`
    if (pt.y + meia > Math.min(teto(planta, pt.parede, pt.x - l), teto(planta, pt.parede, pt.x + l)) + 1) return `Um ponto da parede ${LETRAS[pt.parede]} passa do teto.`
  }
  if ((planta.colunas || []).some((c) => !dentro(planta, c.x, c.z))) return 'Uma coluna ficou fora do cômodo.'
  return null
}

/** Os segmentos ab e cd se cruzam (sem contar ponta com ponta). */
function cruza(a, b, c, d) {
  const lado = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
  return lado(c, d, a) * lado(c, d, b) < 0 && lado(a, b, c) * lado(a, b, d) < 0
}
