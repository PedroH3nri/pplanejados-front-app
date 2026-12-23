// "Montar no vão": acha o conjunto de chapas que se tocam, o vão interno e as células
// (por cortes sucessivos de divisórias e prateleiras) e coloca divisórias, prateleiras,
// portas, gavetas e fundo alinhados. Funções puras sobre o JSON do projeto.
import { caixaDe, girarNoGrupo, noGiro, proximoId, TIPOS } from './edicao.js'
import { dobRecomendadas, FUNDO } from './geometria.js'
import { CALCO } from './interno.js'

/** Copia profunda de dados JSON do projeto. */
const clonar = (o) => JSON.parse(JSON.stringify(o))
const mm = (v) => Math.round(v).toLocaleString('pt-BR')

/** As duas caixas se tocam (ou se cruzam), com 1 mm de tolerância. */
const tocam = (a, b) => ['x', 'y', 'z'].every((k) => a[`${k}0`] <= b[`${k}1`] + 1 && b[`${k}0`] <= a[`${k}1`] + 1)

/** Eixo da espessura da chapa (lateral em x, deitada em y, de frente em z). */
const EIXO_DA_ESPESSURA = { lateral: 'x', horizontal: 'y', vertical: 'z' }

/**
 * Duas chapas na mesma posição encostadas face com face (lateral com lateral, base sobre tampo):
 * são móveis vizinhos, não o mesmo móvel.
 */
function faceComFace(a, ca, b, cb) {
  const k = a.orient === b.orient && EIXO_DA_ESPESSURA[a.orient]
  return !!k && (Math.abs(ca[`${k}1`] - cb[`${k}0`]) <= 1 || Math.abs(cb[`${k}1`] - ca[`${k}0`]) <= 1)
}

/** Chapas ligadas à chapa dada por contato, direto ou em cadeia (só as do mesmo bloco, quando o móvel tem bloco). */
export function conjuntoDe(elementos, el) {
  const chapas = elementos.filter((o) => o.tipo === 'painel' && o.orient !== 'inclinada' && o.bloco === el.bloco)
  const grupo = [el], fila = [el]
  while (fila.length) {
    const atual = fila.shift(), ca = caixaDe(atual)
    for (const o of chapas) {
      if (grupo.includes(o)) continue
      const co = caixaDe(o)
      if (tocam(ca, co) && !faceComFace(atual, ca, o, co)) { grupo.push(o); fila.push(o) }
    }
  }
  return grupo
}

/** Une várias caixas numa só. */
const uniao = (cs) => cs.reduce((m, c) => ({ x0: Math.min(m.x0, c.x0), x1: Math.max(m.x1, c.x1), y0: Math.min(m.y0, c.y0), y1: Math.max(m.y1, c.y1), z0: Math.min(m.z0, c.z0), z1: Math.max(m.z1, c.z1) }))

/** Elementos de frente (portas e gavetas) cujo centro cai no retângulo, na frente do vão. */
function frontaisEm(frontais, r, V, B) {
  return frontais.filter((o) => {
    const c = caixaDe(o), cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2
    return cx > r.x0 && cx < r.x1 && cy > r.y0 && cy < r.y1 && c.z1 > V.z0 && c.z0 < B.z1 + 30
  })
}

/** Área que a porta sobreposta cobre na célula: até a borda de fora ou meio a meio com 3 mm. */
function sobre(r, V, B, e) {
  return Object.assign(r, {
    ox0: r.a <= V.x0 + 1 ? B.x0 + 2 : r.a - e / 2 + 1.5,
    ox1: r.b >= V.x1 - 1 ? B.x1 - 2 : r.b + e / 2 - 1.5,
    oy0: r.c <= V.y0 + 1 ? B.y0 + 2 : r.c - e / 2 + 1.5,
    oy1: r.d >= V.y1 - 1 ? B.y1 - 2 : r.d + e / 2 - 1.5,
  })
}

/**
 * Vão do conjunto da chapa: estrutura, vão interno, divisórias, prateleiras e células; ou null.
 * Móvel girado: o vão é lido com o móvel a 0° (largura, altura e frente do próprio móvel), em qualquer giro.
 */
export function vaoDe(elementos, el) {
  const R = el?.rot || 0
  if (!R) return vaoAZero(elementos, el)
  const local = elementos.map((o) => girarNoGrupo(o, -R))
  const v = vaoAZero(local, local.find((o) => o.id === el.id))
  return v && { ...v, giro: R }
}

/** A chapa é peça fechada (cama, bicama, criado atrás da cabeceira): o mapa dos vãos não monta nela. */
export const ehPecaFechada = (elementos, el) => el?.tipo === 'painel' && (!!el.semVao || conjuntoDe(elementos, el).some((o) => o.semVao))

/** O conjunto da chapa é um armário de canto em L (base, tampo ou prateleira em L): o mapa ainda não vale para ele. */
export const ehArmarioEmL = (elementos, el) => el?.tipo === 'painel' && conjuntoDe(elementos, el).some((o) => o.formaL)

