// Edição do projeto no montador: criar, mover com travadinha, encostar, girar, copiar e apagar.
// Funções puras sobre o JSON do projeto (devolvem cópias), usadas pela store e testadas em vitest.
import { novoIdGrupo } from './grupos.js'

/** Copia profunda de dados JSON do projeto (funciona também com proxies reativos). */
const clonar = (o) => JSON.parse(JSON.stringify(o))

export const PASSO = 10
export const PASSO_FINO = 1
export const TRAVA_MS = 450
export const IMA_MM = 12

/** Tipos que se adicionam nesta fase, com nome, descrição e valores iniciais do protótipo. */
export const TIPOS = {
  painel: { nome: 'Chapa', desc: 'Uma chapa solta para montar o móvel peça por peça: lateral, base, prateleira, tampo, fundo ou painel', novo: { L: 600, A: 700, P: 350, e: 18, orient: 'lateral', mat: 'mdf', raio: 0, cantos: 'todos' } },
  caixa: { nome: 'Caixa em chapa', desc: 'Laterais, base, tampo e fundo; recebe prateleiras e divisórias', novo: { L: 600, A: 700, P: 350, e: 18, D: 0, N: 1, n: 0, R: 0, fundo: true, matCaixa: 'mdf', medidaTotal: true } },
  nicho: { nome: 'Nicho', desc: 'Caixa aberta, sem portas; pode ficar na parede', novo: { L: 600, A: 300, P: 250, y: 1300, e: 18, D: 0, N: 0, n: 0, R: 0, raio: 0, fundo: true, matCaixa: 'mdf', medidaTotal: true } },
  gaveteiro: { nome: 'Gaveteiro', desc: 'Caixa com gavetas no padrão de mercado (3 mm entre frentes, trilho telescópico ou oculto)', novo: { L: 600, A: 880, P: 560, e: 18, D: 0, N: 0, R: 100, G: 4, trilho: 'telescopico', fundo: true, matCaixa: 'mdf', matFrentes: 'mdf', frente: 'lisa', medidaTotal: true } },
  porta: { nome: 'Porta', desc: 'Porta de giro com dobradiças de caneco, colocada na frente de um vão', novo: { L: 400, A: 700, e: 18, n: 1, R: 0 } },
  gavetas: { nome: 'Gavetas', desc: 'Gavetas com trilhos dentro de um vão de chapas, sem caixa externa', novo: { L: 564, A: 400, P: 500, G: 2, trilho: 'telescopico' } },
  barra: { nome: 'Barra de metalon', desc: 'Um tubo quadrado avulso para montar a estrutura peça por peça: pé, travessa ou montante', novo: { L: 800, tubo: 30, orient: 'horizontal' } },
  metalon: { nome: 'Estrutura em metalon', desc: 'Pés e travessas em tubo quadrado, com tampo, base e prateleiras', novo: { L: 900, A: 800, P: 400, e: 18, N: 1, tubo: 30, matPrat: 'mdf' } },
  aparelho: { nome: 'Eletrodoméstico', desc: 'Geladeira, fogão, forno, micro-ondas, coifa ou objeto da casa, só para ver no projeto; não entra no plano de corte nem no preço', novo: { ap: 'geladeira', L: 700, A: 1800, P: 700 } },
  cabideiro: { nome: 'Cabideiro', desc: 'Tubo oval cromado 30 × 15 mm com um suporte em cada ponta, dentro de um módulo', novo: { L: 800, A: 42, P: 560 } },
  pes: { nome: 'Pés palito', desc: '4 pés de metal preto embaixo de um móvel; entram no custo como ferragem', novo: { L: 600, A: 150, P: 560, diam: 30 } },
}

/** Nome do tipo do elemento; lava-louças embutida e prateleiras deslizantes têm o nome delas. */
export const nomeDoTipo = (el) => (el.embutido ? 'Lava-louças embutida' : el.bandeja ? 'Prateleiras deslizantes' : TIPOS[el.tipo]?.nome || el.tipo)

