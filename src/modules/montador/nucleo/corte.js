import { corpoDe, pecasDoElemento } from './geometria.js'
import { TEXTURAS_PADRAO } from './catalogo.js'
import { nomeDoTipo } from './edicao.js'

// Lista de corte e plano de corte em faixas (guilhotina), usando primeiro o estoque.
// Espelho de app/modules/montador/services/corte.py; os dois lados passam pelos mesmos casos
// (casos/corte.json, gerado do protótipo, e casos/calculo.json, gerado pelo back).

export const SERRA = 4
export const REFILO = 10
const SOBRA_MIN_L = 300, SOBRA_MIN_A = 200

/** Tamanho da chapa nova por material (cada produto do estoque guarda o próprio tamanho). */
export const CHAPAS_NOVAS = { mdf: [2750, 1850], mdp: [2750, 1850], compensado: [2200, 1600], hdf: [2750, 1850], flexivel: [2750, 1850] }
const MATERIAIS_CHAPA = new Set(Object.keys(CHAPAS_NOVAS))

/** Estoque de exemplo do protótipo; no sistema vem do módulo de estoque. */
export const ESTOQUE_EXEMPLO = [
  { id: 's1', tipo: 'chapa', mat: 'mdf', esp: 18, tex: 'padrao', L: 2750, A: 1850, qtd: 1, local: 'Depósito' },
  { id: 's2', tipo: 'retalho', mat: 'mdf', esp: 18, tex: 'padrao', L: 1200, A: 900, qtd: 1, local: 'Prateleira de retalhos' },
  { id: 's3', tipo: 'retalho', mat: 'mdf', esp: 18, tex: 'padrao', L: 800, A: 450, qtd: 2, local: 'Prateleira de retalhos' },
  { id: 's4', tipo: 'retalho', mat: 'hdf', esp: 3, tex: 'padrao', L: 1300, A: 900, qtd: 1, local: 'Prateleira de retalhos' },
  { id: 's5', tipo: 'chapa', mat: 'mdf', esp: 18, tex: 'freijo', L: 2750, A: 1850, qtd: 2, local: 'Depósito' },
]

const TUBOS = new Set(['montante', 'travessa-fr', 'travessa-lat', 'quadro-met', 'barra-met'])
const FERRAGENS = new Set(['dobradica', 'tubo-cabide', 'suporte-cabide', 'trilho', 'puxador', 'trilho-correr', 'perfil-porta', 'pistao'])
const ESPECIAIS = { led: 'led', 'vidro-met': 'vidro', canto: 'flexivel', recorte: 'usinagem' }
const FITA_4_LADOS = new Set(['porta', 'frente', 'gav-frente', 'painel', 'prat-met'])
const SEM_FITA = new Set(['fundo', 'gav-fundo', 'canto'])
const NOMES = {
  ripa: 'Ripa', 'miolo-met': 'Miolo da porta', 'fundo-met': 'Fundo', lateral: 'Lateral', divisoria: 'Divisória', prateleira: 'Prateleira', rodape: 'Rodapé', fundo: 'Fundo', porta: 'Porta',
  'quadro-porta': 'Régua da moldura', 'quadro-frente': 'Régua da moldura', 'prat-met': 'Prateleira', frente: 'Frente', 'gav-lateral': 'Lateral', 'gav-traseira': 'Contrafrente ou traseira', 'gav-fundo': 'Fundo', 'gav-frente': 'Frente interna', calco: 'Calço da gaveta interna', batente: 'Batente da sapateira', canto: 'Canto arredondado',
}
const NOMES_BANDEJA = { 'gav-frente': 'Frente', 'gav-traseira': 'Traseira', calco: 'Calço da corrediça' }
const NOMES_CHAPA = { horizontal: 'Chapa deitada', lateral: 'Chapa lateral', vertical: 'Chapa de frente', inclinada: 'Chapa inclinada' }
const CORPO = new Set(['caixa', 'nicho', 'gaveteiro'])

/** Material de que a peça é feita (chapa, metalon, vidro, pedra, ferragem...). */
export function materialDaPeca(el, p) {
  if (p.miolo) return p.miolo
  if (p.g.startsWith('ap-') || p.g.startsWith('rev-') || ['cooktop', 'queimador', 'cuba'].includes(p.g)) return 'aparelho'
  if (p.g === 'rodabanca' || p.g === 'saia') return 'pedra'
  if (p.g === 'painel' && el.tipo === 'painel') return el.mat || 'mdf'
  if (TUBOS.has(p.g)) return 'metalon'
  if (FERRAGENS.has(p.g)) return 'ferragem'
  if (ESPECIAIS[p.g]) return ESPECIAIS[p.g]
  if (p.g === 'porta' && (p.folha === 'vidro' || p.folha === 'espelho')) return p.folha
  return materialChapa(el, p)
}