/** Vão do conjunto com o móvel a 0°. */
function vaoAZero(elementos, el) {
  if (!el || el.tipo !== 'painel') return null
  const grupo = conjuntoDe(elementos, el)
  if (grupo.some((o) => o.formaL || o.semVao)) return null
  const estr = grupo.filter((o) => o.papel !== 'porta' && o.papel !== 'fundo')
  if (grupo.length < 2 || estr.length < 2) return null
  const B = uniao(estr.map(caixaDe))
  const lat = estr.filter((o) => o.orient === 'lateral').sort((a, b) => a.x - b.x)
  // Prateleira "solta" é conteúdo do módulo: não divide o mapa nem conta como base ou tampo.
  const hor = estr.filter((o) => o.orient === 'horizontal' && !o.solta).sort((a, b) => a.y - b.y)
  const soltas = estr.filter((o) => o.orient === 'horizontal' && o.solta)
  const fr = estr.filter((o) => o.orient === 'vertical').sort((a, b) => a.z - b.z)
  // Sem base, tampo ou prateleira não há vão (ex.: braço do armário em L, que usa a base do outro braço).
  if (!hor.length) return null
  const esq = lat.find((o) => o.x <= B.x0 + 1)
  const dir = [...lat].reverse().find((o) => o.x + o.e >= B.x1 - 1 && o !== esq)
  const base = hor[0], topo = hor.length > 1 ? hor[hor.length - 1] : null, fundoE = fr.find((o) => o.z <= B.z0 + 1)
  const terco = B.y0 + (B.y1 - B.y0) / 3
  const V = { x0: esq ? esq.x + esq.e : B.x0, x1: dir ? dir.x : B.x1, y0: base && base.y <= terco ? base.y + base.e : B.y0, y1: topo ? topo.y : B.y1, z0: fundoE ? fundoE.z + fundoE.e : B.z0, z1: B.z1 }
  if (base && base.y > terco && !topo) V.y1 = base.y
  // Fundo no canal: o vão começa na frente dele (prateleiras e divisórias não passam do fundo).
  const noCanal = grupo.filter((o) => o.papel === 'fundo' && o.z > B.z0 + 1)
  if (noCanal.length) V.z0 = Math.max(V.z0, ...noCanal.map((o) => o.z + o.e))
  // Moldura das frentes: da face de baixo da base à face de cima do tampo (o rodapé fica de fora).
  const F = { ...B, y0: base && base.y <= terco ? base.y : B.y0, y1: topo ? topo.y + topo.e : B.y1 }
  if (V.x1 - V.x0 < 50 || V.y1 - V.y0 < 50 || V.z1 - V.z0 < 30) return null
  const dentroX = (o) => o.x > V.x0 - 1 && o.x + o.e < V.x1 + 1, dentroY = (o) => o.y > V.y0 - 1 && o.y + o.e < V.y1 + 1
  // Divisória de altura inteira separa colunas; a parcial divide só um módulo na largura.
  const todasDivs = lat.filter((o) => o !== esq && o !== dir && dentroX(o)).sort((a, b) => a.x - b.x)
  const inteira = (o) => o.y <= V.y0 + 2 && o.y + o.A >= V.y1 - 2
  const divs = todasDivs.filter(inteira), parciais = todasDivs.filter((o) => !inteira(o))
  const prats = hor.filter((o) => o !== base && o !== topo && dentroY(o))
  const cortes = [V.x0, ...divs.flatMap((o) => [o.x, o.x + o.e]), V.x1], vaos = []
  for (let i = 0; i < cortes.length; i += 2) vaos.push([cortes[i], cortes[i + 1]])
  const e = esq ? esq.e : el.e || 18
  const cabides = elementos.filter((o) => o.tipo === 'cabideiro' && o.x + o.L / 2 > V.x0 && o.x + o.L / 2 < V.x1 && o.y > V.y0 - 1 && o.y < V.y1 && o.z < V.z1 && o.z + (o.P || 0) > V.z0)
  const internas = elementos.filter((o) => o.tipo === 'gavetas' && o.interna && o.x + o.L / 2 > V.x0 && o.x + o.L / 2 < V.x1 && o.y > V.y0 - 1 && o.y < V.y1)
  const frontais = elementos.filter((o) => (o.tipo === 'gavetas' && !o.interna) || o.tipo === 'porta' || (o.tipo === 'painel' && o.papel === 'porta'))
  const pDiv = lat.filter((o) => o !== esq && o !== dir), pPrat = hor.filter((o) => o !== base && o !== topo)
  const celulas = []
  const corta = (r, prof) => {
    if (prof > 30) return celulas.push(r)
    const dv = pDiv.filter((o) => o.x > r.a - 1 && o.x + o.e < r.b + 1 && o.y <= r.c + 2 && o.y + o.A >= r.d - 2).sort((p, q) => p.x - q.x)[0]
    if (dv) return corta({ a: r.a, b: dv.x, c: r.c, d: r.d }, prof + 1), corta({ a: dv.x + dv.e, b: r.b, c: r.c, d: r.d }, prof + 1)
    const pt = pPrat.filter((o) => o.y > r.c - 1 && o.y + o.e < r.d + 1 && o.x <= r.a + 2 && o.x + o.L >= r.b - 2).sort((p, q) => p.y - q.y)[0]
    if (pt) return corta({ a: r.a, b: r.b, c: r.c, d: pt.y }, prof + 1), corta({ a: r.a, b: r.b, c: pt.y + pt.e, d: r.d }, prof + 1)
    celulas.push(r)
  }
  corta({ a: V.x0, b: V.x1, c: V.y0, d: V.y1 }, 0)
  const colunas = [...new Set(celulas.map((r) => Math.round(r.a)))].sort((p, q) => p - q)
  celulas.sort((p, q) => p.a - q.a || p.c - q.c).forEach((r) => {
    sobre(r, V, F, e)
    r.coluna = colunas.indexOf(Math.round(r.a))
    r.linha = celulas.filter((q) => Math.abs(q.a - r.a) < 1 && q.c < r.c).length
    r.fills = frontaisEm(frontais, { x0: r.a, x1: r.b, y0: r.c, y1: r.d }, V, B).map((o) => o.id)
    r.internas = internas.filter((o) => o.x + o.L / 2 > r.a && o.x + o.L / 2 < r.b && o.y > r.c - 1 && o.y < r.d).map((o) => o.id)
    r.cabides = cabides.filter((o) => o.x + o.L / 2 > r.a && o.x + o.L / 2 < r.b && o.y > r.c - 1 && o.y < r.d).map((o) => o.id)
    r.soltas = soltas.filter((o) => o.x + o.L / 2 > r.a && o.x + o.L / 2 < r.b && o.y > r.c - 1 && o.y + o.e < r.d + 1).map((o) => o.id)
  })
  return { grupo: grupo.map((o) => o.id), B, F, V, esq: esq?.id, divs, parciais, prats, soltas, cabides, internas, vaos, portas: frontaisEm(frontais, B, V, B), fundos: grupo.filter((o) => o.papel === 'fundo'), celulas, e, ref: esq || el }
}