const EIXO = { x: 0, y: 1, z: 2 }

/** Campos que cada cópia de um componente guarda só para si (posição, giro, móvel, nome). */
export const CAMPOS_DA_COPIA = ['id', 'x', 'y', 'z', 'rot', 'movel', 'comp', 'nome', 'grupo']

/** Largura, altura e profundidade da pegada do elemento, já considerando o giro. */
export function dimsEl(el) {
  let d = [el.L, el.A, el.P]
  if (el.tipo === 'porta') d = [el.L, el.A, el.e ?? 18]
  else if (el.tipo === 'gavetas') d = [el.L, el.A, el.P + 18]
  else if (el.tipo === 'barra') d = dimsBarra(el)
  else if (el.tipo === 'painel') d = el.orient === 'inclinada' ? [...pegadaInclinada(el), el.P] : el.orient === 'horizontal' ? [el.L, el.e, el.P] : el.orient === 'lateral' ? [el.e, el.A, el.P] : [el.L, el.A, el.e]
  return (el.rot || 0) % 180 ? [d[2], d[1], d[0]] : d
}

/** Cosseno e seno da chapa inclinada (graus, positivo sobe para a direita). */
export function rumoDaChapa(el) {
  const a = ((el.ang ?? 45) * Math.PI) / 180
  return [Math.cos(a), Math.sin(a)]
}

/** Largura e altura que a chapa inclinada ocupa, com a espessura. */
export function pegadaInclinada(el) {
  const [c, s] = rumoDaChapa(el).map(Math.abs)
  return [el.L * c + el.e * s, el.L * s + el.e * c]
}

/** Comprimento e inclinação da chapa que preenche a pegada W × H de canto a canto. */
export function chapaNaPegada(W, H, e) {
  let a = Math.atan2(H, W)
  for (let i = 0; i < 30; i++) a = Math.atan2(H - e * Math.cos(a), W - e * Math.sin(a))
  return { L: (W - e * Math.sin(a)) / Math.cos(a), ang: (a * 180) / Math.PI }
}

/** Pegada da barra de metalon: o comprimento vai na largura, na altura ou na profundidade. */
export function dimsBarra(el) {
  const t = el.tubo || 30
  return { horizontal: [el.L, t, t], vertical: [t, el.L, t], profundidade: [t, t, el.L] }[el.orient] || [el.L, t, t]
}

/** Posições de cada tipo que tem orientação (chapa e barra), na ordem da tecla D. */
export const ORIENTACOES = {
  painel: [['lateral', 'Em pé, de lado'], ['horizontal', 'Deitada'], ['vertical', 'Em pé, de frente'], ['inclinada', 'Inclinada']],
  barra: [['horizontal', 'Na largura'], ['vertical', 'Em pé'], ['profundidade', 'Na profundidade']],
}

/** Caixa que o elemento ocupa no ambiente. */
export function caixaDe(el) {
  const d = dimsEl(el)
  return { x0: el.x, x1: el.x + d[0], y0: el.y, y1: el.y + d[1], z0: el.z, z1: el.z + d[2] }
}

/** Próximo id livre (e1, e2...) do projeto. */
export function proximoId(projeto) {
  const n = projeto.elementos.reduce((m, el) => Math.max(m, Number(/^e(\d+)$/.exec(el.id)?.[1] || 0)), 0)
  return `e${n + 1}`
}

/** Novo elemento do tipo pedido, colocado à direita do que já existe (chapa pode vir com orientação). */
export function novoElemento(projeto, tipo, extra = {}) {
  const def = TIPOS[tipo]
  if (!def) throw new Error(`tipo desconhecido: ${tipo}`)
  const x = projeto.elementos.reduce((m, el) => Math.max(m, caixaDe(el).x1), 0)
  return { id: proximoId(projeto), tipo, x, y: 0, z: 0, rot: 0, ...def.novo, ...extra }
}

/** Gira o elemento 90° em torno do eixo vertical. */
export const girar = (el) => ({ ...el, rot: ((el.rot || 0) + 90) % 360 })

