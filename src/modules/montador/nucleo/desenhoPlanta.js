// Contas do editor da planta (desenho, formas prontas, ids e itens novos). Sem Vue, sem DOM.
import { area, dentro, paredes } from './planta.js'

export const GRADE = 50
export const ABERTURAS = { porta: 'Porta', correr: 'Porta de correr', janela: 'Janela', vao: 'Vão livre' }
export const DETALHES = { viga: 'Viga', rebaixo: 'Rebaixo de gesso', cano: 'Cano aparente', revestimento: 'Revestimento' }
/** Modelo de ponto: o que preenche o tamanho (largura × altura em volta do centro) e quanto sai da parede. */
const m = (id, rotulo, L, A, sai) => ({ id, rotulo, L, A, sai })
const SAIDA_AGUA = [m('saida', 'Saída 1/2"', 60, 60, 60), m('registro', 'Registro', 150, 150, 80)]

/**
 * Pontos da parede. Cada tipo traz os modelos mais comuns (medidas de referência, que o vendedor corrige na obra),
 * a zona morta padrão em volta, que o móvel não pode cobrir, e a regra que o montador segue.
 */
export const PONTOS = {
  tomada: { rotulo: 'Tomada', sigla: 'T', y: 300, zona: 0, modelos: [m('4x2', '4x2', 100, 50, 10), m('4x4', '4x4', 100, 100, 10), m('dupla', 'Dupla lado a lado', 200, 50, 10)], regra: 'Atrás do móvel: recorte no fundo do tamanho da caixa, com 20 mm de folga.' },
  interruptor: { rotulo: 'Interruptor', sigla: 'I', y: 1100, zona: 0, modelos: [m('4x2', '4x2', 100, 50, 10), m('4x4', '4x4', 100, 100, 10)], regra: 'Nunca coberto: o móvel para antes dele ou ganha recorte na lateral.' },
  luz: { rotulo: 'Ponto de luz', sigla: 'L', y: 2100, zona: 150, modelos: [m('arandela', 'Arandela', 150, 150, 120), m('fio', 'Saída de fio', 50, 50, 0)], regra: 'Nada encostado: aéreo e painel ficam fora da zona morta da luminária.' },
  agua: { rotulo: 'Água fria', sigla: 'AF', y: 600, zona: 0, modelos: SAIDA_AGUA, regra: 'Sai da parede: fundo recortado e o móvel recua o que o cano sai, se for preciso.' },
  quente: { rotulo: 'Água quente', sigla: 'AQ', y: 600, zona: 0, modelos: SAIDA_AGUA, regra: 'Sai da parede: fundo recortado e o móvel recua o que o cano sai, se for preciso.' },
  esgoto: { rotulo: 'Esgoto', sigla: 'E', y: 500, zona: 0, modelos: [m('40', 'Tubo 40 mm', 80, 80, 50), m('50', 'Tubo 50 mm', 100, 100, 60)], regra: 'Sob a cuba ou a máquina: o gabinete fica sem fundo nesse trecho.' },
  gas: { rotulo: 'Gás', sigla: 'G', y: 500, zona: 100, modelos: [m('registro', 'Registro', 150, 150, 80), m('regulador', 'Regulador', 200, 250, 150)], regra: 'Precisa ficar acessível e ventilado: porta com ventilação ou vão livre na frente.' },
  ar: { rotulo: 'Ar-condicionado', sigla: 'AC', y: 2200, zona: 150, modelos: [m('split12', 'Split 9 a 12 mil', 800, 300, 200), m('split24', 'Split 18 a 24 mil', 1000, 320, 230), m('saida', 'Só a saída', 150, 150, 0)], regra: 'Nada acima nem na frente: a zona morta em volta da máquina fica livre.' },
  quadro: { rotulo: 'Quadro de luz', sigla: 'Q', y: 1500, zona: 100, frente: 700, modelos: [m('12', '12 disjuntores', 300, 350, 100), m('24', '24 disjuntores', 400, 500, 100), m('36', '36 disjuntores', 450, 650, 110)], regra: 'Acesso livre: 700 mm na frente; o móvel contorna, ou o quadro fica atrás de uma porta que abre inteira.' },
}