/**
 * Frente das chapas deitadas em cima e embaixo do módulo: a divisória nova para nela,
 * sem sair à frente de uma prateleira recuada (nem deixar o degrau entre as duas).
 */
function frenteDasChapasDoModulo(elementos, { grupo, V }, r) {
  const bordas = elementos.filter((o) => grupo.includes(o.id) && o.tipo === 'painel' && o.orient === 'horizontal' && !o.solta && o.x < r.b - 1 && o.x + o.L > r.a + 1 && (Math.abs(o.y + o.e - r.c) < 2 || Math.abs(o.y - r.d) < 2))
  return Math.min(V.z1, ...bordas.map((o) => caixaDe(o).z1))
}

/**
 * Chapa deitada que pode levar cooktop e cuba: solta, ou a de cima do móvel. Base e prateleiras
 * de dentro não (a que já tem cooktop ou cuba continua mostrando as opções, para tirar).
 */
export function ehTampo(elementos, el) {
  if (el?.tipo !== 'painel' || el.orient !== 'horizontal') return false
  if (el.cooktop || (el.cuba && el.cuba !== 'nenhum')) return true
  const v = vaoDe(elementos, el)
  return !v || el.y + el.e >= v.B.y1 - 1
}

/** Fundo de HDF no canal das laterais, da base e do tampo, recuado da parede (nada sai atrás da caixa). */
function fundoNoCanal({ B, F, e }, chapa) {
  const c = e - Math.min(FUNDO.canal, e / 2)
  return chapa({ papel: 'fundo', orient: 'vertical', e: FUNDO.e, mat: 'hdf', x: Math.round(B.x0 + c), L: Math.round(B.x1 - B.x0 - 2 * c), y: Math.round(F.y0 + c), A: Math.round(F.y1 - F.y0 - 2 * c), z: Math.round(B.z0 + FUNDO.recuo) })
}

/** Coloca no vão da chapa: divisórias ('div'), prateleiras ('prat'), portas ('porta'), fundo ('fundo') ou o conteúdo de células ('regiao'). */
export function montarVao(projeto, el, oque, n, celI) {
  return noGiro(projeto, el?.rot, (p) => montarVaoAZero(p, p.elementos.find((o) => o.id === el.id), oque, n, celI))
}

