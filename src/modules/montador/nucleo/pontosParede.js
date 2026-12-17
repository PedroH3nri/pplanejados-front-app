// Medidas de um ponto da parede como se mede na obra: distância até a parede esquerda, a direita, o chão e o teto.
// O ponto guarda o centro (x, y), o tamanho (ocupa), a zona morta em volta e quanto sai da parede. Sem Vue.
import { PONTOS } from './desenhoPlanta.js'
import { LETRAS, paredes, teto } from './planta.js'

export const LADO_MINIMO = 10
const mm = (v) => Math.round(v).toLocaleString('pt-BR')

/** Tamanho do ponto: o marcado nele ou, num ponto sem tamanho, o do primeiro modelo do tipo. */
export function tamanhoDoPonto(pt) {
  const tipo = PONTOS[pt.tipo]
  if (pt.ocupa) return { L: pt.ocupa.largura, A: pt.ocupa.altura, zona: pt.zona || 0, sai: pt.sai || 0, variante: pt.variante || '' }
  const mod = tipo.modelos[0]
  return { L: mod.L, A: mod.A, zona: tipo.zona, sai: mod.sai, variante: mod.id }
}

/** Comprimento da parede e altura do teto no lugar do ponto. */
function medidasDaParede(planta, parede, x) {
  return { comprimento: paredes(planta.cantos)[parede].comprimento, teto: teto(planta, parede, x) }
}

/** Distâncias das bordas do ponto até a parede esquerda, a direita, o chão e o teto. */
export function distancias(planta, r) {
  const { comprimento, teto: t } = medidasDaParede(planta, r.parede, r.x)
  return { esq: r.x - r.L / 2, dir: comprimento - r.x - r.L / 2, chao: r.y - r.A / 2, teto: t - r.y - r.A / 2 }
}

/**
 * Rascunho com uma distância trocada: as outras bordas ficam onde estão e o tamanho sai da diferença.
 * Devolve { rascunho } ou { erro } (o valor é recusado e o anterior fica).
 */
export function mudarDistancia(planta, r, lado, valor) {
  const d = { ...distancias(planta, r), [lado]: valor }
  const { comprimento } = medidasDaParede(planta, r.parede, r.x)
  const L = comprimento - d.esq - d.dir
  const x = d.esq + L / 2
  const A = medidasDaParede(planta, r.parede, x).teto - d.chao - d.teto
  return conferir(planta, { ...r, L, A, x, y: d.chao + A / 2 })
}

/** Rascunho com outro tamanho (modelo escolhido), mantendo o centro. */
export function mudarTamanho(planta, r, L, A) {
  return conferir(planta, { ...r, L, A })
}

const NOME_VAO = { porta: 'da porta', correr: 'da porta de correr', janela: 'da janela', vao: 'livre' }

/** O ponto (sem a zona morta) entra no vão da porta, da janela ou do vão livre. */
function cruzaAbertura(o, r) {
  const base = o.tipo === 'janela' ? o.peitoril || 0 : 0
  const x = Math.min(o.x + o.largura, r.x + r.L / 2) - Math.max(o.x, r.x - r.L / 2)
  const y = Math.min(base + o.altura, r.y + r.A / 2) - Math.max(base, r.y - r.A / 2)
  return x > 0.5 && y > 0.5
}

/** Confere se o ponto cabe na parede (sem passar de nenhuma borda) e tem tamanho. */
export function conferir(planta, r) {
  const letra = LETRAS[r.parede]
  const { comprimento } = medidasDaParede(planta, r.parede, r.x)
  if (r.L < LADO_MINIMO || r.A < LADO_MINIMO) return { erro: `Não coube: o ponto ficaria sem tamanho (mínimo de ${LADO_MINIMO} mm de cada lado). O valor anterior foi mantido.` }
  if (r.x - r.L / 2 < -0.5 || r.x + r.L / 2 > comprimento + 0.5) return { erro: `Não coube: o ponto passaria do fim da parede ${letra} (${mm(comprimento)} mm). O valor anterior foi mantido.` }
  const t = Math.min(teto(planta, r.parede, r.x - r.L / 2), teto(planta, r.parede, r.x + r.L / 2))
  if (r.y - r.A / 2 < -0.5) return { erro: 'Não coube: o ponto passaria do chão. O valor anterior foi mantido.' }
  if (r.y + r.A / 2 > t + 0.5) return { erro: `Não coube: o ponto passaria do teto (${mm(t)} mm). O valor anterior foi mantido.` }
  const vao = (planta.aberturas || []).find((o) => o.parede === r.parede && cruzaAbertura(o, r))
  if (vao) return { erro: `Não coube: o ponto cairia no vão ${NOME_VAO[vao.tipo]} da parede ${letra}. O valor anterior foi mantido.` }
  return { rascunho: r }
}