/** Gira a caixa (x, z) 90° em torno de (cx, cz), no mesmo sentido do giro das peças. */
const girarCaixa90 = (b, cx, cz) => ({ ...b, x0: cx + (b.z0 - cz), x1: cx + (b.z1 - cz), z0: cz - (b.x1 - cx), z1: cz - (b.x0 - cx) })

/** O elemento girado junto com o grupo: R graus (de 90 em 90, negativo volta) em torno de (cx, cz). */
export function girarNoGrupo(el, R, cx = 0, cz = 0) {
  const k = (((R / 90) % 4) + 4) % 4
  if (!k) return el
  let b = caixaDe(el)
  for (let i = 0; i < k; i++) b = girarCaixa90(b, cx, cz)
  return { ...el, x: b.x0, z: b.z0, rot: ((el.rot || 0) + k * 90) % 360 }
}

/**
 * Roda uma operação no giro do móvel: leva os elementos para o móvel a 0°, aplica e devolve no giro R.
 * O que a operação não mudou volta como estava; o que é novo ou mudou gira R.
 */
export function noGiro(projeto, R, op) {
  if (!((R || 0) % 360)) return op(projeto)
  const local = projeto.elementos.map((o) => girarNoGrupo(o, -R))
  const antes = new Map(local.map((o, i) => [o.id, [JSON.stringify(o), projeto.elementos[i]]]))
  const r = op({ ...projeto, elementos: local })
  if (!r?.projeto) return r
  const elementos = r.projeto.elementos.map((o) => { const a = antes.get(o.id); return a && a[0] === JSON.stringify(o) ? a[1] : girarNoGrupo(o, R) })
  return { ...r, projeto: { ...r.projeto, elementos } }
}

/** Deita a chapa em pé, ou levanta a chapa deitada; a barra passa para a próxima posição. */
export function deitar(el) {
  if (el.tipo === 'barra') {
    const ops = ORIENTACOES.barra.map(([v]) => v)
    return { ...el, orient: ops[(ops.indexOf(el.orient) + 1) % ops.length] }
  }
  if (el.tipo !== 'painel') return el
  return { ...el, orient: el.orient === 'horizontal' ? 'lateral' : 'horizontal' }
}

/**
 * Move os elementos selecionados um passo no eixo, parando exatamente onde uma borda
 * alinha com a de outro elemento, com o chão ou com as paredes (travadinha).
 * Devolve os elementos movidos e o alinhamento encontrado (ou null).
 */
export function moverComTrava(elementos, ids, eixo, dir, passo = PASSO) {
  const sel = elementos.filter((el) => ids.includes(el.id))
  if (!sel.length) return { elementos, alinhou: null }
  const i = EIXO[eixo]
  const a0 = Math.min(...sel.map((el) => el[eixo]))
  const a1 = Math.max(...sel.map((el) => el[eixo] + dimsEl(el)[i]))
  const alvos = [{ t: 0, outro: null }]
  for (const o of elementos.filter((el) => !ids.includes(el.id))) {
    alvos.push({ t: o[eixo], outro: o.id, ponta: 0 }, { t: o[eixo] + dimsEl(o)[i], outro: o.id, ponta: 1 })
  }
  let melhor = null
  for (const [borda, base] of [[0, a0], [1, a1]]) {
    for (const al of alvos) {
      const dd = al.t - base
      if (dd !== 0 && Math.sign(dd) === dir && Math.abs(dd) <= passo && (!melhor || Math.abs(dd) < Math.abs(melhor.dd))) melhor = { ...al, dd, borda }
    }
  }
  let delta = melhor ? melhor.dd : dir * passo
  if (eixo === 'y' && a0 + delta < 0) delta = -a0
  const movidos = elementos.map((el) => (ids.includes(el.id) ? { ...el, [eixo]: Math.round(el[eixo] + delta) } : el))
  return { elementos: movidos, alinhou: melhor && { eixo, t: melhor.t, outro: melhor.outro, borda: melhor.borda, ponta: melhor.ponta } }
}