/**
 * Peças da hidráulica que a obra já tem (vaso, cuba, box; máquina, tanque, secadora, aquecedor). Ficam na
 * lista de pontos, com x no centro, e guiam o motor do banheiro e da lavanderia. L × P × A: o volume de
 * referência desenhado na parede e na planta; base: altura do chão até a peça.
 */
export const PECAS = {
  vaso: { rotulo: 'Vaso', sigla: 'VS', comodo: 'Banheiro', L: 380, P: 650, A: 400 },
  cuba: { rotulo: 'Cuba', sigla: 'CB', comodo: 'Banheiro', L: 500, P: 450, A: 850 },
  box: { rotulo: 'Box', sigla: 'BX', comodo: 'Banheiro', L: 1200, P: 900, A: 1900 },
  maquina: { rotulo: 'Máquina de lavar', sigla: 'MQ', comodo: 'Lavanderia', L: 650, P: 700, A: 1050 },
  tanque: { rotulo: 'Tanque', sigla: 'TQ', comodo: 'Lavanderia', L: 550, P: 500, A: 900 },
  secadora: { rotulo: 'Secadora', sigla: 'SC', comodo: 'Lavanderia', L: 600, P: 650, A: 850 },
  aquecedor: { rotulo: 'Aquecedor a gás', sigla: 'AQ', comodo: 'Lavanderia', L: 350, P: 250, A: 600, base: 1200 },
}

/** Rótulo e sigla de um ponto ou de uma peça da hidráulica. */
export const infoPonto = (tipo) => PONTOS[tipo] || PECAS[tipo]

/** Largura da peça na parede: a do box e do tanque é a marcada; a cuba dupla ocupa 1.000. */
export const larguraDaPeca = (q) => (q.tipo === 'box' || (q.tipo === 'tanque' && q.largura) ? q.largura : q.tipo === 'cuba' && q.dupla ? 1000 : PECAS[q.tipo].L)

/** Quanto o item da parede vai além do x: a largura (do canto) ou meia largura da peça (do centro). */
export const alcance = (o) => (PECAS[o.tipo] ? larguraDaPeca(o) / 2 : o.largura || 0)

/** Frases das peças da hidráulica que se sobrepõem na mesma parede (ex.: "Box bate no vaso"). */
export function pecasQueBatem(planta) {
  const ps = (planta.pontos || []).filter((q) => PECAS[q.tipo]), out = []
  ps.forEach((a, i) => ps.slice(i + 1).forEach((b) => {
    if (a.parede === b.parede && Math.abs(a.x - b.x) < (larguraDaPeca(a) + larguraDaPeca(b)) / 2) out.push(`${PECAS[a.tipo].rotulo} bate n${['cuba', 'maquina', 'secadora'].includes(b.tipo) ? 'a' : 'o'} ${PECAS[b.tipo].rotulo.toLowerCase()}`)
  }))
  return out
}

/** Altura da peça vista de frente (a torre lava e seca é mais alta). */
export const alturaDaPeca = (q) => (q.tipo === 'maquina' && q.modelo === 'torre' ? 1700 : PECAS[q.tipo].A)

/** Cor (token do tema) de cada tipo de ponto, na planta e no 3D. */
export const COR_PONTO = { tomada: '--destaque', interruptor: '--texto-suave', luz: '--alerta', agua: '--pessoa-3', quente: '--erro', esgoto: '--etapa-projeto', gas: '--pessoa-1', ar: '--pessoa-2', quadro: '--etapa-proposta', ...Object.fromEntries(Object.keys(PECAS).map((k) => [k, '--texto-suave'])) }

