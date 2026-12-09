// Unidades, materiais de chapa e textos de quantidade e fiscal do inventário.

export const UNIDADES = [
  { valor: 'ch', rotulo: 'Chapa', curto: 'ch' },
  { valor: 'm', rotulo: 'Metro', curto: 'm' },
  { valor: 'm2', rotulo: 'Metro quadrado', curto: 'm²' },
  { valor: 'un', rotulo: 'Unidade', curto: 'un' },
  { valor: 'par', rotulo: 'Par', curto: 'par' },
]
const CURTO = Object.fromEntries(UNIDADES.map((u) => [u.valor, u.curto]))
export const rotuloUnidade = (valor) => UNIDADES.find((u) => u.valor === valor)?.rotulo ?? valor

export const MATERIAIS_CHAPA = [
  { valor: 'mdf', rotulo: 'MDF' },
  { valor: 'mdp', rotulo: 'MDP' },
  { valor: 'compensado', rotulo: 'Compensado' },
  { valor: 'hdf', rotulo: 'HDF' },
  { valor: 'flexivel', rotulo: 'MDF flexível' },
]

export const ORIGENS = [
  { valor: '0', rotulo: '0 · Nacional' },
  { valor: '1', rotulo: '1 · Estrangeira, importação direta' },
  { valor: '2', rotulo: '2 · Estrangeira, adquirida no mercado interno' },
  { valor: '3', rotulo: '3 · Nacional, conteúdo importado acima de 40%' },
  { valor: '5', rotulo: '5 · Nacional, conteúdo importado até 40%' },
  { valor: '8', rotulo: '8 · Nacional, conteúdo importado acima de 70%' },
]
export const CFOPS = [
  { valor: '5101', rotulo: '5101 · Venda de produção própria' },
  { valor: '5102', rotulo: '5102 · Revenda de mercadoria' },
  { valor: '5405', rotulo: '5405 · Revenda com ST' },
]
export const CSOSN = ['101', '102', '103', '201', '202', '500', '900']
export const CST_ICMS = ['00', '10', '20', '40', '41', '60', '90']
export const CST_IPI = [
  { valor: '50', rotulo: '50 · Saída tributada' },
  { valor: '53', rotulo: '53 · Saída não tributada' },
  { valor: '99', rotulo: '99 · Outras saídas' },
]
export const UNIDADES_TRIBUTAVEIS = ['UN', 'M', 'M2', 'CX', 'PAR', 'PC'].map((v) => ({ valor: v, rotulo: v }))

// Opções de ICMS pelo regime: CSOSN no Simples, CST nos outros.
export const opcoesIcms = (porCsosn) =>
  (porCsosn ? CSOSN : CST_ICMS).map((v) => ({ valor: v, rotulo: `${porCsosn ? 'CSOSN' : 'CST'} ${v}` }))

const NUM = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
// "7 ch", "420 m", "1,5 m²".
export const quantidade = (valor, unidade) => `${NUM.format(Number(valor || 0))} ${CURTO[unidade] ?? unidade}`

// 4411.14.00 a partir dos 8 dígitos.
export const ncmFormatado = (ncm) => (ncm ? `${ncm.slice(0, 4)}.${ncm.slice(4, 6)}.${ncm.slice(6)}` : '–')

// "2750 × 1850 mm" para chapa, senão o "compra por".
export const compraPor = (p) =>
  p.unidade === 'ch' && p.chapa_largura ? `${p.chapa_largura} × ${p.chapa_altura} mm` : p.compra_por || rotuloUnidade(p.unidade)

const CAMPOS_FISCAIS = [
  ['ncm', 'NCM', ncmFormatado],
  ['cest', 'CEST', (v) => v || '–'],
  ['origem', 'Origem da mercadoria', (v) => ORIGENS.find((o) => o.valor === v)?.rotulo ?? v],
  ['unidade_tributavel', 'Unidade tributável', (v) => v],
  ['cfop', 'CFOP de saída', (v) => v],
  ['icms_cst', 'ICMS', (v, p) => (v ? `${v.length === 3 ? 'CSOSN' : 'CST'} ${v}` : '–') + (v && v.length === 2 ? ` · ${pct(p.icms_aliquota)}` : '')],
  ['ipi_cst', 'IPI', (v, p) => `${v} · ${v === '50' ? pct(p.ipi_aliquota) : 'não tributado'}`],
]
const pct = (v) => `${NUM.format(Number(v || 0))}%`

// Linhas da aba Fiscal: valor e se vem da categoria ou é próprio do produto.
export function linhasFiscais(produto) {
  const proprios = new Set(produto.campos_proprios ?? [])
  const linhas = CAMPOS_FISCAIS.map(([campo, rotulo, formatar]) => ({
    campo,
    rotulo,
    valor: formatar(produto[campo], produto),
    proprio: proprios.has(campo) || (campo === 'icms_cst' && proprios.has('icms_aliquota')) || (campo === 'ipi_cst' && proprios.has('ipi_aliquota')),
  }))
  if (produto.pis_aliquota !== null && produto.pis_aliquota !== undefined) {
    linhas.push({ campo: 'pis', rotulo: 'PIS e COFINS', valor: `${pct(produto.pis_aliquota)} e ${pct(produto.cofins_aliquota)}`, regime: true })
  } else {
    linhas.push({ campo: 'pis', rotulo: 'PIS e COFINS', valor: 'no DAS (Simples)', regime: true })
  }
  return linhas
}
