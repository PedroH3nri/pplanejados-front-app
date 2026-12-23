// Móvel próprio para os vinhos numa parede livre da sala: armário com colmeia atrás do vidro ou estante com nichos em X.
// (Pedro, 23/12: vinho na sala é bem-vindo, mas nunca como adega pequena solta em cima de uma prateleira.)
import { cabe } from './formatosBancada.js'
import { pecaNaParede, ret } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_VINHOS_SALA = ['armario', 'xis']
export const NOME_FORMATO_VINHOS_SALA = { armario: 'armário para vinhos', xis: 'estante em X para vinhos' }

const E = 18

/** Maior trecho de parede livre para os vinhos, longe da parede principal e sem fechar a passagem. */
function lugarDosVinhos(c, L) {
  const V = REGRAS.vinhos
  for (let max = V.Lmax; max >= V.Lmin; max -= 100) {
    const n = pecaNaParede(L, c, 'bar', { Lmin: V.Lmin, Lmax: max, P: V.P, topo: L.pe - REGRAS.estante.topoFolga, frente: REGRAS.abertura.estante, paredes: L.ps.filter((p) => p !== c.T) })
    if (n && cabe(c, L, null, n)) return n
  }
  return null
}

/** O pedido do cliente vence a segunda estante do estilo: ela sai e os vinhos ficam no lugar. */
function lugarDaSegunda(c, L) {
  const segunda = c.extras.filter((o) => o.tipo === 'estante' && !o.lado).sort((a, b) => b.L - a.L)[1], extras = c.extras.filter((o) => o !== segunda)
  const x = segunda && lugarDosVinhos({ ...c, extras }, L)
  if (x) c.extras = extras
  return x || null
}

/** Sem parede livre, a estante solta mais larga cede a ponta: [estante, vinhos] lado a lado, ou null se ela é curta. */
function pontaDaEstante(c) {
  const V = REGRAS.vinhos, x = c.extras.filter((o) => o.tipo === 'estante' && (c.tv.semFoco || !(o.p === c.T && o.lado))).sort((a, b) => b.L - a.L)[0]
  if (!x || x.L < REGRAS.estante.Lmin + V.Lmin) return null
  const corte = x.s1 - Math.min(V.Lmax, x.L - REGRAS.estante.Lmin)
  const parte = (tipo, s0, s1, P) => ({ tipo, p: x.p, parede: x.parede, s0, s1, L: s1 - s0, P, topo: x.topo, pe: [ret(x.p, s0, s1, 0, P, tipo)], usos: [ret(x.p, s0, s1, P, P + REGRAS.abertura.estante, `frente: ${tipo}`)] })
  return { de: x, pecas: [{ ...x, ...parte('estante', x.s0, corte, x.P), rente: true }, parte('bar', corte, x.s1, x.P)] }
}

/** Põe os vinhos num móvel próprio: pelo pedido em qualquer estilo, ou sozinho nos estilos com bar da sala de estar. */
export function formatarVinhosDaSala(c, L, estilo) {
  if (c.vinhosFormato) return
  const pedido = L.vinhosFormato, pronto = c.extras.find((x) => x.tipo === 'bar')
  if (!pedido && !pronto && !(c.semTv && estilo.extra === 'bar')) return
  const formato = pedido || (estilo.tvParede === 'metalon' ? 'xis' : 'armario')
  let x = pronto || lugarDosVinhos(c, L)
  if (!x && pedido) x = lugarDaSegunda(c, L)
  if (!x) {
    const troca = pontaDaEstante(c)
    if (!troca) {
      if (pedido) c.vinhosNaoCoube = `${NOME_FORMATO_VINHOS_SALA[pedido]}: não coube em nenhuma parede livre desta planta`
      return
    }
    x = troca.pecas[1]
    c.extras = c.extras.flatMap((o) => (o === troca.de ? troca.pecas : [o]))
  }
  c.extras = [...c.extras.filter((o) => o !== x), { ...x, topo: L.pe - REGRAS.estante.topoFolga, formato }]
  c.vinhosFormato = formato
}

/** Desenho do móvel dos vinhos no acabamento do estilo. moldes traz as peças do motor. */
export function movelDosVinhos(x, estilo, moldes) {
  return x.formato === 'xis' ? estanteEmXis(x, estilo, moldes) : armarioDeVinhos(x, estilo, moldes)
}

