// Catálogo da biblioteca: cada item tem categoria, onde se apoia (piso, bancada, parede, teto), palavras de busca
// e variantes (modelo, número de bocas, cúpula...). O acabamento (inox, inox preto, branco) é escolhido à parte.
// Os campos das variantes são os do contrato do item da casa (Aparelho no back); o cooktop entra no tampo.
import { MEDIDAS_PADRAO } from '../aparelhos.js'

export const CATEGORIAS = [
  { id: 'eletro', nome: 'Cozinha' },
  { id: 'cubas', nome: 'Cubas e banho' },
  { id: 'lav', nome: 'Lavanderia' },
  { id: 'luz', nome: 'Iluminação' },
  { id: 'soltos', nome: 'Móveis soltos' },
  { id: 'office', nome: 'Escritório e eletrônicos' },
  { id: 'decor', nome: 'Decoração e revestimentos' },
]

/** Todos os itens de hoje, remodelados; medidas que faltam vêm de MEDIDAS_PADRAO. */
export const ITENS = [
  { id: 'geladeira', nome: 'Geladeira', cat: 'eletro', apoio: 'piso', busca: 'refrigerador freezer duplex inverse side', acabamentos: true, variantes: [
    { id: 'duplex', nome: 'Duplex', el: { ap: 'geladeira', L: 700, A: 1800, P: 700, modelo: 'duplex' } },
    { id: 'inverse', nome: 'Inverse', el: { ap: 'geladeira', L: 700, A: 1860, P: 720, modelo: 'inverse' } },
    { id: 'sidebyside', nome: 'Side by side', el: { ap: 'geladeira', L: 910, A: 1780, P: 720, modelo: 'sidebyside' } },
  ] },
  // o cooktop não é um item solto: entra como recorte no tampo (o mesmo do painel do tampo)
  { id: 'cooktop', nome: 'Cooktop', cat: 'eletro', apoio: 'tampo', busca: 'fogão mesa gás indução bocas', variantes: [
    { id: 'gas4', nome: '4 bocas a gás', el: { ap: 'cooktop', L: 580, A: 8, P: 510, bocas: 4 }, tampo: { cooktop: 4, inducao: false } },
    { id: 'gas5', nome: '5 bocas a gás', el: { ap: 'cooktop', L: 750, A: 8, P: 520, bocas: 5 }, tampo: { cooktop: 5, inducao: false } },
    { id: 'inducao', nome: 'Indução', el: { ap: 'cooktop', L: 580, A: 8, P: 510, bocas: 4, inducao: true }, tampo: { cooktop: 4, inducao: true } },
  ] },
  { id: 'fogao', nome: 'Fogão de piso', cat: 'eletro', apoio: 'piso', busca: 'fogão forno bocas', acabamentos: true, variantes: [
    { id: 'f4', nome: '4 bocas', el: { ap: 'fogao', L: 760, A: 900, P: 600, bocas: 4 } },
    { id: 'f5', nome: '5 bocas', el: { ap: 'fogao', L: 900, A: 900, P: 620, bocas: 5 } },
  ] },
  { id: 'forno', nome: 'Forno de embutir', cat: 'eletro', apoio: 'parede', busca: 'forno elétrico torre quente', acabamentos: true, variantes: [{ id: 'f60', nome: '60 cm', el: { ap: 'forno', L: 595, A: 595, P: 560 } }, { id: 'f45', nome: 'Compacto 45 cm', el: { ap: 'forno', L: 595, A: 455, P: 560 } }] },
  { id: 'micro', nome: 'Micro-ondas', cat: 'eletro', apoio: 'parede', busca: 'microondas embutir', acabamentos: true, variantes: [{ id: 'm', nome: 'De embutir', el: { ap: 'micro', L: 480, A: 290, P: 360 } }] },
  { id: 'coifa', nome: 'Coifa', cat: 'eletro', apoio: 'parede', busca: 'depurador exaustor', acabamentos: true, variantes: [
    { id: 'c60', nome: 'Depurador 60 cm', el: { ap: 'coifa', L: 600, A: 100, P: 480 } },
    { id: 'c90', nome: 'Chaminé até o teto', el: { ap: 'coifa', L: 900, A: 900, P: 480, chamine: true } },
  ] },
  { id: 'lavalouca', nome: 'Lava-louças', cat: 'eletro', apoio: 'piso', busca: 'lava louças máquina pratos', acabamentos: true, variantes: [{ id: 'l', nome: '60 cm', el: { ap: 'lavalouca', L: 596, A: 815, P: 540 } }] },
  // entra como caixa da marcenaria: frente e rodapé de MDF, com a máquina comprada pronta atrás
  { id: 'lavaloucamdf', nome: 'Lava-louças embutida em MDF', cat: 'eletro', apoio: 'piso', busca: 'lava louças máquina pratos embutir embutida armário painel', variantes: [{ id: 'l', nome: '60 cm', embutida: true, el: { ap: 'lavalouca', L: 596, A: 815, P: 540 } }] },
  { id: 'cuba', nome: 'Cuba de inox', cat: 'cubas', apoio: 'bancada', busca: 'pia cozinha inox torneira gourmet', variantes: [
    { id: 'simples', nome: 'Simples', el: { ap: 'cuba', L: 500, A: 320, P: 470 } },
    { id: 'gourmet', nome: 'Torneira gourmet', el: { ap: 'cuba', L: 500, A: 380, P: 470, gourmet: true } },
    { id: 'dupla', nome: 'Dupla', el: { ap: 'cubadupla', L: 800, A: 320, P: 500 } },
  ] },
  { id: 'pendente', nome: 'Pendente', cat: 'luz', apoio: 'teto', busca: 'lustre luminária ilha bancada', acabamentos: 'metal', variantes: [
    { id: 'cone', nome: 'Cone', el: { ap: 'pendente', L: 260, A: 900, P: 260, cupula: 'cone' } },
    { id: 'domo', nome: 'Domo industrial', el: { ap: 'pendente', L: 380, A: 900, P: 380, cupula: 'domo' } },
    { id: 'globo', nome: 'Globo de vidro', el: { ap: 'pendente', L: 250, A: 900, P: 250, cupula: 'globo' } },
    { id: 'lanterna', nome: 'Lanterna de papel', el: { ap: 'pendente', L: 380, A: 900, P: 380, cupula: 'lanterna' } },
    { id: 'simples', nome: 'Cúpula reta', el: { ap: 'pendente', L: 220, A: 900, P: 220, cupula: 'simples' } },
  ] },
  { id: 'luminaria', nome: 'Luminária de piso', cat: 'luz', apoio: 'piso', busca: 'coluna leitura', variantes: [{ id: 'l', nome: 'Cúpula de tecido', el: { ap: 'luminaria', L: 400, A: 1600, P: 400 } }] },
  { id: 'abajur', nome: 'Abajur', cat: 'luz', apoio: 'bancada', busca: 'mesa cabeceira', variantes: [{ id: 'a', nome: 'Base de cerâmica', el: { ap: 'abajur', L: 300, A: 520, P: 300 } }] },
  { id: 'banqueta', nome: 'Banqueta', cat: 'soltos', apoio: 'piso', busca: 'banco alto ilha bar', acabamentos: 'metal', variantes: [{ id: 'b65', nome: 'Com encosto', el: { ap: 'banqueta', L: 420, A: 650, P: 420 } }, { id: 'b75', nome: 'Redonda', el: { ap: 'banqueta', L: 420, A: 650, P: 420, modelo: 'redonda' } }] },
  { id: 'tv', nome: 'TV', cat: 'decor', apoio: 'parede', busca: 'televisão smart painel', variantes: [
    { id: 't55', nome: '55"', el: { ap: 'tv', L: 1230, A: 710, P: 50 } },
    { id: 't65', nome: '65"', el: { ap: 'tv', L: 1450, A: 840, P: 50 } },
    { id: 't75', nome: '75"', el: { ap: 'tv', L: 1670, A: 960, P: 55 } },
  ] },
  { id: 'vinhos', nome: 'Garrafas de vinho', cat: 'decor', apoio: 'bancada', busca: 'adega vinho garrafa', variantes: [{ id: 'v', nome: '5 × 3', el: { ap: 'vinhos', L: 564, A: 414, P: 480, cols: 5, rows: 3 } }] },
  ...[
    ['coifailha', 'Coifa de ilha', 'eletro', 'teto', 'exaustor ilha', true], ['frigobar', 'Frigobar', 'eletro', 'piso', 'geladeira pequena', true], ['adega', 'Adega climatizada', 'eletro', 'piso', 'vinho', false],
    ['cafeteira', 'Cafeteira expresso', 'eletro', 'bancada', 'café', true], ['churrasqueira', 'Churrasqueira', 'eletro', 'piso', 'gourmet varanda'], ['barra', 'Barra de utensílios', 'eletro', 'parede', 'ganchos porta-rolo'],
    ['lavadora', 'Máquina de lavar', 'lav', 'piso', 'lava roupa frontal', 'branco'], ['secadora', 'Secadora', 'lav', 'piso', 'seca roupa', 'branco'], ['tanque', 'Tanque de piso', 'lav', 'piso', 'louça coluna'], ['varal', 'Varal de teto', 'lav', 'teto', 'roupa'], ['tabua', 'Tábua de passar', 'lav', 'piso', 'ferro'],
    ['vaso', 'Vaso sanitário', 'cubas', 'piso', 'privada bacia'], ['box', 'Box com chuveiro', 'cubas', 'piso', 'ducha vidro'], ['toalheiro', 'Toalheiro', 'cubas', 'parede', 'toalha'], ['espelho', 'Espelho redondo', 'cubas', 'parede', 'lavabo'],
    ['sofa', 'Sofá', 'soltos', 'piso', 'estofado sala'], ['poltrona', 'Poltrona', 'soltos', 'piso', 'cadeira estofada'], ['mesa', 'Mesa de jantar', 'soltos', 'piso', 'jantar'], ['cadeira', 'Cadeira', 'soltos', 'piso', 'jantar'], ['mesacentro', 'Mesa de centro', 'soltos', 'piso', 'sala'], ['mesalateral', 'Mesa lateral', 'soltos', 'piso', 'apoio'], ['cama', 'Cama', 'soltos', 'piso', 'casal box quarto'], ['beliche', 'Beliche', 'soltos', 'piso', 'crianças quarto infantil solteiro'],
    ['cadeiraescritorio', 'Cadeira de escritório', 'office', 'piso', 'giratória home office'], ['monitor', 'Monitor', 'office', 'bancada', 'tela computador'], ['ar', 'Ar-condicionado', 'office', 'parede', 'split'],
    ['tapete', 'Tapete', 'decor', 'piso', 'sala'], ['cortina', 'Cortina', 'decor', 'parede', 'prega onda'], ['cesto', 'Cesto de tecido', 'decor', 'bancada', 'organizador nicho'], ['volume', 'Volume solto (bloco)', 'decor', 'piso', 'bloco'],
  ].map(([ap, nome, cat, apoio, busca, acab]) => ({ id: ap, nome, cat, apoio, busca, acabamentos: acab === true ? true : undefined, acabPadrao: typeof acab === 'string' ? acab : undefined, variantes: [{ id: 'p', nome: 'Padrão', el: { ap } }] })),
  { id: 'pedra', nome: 'Revestimento de parede', cat: 'decor', apoio: 'parede', busca: 'tijolinho cimento queimado', variantes: [{ id: 'tijolo', nome: 'Tijolinho', el: { ap: 'parede', rev: 'tijolo', juntas: true } }, { id: 'cimento', nome: 'Cimento queimado', el: { ap: 'parede', rev: 'cimento' } }] },
  { id: 'ripado', nome: 'Ripado de parede', cat: 'decor', apoio: 'parede', busca: 'ripas madeira painel', variantes: [{ id: 'r', nome: 'Ripas 40 mm', el: { ap: 'ripadoparede', L: 800, A: 2400, P: 20 } }] },
  { id: 'estofado', nome: 'Pufe', cat: 'soltos', apoio: 'piso', busca: 'estofado solto redondo', variantes: [{ id: 'red', nome: 'Redondo', el: { ap: 'estofado', L: 800, A: 420, P: 800, raio: 400 } }, { id: 'ret', nome: 'Retangular', el: { ap: 'estofado', L: 1000, A: 420, P: 500, raio: 60 } }] },
  { id: 'cubamodelo', nome: 'Cuba de louça do banho', cat: 'cubas', apoio: 'bancada', busca: 'lavatório banheiro apoio embutir orgânica tigela', variantes: ['retangular', 'quadrada', 'redonda', 'oval', 'organica', 'semiesfera'].map((m) => ({ id: m, nome: { retangular: 'Retangular', quadrada: 'Quadrada', redonda: 'Redonda', oval: 'Oval', organica: 'Orgânica', semiesfera: 'Tigela' }[m], el: { ap: 'cubamodelo', modelo: m, modo: 'apoio', L: 450, A: 320, P: 450 } })).concat([{ id: 'embutir', nome: 'De embutir', el: { ap: 'cubamodelo', modelo: 'retangular', modo: 'embutir', L: 500, A: 200, P: 450 } }]) },
  { id: 'espelhobanho', nome: 'Espelho do banheiro', cat: 'cubas', apoio: 'parede', busca: 'espelho led moldura arco orgânico', variantes: [
    { id: 'arco', nome: 'Arco com LED', el: { ap: 'espelhobanho', L: 600, A: 900, P: 25, formato: 'arco', moldura: 'preta', led: true } },
    { id: 'organico', nome: 'Orgânico madeira', el: { ap: 'espelhobanho', L: 700, A: 800, P: 25, formato: 'organico', moldura: 'madeira' } },
    { id: 'arredondado', nome: 'Arredondado', el: { ap: 'espelhobanho', L: 800, A: 700, P: 25, formato: 'arredondado', led: true } },
  ] },
  { id: 'boxbanho', nome: 'Box de vidro', cat: 'cubas', apoio: 'piso', busca: 'box chuveiro nicho', variantes: [{ id: 'esq', nome: 'Vidro à esquerda', el: { ap: 'boxbanho', L: 900, A: 1900, P: 900, ladoVidro: 'esq', porta: 'dir' } }, { id: 'nicho', nome: 'Com nicho e LED', el: { ap: 'boxbanho', L: 1200, A: 1900, P: 900, ladoVidro: 'dir', porta: 'esq', nicho: { x: 300, L: 600, y: 1200, A: 300, led: true } } }] },
  { id: 'vasobanho', nome: 'Vaso com ducha', cat: 'cubas', apoio: 'piso', busca: 'privada ducha higiênica papeleira', variantes: [{ id: 'd', nome: 'Ducha à direita', el: { ap: 'vasobanho', L: 380, A: 780, P: 650 } }, { id: 'e', nome: 'Ducha à esquerda', el: { ap: 'vasobanho', L: 380, A: 780, P: 650, acessorios: 'esq' } }] },
  { id: 'lavadoratopo', nome: 'Lavadora de abrir em cima', cat: 'lav', apoio: 'piso', busca: 'máquina de lavar topo', variantes: [{ id: 't', nome: 'Padrão', el: { ap: 'lavadoratopo', L: 600, A: 950, P: 620 } }] },
  { id: 'tanquefrente', nome: 'Tanque de frente aparente', cat: 'lav', apoio: 'bancada', busca: 'fazenda concreto pedra', variantes: [{ id: 'l', nome: 'Louça', el: { ap: 'tanquefrente', L: 600, A: 250, P: 450 } }, { id: 'c', nome: 'Concreto', el: { ap: 'tanquefrente', L: 600, A: 250, P: 450, pedra: true } }] },
  { id: 'aquecedor', nome: 'Aquecedor a gás', cat: 'lav', apoio: 'parede', busca: 'boiler passagem', variantes: [{ id: 'a', nome: 'Com duto', el: { ap: 'aquecedor', L: 350, A: 600, P: 200, duto: 400 } }] },
  { id: 'ledbarra', nome: 'Fita de LED', cat: 'luz', apoio: 'parede', busca: 'perfil luz led', variantes: [{ id: 'l', nome: '1 m', el: { ap: 'ledbarra', L: 1000, A: 10, P: 15 } }] },
  { id: 'luminariamesa', nome: 'Luminária de mesa', cat: 'luz', apoio: 'bancada', busca: 'articulada escrivaninha', variantes: [{ id: 'l', nome: 'Articulada', el: { ap: 'luminariamesa', L: 180, A: 450, P: 400 } }] },
  { id: 'monitorhome', nome: 'Monitor 27" ligado', cat: 'office', apoio: 'bancada', busca: 'tela home office', variantes: [{ id: 'm', nome: 'Padrão', el: { ap: 'monitorhome', L: 620, A: 520, P: 200 } }] },
  { id: 'teclado', nome: 'Teclado e mouse', cat: 'office', apoio: 'bancada', busca: 'computador', variantes: [{ id: 't', nome: 'Padrão', el: { ap: 'teclado', L: 460, A: 24, P: 130 } }] },
  { id: 'impressora', nome: 'Impressora', cat: 'office', apoio: 'bancada', busca: 'multifuncional scanner', variantes: [{ id: 'b', nome: 'Branca', el: { ap: 'impressora', L: 420, A: 250, P: 380 } }, { id: 'p', nome: 'Preta', el: { ap: 'impressora', L: 420, A: 250, P: 380, escuro: true } }] },
  { id: 'apoiomesa', nome: 'Caneca e caderno', cat: 'office', apoio: 'bancada', busca: 'decoração mesa', variantes: [{ id: 'a', nome: 'Padrão', el: { ap: 'apoiomesa', L: 320, A: 100, P: 300 } }] },
]

