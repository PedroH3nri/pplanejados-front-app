// Desenho da estante solta da sala nos formatos com função: nicho de leitura entre as colunas, coluna de bar e canto em L.
import { REGRAS } from './regras.js'

const E = 18

/** Estante solta no formato escolhido, no acabamento do estilo. moldes traz as peças e as estantes do motor. */
export function estanteComFormato(x, estilo, moldes) {
  const m = { ...moldes, estilo, ferro: estilo.tvParede === 'metalon', tabua: estilo.estanteTipo === 'prateleiras' }
  return x.formato === 'nicho' ? comNicho(x, m) : x.formato === 'bar' ? comBar(x, m) : comCanto(x, m)
}

/** Coluna de estante do estilo em x0: metalon com módulo de madeira ou caixas empilhadas pela receita. */
function coluna(id, x0, L, x, m, opc = {}) {
  const els = m.ferro ? m.estanteMetalonMovel(id, L, x.topo, x.P, { y: 300, A: 380 }, false, 0) : m.estanteMovel(id, L, x.topo, x.P, { ...(m.tabua ? { cor: 'madeira' } : {}), variacao: 0, ...opc })
  return els.map((e) => ({ ...e, x: e.x + x0 }))
}

/** Assento estofado com gavetas embaixo, armário (ou prateleiras) em cima e as colunas ao lado, iguais quando são duas. */
function comNicho(x, m) {
  const F = REGRAS.estante.formatos, [a, b] = x.assento, L = b - a, k = Math.max(1, Math.round(L / 800)), w = L / k, base = F.assentoA - F.almofada, els = []
  if (a > 0) els.push(...coluna('ne', 0, a, x, m))
  if (b < x.L) els.push(...coluna('nd', b, x.L - b, x, m, { espelho: true }))
  for (let i = 0; i < k; i++) els.push({ ...m.CAIXA, ...m.GAV, id: `ng${i}`, tipo: 'gaveteiro', x: a + i * w, y: 0, z: 0, L: w, A: base - 30, P: x.assentoP, R: 60, G: 1, puxModelo: m.estilo.pux, cor: m.ferro ? 'frente' : m.tabua ? 'madeira' : m.estilo.caixa })
  els.push({ ...m.PAINEL, id: 'nt', orient: 'horizontal', x: a, y: base - 30, z: 0, L, A: 30, P: x.assentoP, e: 30, cor: 'madeira' })
  els.push({ tipo: 'aparelho', ap: 'estofado', id: 'na', x: a + 5, y: base, z: E, L: L - 10, A: F.almofada, P: x.assentoP - E - 5, rot: 0, cor: 'tecido' })
  els.push({ ...m.PAINEL, id: 'nf', orient: 'vertical', x: a, y: base, z: 0, L, A: F.altoDe - base, P: E, e: E, cor: m.ferro || m.tabua ? 'madeira' : 'destaque' })
  if (m.ferro) for (const [i, y] of [F.altoDe, F.altoDe + 380].entries()) els.push({ ...m.PAINEL, id: `np${i}`, orient: 'horizontal', x: a, y, z: 0, L, A: 25, P: 250, e: 25, cor: 'madeira' })
  else for (let i = 0; i < k; i++) els.push({ ...m.CAIXA, id: `nc${i}`, tipo: 'caixa', x: a + i * w, y: F.altoDe, z: 0, L: w, A: x.topo - F.altoDe, P: x.P, R: 0, N: 1, n: w > 600 ? 2 : 1, led: 'embaixo', puxModelo: m.estilo.puxPorta, cor: m.tabua ? 'madeira' : m.estilo.caixa })
  return els
}