/** Decide se a tecla repetida ainda deve ficar parada na travadinha (~0,45 s). */
export function travado(trava, eixo, dir, chave, agora) {
  return !!trava && trava.eixo === eixo && trava.dir === dir && trava.chave === chave && agora - trava.t < TRAVA_MS
}

/** Posição de arraste com ímã: gruda a ~12 mm das bordas dos outros elementos e do chão. */
export function arrastarComIma(elementos, id, eixo, valor) {
  const el = elementos.find((o) => o.id === id)
  const tam = dimsEl(el)[EIXO[eixo]]
  let melhor = null
  const alvos = [0]
  for (const o of elementos) if (o.id !== id) alvos.push(o[eixo], o[eixo] + dimsEl(o)[EIXO[eixo]])
  for (const t of alvos) {
    for (const borda of [0, tam]) {
      const dd = t - (valor + borda)
      if (Math.abs(dd) <= IMA_MM && (!melhor || Math.abs(dd) < Math.abs(melhor))) melhor = dd
    }
  }
  let v = Math.round(valor + (melhor ?? 0))
  if (eixo === 'y') v = Math.max(0, v)
  return v
}

/** Posição para encostar o elemento num lado do alvo (ou dentro, entre duas laterais). */
export function encostar(el, alvo, lado, elementos = []) {
  const d = dimsEl(el), T = caixaDe(alvo)
  const pos = {
    esq: { x: T.x0 - d[0], y: T.y0, z: T.z0 },
    dir: { x: T.x1, y: T.y0, z: T.z0 },
    cima: { x: T.x0, y: T.y1, z: T.z0 },
    baixo: { x: T.x0, y: Math.max(0, T.y0 - d[1]), z: T.z0 },
    frente: { x: T.x0, y: T.y0, z: T.z1 },
    tras: { x: T.x0, y: T.y0, z: T.z0 - d[2] },
  }[lado]
  if (pos) return { ...el, x: Math.round(pos.x), y: Math.round(pos.y), z: Math.round(pos.z) }
  if (lado !== 'dentroB' && lado !== 'dentroT') throw new Error(`lado desconhecido: ${lado}`)
  const viz = elementos
    .filter((o) => o.id !== alvo.id && o.id !== el.id && o.tipo === 'painel' && o.orient === 'lateral' && o.x > T.x0)
    .sort((a, b) => a.x - b.x)[0]
  if (alvo.tipo !== 'painel' || alvo.orient !== 'lateral' || !viz) return null
  const deitada = { ...el, orient: 'horizontal', rot: 0, L: Math.round(viz.x - T.x1), P: alvo.P }
  const y = lado === 'dentroB' ? T.y0 : T.y1 - deitada.e
  return { ...deitada, x: Math.round(T.x1), y: Math.round(y), z: Math.round(T.z0) }
}

/** Copia elementos com as texturas das peças deles, para colar depois. */
export function copiar(projeto, ids) {
  return ids.map((id) => {
    const el = projeto.elementos.find((o) => o.id === id)
    const ov = {}
    for (const [k, v] of Object.entries(projeto.ov || {})) if (k.startsWith(`${id}/`)) ov[k.slice(id.length)] = v
    return { el: clonar(el), ov }
  })
}

/** Cria no projeto a cópia do grupo gid (mesmo nome com "(cópia)" e o mesmo cadeado); devolve o id novo. */
function novoGrupo(projeto, gid) {
  const orig = (projeto.grupos || []).find((g) => g.id === gid)
  const id = novoIdGrupo(projeto)
  projeto.grupos = [...(projeto.grupos || []), { id, nome: orig ? `${orig.nome} (cópia)` : `Grupo ${id.slice(1)}`, travado: !!orig?.travado }]
  return id
}

/**
 * Troca os blocos de um móvel que entra no projeto por blocos novos (b + id do primeiro elemento),
 * para o "Montar no vão" não juntar a cópia com o original nem com outro móvel de mesmo bloco.
 */
