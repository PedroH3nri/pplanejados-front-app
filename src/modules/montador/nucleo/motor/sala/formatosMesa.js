// Formato da mesa de centro e dos apoios pela planta, depois do resto da sala no lugar: única, par de mesas na frente do sofá
// largo, grande quando a conversa tem gente em volta e só a lateral do sofá quando a mesa fecharia a passagem.
import { algum, circulacao, falhaNaPlanta, ret, vaosMortos } from './motor.js'
import { REGRAS } from './regras.js'

export const FORMATOS_MESA_SALA = ['unica', 'par', 'grande', 'lateral']
export const NOME_FORMATO_MESA_SALA = { unica: 'mesa de centro única', par: 'par de mesas de centro', grande: 'mesa de centro grande', lateral: 'só mesas laterais' }

const mesmo = (a, b) => a.x0 === b.x0 && a.x1 === b.x1 && a.z0 === b.z0 && a.z1 === b.z1

/** O arranjo com outra mesa e outras laterais, sem mudar o original. */
function trocar(c, mesa, laterais = c.laterais) {
  const saem = [...(c.mesa.pe || []), ...c.laterais.flatMap((l) => l.pe)]
  return { ...c, mesa, laterais, corpo: [...c.corpo.filter((r) => !saem.some((q) => mesmo(q, r))), ...(mesa.pe || []), ...laterais.flatMap((l) => l.pe)] }
}

const vaos = (c, L) => L.ps.reduce((n, p) => n + vaosMortos(c, L, p).length, 0)

/** Peças novas (retângulos pe) sem bater em nada, sem vão morto novo e sem piorar a passagem. */
function cabeNaSala(antes, depois, L, pe, topo) {
  const novas = new Set(pe), outras = [...depois.corpo.filter((r) => !novas.has(r)), ...depois.tv.pe, ...depois.extras.flatMap((x) => [...x.pe, ...x.usos]), ...(depois.aparador?.usos || [])]
  return !falhaNaPlanta(L, pe, topo) && !algum(pe, outras) && vaos(depois, L) <= vaos(antes, L) && circulacao(depois, L).falta.every((f) => circulacao(antes, L).falta.includes(f))
}

/** A mesma mesa mais funda para o lado da TV, com 600 livres até o rack. */
function grande(c, L) {
  const m = c.mesa, M = REGRAS.mesaCentro
  if (m.ausente) return null
  for (const P of M.formatos.fundos) {
    const d0 = m.d1 - P
    if (d0 < c.rackP + M.ateRack || P > m.L) continue
    const mesa = { ...m, d0, P, pe: [ret(c.T, m.s0, m.s1, d0, m.d1, 'mesa de centro')] }, n = trocar(c, mesa)
    if (cabeNaSala(c, n, L, mesa.pe, M.A)) return n
  }
  return null
}

/** Duas mesas de tamanhos e alturas diferentes no lugar da mesa única. */
function par(c) {
  const m = c.mesa, F = REGRAS.mesaCentro.formatos
  if (m.ausente || m.L < F.parDe || m.P < 600) return null
  const Lb = F.menor, La = Math.min(F.maior, m.L - F.entre - Lb), s0 = (m.s0 + m.s1 - La - Lb - F.entre) / 2, d = (m.d0 + m.d1) / 2
  const pecas = [{ s0, L: La, d0: m.d0, P: m.P, A: REGRAS.mesaCentro.A }, { s0: s0 + La + F.entre, L: Lb, d0: d - Lb / 2, P: Lb, A: F.alturaMenor }]
  return trocar(c, { ...m, pecas, pe: pecas.map((x) => ret(c.T, x.s0, x.s0 + x.L, x.d0, x.d0 + x.P, 'mesa de centro')) })
}