/** "Montar no vão" com o móvel a 0°. */
function montarVaoAZero(projeto, el, oque, n, celI) {
  const v = vaoAZero(projeto.elementos, el)
  if (!v) return { erro: 'Esta chapa ainda não forma um vão com outras chapas' }
  const { B, V, e, ref } = v
  const novo = clonar(projeto)
  let prox = Number(proximoId(projeto).slice(1))
  const id = () => `e${prox++}`
  const base = { movel: el.movel, rot: 0, ...(el.bloco ? { bloco: el.bloco } : {}) }
  const chapa = (o) => ({ ...TIPOS.painel.novo, tipo: 'painel', mat: ref.mat || 'mdf', raio: 0, ...base, ...o, id: id() })
  const porta = (x0, x1, y0, y1, lado, curva) => {
    const L = Math.round(x1 - x0), A = Math.round(y1 - y0)
    return { id: id(), tipo: 'porta', ...base, x: Math.round(x0), y: Math.round(y0), z: Math.round(B.z1), L, A, e: 18, n: 1, R: 0, matPortas: ref.mat || 'mdf', frente: 'lisa', cfgPortas: [{ lado, dob: dobRecomendadas(lado === 'cima' ? L : A), tipoDob: curva ? 'curva' : 'reta' }] }
  }
  const portasEm = (r, modo) => {
    const curva = (lado) => (lado === 'esquerda' ? r.ox0 > B.x0 + 3 : r.ox1 < B.x1 - 3)
    if (modo === 'p2') {
      const w = (r.ox1 - r.ox0 - 3) / 2
      return [porta(r.ox0, r.ox0 + w, r.oy0, r.oy1, 'esquerda', curva('esquerda')), porta(r.ox1 - w, r.ox1, r.oy0, r.oy1, 'direita', curva('direita'))]
    }
    const lado = modo === 'pe' ? 'esquerda' : modo === 'pd' ? 'direita' : 'cima'
    return [porta(r.ox0, r.ox1, r.oy0, r.oy1, lado, lado !== 'cima' && curva(lado))]
  }
  /** N prateleiras com espaços iguais entre as alturas c e d, na largura de a a b. */
  const prateleirasEntre = (a, b, c, d, N, solta = false) => {
    const sp = (d - c - N * e) / (N + 1)
    return Array.from({ length: N }, (_, j) => chapa({ papel: 'prateleira', orient: 'horizontal', ...(solta ? { solta: true } : {}), e, x: Math.round(a + 1), L: Math.round(b - a - 2), y: Math.round(c + sp * (j + 1) + e * j), z: Math.round(V.z0), P: Math.round(V.z1 - V.z0 - 20) }))
  }
  const prateleiras = (vaos, N) => vaos.flatMap(([a, b]) => prateleirasEntre(a, b, V.y0, V.y1, N))
  const conteudo = (r, modo, G) => {
    if (modo === 'gav') return [{ id: id(), tipo: 'gavetas', ...base, x: Math.round(r.a), y: Math.round(r.c), z: Math.round(V.z0), L: Math.round(r.b - r.a), A: Math.round(r.d - r.c), P: Math.round(V.z1 - V.z0), G, trilho: 'telescopico', matFrentes: ref.mat || 'mdf', frente: 'lisa', fx0: r.ox0 - r.a, fx1: r.ox1 - r.a, fy0: r.oy0 - r.c, fy1: r.oy1 - r.c }]
    return modo === 'aberto' ? [] : portasEm(r, modo)
  }
  let tira = [], novos = [], msg = ''
  if (oque === 'regiao') {
    const cels = [].concat(celI).map((i) => v.celulas[i]).filter(Boolean)
    if (!cels.length) return { erro: 'Escolha um vão no mapa' }
    const G = n.G || 3
    if (n.modo === 'prat') {
      const N = n.N ?? 1
      const pequeno = cels.find((r) => (r.d - r.c - N * e) / (N + 1) < 60)
      if (pequeno) return { erro: `Não cabem ${N} prateleiras nesse módulo de ${mm(pequeno.d - pequeno.c)} mm de altura` }
      tira = cels.flatMap((r) => r.soltas)
      novos = cels.flatMap((r) => prateleirasEntre(r.a, r.b, r.c, r.d, N, true))
      const onde = cels.length > 1 ? `em cada um dos ${cels.length} módulos` : 'no módulo'
      msg = N ? `${N} ${N === 1 ? 'prateleira' : 'prateleiras'} ${onde}, espaços de ${mm((cels[0].d - cels[0].c - N * e) / (N + 1))} mm` : `Prateleiras retiradas ${onde}`
    } else if (n.modo === 'mod') {
      const N = (n.N || 2) - 1
      const pequeno = cels.find((r) => (r.d - r.c - N * e) / (N + 1) < 60)
      if (pequeno) return { erro: `Não cabem ${N + 1} módulos nesse vão de ${mm(pequeno.d - pequeno.c)} mm de altura` }
      tira = cels.flatMap((r) => [...r.soltas, ...r.cabides, ...r.internas])
      novos = cels.flatMap((r) => prateleirasEntre(r.a, r.b, r.c, r.d, N))
      msg = `${cels.length > 1 ? `Cada um dos ${cels.length} vãos virou` : 'O vão virou'} ${N + 1} módulos de ${mm((cels[0].d - cels[0].c - N * e) / (N + 1))} mm de altura`
    } else if (n.modo === 'col') {
      const N = (n.N || 2) - 1
      const estreito = cels.find((r) => (r.b - r.a - N * e) / (N + 1) < 100)
      if (estreito) return { erro: `Não cabem ${N + 1} partes nesse módulo de ${mm(estreito.b - estreito.a)} mm de largura` }
      tira = cels.flatMap((r) => [...r.soltas, ...r.cabides, ...r.internas, ...r.fills])
      for (const r of cels) {
        const sp = (r.b - r.a - N * e) / (N + 1), frente = frenteDasChapasDoModulo(projeto.elementos, v, r)
        for (let j = 0; j < N; j++) novos.push(chapa({ papel: 'divisoria', orient: 'lateral', e, x: Math.round(r.a + sp * (j + 1) + e * j), y: Math.round(r.c), A: Math.round(r.d - r.c), z: Math.round(V.z0), P: Math.round(frente - V.z0) }))
      }
      msg = `${cels.length > 1 ? `Cada um dos ${cels.length} módulos foi dividido` : 'Módulo dividido'} na largura em ${N + 1} de ${mm((cels[0].b - cels[0].a - N * e) / (N + 1))} mm`
    } else tira = cels.flatMap((r) => r.fills)
    if (n.modo === 'prat' || n.modo === 'mod' || n.modo === 'col') {
      /* prateleiras já colocadas acima */
    } else if (n.juntar && cels.length > 1) {
      const R = { a: Math.min(...cels.map((r) => r.a)), b: Math.max(...cels.map((r) => r.b)), c: Math.min(...cels.map((r) => r.c)), d: Math.max(...cels.map((r) => r.d)) }
      const cruza = (r) => r.a < R.b - 1 && r.b > R.a + 1 && r.c < R.d - 1 && r.d > R.c + 1
      if (v.celulas.some((r) => cruza(r) && !cels.includes(r))) return { erro: 'Para juntar, os vãos marcados precisam formar um retângulo. Marque os vãos que faltam ou escolha "Um em cada".' }
      const dentroX = (o) => o.x >= R.a - 2 && o.x + o.L <= R.b + 2
      const pratsMeio = v.prats.filter((o) => dentroX(o) && o.y > R.c - 1 && o.y + o.e < R.d + 1)
      const divsMeio = v.divs.filter((o) => o.x > R.a - 1 && o.x + o.e < R.b + 1)
      tira = tira.concat(v.parciais.filter((o) => o.x > R.a - 1 && o.x + o.e < R.b + 1 && o.y > R.c - 1 && o.y + o.A < R.d + 1).map((o) => o.id))
      tira = tira.concat(pratsMeio.map((o) => o.id), cels.flatMap((r) => [...r.soltas, ...r.cabides, ...r.internas]))
      if (divsMeio.length) {
        tira = tira.concat(divsMeio.map((o) => o.id))
        for (const d of divsMeio) {
          if (R.c > V.y0 + 1 && R.c - e - d.y > 10) novos.push(chapa({ papel: 'divisoria', orient: 'lateral', e: d.e, x: d.x, y: d.y, A: Math.round(R.c - e - d.y), z: d.z, P: d.P, mat: d.mat }))
          if (R.d < V.y1 - 1 && d.y + d.A - (R.d + e) > 10) novos.push(chapa({ papel: 'divisoria', orient: 'lateral', e: d.e, x: d.x, y: Math.round(R.d + e), A: Math.round(d.y + d.A - (R.d + e)), z: d.z, P: d.P, mat: d.mat }))
        }
        for (const [y, f] of [[R.c - e, (o) => Math.abs(o.y + o.e - R.c) < 2 && R.c > V.y0 + 1], [R.d, (o) => Math.abs(o.y - R.d) < 2 && R.d < V.y1 - 1]]) {
          const velhas = v.prats.filter((o) => dentroX(o) && f(o))
          if (!velhas.length) continue
          tira = tira.concat(velhas.map((o) => o.id))
          novos.push(chapa({ papel: 'prateleira', orient: 'horizontal', e, x: Math.round(R.a + 1), L: Math.round(R.b - R.a - 2), y: Math.round(y), z: velhas[0].z, P: velhas[0].P, mat: velhas[0].mat }))
        }
      }
      novos = novos.concat(conteudo(sobre(R, V, v.F, e), n.modo, n.modo === 'gav' ? n.G || 1 : 0))
      msg = `Vãos juntados em um de ${mm(R.b - R.a)} × ${mm(R.d - R.c)} mm${pratsMeio.length ? ', sem a prateleira do meio' : ''}${divsMeio.length ? ', com a divisória cortada' : ''}`
    } else {
      for (const r of cels) novos = novos.concat(conteudo(r, n.modo, G))
      msg = n.modo === 'aberto' ? (cels.length > 1 ? `${cels.length} vãos abertos` : 'Vão aberto')
        : n.modo === 'gav' ? `${G} ${G === 1 ? 'gaveta' : 'gavetas'}${cels.length > 1 ? ` em cada um dos ${cels.length} vãos` : ' com trilhos neste vão'}`
          : `${cels.length > 1 ? `Portas em ${cels.length} vãos` : `${novos.length === 1 ? 'Porta' : '2 portas'} de ${mm(novos[0].L)} × ${mm(novos[0].A)} mm`}, com dobradiças`
    }
  } else if (oque === 'div') {
    tira = [...v.divs, ...v.parciais, ...v.prats, ...v.soltas, ...v.cabides, ...v.internas].map((o) => o.id)
    const sp = (V.x1 - V.x0 - n * e) / (n + 1)
    const divs = Array.from({ length: n }, (_, i) => chapa({ papel: 'divisoria', orient: 'lateral', e, x: Math.round(V.x0 + sp * (i + 1) + e * i), y: Math.round(V.y0), A: Math.round(V.y1 - V.y0), z: Math.round(V.z0), P: Math.round(V.z1 - V.z0) }))
    const cortes = [V.x0, ...divs.flatMap((o) => [o.x, o.x + e]), V.x1], vaos = []
    for (let i = 0; i < cortes.length; i += 2) vaos.push([cortes[i], cortes[i + 1]])
    const nPrat = v.vaos.length ? Math.round(v.prats.length / v.vaos.length) : 0
    novos = divs.concat(nPrat ? prateleiras(vaos, nPrat) : [])
    msg = n ? `${n} ${n === 1 ? 'divisória no meio' : `divisórias com vãos iguais de ${mm(sp)} mm`}` : 'Divisórias retiradas'
  } else if (oque === 'prat') {
    tira = [...v.prats, ...v.parciais, ...v.soltas, ...v.cabides, ...v.internas].map((o) => o.id)
    novos = n ? prateleiras(v.vaos, n) : []
    msg = n ? `${n} ${n === 1 ? 'prateleira' : 'prateleiras'} em cada vão, espaços iguais de ${mm((V.y1 - V.y0 - n * e) / (n + 1))} mm` : 'Prateleiras retiradas'
  } else if (oque === 'porta') {
    tira = v.portas.map((o) => o.id)
    const W0 = B.x0 + 2, W1 = B.x1 - 2, y = v.F.y0 + 2, A = v.F.y1 - v.F.y0 - 4
    const faixas = []
    if (n === 'vao') {
      const lim = [W0, ...v.divs.map((o) => o.x + o.e / 2), W1]
      for (let i = 0; i < lim.length - 1; i++) faixas.push([lim[i] + (i ? 1.5 : 0), lim[i + 1] - (i < lim.length - 2 ? 1.5 : 0)])
    } else if (n) {
      const w = (W1 - W0 - 3 * (n - 1)) / n
      for (let i = 0; i < n; i++) faixas.push([W0 + i * (w + 3), W0 + i * (w + 3) + w])
    }
    novos = faixas.map(([a, b]) => porta(a, b, y, y + A, (a + b) / 2 < (B.x0 + B.x1) / 2 ? 'esquerda' : 'direita', faixas.length > 1 && n === 'vao'))
    msg = novos.length ? `${novos.length} ${novos.length === 1 ? 'porta sobreposta' : 'portas sobrepostas'} de ${mm(novos[0].L)} × ${mm(A)} mm, com ${novos[0].cfgPortas[0].dob} dobradiças cada` : 'Portas retiradas'
  } else if (oque === 'dentro') {
    const cels = [].concat(celI).map((i) => v.celulas[i]).filter(Boolean)
    if (!cels.length) return { erro: 'Escolha um módulo no mapa' }
    for (const r of cels) {
      const d = dentroDe(projeto, v, r)
      const quer = { ...d, ...n }
      if (n.desl) Object.assign(quer, { gavInt: null, cabide: null, N: 0, espMin: null })
      else if (n.gavInt || n.cabide != null || n.N || n.espMin) quer.desl = null
      if (quer.desl) {
        const erro = naoCabeDeslizante(r, quer.desl, V)
        if (erro) return { erro }
      }
      if (n.cabide === undefined && quer.cabide != null) quer.cabide = Math.min(quer.cabide, r.d - 50)
      const topoGav = quer.gavInt ? r.c + alturaGavInternas(quer.gavInt) : r.c
      const z = zonaDasPrateleiras({ ...r, c: topoGav }, quer.cabide)
      if (quer.gavInt && topoGav > r.d - 100) return { erro: `Não cabem ${quer.gavInt} gavetas internas nesse módulo de ${mm(r.d - r.c)} mm` }
      if (quer.cabide != null && (quer.cabide < topoGav + 300 || quer.cabide > r.d - 50)) return { erro: `O cabideiro precisa ficar entre ${mm(topoGav + 300)} e ${mm(r.d - 50)} mm do chão neste módulo` }
      const N = quer.espMin ? Math.max(0, Math.floor((z.d - z.c - quer.espMin) / (quer.espMin + e))) : quer.N
      if (N && (z.d - z.c - N * e) / (N + 1) < 60) return { erro: `Não cabem ${N} prateleiras ${quer.cabide != null ? 'acima do cabideiro' : 'nesse módulo'}: o espaço é de ${mm(z.d - z.c)} mm` }
      tira = tira.concat(r.soltas, r.cabides, r.internas)
      if (quer.desl) novos.push(prateleirasDeslizantes({ id: id(), ...base }, r, quer.desl, V))
      if (quer.gavInt) novos.push(gavetasInternas({ id: id(), ...base }, r, quer.gavInt, V))
      novos = novos.concat(prateleirasEntre(r.a, r.b, z.c, z.d, N, true).map((o) => (quer.espMin ? { ...o, espMin: quer.espMin } : o)))
      if (quer.cabide != null) novos.push({ ...TIPOS.cabideiro.novo, id: id(), tipo: 'cabideiro', ...base, x: Math.round(r.a), L: Math.round(r.b - r.a), y: Math.round(quer.cabide), z: Math.round(V.z0), P: Math.round(V.z1 - V.z0 - 20) })
      msg ||= n.desl !== undefined ? (n.desl ? `${n.desl} ${n.desl === 1 ? 'prateleira deslizante' : 'prateleiras deslizantes'}, com corrediça telescópica e calço para passar da dobradiça` : 'Prateleiras deslizantes retiradas') : n.gavInt !== undefined ? (n.gavInt ? `${n.gavInt} gavetas internas, atrás da porta` : 'Gavetas internas retiradas') : n.cabide === null ? 'Cabideiro retirado' : n.cabide != null ? `Cabideiro a ${mm(quer.cabide)} mm do chão${N ? `, ${N} ${N === 1 ? 'prateleira' : 'prateleiras'} acima` : ''}` : N ? `${N} ${N === 1 ? 'prateleira' : 'prateleiras'} com ${mm((z.d - z.c - N * e) / (N + 1))} mm entre elas` : 'Prateleiras retiradas'
    }
    if (cels.length > 1) msg += ` (em ${cels.length} módulos)`
  } else if (oque === 'larguras') {
    const r = mudarLarguras(projeto, v, n)
    if (r.erro) return r
    return { projeto: r.projeto, msg: `${r.msg}.`, ficou: el.id, novos: [] }
  } else if (oque === 'fundo') {
    tira = v.fundos.map((o) => o.id)
    novos = n ? [fundoNoCanal(v, chapa)] : []
    msg = n ? `Fundo em HDF 3 mm de ${mm(B.x1 - B.x0)} × ${mm(B.y1 - B.y0)} mm, sobreposto atrás` : 'Fundo retirado'
  }
  const sai = new Set(tira)
  novo.elementos = novo.elementos.filter((o) => !sai.has(o.id)).concat(novos)
  novo.ov = Object.fromEntries(Object.entries(novo.ov || {}).filter(([k]) => !sai.has(k.split('/')[0])))
  const texRef = projeto.ov?.[`${ref.id}/painel-1`]
  if (texRef) for (const o of novos) if (o.papel !== 'fundo') novo.ov[`${o.id}/painel-1`] = texRef
  return { projeto: novo, msg: `${msg}.`, ficou: sai.has(el.id) ? ref.id : el.id, novos: novos.map((o) => o.id) }
}

