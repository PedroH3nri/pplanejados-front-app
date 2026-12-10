// Modelos (templates) de móvel: guardam as regras, não as medidas fixas. Ao inserir com outra largura
// ou altura, cada elemento se reescala: espessuras, rodapé e pés ficam iguais, prateleiras seguem o
// passo do modelo e as dobradiças voltam ao recomendado pela altura nova.
import { caixaDe, proximoId } from './edicao.js'

const clonar = (o) => JSON.parse(JSON.stringify(o))
const MINIMO_COLUNA = 250, MAXIMO_COLUNA = 1000

/** Guarda os elementos (posições relativas ao canto do móvel) e as texturas como modelo. */
export function criarModelo(projeto, ids, nome) {
  const els = projeto.elementos.filter((o) => ids.includes(o.id))
  const cs = els.map(caixaDe)
  const x0 = Math.min(...cs.map((c) => c.x0)), y0 = Math.min(...cs.map((c) => c.y0)), z0 = Math.min(...cs.map((c) => c.z0))
  const L = Math.round(Math.max(...cs.map((c) => c.x1)) - x0), A = Math.round(Math.max(...cs.map((c) => c.y1)) - y0), P = Math.round(Math.max(...cs.map((c) => c.z1)) - z0)
  const elementos = els.map(({ movel, comp, grupo, ...el }) => ({ ...clonar(el), x: el.x - x0, y: el.y - y0, z: el.z - z0 }))
  const ov = {}
  for (const [k, v] of Object.entries(projeto.ov || {})) {
    const [id, peca] = k.split('/')
    if (ids.includes(id)) ov[`${id}/${peca}`] = v
  }
  return { id: `mod-${Date.now()}`, nome: (nome || 'Modelo').slice(0, 80), L, A, P, elementos, ov }
}

/** Escala um valor de posição/medida, mantendo inteiros. */
const esc = (v, f) => Math.round(v * f)

/** Espessura da chapa conforme a orientação (não muda com a escala). */
function fixoEm(el, eixo) {
  if (el.tipo === 'painel') return { lateral: 'L', horizontal: 'A', vertical: 'P' }[el.orient] === eixo
  return el.tipo === 'aparelho' || (el.tipo === 'pes' && eixo === 'A')
}

/** Reescala um elemento do modelo para a largura (fx) e a altura (fy) novas. */
function reescalar(el, fx, fy, hb) {
  const y = el.y || 0
  const n = { ...clonar(el), x: esc(el.x, fx), y: y <= hb ? y : Math.round(hb + (y - hb) * fy) }
  if (!fixoEm(el, 'L')) n.L = esc(el.L, fx)
  else if (el.tipo === 'aparelho') n.x = Math.round(esc(el.x + el.L / 2, fx) - el.L / 2)
  if (!fixoEm(el, 'A')) n.A = esc(el.A, fy)
  if ((el.tipo === 'caixa' || el.tipo === 'nicho') && el.N) n.N = Math.max(0, Math.round((el.N + 1) * fy) - 1)
  if (el.tipo === 'gaveteiro' && el.G) n.G = Math.min(5, Math.max(1, Math.round(el.G * fy)))
  if (n.cfgPortas) n.cfgPortas = n.cfgPortas.map(({ dob, ...c }) => c)
  if (el.tipo === 'caixa' && !el.D && (el.n === 1 || el.n === 2) && el.abertura !== 'correr') {
    n.n = n.L - 2 * (el.e || 18) > 600 ? 2 : 1
    if (n.n !== el.n) delete n.cfgPortas
  }
  return n
}

/** Avisos do modelo reescalado: colunas fora da faixa de fabricação. */
function avisosDe(els) {
  const avisos = []
  for (const el of els) {
    if (el.tipo !== 'caixa' && el.tipo !== 'nicho') continue
    const coluna = (el.L - 2 * (el.e || 18) - (el.D || 0) * (el.e || 18)) / ((el.D || 0) + 1)
    const nome = el.nome || 'Caixa'
    if (coluna < MINIMO_COLUNA) avisos.push(`${nome}: coluna de ${Math.round(coluna)} mm fica estreita demais (mínimo ${MINIMO_COLUNA} mm)`)
    if (coluna > MAXIMO_COLUNA) avisos.push(`${nome}: coluna de ${Math.round(coluna)} mm passa de ${MAXIMO_COLUNA} mm; divida em mais colunas`)
  }
  return avisos
}

/**
 * Insere o modelo à direita do que existe, com largura L e altura A (padrão: as do modelo), num móvel
 * novo. Devolve { projeto, ids, avisos }.
 */
export function inserirModelo(projeto, modelo, { L = modelo.L, A = modelo.A } = {}) {
  const novo = clonar(projeto)
  const hb = Math.max(0, ...modelo.elementos.filter((o) => o.tipo === 'pes').map((o) => (o.y || 0) + o.A))
  const fx = L / modelo.L, fy = (A - hb) / Math.max(1, modelo.A - hb)
  const x0 = novo.elementos.reduce((m, o) => Math.max(m, caixaDe(o).x1 + 100), 0)
  if (!novo.moveis?.length) novo.moveis = [{ id: 'm1', nome: novo.nome || 'Móvel' }]
  for (const el of novo.elementos) el.movel ||= novo.moveis[0].id
  const nm = novo.moveis.reduce((m, o) => Math.max(m, Number(/^m(\d+)$/.exec(o.id)?.[1] || 0)), 0) + 1
  const movel = `m${nm}`
  novo.moveis.push({ id: movel, nome: modelo.nome })
  const ids = [], mapa = {}
  for (const el of modelo.elementos.map((o) => reescalar(o, fx, fy, hb))) {
    const id = proximoId(novo)
    mapa[el.id] = id
    novo.elementos.push({ ...el, id, movel, x: el.x + x0 })
    ids.push(id)
  }
  novo.ov = { ...(novo.ov || {}) }
  for (const [k, v] of Object.entries(modelo.ov || {})) {
    const [id, peca] = k.split('/')
    if (mapa[id]) novo.ov[`${mapa[id]}/${peca}`] = v
  }
  return { projeto: novo, ids, avisos: avisosDe(novo.elementos.filter((o) => ids.includes(o.id))) }
}

const CHAVE = 'pplanejados:montador:modelos'

/** Modelos guardados (no protótipo, no navegador; no sistema, no cadastro da empresa). */
export function lerModelos() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || '[]')
  } catch {
    return []
  }
}

/** Guarda a lista de modelos. */
export function gravarModelos(lista) {
  localStorage.setItem(CHAVE, JSON.stringify(lista))
}
