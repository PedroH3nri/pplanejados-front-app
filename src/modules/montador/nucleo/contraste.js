// Textura com contraste: uma textura principal na maior parte do móvel e uma de contraste em pontos escolhidos
// (nichos abertos, rodapé, tampo, frentes de gaveta, portas, caixa por fora). Funções puras sobre as peças do 3D.
import { SEM_TEXTURA } from './catalogo.js'

/** Pontos onde o contraste pode ir, na ordem em que aparecem na tela. */
export const PONTOS_CONTRASTE = [
  { id: 'nichos', nome: 'Nichos abertos', dica: 'Prateleiras, divisórias e fundo sem porta na frente' },
  { id: 'rodape', nome: 'Rodapé', dica: 'Rodapé e saia do tampo' },
  { id: 'tampo', nome: 'Tampo', dica: 'Chapa de cima do móvel' },
  { id: 'gavetas', nome: 'Frentes de gaveta', dica: 'Só as frentes, as caixas das gavetas ficam na principal' },
  { id: 'portas', nome: 'Portas', dica: 'Portas de abrir, basculantes e de correr' },
  { id: 'caixa', nome: 'Caixa por fora', dica: 'Laterais, base e tampo' },
]

export const CONTRASTE_PADRAO = { principal: 'carvalho-natural', contraste: 'preto-tx', pontos: ['nichos', 'rodape'] }

/** Elementos que não levam textura de chapa (aparelhos, pés, metalon). */
const SEM_CHAPA = new Set(['aparelho', 'pes', 'metalon', 'barra'])
const PAPEL_DA_CHAPA = { lateral: 'caixa', base: 'base', tampo: 'tampo', prateleira: 'interno', divisoria: 'interno', fundo: 'interno', porta: 'porta', rodape: 'rodape' }
const PAPEL_DA_PECA = { lateral: 'caixa', prateleira: 'interno', divisoria: 'interno', fundo: 'interno', porta: 'porta', 'perfil-porta': 'porta', frente: 'gaveta', rodape: 'rodape', saia: 'rodape', rodabanca: 'tampo', ripa: 'caixa' }

/** Papel da peça no móvel (caixa, base, tampo, interno, porta, gaveta, rodape, oculto) ou null se não leva textura. */
export function papelDaPeca(peca, el, pecasDoEl = []) {
  if (!el || SEM_CHAPA.has(el.tipo) || SEM_TEXTURA.has(peca.g) || peca.g.startsWith('ap-') || peca.aparelho) return null
  if (peca.g.startsWith('gav-')) return 'oculto'
  if (el.tipo === 'painel' && peca.g === 'painel') return PAPEL_DA_CHAPA[el.papel] || 'caixa'
  if (el.tipo === 'porta') return 'porta'
  if (peca.g === 'basetampo') {
    const topo = Math.max(...pecasDoEl.filter((p) => p.g === 'basetampo').map((p) => p.y1))
    return peca.y1 >= topo ? 'tampo' : 'base'
  }
  return PAPEL_DA_PECA[peca.g] || 'caixa'
}

/** Há frentes (portas ou gavetas) na frente da peça cobrindo a maior parte dela, vista de frente? */
function cobertaPorFrente(peca, frentes) {
  const area = Math.max(1, (peca.x1 - peca.x0) * (peca.y1 - peca.y0))
  const coberta = frentes
    .filter((f) => f.z0 >= peca.z0)
    .reduce((s, f) => s + Math.max(0, Math.min(f.x1, peca.x1) - Math.max(f.x0, peca.x0)) * Math.max(0, Math.min(f.y1, peca.y1) - Math.max(f.y0, peca.y0)), 0)
  return coberta / area >= 0.8
}

/** Diz, para cada peça, se vai a textura principal ou a de contraste: [{ peca, papel, lado }]. */
export function distribuir(pecas, elementos, pontos) {
  const porId = new Map(elementos.map((el) => [el.id, el]))
  const doEl = agrupar(pecas)
  const papeis = pecas.map((p) => ({ peca: p, papel: papelDaPeca(p, porId.get(p.el), doEl.get(p.el)) })).filter((x) => x.papel)
  const frentes = papeis.filter((x) => x.papel === 'porta' || x.papel === 'gaveta').map((x) => x.peca)
  const quer = new Set(pontos)
  return papeis.map(({ peca, papel }) => {
    const aberto = papel === 'interno' && !cobertaPorFrente(peca, frentes)
    const contraste =
      (aberto && quer.has('nichos')) ||
      (papel === 'rodape' && quer.has('rodape')) ||
      (papel === 'tampo' && (quer.has('tampo') || quer.has('caixa'))) ||
      (papel === 'gaveta' && quer.has('gavetas')) ||
      (papel === 'porta' && quer.has('portas')) ||
      ((papel === 'caixa' || papel === 'base') && quer.has('caixa'))
    return { peca, papel, lado: contraste ? 'contraste' : 'principal' }
  })
}

/** Agrupa as peças pelo elemento. */
function agrupar(pecas) {
  const m = new Map()
  for (const p of pecas) m.set(p.el, [...(m.get(p.el) || []), p])
  return m
}

/** Área aparente da peça (as duas maiores medidas da caixa), em m². */
const area = (p) => {
  const [a, b] = [p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0].sort((x, y) => y - x)
  return (a * b) / 1e6
}

/** Quanto da área vai em cada textura (peças escondidas, como caixas de gaveta, não contam). */
export function proporcao(distribuicao) {
  const vistas = distribuicao.filter((d) => d.papel !== 'oculto')
  const total = vistas.reduce((s, d) => s + area(d.peca), 0)
  const contraste = vistas.filter((d) => d.lado === 'contraste').reduce((s, d) => s + area(d.peca), 0)
  const pc = total ? Math.round((contraste / total) * 100) : 0
  return { principal: 100 - pc, contraste: pc, pecasContraste: vistas.filter((d) => d.lado === 'contraste').length }
}
