// Desenho da bancada baixa com assento: banco com gavetas nas pontas, banco sob a janela e banco em L no canto.
import { REGRAS } from './regras.js'

/** Chapa de MDF que ainda cabe na placa, no comprimento. */
const CHAPA = 2700

/** Tampo ou ripa mais comprido que a placa sai em partes iguais. */
export function emChapas(el) {
  if (el.tipo !== 'painel' || el.orient !== 'horizontal' || el.L <= CHAPA) return [el]
  const n = Math.ceil(el.L / CHAPA), w = el.L / n
  return Array.from({ length: n }, (_, k) => ({ ...el, id: `${el.id}-${k + 1}`, x: el.x + k * w, L: w }))
}

/** Larguras dos módulos do banco: ponta igual dos dois lados e o assento no meio; o banco curto é todo assento, com gavetas embaixo. */
function modulosDoBanco(L) {
  if (L < REGRAS.bancada.formatos.duasPontas) return [['assentoGav', L / 2], ['assentoGav', L / 2]]
  const ponta = Math.round(Math.min(700, L * 0.27)), meio = L - 2 * ponta, k = Math.ceil(meio / 900)
  return [['gav', ponta], ...Array.from({ length: k }, () => ['assento', meio / k]), ['gav', ponta]]
}

/** Módulos do banco sob a janela: assento na largura toda, com gavetas nas pontas e nichos no meio. */
function modulosDaJanela(L) {
  const n = Math.max(2, Math.round(L / 700))
  return Array.from({ length: n }, (_, k) => [k === 0 || k === n - 1 ? 'assentoGav' : 'assento', L / n])
}

/** Módulos do L: no canto um vão aberto, que o banco da perna continua; o resto alterna gavetas e porta. */
function modulosDoCanto(x) {
  const F = REGRAS.bancada.formatos, resto = x.L - F.perna, n = Math.max(1, Math.round(resto / 800))
  const m = [['assento', F.perna], ...Array.from({ length: n }, (_, k) => [k % 2 ? 'porta' : 'gav', resto / n])]
  return x.canto === 'dir' ? m.reverse() : m
}

/** Bancada baixa com assento, no acabamento do estilo. base traz os moldes de caixa, chapa e gaveta do motor. */
export function bancadaComAssento(x, estilo, { CAIXA, PAINEL, GAV, pesPalito }) {
  const F = REGRAS.bancada.formatos, H = REGRAS.bancada.A, z = x.d0 || 0, P = x.P, tabua = estilo.bancadaTipo === 'tabua', palito = estilo.bancadaTipo === 'pes' && !x.perna
  const e = tabua ? 60 : 30, pes = palito ? 150 : 0, R = pes ? 0 : 60, corpo = tabua ? 'madeira' : estilo.caixa, els = []
  const almofada = (id, xa, za, L, Pa) => ({ tipo: 'aparelho', ap: 'estofado', id, x: xa, y: H - F.almofada, z: za, L, A: F.almofada, P: Pa, rot: 0, cor: 'tecido' })
  const tampo = (id, xa, za, L, Pa, topo) => ({ ...PAINEL, id, orient: 'horizontal', x: xa, y: topo - e, z: za, L, A: e, P: Pa, e, cor: 'madeira' })
  const mods = x.perna ? modulosDoCanto(x) : x.formato === 'janela' ? modulosDaJanela(x.L) : modulosDoBanco(x.L)
  let s = 0, trecho = null
  const fecha = () => { if (trecho) { const { k, a, b, senta } = trecho, topo = senta ? H - F.almofada : H; els.push(tampo(`bct${k}`, a, z, b - a, P, topo)); if (senta) els.push(almofada(`bca${k}`, a + 5, z + 5, b - a - 10, P - 10)) } trecho = null }
  mods.forEach(([tipo, w], k) => {
    const senta = tipo.startsWith('assento'), topo = senta ? H - F.almofada : H
    const caixa = { ...CAIXA, id: `bc${k}`, x: s, y: pes, z, L: w, A: topo - e - pes, P, R, puxModelo: estilo.pux, cor: corpo }
    if (tipo === 'gav' || tipo === 'assentoGav') els.push({ ...caixa, ...GAV, tipo: 'gaveteiro', G: 1 })
    else if (tipo === 'porta') els.push({ ...caixa, tipo: 'caixa', n: w > 600 ? 2 : 1, N: 0, puxModelo: estilo.puxPorta })
    else els.push({ ...caixa, tipo: 'caixa', n: 0, N: 0, cor: estilo.nicho })
    // o tampo é um só enquanto a altura não muda
    if (trecho && trecho.senta !== senta) fecha()
    trecho ||= { k, a: s, b: s, senta }
    trecho.b = s += w
  })
  fecha()
  if (pes) els.push(pesPalito('bcp', 0, z, x.L, P, pes))
  if (x.perna) {
    // a perna é um banco aberto: tampo com almofada, chapa na ponta, apoio no meio e uma base para cestos
    const xa = x.canto === 'dir' ? x.L - F.perna : 0, topo = H - F.almofada, vaos = Math.ceil(x.perna / 900)
    els.push(tampo('bpt', xa, P, F.perna, x.perna, topo), almofada('bpa', xa + 5, P - 5, F.perna - 10, x.perna))
    for (let k = 1; k <= vaos; k++) els.push({ ...PAINEL, id: `bpl${k}`, orient: 'vertical', x: xa, y: 0, z: P + (x.perna / vaos) * k - e, L: F.perna, A: topo - e, P: e, e, cor: 'madeira' })
    for (let k = 0; k < vaos; k++) els.push({ ...PAINEL, id: `bpb${k}`, orient: 'horizontal', x: xa, y: 60, z: P + (x.perna / vaos) * k, L: F.perna, A: 18, P: x.perna / vaos - e, e: 18, cor: 'madeira' })
  }
  return els
}