/** Material das peças em chapa conforme o grupo e os campos do elemento. */
function materialChapa(el, p) {
  if (p.g === 'fundo') return 'hdf'
  // fundo da gaveta pelo peso: HDF 3 ou MDF 6/15 (a gaveta interna do roupeiro é de HDF)
  if (p.g === 'gav-fundo') return el.tipo === 'gaveteiro' || el.tipo === 'gavetas' ? ((el.fundoGav || 'mdf6') === 'hdf3' ? 'hdf' : 'mdf') : 'hdf'
  if ((p.g === 'frente' || p.g === 'quadro-frente' || p.g === 'gav-frente') && (el.tipo === 'gaveteiro' || el.tipo === 'gavetas')) return el.matFrentes || 'mdf'
  if ((p.g === 'porta' || p.g === 'quadro-porta') && (el.tipo === 'caixa' || el.tipo === 'porta')) return el.matPortas || 'mdf'
  if (p.g === 'prat-met' && el.tipo === 'metalon') return el.matPrat || 'mdf'
  if (p.g === 'ripa' && el.tipo === 'painel') return el.mat || 'mdf'
  if (CORPO.has(el.tipo) && !p.g.startsWith('gav-')) return el.matCaixa || 'mdf'
  return 'mdf'
}

/** Nome do elemento como no montador (Caixa em chapa 2, Gaveteiro...). */
export function nomeElemento(projeto, el) {
  const nome = nomeDoTipo(el), mesmos = projeto.elementos.filter((o) => nomeDoTipo(o) === nome)
  return mesmos.length > 1 ? `${nome} ${mesmos.indexOf(el) + 1}` : nome
}

/** Nome da peça para a lista de corte e a etiqueta (Base, Tampo, Prateleira 2...). */
export function nomeDaPeca(el, p, nNiveis = 0) {
  const i = Number(p.id.split('-').pop())
  if (p.g === 'basetampo') return i === 1 ? 'Base' : 'Tampo'
  if (p.g === 'prat-met' && nNiveis) return i === 1 ? 'Base' : i === nNiveis ? 'Tampo' : `Prateleira ${i - 1}`
  if (p.g === 'painel' && el.tipo === 'painel') return NOMES_CHAPA[el.orient]
  const nome = NOMES[p.g] || p.g
  if (el.bandeja) return `${NOMES_BANDEJA[p.g] || nome} da prateleira ${p.gaveta}`
  return p.gaveta ? `${nome} da gaveta ${p.gaveta}` : `${nome} ${i}`
}

/** Fita de borda da peça (mm) e a descrição dos lados. */
function fitaDe(p, c, l) {
  if (p.moldura) return [0, 'sem fita (pintada)']
  if (p.regua) return [2 * c, '2 lados (borda de fora e de dentro)']
  if (SEM_FITA.has(p.g)) return [0, 'sem fita']
  if (FITA_4_LADOS.has(p.g)) return [2 * (c + l), '4 lados']
  return [c, '1 lado']
}

/** Comprimento, largura e espessura da peça (o canto curvo é a chapa flexível aberta). */
function medidas(el, p, mat) {
  if (p.g === 'canto') return [Math.round(corpoDe(el)), Math.round(Math.PI / 2 * el.raio), 10]
  if (el.orient === 'inclinada') return [Math.round(Math.max(el.L, el.P)), Math.round(Math.min(el.L, el.P)), mat === 'hdf' ? 3 : Math.round(el.e)]
  const d = [p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0].sort((a, b) => b - a)
  return [Math.round(d[0]), Math.round(d[1]), mat === 'hdf' ? 3 : Math.round(d[2])]
}

/** Todas as peças em chapa do projeto, numeradas P01.., com medidas, textura e fita. */
export function listaDeCorte(projeto, catalogo, texturas = TEXTURAS_PADRAO) {
  const madeira = new Set(texturas.filter((t) => t.tipo === 'madeira').map((t) => t.id))
  const out = []
  for (const el of projeto.elementos) {
    const nNiveis = el.tipo === 'metalon' && !el.suspenso ? (el.N || 0) + 2 : 0
    for (const p of pecasDoElemento(el, catalogo)) {
      const mat = materialDaPeca(el, p)
      if (!MATERIAIS_CHAPA.has(mat)) continue
      const [c, l, esp] = medidas(el, p, mat)
      const tex = projeto.ov?.[`${el.id}/${p.id}`]?.tex || 'padrao'
      const [fita, fitaTxt] = fitaDe(p, c, l)
      out.push({ n: out.length + 1, id: p.id, el: el.id, g: p.g, nome: nomeDaPeca(el, p, nNiveis), el_nome: nomeElemento(projeto, el), mat, esp, tex, c, l, girar: !madeira.has(tex), fita, fita_txt: fitaTxt })
    }
  }
  return out
}

/** Como a peça pode ir na chapa: deitada e, se não for madeirado, também em pé. */
const orientacoes = (p) => (p.girar ? [[p.c, p.l], [p.l, p.c]] : [[p.c, p.l]])