for (const it of ITENS) for (const v of it.variantes) for (const k of ['L', 'A', 'P']) if (v.el[k] == null) v.el[k] = MEDIDAS_PADRAO[v.el.ap]?.[k] ?? 600

/** Altura típica (da base, em mm) dos itens de parede. */
export const Y_PAREDE = { forno: 1150, micro: 1450, coifa: 1650, tv: 1000, ar: 2250, cortina: 50, parede: 1000, ripadoparede: 0, espelhobanho: 1100, espelho: 1250, toalheiro: 1000, aquecedor: 1500, ledbarra: 2300, barra: 1300 }

/** Acabamentos de metal (pendente, banqueta), à parte dos de eletrodoméstico. */
export const METAIS = { 'preto-fosco': 'Preto fosco', latao: 'Latão', cobre: 'Cobre' }

const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Itens da categoria (ou todos) que batem com a busca, sem diferenciar acento e maiúscula. */
export function buscarItens(texto = '', cat = 'todos') {
  const q = sem(texto.trim())
  return ITENS.filter((it) => (cat === 'todos' || it.cat === cat) && (!q || sem(`${it.nome} ${it.busca} ${it.variantes.map((v) => v.nome).join(' ')}`).includes(q)))
}

/** Acabamento que o item recebe ao entrar (ou nenhum, se o item não tem escolha). */
export function acabamentoPadrao(it) {
  return it.acabPadrao || (it.acabamentos === 'metal' ? 'preto-fosco' : it.acabamentos ? 'inox' : undefined)
}