/**
 * Muda a largura de cada coluna do vão (n = larguras internas, uma por coluna): as divisórias andam
 * e o que está em cada coluna (prateleiras, portas, gavetas) estica junto; a espessura não muda.
 */
export function mudarLarguras(projeto, v, larguras) {
  return noGiro(projeto, v.giro, (p) => mudarLargurasAZero(p, v, larguras))
}

/** Muda as larguras das colunas com o móvel a 0°. */
function mudarLargurasAZero(projeto, v, larguras) {
  const { V, divs, e } = v
  if (larguras.length !== v.vaos.length) return { erro: 'Uma largura para cada coluna' }
  if (larguras.some((w) => !(w >= 100))) return { erro: 'Cada coluna precisa de pelo menos 100 mm' }
  const soma = larguras.reduce((a, w) => a + w, 0) + divs.reduce((a, d) => a + d.e, 0)
  if (Math.abs(soma - (V.x1 - V.x0)) > 2) return { erro: `As colunas somam ${mm(soma)} mm, mas o vão tem ${mm(V.x1 - V.x0)} mm` }
  // Pontos de quebra: borda do vão e as duas faces de cada divisória (a divisória só anda, não estica).
  const velhos = [V.x0], novos = [V.x0]
  let x = V.x0
  divs.forEach((d, i) => {
    x += larguras[i]
    velhos.push(d.x, d.x + d.e)
    novos.push(x, x + d.e)
    x += d.e
  })
  velhos.push(V.x1), novos.push(V.x1)
  const mapa = (px) => {
    if (px <= V.x0 || px >= V.x1) return px
    const i = velhos.findIndex((q, k) => k < velhos.length - 1 && px >= q && px <= velhos[k + 1])
    const [a, b, a2, b2] = [velhos[i], velhos[i + 1], novos[i], novos[i + 1]]
    return b - a < 0.5 ? a2 : a2 + ((px - a) * (b2 - a2)) / (b - a)
  }
  const novo = clonar(projeto)
  const doVao = new Set([...v.grupo, ...v.portas.map((o) => o.id), ...v.cabides.map((o) => o.id), ...v.celulas.flatMap((r) => r.fills)])
  const frontais = new Set(projeto.elementos.filter((o) => o.tipo === 'porta' || o.tipo === 'gavetas').map((o) => o.id))
  for (const o of novo.elementos) {
    if (!doVao.has(o.id) && !(frontais.has(o.id) && o.x > V.x0 - 30 && o.x + o.L < V.x1 + 30 && o.y >= V.y0 - 30 && o.y + o.A <= V.y1 + 30)) continue
    if (o.tipo === 'painel' && o.orient === 'lateral') {
      o.x = Math.round(mapa(o.x))
      continue
    }
    const x0 = mapa(o.x), x1 = mapa(o.x + o.L)
    if (o.tipo === 'gavetas' && o.fx0 != null) {
      const f0 = mapa(o.x + o.fx0), f1 = mapa(o.x + o.fx1)
      o.fx0 = Math.round(f0 - x0)
      o.fx1 = Math.round(f1 - x0)
    }
    o.x = Math.round(x0)
    o.L = Math.round(x1 - x0)
  }
  return { projeto: novo, msg: `Colunas de ${larguras.map((w) => mm(w)).join(', ')} mm` }
}