/** Chapa aberta durante o plano, com a área útil (sem refilo) e as peças posicionadas. */
function novaChapa(origem, L, A, sid = null, local = '') {
  return { origem, sid, local, L, A, W: L - 2 * REFILO, H: A - 2 * REFILO, faixas: [], yUso: 0, pos: [] }
}

/** Põe a peça numa faixa existente ou abre uma faixa nova; diz se coube. */
function caber(ch, p) {
  for (const fx of ch.faixas) {
    for (const [w, h] of orientacoes(p)) {
      if (fx.x + w <= ch.W + 0.1 && h <= fx.h + 0.1) {
        ch.pos.push({ n: p.n, x: REFILO + fx.x, y: REFILO + fx.y, w, h })
        fx.x += w + SERRA
        return true
      }
    }
  }
  const livre = ch.H + 0.1 - ch.yUso
  const ops = orientacoes(p).filter(([w, h]) => w <= ch.W && h <= livre).sort((a, b) => a[1] - b[1])
  if (!ops.length) return false
  const [w, h] = ops[0]
  ch.faixas.push({ y: ch.yUso, h, x: w + SERRA })
  ch.pos.push({ n: p.n, x: REFILO, y: REFILO + ch.yUso, w, h })
  ch.yUso += h + SERRA
  return true
}

/** Aproveitamento e sobras (≥ 300 × 200 mm) que voltam ao estoque como retalho. */
function fechar(ch) {
  const area = ch.pos.reduce((a, q) => a + q.w * q.h, 0)
  const sobras = ch.faixas.filter((fx) => ch.W - fx.x >= SOBRA_MIN_L && fx.h >= SOBRA_MIN_A).map((fx) => [Math.round(ch.W - fx.x), Math.round(fx.h)])
  const resto = ch.H - ch.yUso
  if (resto >= SOBRA_MIN_A && ch.W >= SOBRA_MIN_L) sobras.push([Math.round(ch.W), Math.round(resto)])
  return { origem: ch.origem, sid: ch.sid, local: ch.local, L: ch.L, A: ch.A, aprov: area / (ch.L * ch.A), sobras, pos: ch.pos }
}

/** Plano de corte por material, espessura e textura, usando primeiro o estoque. */
export function planoCorte(pecas, estoque, usarEstoque = true, chapasNovas = CHAPAS_NOVAS) {
  const grupos = new Map()
  for (const p of pecas) {
    const k = `${p.mat}|${p.esp}|${p.tex}`
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k).push(p)
  }
  return [...grupos].map(([k, ps]) => planoGrupo(k, ps, usarEstoque ? estoque : [], chapasNovas, estoque))
}

/** Medida da chapa a comprar: a do produto cadastrado (mesmo sem saldo), senão a padrão. */
export function medidaDaChapaNova(cadastro, mat, esp, tex, novas = CHAPAS_NOVAS) {
  const chapas = (cadastro || []).filter((s) => s.tipo === 'chapa' && s.mat === mat && s.esp === esp)
  const produto = chapas.find((s) => (s.tex || 'padrao') === tex) || chapas[0]
  return produto ? [produto.L, produto.A] : novas[mat] || [2750, 1850]
}

/** Plano de um grupo: peças da maior para a menor, abrindo chapas quando não cabem. */
function planoGrupo(k, pecas, estoque, novas, cadastro) {
  const { mat, esp, tex } = pecas[0]
  const fontes = estoque
    .filter((s) => s.mat === mat && s.esp === esp && (s.tex || 'padrao') === tex)
    .sort((a, b) => (a.tipo !== 'retalho') - (b.tipo !== 'retalho') || a.L * a.A - b.L * b.A)
    .flatMap((s) => Array.from({ length: s.qtd ?? 1 }, () => novaChapa(s.tipo, s.L, s.A, s.id, s.local || '')))
  const [NL, NA] = medidaDaChapaNova(cadastro, mat, esp, tex, novas)
  const chapas = [], naoCabe = []
  const ordem = pecas.slice().sort((a, b) => Math.max(b.c, b.l) - Math.max(a.c, a.l) || b.c * b.l - a.c * a.l)
  for (const p of ordem) {
    if (!orientacoes(p).some(([w, h]) => w <= NL - 2 * REFILO && h <= NA - 2 * REFILO)) { naoCabe.push(p.n); continue }
    if (chapas.some((c) => caber(c, p))) continue
    for (;;) {
      const c = fontes.shift() || novaChapa('comprar', NL, NA)
      chapas.push(c)
      if (caber(c, p)) break
      if (c.origem === 'comprar') { chapas.pop(); naoCabe.push(p.n); break }
    }
  }
  return { k, mat, esp, tex, pecas: pecas.map((p) => p.n), nao_cabe: naoCabe, chapas: chapas.map(fechar) }
}