/** Variante pelo id (ou a primeira). */
export const varianteDe = (it, varId) => it.variantes.find((v) => v.id === varId) || it.variantes[0]

/** Campos do elemento da variante, com o acabamento escolhido (ou o padrão do item). */
export function elDaVariante(it, varId, acab = acabamentoPadrao(it)) {
  const el = { ...varianteDe(it, varId).el }
  if (acab) el.acab = acab
  return el
}

/** Item e variante do catálogo que correspondem ao elemento (a variante com mais campos iguais). */
export function itemDoElemento(el) {
  if (el?.tipo !== 'aparelho') return null
  let melhor = null
  for (const it of ITENS) for (const v of it.variantes) {
    if (v.el.ap !== el.ap) continue
    const iguais = Object.entries(v.el).filter(([k, x]) => !['L', 'A', 'P'].includes(k) && JSON.stringify(el[k]) === JSON.stringify(x)).length
    const extras = Object.keys(v.el).filter((k) => !['L', 'A', 'P', 'ap'].includes(k) && JSON.stringify(el[k]) !== JSON.stringify(v.el[k])).length
    const nota = iguais - extras * 2
    if (!melhor || nota > melhor.nota) melhor = { it, v, nota }
  }
  return melhor && { item: melhor.it, variante: melhor.v }
}