/** Contorno de fora das paredes (cada parede empurrada 'e' mm para fora e cruzada com a anterior). */
export function externo(cantos, e) {
  const ps = paredes(cantos)
  return ps.map((w, i) => {
    const p = ps[(i - 1 + ps.length) % ps.length]
    const p1 = [p.a[0] + p.n[0] * e, p.a[1] + p.n[1] * e], p2 = [w.a[0] + w.n[0] * e, w.a[1] + w.n[1] * e]
    const d = p.u[0] * w.u[1] - p.u[1] * w.u[0]
    if (Math.abs(d) < 1e-6) return p2
    const t = ((p2[0] - p1[0]) * w.u[1] - (p2[1] - p1[1]) * w.u[0]) / d
    return [p1[0] + p.u[0] * t, p1[1] + p.u[1] * t]
  })
}

/** Id novo que ainda não existe na planta (letra do tipo + número). */
export function novoId(planta, prefixo) {
  const usados = new Set(['aberturas', 'pilares', 'pontos', 'detalhes', 'internas', 'colunas'].flatMap((k) => (planta[k] || []).map((o) => o.id)))
  let n = 1
  while (usados.has(`${prefixo}${n}`)) n++
  return `${prefixo}${n}`
}

/** Ponto clicado no desenho livre: na grade de 50 mm e, com esquadro, alinhado ao anterior. */
export function pontoDoDesenho(p, anterior, esquadro) {
  let q = p.map((v) => Math.round(v / GRADE) * GRADE)
  if (anterior && esquadro) q = Math.abs(q[0] - anterior[0]) > Math.abs(q[1] - anterior[1]) ? [q[0], anterior[1]] : [anterior[0], q[1]]
  return q
}

/** Junta o ponto ao rascunho (seguir na mesma direção só estica a parede); devolve { rascunho } ou { cantos } quando fecha no primeiro ponto. */
export function somarPonto(rascunho, p, esquadro = true, alcance = 300) {
  const q = pontoDoDesenho(p, rascunho[rascunho.length - 1], esquadro)
  if (rascunho.length >= 3 && Math.hypot(q[0] - rascunho[0][0], q[1] - rascunho[0][1]) < alcance) {
    return { cantos: area(rascunho) < 0 ? [...rascunho].reverse() : rascunho }
  }
  const ult = rascunho[rascunho.length - 1]
  if (ult && Math.hypot(q[0] - ult[0], q[1] - ult[1]) < GRADE) return { rascunho }
  const ant = rascunho[rascunho.length - 2]
  if (ant) {
    const u = [ult[0] - ant[0], ult[1] - ant[1]], v = [q[0] - ult[0], q[1] - ult[1]]
    if (Math.abs(u[0] * v[1] - u[1] * v[0]) < 1e-6 * Math.hypot(...u) * Math.hypot(...v) && u[0] * v[0] + u[1] * v[1] > 0) return { rascunho: [...rascunho.slice(0, -1), q] }
  }
  return { rascunho: [...rascunho, q] }
}

/** Ponto seguinte de uma parede interna (grade, esquadro e mesma direção esticando a parede). */
export function somarNoRamo(ramo, p, esquadro = true) {
  const ult = ramo[ramo.length - 1], q = pontoDoDesenho(p, ult, esquadro)
  if (ult && Math.hypot(q[0] - ult[0], q[1] - ult[1]) < GRADE) return ramo
  const ant = ramo[ramo.length - 2]
  if (ant) {
    const u = [ult[0] - ant[0], ult[1] - ant[1]], v = [q[0] - ult[0], q[1] - ult[1]]
    if (Math.abs(u[0] * v[1] - u[1] * v[0]) < 1e-6 * Math.hypot(...u) * Math.hypot(...v) && u[0] * v[0] + u[1] * v[1] > 0) return [...ramo.slice(0, -1), q]
  }
  return [...ramo, q]
}

/** Ponto da linha (de várias linhas abertas) mais perto do clique, até 'alcance' mm: { k, ponto } ou null. */
export function linhaMaisPerta(linhas, p, alcance) {
  let melhor = null
  linhas.forEach((pts, k) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], c2 = dx * dx + dz * dz
      if (!c2) continue
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / c2))
      const q = [Math.round((a[0] + dx * t) / 10) * 10, Math.round((a[1] + dz * t) / 10) * 10], d = Math.hypot(p[0] - q[0], p[1] - q[1])
      if (d <= alcance && (!melhor || d < melhor.d)) melhor = { k, ponto: q, d }
    }
  })
  return melhor && { k: melhor.k, ponto: melhor.ponto }
}