/** Sem mesa de centro: uma lateral de cada lado do sofá, estreita se for preciso para a passagem continuar livre. */
function soLaterais(c, L) {
  const R = REGRAS.lateral, prof = c.sofa.dB - R.P - 100
  let n = trocar(c, { ausente: true })
  for (const lado of ['esq', 'dir']) {
    if (n.laterais.some((l) => l.lado === lado)) continue
    for (const w of [R.L, ...R.estreitas]) {
      const s0 = lado === 'esq' ? c.sofa.s0 - R.vao - w : c.sofa.s1 + R.vao, pe = [ret(c.T, s0, s0 + w, prof, prof + R.P, 'mesa lateral')]
      if (s0 < 0 || s0 + w > c.T.comprimento) continue
      const com = trocar(n, n.mesa, [...n.laterais, { lado, s0, s1: s0 + w, pe }])
      if (cabeNaSala(c, com, L, pe, R.A)) { n = com; break }
    }
  }
  return n.laterais.length ? n : null
}

/** As versões da mesa que cabem com o resto da sala no lugar, por formato. */
function versoesDaMesa(c, L) {
  const v = { unica: c.mesa.ausente ? null : c, par: par(c), grande: grande(c, L), lateral: soLaterais(c, L) }
  return Object.fromEntries(Object.entries(v).filter(([, n]) => n))
}

/** Formato que a planta pede: gente em volta pede a grande, sofá largo de frente pede o par, sala pequena só a lateral. */
function formatoDaPlanta(c, versoes, estilo) {
  const emVolta = c.tip === 'L' || c.poltronas.length > 0
  const ordem = [...(emVolta ? ['grande'] : []), ...(!emVolta && estilo.mesaPar !== false ? ['par'] : []), 'unica', 'lateral']
  return ordem.find((f) => versoes[f])
}

/** Põe o formato na mesa de centro (o pedido ou o que a planta escolhe) e diz quando o pedido não coube. */
export function formatarMesaDaSala(c, L, estilo) {
  if (c.mesaFormato) return
  const versoes = versoesDaMesa(c, L), pedido = L.mesaFormato, formato = versoes[pedido] ? pedido : formatoDaPlanta(c, versoes, estilo)
  if (pedido && !versoes[pedido]) c.mesaNaoCoube = `${NOME_FORMATO_MESA_SALA[pedido]}: não coube nesta planta (ficou o que a planta escolheu)`
  if (!formato) return
  const { mesa, laterais, corpo } = versoes[formato]
  Object.assign(c, { mesa, laterais, corpo, mesaFormato: formato })
}

/** Base recuada de quatro chapas embaixo do tampo. */
function baseEmCaixa(id, m, H, rx, rz, cor, { PAINEL, E }) {
  const x = m.s0 + rx, z = m.d0 + rz, L = m.L - 2 * rx, P = m.P - 2 * rz
  return [
    ...[z, z + P - E].map((zz, i) => ({ ...PAINEL, id: `${id}f${i}`, orient: 'vertical', x, y: 0, z: zz, L, A: H, P: E, e: E, cor })),
    ...[x, x + L - E].map((xx, i) => ({ ...PAINEL, id: `${id}l${i}`, orient: 'lateral', x: xx, y: 0, z: z + E, L: E, A: H, P: P - 2 * E, e: E, cor })),
  ]
}

/** Base em cruz de três chapas, para o tampo redondo. */
function baseEmCruz(id, m, H, r, cor, { PAINEL, E }) {
  const x = m.s0 + r, L = m.L - 2 * r, z = m.d0 + r, P = m.P - 2 * r, xm = x + (L - E) / 2, zm = z + (P - E) / 2
  return [
    { ...PAINEL, id: `${id}f`, orient: 'vertical', x, y: 0, z: zm, L, A: H, P: E, e: E, cor },
    ...[[z, zm - z], [zm + E, z + P - zm - E]].map(([zz, p], i) => ({ ...PAINEL, id: `${id}l${i}`, orient: 'lateral', x: xm, y: 0, z: zz, L: E, A: H, P: p, e: E, cor })),
  ]
}