const ALTURA_GAVETA_INTERNA = 180

/** Altura ocupada por G gavetas internas (180 mm cada, 3 mm entre elas, mais 20 mm de folga em cima). */
export const alturaGavInternas = (G) => G * (ALTURA_GAVETA_INTERNA + 3) + 20

/** Gavetas internas no pé do módulo: frente lisa dentro do vão, 20 mm atrás da porta, sem puxador aparente. */
export function gavetasInternas(o, r, G, V) {
  const A = G * (ALTURA_GAVETA_INTERNA + 3) - 3, L = Math.round(r.b - r.a), P = Math.round(V.z1 - V.z0 - 38)
  return { ...o, tipo: 'gavetas', interna: true, x: Math.round(r.a), y: Math.round(r.c), z: Math.round(V.z0), L, A, P, G, trilho: 'telescopico', matFrentes: 'mdf', frente: 'lisa', puxModelo: 'toque', fx0: CALCO + 2, fx1: L - CALCO - 2, fy0: 0, fy1: A }
}

/** Altura mínima de cada nível de prateleira deslizante. */
const NIVEL_DESLIZANTE = 150

/** Quantas prateleiras deslizantes cabem na altura do módulo (até 6). */
export const maximoDeslizantes = (r) => Math.min(6, Math.floor((r.d - r.c - 10 + 3) / NIVEL_DESLIZANTE))