export function blocoNovo() {
  const blocos = new Map()
  return (velho, id) => blocos.get(velho) || blocos.set(velho, `b${id}`).get(velho)
}

/** Cola os itens copiados ao lado (à direita), com ids novos; devolve o projeto e os ids colados. */
export function colar(projeto, itens) {
  if (!itens?.length) return { projeto, ids: [] }
  const x0 = Math.min(...itens.map((c) => c.el.x))
  const x1 = Math.max(...itens.map((c) => c.el.x + dimsEl(c.el)[0]))
  const novo = clonar(projeto)
  const ids = []
  const bloco = blocoNovo(), grupos = new Map()
  for (const c of itens) {
    const id = proximoId(novo)
    const el = { ...clonar(c.el), id, x: c.el.x + (x1 - x0) }
    if (el.bloco) el.bloco = bloco(el.bloco, id)
    // A cópia de um grupo é um grupo novo e independente, com o mesmo nome e o mesmo cadeado.
    if (el.grupo) el.grupo = grupos.get(el.grupo) || grupos.set(el.grupo, novoGrupo(novo, el.grupo)).get(el.grupo)
    novo.elementos.push(el)
    for (const [suf, v] of Object.entries(c.ov)) novo.ov[id + suf] = v
    ids.push(id)
  }
  return { projeto: novo, ids }
}

/** Apaga os elementos e as texturas e peças ocultas deles. */
export function apagar(projeto, ids) {
  const fica = (k) => !ids.includes(k.split('/')[0])
  return {
    ...projeto,
    elementos: projeto.elementos.filter((el) => !ids.includes(el.id)),
    ov: Object.fromEntries(Object.entries(projeto.ov || {}).filter(([k]) => fica(k))),
    ocultas: Object.fromEntries(Object.entries(projeto.ocultas || {}).filter(([k]) => fica(k))),
  }
}

/** Pontos da linha-guia laranja de um alinhamento: corre pela borda alinhada, cobrindo os dois elementos. */
export function pontosGuia(al, elementos, ids) {
  const caixas = elementos.filter((el) => ids.includes(el.id) || el.id === al.outro).map(caixaDe)
  if (!caixas.length) return null
  const min = (k) => Math.min(...caixas.map((c) => c[k]))
  const max = (k) => Math.max(...caixas.map((c) => c[k]))
  const frente = max('z1') + 2
  if (al.eixo === 'y') return [[min('x0') - 60, al.t, frente], [max('x1') + 60, al.t, frente]]
  if (al.eixo === 'x') return [[al.t, min('y0') - 60, frente], [al.t, max('y1') + 60, frente]]
  return [[min('x0') - 60, min('y0'), al.t], [max('x1') + 60, min('y0'), al.t]]
}

/** Móvel salvo entra como elementos novos à direita do que existe, com as texturas; o salvo não muda. */
export function juntarMovel(projeto, salvo) {
  const els = salvo.elementos || []
  if (!els.length) return { projeto, ids: [] }
  const x1 = projeto.elementos.reduce((m, el) => Math.max(m, caixaDe(el).x1), 0)
  const x0 = Math.min(...els.map((el) => el.x || 0))
  const novo = clonar(projeto)
  novo.ov = novo.ov || {}
  const ids = [], bloco = blocoNovo()
  for (const el of els) {
    const id = proximoId(novo)
    const { movel: _, ...resto } = clonar(el)
    if (resto.bloco) resto.bloco = bloco(resto.bloco, id)
    novo.elementos.push({ ...resto, id, x: (el.x || 0) - x0 + (projeto.elementos.length ? x1 : 0) })
    for (const [k, v] of Object.entries(salvo.ov || {})) if (k.startsWith(`${el.id}/`)) novo.ov[id + k.slice(el.id.length)] = clonar(v)
    ids.push(id)
  }
  return { projeto: novo, ids }
}

export const IMA_PAREDE_MM = 80