/** Uma mesa no desenho do estilo; com prateleira embaixo quando é a grande. */
function desenhoDaMesa(id, m, H, estilo, funda, moldes) {
  const { PAINEL, METALON, E, pesPalito } = moldes, v = estilo.mesaCentro, cor = estilo.mesaCor || 'madeira'
  const tampo = (e, extra) => ({ ...PAINEL, id: `${id}t`, orient: 'horizontal', x: m.s0, y: H - e, z: m.d0, L: m.L, A: e, P: m.P, e, cor, ...extra })
  if (v === 'metalon') return [{ ...METALON, id, x: m.s0, y: 0, z: m.d0, L: m.L, A: H, P: m.P, N: 1, tubo: 30 }]
  if (v === 'redonda') return [tampo(36, { raio: Math.floor(Math.min(m.L, m.P) / 2) }), ...baseEmCruz(`${id}b`, m, H - 36, Math.round(Math.min(m.L, m.P) / 5), 'frente', moldes)]
  if (v === 'pes') return [tampo(30, { raio: Math.min(80, Math.round(m.P / 6)) }), pesPalito(`${id}p`, m.s0 + 40, m.d0 + 40, m.L - 80, m.P - 80, H - 30)]
  if (v === 'tabua') {
    const r = Math.min(80, Math.round(m.L / 10)), pes = [m.s0 + r, m.s0 + m.L - r - 70]
    return [tampo(70), ...pes.map((x, i) => ({ ...PAINEL, id: `${id}l${i}`, orient: 'lateral', x, y: 0, z: m.d0 + 60, L: 70, A: H - 70, P: m.P - 120, e: 70, cor })), ...(funda ? [{ ...PAINEL, id: `${id}s`, orient: 'horizontal', x: pes[0] + 70, y: 110, z: m.d0 + 90, L: pes[1] - pes[0] - 70, A: 30, P: m.P - 180, e: 30, cor }] : [])]
  }
  if (!funda) return [tampo(36), ...baseEmCaixa(`${id}b`, m, H - 36, Math.round(m.L / 7), Math.round(m.P / 5), cor, moldes)]
  // grande: aberta dos dois lados, com a prateleira de livros embaixo
  const r = 100, x0 = m.s0 + r, x1 = m.s0 + m.L - r - E
  return [tampo(36), ...[x0, x1].map((x, i) => ({ ...PAINEL, id: `${id}l${i}`, orient: 'lateral', x, y: 0, z: m.d0 + r, L: E, A: H - 36, P: m.P - 2 * r, e: E, cor })),
    { ...PAINEL, id: `${id}s`, orient: 'horizontal', x: x0 + E, y: 100, z: m.d0 + r, L: x1 - x0 - E, A: E, P: m.P - 2 * r, e: E, cor }]
}

/** Peças da mesa de centro no formato escolhido. */
export function mesaCentroEls(c, estilo, moldes) {
  const m = c.mesa
  if (m.ausente) return []
  if (m.pecas) return m.pecas.flatMap((p, i) => desenhoDaMesa(i ? 'mcn' : 'mc', p, p.A, i && !['metalon', 'redonda', 'pes', 'tabua'].includes(estilo.mesaCentro) ? { ...estilo, mesaCor: 'frente' } : estilo, false, moldes))
  return desenhoDaMesa('mc', m, REGRAS.mesaCentro.A, estilo, c.mesaFormato === 'grande', moldes)
}

/** Peças da mesa lateral no material do estilo. */
export function mesaLateralEls(l, z, estilo, moldes) {
  const { PAINEL, METALON, pesPalito } = moldes, cor = estilo.mesaCor || 'madeira'
  const R = REGRAS.lateral, L = l.s1 - l.s0, id = `ml${l.lado}`, m = { s0: l.s0, d0: z, L, P: R.P }
  if (estilo.mesaCentro === 'metalon') return [{ ...METALON, id, x: l.s0, y: 0, z, L, A: R.A, P: R.P, N: 1, tubo: 25 }]
  const tampo = { ...PAINEL, id: `${id}t`, orient: 'horizontal', x: l.s0, y: R.A - 30, z, L, A: 30, P: R.P, e: 30, cor, raio: { redonda: Math.floor(L / 2) - 1, pes: 60 }[estilo.mesaCentro] || 0 }
  if (estilo.mesaCentro === 'redonda') return [tampo, ...baseEmCruz(`${id}b`, m, R.A - 30, Math.round(L / 5), 'frente', moldes)]
  if (estilo.mesaCentro === 'pes') return [tampo, pesPalito(`${id}p`, l.s0 + 30, z + 30, L - 60, R.P - 60, R.A - 30)]
  return [tampo, ...baseEmCaixa(`${id}b`, m, R.A - 30, Math.round(L / 6), Math.round(R.P / 6), cor, moldes)]
}