/** Motivo de as prateleiras deslizantes não caberem no módulo (ou null). */
function naoCabeDeslizante(r, G, V) {
  if (r.b - r.a < 200) return `Prateleira deslizante precisa de módulo com 200 mm de largura; este tem ${mm(r.b - r.a)} mm`
  if (V.z1 - V.z0 - 38 < 260) return `Prateleira deslizante precisa de 298 mm de profundidade; este módulo tem ${mm(V.z1 - V.z0)} mm`
  if (G > maximoDeslizantes(r)) return `Não cabem ${G} prateleiras deslizantes nesse módulo de ${mm(r.d - r.c)} mm`
  return null
}

/** Prateleiras deslizantes divididas na altura do módulo, com a frente baixa 20 mm atrás da porta. */
function prateleirasDeslizantes(o, r, G, V) {
  const A = Math.round(r.d - r.c - 10), L = Math.round(r.b - r.a), P = Math.round(V.z1 - V.z0 - 38)
  return { ...o, tipo: 'gavetas', interna: true, bandeja: true, x: Math.round(r.a), y: Math.round(r.c), z: Math.round(V.z0), L, A, P, G, trilho: 'telescopico', matFrentes: 'mdf', frente: 'lisa', puxModelo: 'toque', fx0: CALCO + 2, fx1: L - CALCO - 2, fy0: 0, fy1: A }
}

/** Trecho do módulo onde vão as prateleiras soltas: com cabideiro, só acima dele. */
export function zonaDasPrateleiras(r, cabide) {
  return cabide != null ? { c: cabide + 42 + 40, d: r.d } : { c: r.c, d: r.d }
}

/** O que está dentro do módulo: prateleiras soltas (quantidade e espaço mínimo) e altura do cabideiro. */
export function dentroDe(projeto, v, r) {
  const els = (ids) => ids.map((id) => projeto.elementos.find((o) => o.id === id)).filter(Boolean)
  const soltas = els(r.soltas), cab = els(r.cabides)[0], dentro = els(r.internas)[0], gav = dentro?.bandeja ? null : dentro
  const z = zonaDasPrateleiras({ ...r, c: gav ? r.c + alturaGavInternas(gav.G) : r.c }, cab?.y)
  const N = soltas.length
  return { N, espMin: soltas[0]?.espMin || null, espaco: N ? Math.round((z.d - z.c - N * v.e) / (N + 1)) : null, cabide: cab ? cab.y : null, gavInt: gav ? gav.G : null, desl: dentro?.bandeja ? dentro.G : null, altura: Math.round(r.d - r.c), largura: Math.round(r.b - r.a), c: r.c, d: r.d }
}