/** Bar numa ponta: armário embaixo, adega à mão, taças atrás do vidro e o resto em nichos; a estante continua ao lado. */
function comBar(x, m) {
  const F = REGRAS.estante.formatos, resto = x.L - F.bar[1], w = resto >= F.coluna[0] ? F.bar[1] : x.L, x0 = x.L - w, els = []
  // mid-century e rústico mantêm a estante deles, com a adega apoiada no móvel de baixo
  if (['string', 'prateleiras'].includes(m.estilo.estanteTipo)) return [...m.estanteDoEstilo(x), { ...m.APARELHO, id: 'bv', ap: 'vinhos', x: 40, y: m.tabua ? 820 : 785, z: 20, L: 550, A: 414, P: x.P - 40, cols: 5, rows: 3 }]
  if (m.ferro) return m.estanteMetalonMovel('eb', x.L, x.topo, x.P, { y: 300, A: 380 }, true, 3)
  if (x0 > 0) els.push(...coluna('be', 0, x0, x, m, { variacao: 2 }))
  const n = w > 600 ? 2 : 1, cor = m.tabua ? 'madeira' : m.estilo.caixa, caixa = { ...m.CAIXA, tipo: 'caixa', x: x0, z: 0, L: w, P: x.P, R: 0, N: 0, n: 0, puxModelo: m.estilo.puxPorta, cor }
  const cols = Math.min(6, Math.floor((w - 60) / 110)), aberto = x.topo - 1980
  els.push({ ...caixa, id: 'bb', y: 0, A: 900, R: 80, N: 1, n }, { ...caixa, id: 'bn', y: 900, A: 500, led: 'prateleiras', cor: m.estilo.nicho }, { ...caixa, id: 'bg', y: 1400, A: 580, N: 1, n, cfgPortas: [{ folha: 'vidro' }, { folha: 'vidro' }], led: 'prateleiras', cor: m.estilo.nicho })
  els.push({ ...m.PAINEL, id: 'bf', orient: 'vertical', x: x0 + E, y: 900 + E, z: E, L: w - 2 * E, A: 500 - 2 * E, P: 6, e: 6, cor: 'destaque' })
  els.push({ ...m.APARELHO, id: 'bv', ap: 'vinhos', x: x0 + (w - cols * 110) / 2, y: 900 + E, z: 30, L: cols * 110, A: 414, P: x.P - 40, cols, rows: 3 })
  if (aberto >= 200) els.push({ ...caixa, id: 'ba', y: 1980, A: aberto, cor: m.estilo.nicho })
  return els
}

/** L no canto: a coluna do canto é toda aberta e a perna continua as prateleiras dela na parede vizinha. */
function comCanto(x, m) {
  const w = Math.min(REGRAS.estante.formatos.canto, x.L), dir = x.canto === 'dir', xc = dir ? x.L - w : 0, n = Math.round(x.topo / REGRAS.estante.nicho), h = x.topo / n, xp = dir ? x.L - x.P : 0, els = []
  if (x.L - w >= REGRAS.estante.formatos.coluna[0]) els.push(...coluna('cr', dir ? 0 : w, x.L - w, x, m, { variacao: 1 }))
  if (m.ferro) return [...els, { ...m.METALON, id: 'cc', x: xc, y: 0, z: 0, L: w, A: x.topo, P: x.P, N: n - 1 }, { ...m.METALON, id: 'cp', x: xp, y: 0, z: x.P, L: x.P, A: x.topo, P: x.perna, N: n - 1 }]
  const cor = m.tabua ? 'madeira' : m.estilo.nicho, vaos = Math.ceil(x.perna / 900)
  for (let i = 0; i < n; i++) els.push({ ...m.CAIXA, id: `cc${i}`, tipo: 'caixa', x: xc, y: i * h, z: 0, L: w, A: h, P: x.P, R: 0, N: 0, n: 0, puxModelo: m.estilo.puxPorta, cor })
  for (let i = 0; i <= n; i++) els.push({ ...m.PAINEL, id: `cp${i}`, orient: 'horizontal', x: xp, y: i === n ? x.topo - E : i * h, z: x.P, L: x.P, A: E, P: x.perna, e: E, cor })
  for (let k = 1; k <= vaos; k++) for (let i = 0; i < n; i++) els.push({ ...m.PAINEL, id: `cv${k}x${i}`, orient: 'vertical', x: xp, y: i * h + E, z: x.P + (x.perna / vaos) * k - E, L: x.P, A: h - (i === n - 1 ? 2 : 1) * E, P: E, e: E, cor })
  return els
}
