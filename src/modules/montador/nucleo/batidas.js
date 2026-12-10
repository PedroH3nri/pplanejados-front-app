// Batidas entre os móveis e as aberturas do cômodo: folha da porta que bate no móvel ao abrir, móvel na
// frente de passagem (porta de correr, vão) e móvel que passa do peitoril da janela. Tudo em mm, no
// mesmo sistema da planta (x à direita, z para a frente, y para cima).
import { paredes } from './planta.js'

const FRENTE_PASSAGEM = 600, FRENTE_JANELA = 400, FOLGA = 5

/** Soma ao ponto p o vetor v vezes k. */
const somar = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k]

/** Ponto (x, z) dentro da caixa vista de cima, com folga. */
const dentroDe = (c, [x, z]) => x > c.x0 + FOLGA && x < c.x1 - FOLGA && z > c.z0 + FOLGA && z < c.z1 - FOLGA

/**
 * Geometria da porta de giro: dobradiça h, direção da parede até o outro batente (ao) e direção para
 * onde a folha abre (dir). A folha varre o quarto de círculo de raio = largura entre ao e dir.
 */
export function giroDaPorta(planta, o) {
  const w = paredes(planta.cantos)[o.parede]
  if (!w) return null
  const e = planta.espessura || 150, fora = o.abre === 'fora'
  const p0 = somar(w.a, w.u, o.x), p1 = somar(w.a, w.u, o.x + o.largura)
  const base = fora ? [w.n[0] * e, w.n[1] * e] : [0, 0]
  const h = somar(o.lado === 'esq' ? p0 : p1, base)
  const ao = o.lado === 'esq' ? w.u : [-w.u[0], -w.u[1]]
  const dir = fora ? w.n : [-w.n[0], -w.n[1]]
  return { h, ao, dir, r: o.largura, fora }
}

/** Pontos do quarto de círculo da folha (para conferir batida), de 5 em 5 graus e de 50 em 50 mm. */
function pontosDoGiro(g) {
  const pts = []
  for (let a = 0; a <= 90; a += 5) {
    const t = (a * Math.PI) / 180, d = [g.ao[0] * Math.cos(t) + g.dir[0] * Math.sin(t), g.ao[1] * Math.cos(t) + g.dir[1] * Math.sin(t)]
    for (let k = 50; k <= g.r; k += 50) pts.push(somar(g.h, d, k))
  }
  return pts
}

/** Faixa na frente da abertura, para dentro do cômodo (retângulo como 4 cantos). */
function faixaNaFrente(planta, o, fundo) {
  const w = paredes(planta.cantos)[o.parede]
  const pts = []
  for (let x = o.x + 20; x <= o.x + o.largura - 20; x += 50) for (let d = 20; d <= fundo; d += 50) pts.push(w.ponto(x, d))
  return pts
}

/**
 * Confere cada abertura contra as caixas dos elementos ({ el, nome, x0..z1 }). Devolve a lista de
 * batidas { abertura, nome, texto } (uma por abertura e móvel).
 */
export function conferirBatidas(planta, caixas) {
  if (!planta?.aberturas?.length) return []
  const r = []
  const nomeDe = (o) => ({ porta: 'porta', correr: 'porta de correr', janela: 'janela', vao: 'vão' })[o.tipo] || 'abertura'
  for (const o of planta.aberturas) {
    const vistos = new Set()
    const marcar = (c, texto) => {
      if (vistos.has(c.nome)) return
      vistos.add(c.nome)
      r.push({ abertura: o.id, tipo: o.tipo, nome: c.nome, texto })
    }
    if (o.tipo === 'porta') {
      const g = giroDaPorta(planta, o)
      if (!g || g.fora) continue
      const pts = pontosDoGiro(g)
      for (const c of caixas) if (c.y0 < (o.altura || 2100) && pts.some((p) => dentroDe(c, p))) marcar(c, `${c.nome} bate na ${nomeDe(o)}: a folha não abre inteira`)
    } else if (o.tipo === 'janela') {
      const pts = faixaNaFrente(planta, o, FRENTE_JANELA)
      for (const c of caixas) if (c.y1 > (o.peitoril || 0) + FOLGA && c.y0 < (o.peitoril || 0) + o.altura && pts.some((p) => dentroDe(c, p))) marcar(c, `${c.nome} passa do peitoril da janela (${Math.round(c.y1)} mm de altura, peitoril ${o.peitoril || 0} mm)`)
    } else {
      const pts = faixaNaFrente(planta, o, FRENTE_PASSAGEM)
      for (const c of caixas) if (c.y0 < 1800 && pts.some((p) => dentroDe(c, p))) marcar(c, `${c.nome} fica na frente da ${nomeDe(o)} e fecha a passagem`)
    }
  }
  return r
}