/** Arrasta um ponto do desenho: grade de 50 mm e ímã a cada 45° em relação ao vizinho (sem ímã com Shift). */
export function pontoArrastado(p, vizinho, ima = true) {
  const q = p.map((v) => Math.round(v / GRADE) * GRADE)
  if (!vizinho || !ima) return q
  const dx = q[0] - vizinho[0], dz = q[1] - vizinho[1], c = Math.hypot(dx, dz), a = Math.atan2(dz, dx), passo = Math.PI / 4
  const alvo = Math.round(a / passo) * passo
  if (Math.abs(a - alvo) > (4 * Math.PI) / 180) return q
  return [Math.round(vizinho[0] + Math.cos(alvo) * c), Math.round(vizinho[1] + Math.sin(alvo) * c)]
}

/** Paredes internas novas a partir dos traços do desenho (só os que têm pelo menos uma parede). */
export function internasDosRamos(ramos, anteriores = []) {
  const ids = new Set(anteriores.map((o) => o.id))
  let n = 1
  const novo = () => {
    while (ids.has(`w${n}`)) n++
    ids.add(`w${n}`)
    return `w${n}`
  }
  return ramos.map((pontos, i) => ({ pontos, velha: anteriores[i] })).filter((r) => r.pontos.length > 1)
    .map(({ pontos, velha }) => ({ id: velha?.id || novo(), pontos, espessura: velha?.espessura || 100 }))
}

/** Abertura nova no meio da parede, com as medidas mais comuns do tipo. */
export function novaAbertura(planta, parede, tipo) {
  const largura = { janela: 1200, vao: 900, correr: 1600, porta: 800 }[tipo]
  const c = paredes(planta.cantos)[parede].comprimento, janela = tipo === 'janela'
  return { id: novoId(planta, 'a'), parede, tipo, x: Math.max(0, Math.round((c - largura) / 2)), largura: Math.min(largura, Math.floor(c)), altura: janela ? 1000 : 2100, peitoril: janela ? 1100 : 0, lado: 'esq', abre: 'dentro' }
}

/** Pilar novo no fim da parede. */
export function novoPilar(planta, parede) {
  const c = paredes(planta.cantos)[parede].comprimento, largura = Math.min(300, Math.floor(c))
  return { id: novoId(planta, 'p'), parede, x: Math.max(0, Math.floor(c - largura)), largura, prof: 250 }
}

/** Coluna solta nova (300 × 300) com o centro no ponto p, na grade de 50 mm. */
export function novaColuna(planta, p) {
  return { id: novoId(planta, 'c'), x: Math.round(p[0] / GRADE) * GRADE, z: Math.round(p[1] / GRADE) * GRADE, formato: 'ret', largura: 300, prof: 300 }
}

/** Centro do cômodo visto de cima (média dos cantos), para a coluna posta por clique. */
export function centroDaPlanta(planta) {
  const cs = planta.cantos
  return [cs.reduce((t, c) => t + c[0], 0) / cs.length, cs.reduce((t, c) => t + c[1], 0) / cs.length]
}

/**
 * Cotas da coluna até as paredes: de cada face, em x e em z, até a primeira parede (face de dentro) na frente dela.
 * Devolve [{ de, ate, mm }] com os pontos da linha de cota.
 */
