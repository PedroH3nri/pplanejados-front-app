// Nenhum móvel de metalon é um elemento único (regra do Pedro, 22/12): a estrutura vira barras de tubo,
// prateleiras de chapa e portas avulsas, no mesmo lugar e com as mesmas texturas, cada peça editável.
import { girarNoGrupo, proximoId } from './edicao.js'
import { dobRecomendadas, pecasDoElemento } from './geometria.js'

/** Bitolas que a barra avulsa aceita. */
const BITOLAS = [20, 22, 25, 30, 40]
const ORIENT = { montante: 'vertical', 'travessa-fr': 'horizontal', 'travessa-lat': 'profundidade' }

/** A estrutura vira peças soltas? (prateleira de vidro não existe como chapa avulsa: essa continua inteira) */
const desmonta = (el) => el.tipo === 'metalon' && el.matPrat !== 'vidro'

/** Bitola de catálogo mais perto da pedida. */
const bitola = (t) => BITOLAS.reduce((m, b) => (Math.abs(b - t) < Math.abs(m - t) ? b : m))

/** Trechos da travessa entre os montantes que ela cruza (na prateleira suspensa ela passa por dentro deles). */
function trechos(p, montantes) {
  const cruza = montantes.filter((m) => m.z0 < p.z1 && m.z1 > p.z0 && m.x0 > p.x0 && m.x1 < p.x1).sort((a, b) => a.x0 - b.x0)
  const cortes = [p.x0, ...cruza.flatMap((m) => [m.x0, m.x1]), p.x1]
  return cortes.flatMap((x, i) => (i % 2 ? [] : [{ ...p, x0: x, x1: cortes[i + 1] }]))
}

/** Barra no lugar da peça de tubo. */
function barraDe(p, el) {
  const orient = ORIENT[p.g], [a, b] = { horizontal: [p.x0, p.x1], vertical: [p.y0, p.y1], profundidade: [p.z0, p.z1] }[orient].map(Math.round)
  return { tipo: 'barra', orient, tubo: bitola(el.tubo || 30), L: b - a, x: Math.round(p.x0), y: Math.round(p.y0), z: Math.round(p.z0) }
}

/** Chapa no lugar da prateleira (deitada) ou do fundo (de frente). */
function chapaDe(p) {
  const x = Math.round(p.x0), y = Math.round(p.y0), z = Math.round(p.z0)
  const L = Math.round(p.x1) - x, A = Math.round(p.y1 - p.y0), P = Math.round(p.z1 - p.z0)
  const deitada = p.g === 'prat-met'
  return { tipo: 'painel', orient: deitada ? 'horizontal' : 'vertical', papel: deitada ? 'prateleira' : 'fundo', mat: 'mdf', raio: 0, x, y, z, L, A, P, e: deitada ? A : P }
}

/** Portas de giro no lugar das portas de quadro de tubo (vidro ou chapa), com dobradiças. */
function portasDe(el) {
  const n = el.portasMet || 0, folga = 3, L = Math.floor((el.L - folga * (n + 1)) / n)
  return Array.from({ length: n }, (_, i) => ({
    peca: 'miolo-met-' + (i + 1),
    novo: {
      tipo: 'porta', x: folga + i * (L + folga), y: 0, z: el.P, L, A: el.A, e: 18, n: 1, R: 0, matPortas: 'mdf', frente: 'lisa',
      cfgPortas: [{ lado: n > 1 && i < n / 2 ? 'esquerda' : 'direita', dob: dobRecomendadas(el.A), tipoDob: 'reta', folha: el.folhaMet === 'chapa' ? 'chapa' : 'vidro' }],
    },
  }))
}

/** Peças soltas da estrutura a 0°: [{ peca (id na estrutura), novo (elemento sem id) }]. */
function pecasSoltas(el) {
  const pecas = pecasDoElemento(el), montantes = pecas.filter((p) => p.g === 'montante')
  const soltas = pecas.flatMap((p) => {
    if (p.g === 'travessa-fr') return trechos(p, montantes).map((t) => ({ peca: p.id, novo: barraDe(t, el) }))
    if (ORIENT[p.g]) return [{ peca: p.id, novo: barraDe(p, el) }]
    return p.g === 'prat-met' || p.g === 'fundo-met' ? [{ peca: p.id, novo: chapaDe(p) }] : []
  })
  return [...soltas, ...portasDe(el)].filter(({ novo }) => novo.L > 0)
}

/** Id da peça principal do elemento solto, para levar a textura. */
const PECA_PRINCIPAL = { barra: 'barra-met-1', painel: 'painel-1', porta: 'porta-1' }

/**
 * Troca toda estrutura de metalon do projeto por peças soltas (a primeira fica com o id da estrutura e todas
 * com o mesmo bloco). Sem estrutura para desmontar, devolve o próprio projeto.
 */
export function desmontarMetalon(projeto) {
  if (!projeto.elementos.some(desmonta)) return projeto
  let prox = Number(proximoId(projeto).slice(1))
  const ov = { ...(projeto.ov || {}) }, ocultas = { ...(projeto.ocultas || {}) }
  const elementos = projeto.elementos.flatMap((el) => {
    if (!desmonta(el)) return [el]
    const comum = { rot: 0, bloco: `b${el.id}`, ...(el.movel ? { movel: el.movel } : {}), ...(el.grupo ? { grupo: el.grupo } : {}) }
    const local = girarNoGrupo(el, -(el.rot || 0))
    const novos = pecasSoltas(local).map(({ peca, novo }, i) => {
      const id = i ? `e${prox++}` : el.id, destino = `${id}/${PECA_PRINCIPAL[novo.tipo]}`
      const tex = projeto.ov?.[`${el.id}/${peca}`], oculta = projeto.ocultas?.[`${el.id}/${peca}`]
      if (tex) ov[destino] = tex
      if (oculta) ocultas[destino] = oculta
      return girarNoGrupo({ ...novo, ...comum, id, x: (local.x || 0) + novo.x, y: (local.y || 0) + novo.y, z: (local.z || 0) + novo.z }, el.rot || 0)
    })
    for (const mapa of [ov, ocultas]) for (const k of Object.keys(mapa)) if (/^(montante|travessa-fr|travessa-lat|prat-met|fundo-met|quadro-met|miolo-met|vidro-met|puxador)-/.test(k.split('/')[1] || '') && k.startsWith(`${el.id}/`)) delete mapa[k]
    return novos
  })
  return { ...projeto, elementos, ov, ...(projeto.ocultas ? { ocultas } : {}) }
}