/** Rascunho do modal a partir de um ponto salvo, ou de um ponto novo do tipo no meio da parede. */
export function rascunhoDoPonto(planta, parede, pt = null, tipo = 'tomada') {
  const base = pt || { parede, tipo, x: paredes(planta.cantos)[parede].comprimento / 2, y: PONTOS[tipo].y, obs: '' }
  return { id: base.id || null, parede: base.parede, tipo: base.tipo, x: base.x, y: base.y, obs: base.obs || '', ...tamanhoDoPonto(base) }
}

/** Os dois pontos (com a zona morta de cada um) se tocam? */
const encosta = (a, b) => Math.abs(a.x - b.x) < (a.L + b.L) / 2 + Math.max(a.zona || 0, b.zona || 0) - 0.5
  && Math.abs(a.y - b.y) < (a.A + b.A) / 2 + Math.max(a.zona || 0, b.zona || 0) - 0.5

/**
 * Cópia do ponto ao lado dele, na mesma altura, tipo e tamanho: o primeiro lugar livre à direita
 * (zonas mortas encostadas), senão à esquerda. Devolve { rascunho } (sem id) ou { erro }.
 */
export function duplicarPonto(planta, r) {
  const ocupados = [...(planta.pontos || []).filter((q) => q.parede === r.parede && q.id !== r.id).map((q) => rascunhoDoPonto(planta, q.parede, q)), r]
  const passo = r.L + (r.zona || 0), { comprimento } = medidasDaParede(planta, r.parede, r.x)
  for (const lado of [1, -1]) for (let k = 1; k * passo <= comprimento; k++) {
    const copia = { ...r, id: null, x: r.x + lado * k * passo }
    const res = conferir(planta, copia)
    if (!res.erro && !ocupados.some((o) => encosta(o, copia))) return res
  }
  return { erro: `Não coube outro ponto igual na parede ${LETRAS[r.parede]}: não há lugar livre ao lado dele.` }
}

/** Ponto como vai para a planta (mm inteiros, só os campos do contrato). */
export function pontoDoRascunho(r, id) {
  const p = { id, parede: r.parede, tipo: r.tipo, x: Math.round(r.x), y: Math.round(r.y), obs: r.obs || '', ocupa: { largura: Math.round(r.L), altura: Math.round(r.A) } }
  if (r.zona) p.zona = Math.round(r.zona)
  if (r.sai) p.sai = Math.round(r.sai)
  if (r.variante) p.variante = r.variante
  return p
}

/** Resumo de uma linha do ponto: tamanho, distância da esquerda e do chão (até a borda) e zona morta. */
export function resumoDoPonto(planta, pt) {
  const r = rascunhoDoPonto(planta, pt.parede, pt), d = distancias(planta, r)
  const tam = pt.ocupa ? `${mm(r.L)} × ${mm(r.A)}` : 'tamanho a medir'
  return `${tam} · ${mm(d.esq)} da esq., ${mm(d.chao)} do chão${r.zona && pt.ocupa ? ` · zona ${mm(r.zona)}` : ''}`
}

/** Alturas de costume em que o ponto arrastado encaixa (centro, do chão). */
const ALTURAS_DE_COSTUME = [300, 1100, 1200, 2200]

/** Caixas dos outros pontos da parede (sem o que está sendo arrastado). */
function outrosPontos(planta, r) {
  return (planta.pontos || []).filter((q) => q.parede === r.parede && PONTOS[q.tipo] && q.id !== r.id).map((q) => {
    const t = tamanhoDoPonto(q)
    return { x0: q.x - t.L / 2, x1: q.x + t.L / 2, y0: q.y - t.A / 2, y1: q.y + t.A / 2, cx: q.x, cy: q.y }
  })
}