/**
 * Faces de parede onde o móvel pode encostar, vistas de cima: { eixo, t, de, ate }.
 * eixo 'x' é uma parede em pé no eixo z (o móvel encosta movendo em x), e vice-versa.
 * Com planta, vêm das paredes em esquadro, das faces das paredes internas e das colunas; sem planta, do retângulo L × P.
 */
export function facesDeEncosto(planta, amb) {
  if (!planta) {
    const { L, P } = amb
    return [{ eixo: 'x', t: 0, de: 0, ate: P }, { eixo: 'x', t: L, de: 0, ate: P }, { eixo: 'z', t: 0, de: 0, ate: L }, { eixo: 'z', t: P, de: 0, ate: L }]
  }
  const faces = []
  /** Junta a face do trecho a-b deslocada 'd' mm (só trechos em esquadro com os eixos). */
  const trecho = (a, b, d = 0) => {
    if (Math.abs(a[0] - b[0]) < 0.5) faces.push({ eixo: 'x', t: a[0] + d, de: Math.min(a[1], b[1]), ate: Math.max(a[1], b[1]) })
    else if (Math.abs(a[1] - b[1]) < 0.5) faces.push({ eixo: 'z', t: a[1] + d, de: Math.min(a[0], b[0]), ate: Math.max(a[0], b[0]) })
  }
  const cs = planta.cantos
  cs.forEach((a, i) => trecho(a, cs[(i + 1) % cs.length]))
  for (const w of planta.internas || []) {
    const e = (w.espessura || 100) / 2
    for (let k = 0; k + 1 < w.pontos.length; k++) {
      trecho(w.pontos[k], w.pontos[k + 1], e)
      trecho(w.pontos[k], w.pontos[k + 1], -e)
    }
  }
  for (const c of planta.colunas || []) {
    const mx = c.largura / 2, mz = (c.formato === 'redonda' ? c.largura : c.prof) / 2
    faces.push({ eixo: 'x', t: c.x - mx, de: c.z - mz, ate: c.z + mz }, { eixo: 'x', t: c.x + mx, de: c.z - mz, ate: c.z + mz })
    faces.push({ eixo: 'z', t: c.z - mz, de: c.x - mx, ate: c.x + mx }, { eixo: 'z', t: c.z + mz, de: c.x - mx, ate: c.x + mx })
  }
  return faces
}

export const PAREDE_SEGURA_MM = 250

/**
 * Ímã e batente das paredes ao arrastar o móvel no eixo: a borda da caixa que chega a IMA_PAREDE_MM de uma face
 * que passa na frente dela encosta; a que atravessaria a face para no encosto, até passar PAREDE_SEGURA_MM dela.
 */
export function imaNaParede(caixa, eixo, delta, faces, ima = IMA_PAREDE_MM) {
  if (eixo === 'y') return null
  const [b0, b1] = eixo === 'x' ? [caixa.x0, caixa.x1] : [caixa.z0, caixa.z1]
  const [o0, o1] = eixo === 'x' ? [caixa.z0, caixa.z1] : [caixa.x0, caixa.x1]
  let melhor = null, batente = null
  for (const f of faces) {
    if (f.eixo !== eixo || f.ate <= o0 + 1 || f.de >= o1 - 1 || (b0 < f.t - 0.5 && b1 > f.t + 0.5)) continue
    const lado = (b0 + b1) / 2 > f.t ? 1 : -1, borda = lado > 0 ? b0 : b1
    const entra = lado * (f.t - (borda + delta))
    if (entra > 0 && entra <= PAREDE_SEGURA_MM && (!batente || entra > batente.entra)) batente = { entra, dd: f.t - borda - delta, face: f }
    for (const bd of [b0, b1]) {
      const dd = f.t - (bd + delta)
      if (Math.abs(dd) <= ima && (!melhor || Math.abs(dd) < Math.abs(melhor.dd))) melhor = { dd, face: f }
    }
  }
  const r = batente || melhor
  return r && { delta: Math.round(delta + r.dd), face: r.face }
}