/**
 * Posição (x, y, z) do item no ambiente pelo apoio: piso no chão, parede encostada na parede do fundo na altura típica,
 * teto pendurado do pé-direito, bancada em cima do tampo. ponto é onde soltou (centro), quando arrastado.
 */
export function posicaoNoApoio(it, el, { ponto = null, tampo = null, peDireito = 2700, xLivre = 0 } = {}) {
  const centro = (v, tam) => Math.max(0, Math.round(v - tam / 2))
  const x = ponto ? centro(ponto[0], el.L) : xLivre
  if (it.apoio === 'bancada' && tampo) {
    const cx = ponto ? Math.min(tampo.x + tampo.L - el.L / 2, Math.max(tampo.x + el.L / 2, ponto[0])) : tampo.x + tampo.L / 2
    return { x: Math.round(cx - el.L / 2), y: tampo.y + tampo.e, z: Math.round(tampo.z + Math.max(0, (tampo.P - el.P) / 2)) }
  }
  if (it.apoio === 'parede') return { x, y: Y_PAREDE[el.ap] ?? 1200, z: 0 }
  if (it.apoio === 'teto') return { x, y: Math.max(0, peDireito - el.A), z: ponto ? centro(ponto[2], el.P) : 600 }
  return { x, y: it.apoio === 'bancada' ? 900 : 0, z: ponto ? centro(ponto[2], el.P) : 0 }
}