/** Armário fechado embaixo, bancada para servir, garrafas na colmeia e taças atrás do vidro, até o topo. */
function armarioDeVinhos(x, estilo, { CAIXA, PAINEL, APARELHO }) {
  const { L, P, topo } = x, V = REGRAS.vinhos, n = Math.max(1, Math.round(L / 500)), yv = V.bancada + V.servir, yt = yv + V.colmeia
  const D = Math.max(1, Math.round((L - E) / V.casa) - 1), N = 2, vidro = Array.from({ length: n }, () => ({ folha: 'vidro' }))
  const caixa = { ...CAIXA, tipo: 'caixa', x: 0, z: 0, L, P, R: 0, puxModelo: estilo.puxPorta, cor: estilo.tvParede === 'metalon' ? 'frente' : estilo.caixa }
  return [
    { ...caixa, id: 'vab', y: 0, A: V.bancada - 30, R: 80, N: 1, n },
    { ...PAINEL, id: 'vat', orient: 'horizontal', x: 0, y: V.bancada - 30, z: 0, L, A: 30, P, e: 30, cor: 'madeira' },
    { ...caixa, id: 'van', y: V.bancada, A: V.servir, n: 0, led: 'prateleiras', cor: 'madeira' },
    { ...caixa, id: 'vac', y: yv, A: V.colmeia, D, N, n, cfgPortas: vidro, cor: 'madeira' },
    { ...APARELHO, id: 'vav', ap: 'vinhos', x: E, y: yv + E, z: 15, L: L - 2 * E, A: V.colmeia - 2 * E, P: P - 40, cols: D + 1, rows: N + 1, colmeia: false, div: E, vazias: [D - 1, 2 * D + 3].filter((k) => k > 0) },
    { ...caixa, id: 'vag', y: yt, A: topo - yt, N: 1, n, cfgPortas: vidro, led: 'prateleiras', cor: 'madeira' },
  ]
}

/** Vãos quadrados com duas chapas cruzadas em cada um, armário embaixo e nicho das taças em cima. */
function estanteEmXis(x, estilo, { CAIXA, PAINEL, APARELHO }) {
  const { L, P, topo } = x, V = REGRAS.vinhos, cols = Math.max(1, Math.round((L - E) / V.xis)), vao = (L - (cols + 1) * E) / cols, passo = vao + E
  const rows = Math.max(1, Math.floor((topo - V.baseXis - E) / passo)), A = rows * passo + E, resto = topo - A, base = resto - V.baseXis >= V.tacas ? V.baseXis : resto
  const caixa = { ...CAIXA, tipo: 'caixa', x: 0, z: 0, L, P, R: 0, puxModelo: estilo.puxPorta, cor: 'madeira' }, chapa = vao * Math.SQRT2 - E - 1, lado = (chapa + E) / Math.SQRT2
  const els = [{ ...caixa, id: 'vxb', y: 0, A: base, R: 80, N: 1, n: Math.max(1, Math.round(L / 500)), cor: estilo.tvParede === 'metalon' ? 'frente' : estilo.caixa }, { ...caixa, id: 'vxc', y: base, A, D: cols - 1, N: rows - 1, n: 0 }]
  if (base < resto) els.push({ ...caixa, id: 'vxt', y: base + A, A: resto - base, n: 0, led: 'prateleiras' })
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const k = `${i}x${j}`, xv = E + j * passo, yv = base + E + i * passo
    for (const [s, ang] of [['a', 45], ['b', -45]]) els.push({ ...PAINEL, id: `vx${s}${k}`, papel: 'xis', orient: 'inclinada', ang, x: xv + (vao - lado) / 2, y: yv + (vao - lado) / 2, z: 15, L: chapa, A: lado, P: P - 35, e: E, cor: 'madeira' })
    // nem todo vão cheio: um lado vazio por casa, alternado, deixa o X aparecer
    els.push({ ...APARELHO, id: `vxg${k}`, ap: 'vinhos', xis: true, x: xv, y: yv, z: 15, L: vao, A: vao, P: P - 40, cols: 3, rows: 1, div: E, vazias: i === rows - 1 ? [1, 2, 3] : [(i + j) % 2 ? 1 : 3, ...((i * 2 + j) % 3 ? [] : [2])] })
  }
  return els
}