export function cotasColuna(planta, c) {
  const mx = c.largura / 2, mz = (c.formato === 'redonda' ? c.largura : c.prof) / 2, cs = planta.cantos, n = cs.length, out = []
  const raios = [[[c.x + mx, c.z], [1, 0]], [[c.x - mx, c.z], [-1, 0]], [[c.x, c.z + mz], [0, 1]], [[c.x, c.z - mz], [0, -1]]]
  for (const [o, d] of raios) {
    let melhor = Infinity
    for (let i = 0; i < n; i++) {
      const a = cs[i], b = cs[(i + 1) % n], e = [b[0] - a[0], b[1] - a[1]]
      const den = d[0] * e[1] - d[1] * e[0]
      if (Math.abs(den) < 1e-9) continue
      const t = ((a[0] - o[0]) * e[1] - (a[1] - o[1]) * e[0]) / den, k = ((a[0] - o[0]) * d[1] - (a[1] - o[1]) * d[0]) / den
      if (t >= 0 && k >= 0 && k <= 1 && t < melhor) melhor = t
    }
    if (melhor < Infinity) out.push({ de: o, ate: [o[0] + d[0] * melhor, o[1] + d[1] * melhor], mm: Math.round(melhor) })
  }
  return out
}

/** Detalhe novo na parede (rebaixo e revestimento ocupam a parede toda). */
export function novoDetalhe(planta, parede, tipo, peDireito) {
  const c = Math.floor(paredes(planta.cantos)[parede].comprimento), cheio = tipo === 'rebaixo' || tipo === 'revestimento'
  const largura = cheio ? c : Math.min(c, tipo === 'cano' ? 100 : 1000)
  const altura = tipo === 'revestimento' ? 1600 : tipo === 'cano' ? peDireito : 250
  return { id: novoId(planta, 'd'), parede, tipo, x: cheio ? 0 : Math.max(0, Math.round((c - largura) / 2)), largura, altura }
}

/** Ponto novo onde foi clicado na vista da parede (centro do ponto, arredondado a 10 mm). */
export const novoPonto = (planta, parede, tipo, x, y) => ({ id: novoId(planta, 'q'), parede, tipo, x: Math.max(0, Math.round(x / 10) * 10), y: Math.max(0, Math.round(y / 10) * 10), obs: '' })

/** Peça da hidráulica nova, centrada no clique e dentro da parede (o box começa com 1.200 × 900). */
export function novaPeca(planta, parede, tipo, x) {
  const L = paredes(planta.cantos)[parede].comprimento, q = { id: novoId(planta, 'q'), parede, tipo, x: 0, y: PECAS[tipo].base || 0, obs: '' }
  if (tipo === 'box') Object.assign(q, { largura: Math.min(1200, Math.floor(L / 10) * 10), prof: 900 })
  if (tipo === 'maquina') q.modelo = 'topo'
  const meia = larguraDaPeca(q) / 2
  q.x = Math.round(Math.max(meia, Math.min(L - meia, x)) / 10) * 10
  return q
}

/** Tira itens que ficaram em paredes que não existem mais ou passam do fim delas (ao trocar a forma). */
export function semItensSoltos(planta) {
  const ps = paredes(planta.cantos)
  const cabe = (o) => ps[o.parede] && o.x + alcance(o) <= ps[o.parede].comprimento + 1
  const alturas = Object.fromEntries(Object.entries(planta.alturas || {}).filter(([k]) => Number(k) < ps.length))
  return { ...planta, alturas, aberturas: planta.aberturas.filter(cabe), pilares: planta.pilares.filter(cabe), pontos: planta.pontos.filter(cabe), detalhes: planta.detalhes.filter(cabe), colunas: (planta.colunas || []).filter((c) => dentro(planta, c.x, c.z)) }
}

const NA_PAREDE = ['aberturas', 'pilares', 'pontos', 'detalhes']