/** O alvo mais perto (dentro da tolerância) de um dos valores do ponto; devolve o deslocamento e a guia. */
function maisPerto(valores, alvos, tol) {
  let melhor = null
  for (const v of valores) for (const a of alvos) {
    const d = a - v
    if (Math.abs(d) <= tol && (!melhor || Math.abs(d) < Math.abs(melhor.d))) melhor = { d, guia: a }
  }
  return melhor
}

/**
 * Arraste do ponto na prévia: o centro vai para (x, y) e encaixa (dentro de tol mm) no alinhamento dos outros pontos
 * (centro e bordas), nas bordas dos vãos, nas alturas de costume e no mesmo espaçamento dos vizinhos da fileira.
 * Sem encaixe, anda de 10 em 10 mm. Devolve { rascunho, guias, cotas } ou { erro } (o anterior fica).
 */
export function arrastarPonto(planta, r, x, y, tol = 0, encaixar = true) {
  const { comprimento } = medidasDaParede(planta, r.parede, x)
  const meioL = r.L / 2, meioA = r.A / 2
  let nx = Math.max(meioL, Math.min(comprimento - meioL, x)), ny = Math.max(meioA, y)
  const outros = outrosPontos(planta, r), vaos = (planta.aberturas || []).filter((o) => o.parede === r.parede)
  const guias = []
  if (encaixar && tol > 0) {
    const ax = maisPerto([nx, nx - meioL, nx + meioL], [0, comprimento, ...outros.flatMap((o) => [o.cx, o.x0, o.x1]), ...vaos.flatMap((o) => [o.x, o.x + o.largura])], tol)
    if (ax) { nx += ax.d; guias.push({ eixo: 'x', v: ax.guia }) }
    const alturasVao = vaos.flatMap((o) => { const b = o.tipo === 'janela' ? o.peitoril || 0 : 0; return [b, b + o.altura] })
    const ay = maisPerto([ny, ny - meioA, ny + meioA], [...outros.flatMap((o) => [o.cy, o.y0, o.y1]), ...ALTURAS_DE_COSTUME, ...alturasVao], tol)
    if (ay) { ny += ay.d; guias.push({ eixo: 'y', v: ay.guia }) }
  }
  if (!guias.some((g) => g.eixo === 'x')) nx = Math.round(nx / 10) * 10
  if (!guias.some((g) => g.eixo === 'y')) ny = Math.round(ny / 10) * 10
  const { esq, dir, cotas } = espacamento(outros, nx - meioL, nx + meioL, ny - meioA, ny + meioA, comprimento)
  // mesmo espaçamento: centrado entre os vizinhos, ou com o vão que já existe entre dois vizinhos da fileira
  if (encaixar && tol > 0 && !guias.some((g) => g.eixo === 'x')) {
    const iguais = [(dir.g - esq.g) / 2, ...cotas.flatMap((g) => [g - esq.g, dir.g - g])]
    const d = iguais.filter((v) => Math.abs(v) <= tol).sort((p, q) => Math.abs(p) - Math.abs(q))[0]
    if (d !== undefined) { nx += d; guias.push({ eixo: 'espaco' }) }
  }
  const res = conferir(planta, { ...r, x: nx, y: ny })
  if (res.erro) return res
  const fim = espacamento(outros, nx - meioL, nx + meioL, ny - meioA, ny + meioA, comprimento)
  return { rascunho: res.rascunho, guias, cotas: [fim.esq, fim.dir] }
}

/** Vão livre do ponto até o vizinho da fileira (ou a parede) de cada lado, e os vãos entre os vizinhos. */
function espacamento(outros, x0, x1, y0, y1, comprimento) {
  const fileira = outros.filter((o) => o.y0 < y1 && o.y1 > y0).sort((p, q) => p.x0 - q.x0)
  const aEsq = fileira.filter((o) => o.x1 <= x0 + 0.5).pop(), aDir = fileira.find((o) => o.x0 >= x1 - 0.5)
  const esq = { de: aEsq ? aEsq.x1 : 0, ate: x0, g: x0 - (aEsq ? aEsq.x1 : 0) }
  const dir = { de: x1, ate: aDir ? aDir.x0 : comprimento, g: (aDir ? aDir.x0 : comprimento) - x1 }
  const cotas = fileira.slice(1).map((o, i) => o.x0 - fileira[i].x1).filter((g) => g > 0)
  return { esq: { ...esq, y: (y0 + y1) / 2 }, dir: { ...dir, y: (y0 + y1) / 2 }, cotas }
}