/** Põe um canto novo na parede i, no ponto da parede mais perto de p; os itens depois dele passam para a parede nova. */
export function dividirParede(planta, i, p) {
  const w = paredes(planta.cantos)[i]
  if (!w) return null
  const t = Math.round(Math.max(0, Math.min(w.comprimento, (p[0] - w.a[0]) * w.u[0] + (p[1] - w.a[1]) * w.u[1])) / GRADE) * GRADE
  if (t < GRADE || t > w.comprimento - GRADE) return null
  const novo = [Math.round(w.a[0] + w.u[0] * t), Math.round(w.a[1] + w.u[1] * t)]
  const cantos = [...planta.cantos.slice(0, i + 1), novo, ...planta.cantos.slice(i + 1)]
  const mover = (o) => (o.parede > i ? { ...o, parede: o.parede + 1 } : o.parede === i && o.x >= t ? { ...o, parede: i + 1, x: o.x - t } : o)
  const alturas = Object.fromEntries(Object.entries(planta.alturas || {}).map(([k, h]) => [Number(k) > i ? Number(k) + 1 : Number(k), h]))
  const h0 = planta.alturas?.[i], h1 = planta.alturas?.[(i + 1) % planta.cantos.length]
  if (h0 != null || h1 != null) {
    const a = h0 ?? planta.pe_direito, b = h1 ?? planta.pe_direito
    alturas[i + 1] = Math.round(a + ((b - a) * t) / w.comprimento)
  }
  const nova = { ...planta, cantos, alturas }
  for (const k of NA_PAREDE) nova[k] = planta[k].map(mover)
  return semItensSoltos(nova)
}

/** Tira o canto i (as duas paredes dele viram uma só); o que não couber sai. */
export function removerCanto(planta, i) {
  const n = planta.cantos.length
  if (n <= 3) return null
  const ant = (i - 1 + n) % n, compAnt = paredes(planta.cantos)[ant].comprimento
  const cantos = planta.cantos.filter((_, k) => k !== i)
  const novoIndice = (k) => (k > i ? k - 1 : k)
  const mover = (o) => (o.parede === i ? { ...o, parede: novoIndice(ant), x: o.x + compAnt } : { ...o, parede: novoIndice(o.parede) })
  const alturas = Object.fromEntries(Object.entries(planta.alturas || {}).filter(([k]) => Number(k) !== i).map(([k, h]) => [novoIndice(Number(k)), h]))
  const nova = { ...planta, cantos, alturas }
  for (const k of NA_PAREDE) nova[k] = planta[k].map(mover)
  return semItensSoltos(nova)
}

/** Retrato dos móveis vistos de cima (para a planta da proposta). */
export const moveisNaPlanta = (moveis, caixaMovel) => moveis
  .map((m) => ({ m, c: caixaMovel(m.id) }))
  .filter(({ c }) => c && c.x1 > c.x0 && c.z1 > c.z0)
  .slice(0, 60)
  .map(({ m, c }) => ({ nome: String(m.nome || 'Móvel').slice(0, 80), x0: Math.round(c.x0), z0: Math.round(c.z0), x1: Math.round(c.x1), z1: Math.round(c.z1) }))

/** Parede mais perto do ponto (até 'alcance' mm) e o x em que um item de 'largura' fica centrado nele. */
export function paredeMaisPerta(cantos, [px, pz], largura = 0, alcance = 800) {
  let melhor = null
  for (const w of paredes(cantos)) {
    const t = Math.max(0, Math.min(w.comprimento, (px - w.a[0]) * w.u[0] + (pz - w.a[1]) * w.u[1]))
    const d = Math.hypot(px - (w.a[0] + w.u[0] * t), pz - (w.a[1] + w.u[1] * t))
    if (d <= alcance && (!melhor || d < melhor.d)) {
      const x = Math.round(Math.max(0, Math.min(w.comprimento - largura, t - largura / 2)) / 10) * 10
      melhor = { parede: w.i, x: Math.max(0, x), d }
    }
  }
  return melhor && { parede: melhor.parede, x: melhor.x }
}

/** Ângulo do canto i quando a parede seguinte aponta para o ponto: graus inteiros, com ímã em 45° (sem ímã: livre). */
export function anguloPeloPonto(cantos, i, [px, pz], ima = true) {
  const n = cantos.length, a = cantos[(i - 1 + n) % n], c = cantos[i]
  const p = [c[0] - a[0], c[1] - a[1]], v = [px - c[0], pz - c[1]]
  if (Math.hypot(...v) < 1) return null
  const giro = (Math.atan2(p[0] * v[1] - p[1] * v[0], p[0] * v[0] + p[1] * v[1]) * 180) / Math.PI
  let graus = Math.round(180 - giro)
  const perto = Math.round(graus / 45) * 45
  if (ima && Math.abs(graus - perto) <= 3) graus = perto
  return graus
}
