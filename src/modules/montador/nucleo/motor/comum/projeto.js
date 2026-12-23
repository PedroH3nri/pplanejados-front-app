// Do resultado de um motor ao projeto do montador: cada móvel vai para a parede dele, é pintado no
// estilo e perde os campos que só o motor usa (o back recusa campo desconhecido).
import { TEXTURAS_PADRAO } from '../../catalogo.js'
import { ESTILOS_PADRAO, pintar } from '../../gerador/index.js'
import { levarAoMundo, paredesDoComodo } from '../../gerador/espaco.js'
import { emModulosPeloTamanho } from '../../modulos.js'
import { normalizar } from '../../planta.js'

const PAPEL = { frente: 'frente', contraste: 'preto' }
const TINTAS = new Set(['madeira', 'destaque', 'tecido', 'destaque-frente'])

// campos que o motor herda dos moldes de caixa e que o elemento daquele tipo não tem
const SO_DO_MOTOR = {
  gaveteiro: ['n', 'matPortas'],
  nicho: ['frente', 'matPortas', 'molLarg', 'molProf', 'molPerfil', 'molMiolo', 'molModelo', 'puxModelo'],
}

/** Elemento no formato do contrato: sem campos de outro tipo e sem configuração de porta a mais. */
export function paraOContrato(el) {
  const limpo = { ...el }
  for (const k of SO_DO_MOTOR[el.tipo] || []) delete limpo[k]
  if (el.tipo === 'caixa' && el.cfgPortas?.length > (el.n || 0)) limpo.cfgPortas = el.cfgPortas.slice(0, el.n || 0)
  return limpo
}

/** Paleta do estilo para pintar: as cores que o motor devolveu sobre o estilo padrão. */
export const paletaDoMotor = (cores) => ({ ...ESTILOS_PADRAO[0], ...cores })

/** Cor da palhinha do estilo como aparece de longe: a trama clara sobre o fundo. */
function corDoMiolo(id) {
  const t = TEXTURAS_PADRAO.find((x) => x.id === id)
  if (!t?.veio) return t?.base
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [a, b] = [rgb(t.base), rgb(t.veio)]
  return '#' + a.map((v, i) => Math.round(v * 0.28 + b[i] * 0.72).toString(16).padStart(2, '0')).join('')
}

/** Cores fixas do estilo por grupo de peça (tapete, tecido, puxador...) e a da palhinha. */
function coresDoEstilo(estilo) {
  const miolo = estilo.miolo && corDoMiolo(estilo.miolo)
  const cores = { ...(estilo.tecidos || {}), ...(miolo ? { 'miolo-palhinha': miolo } : {}) }
  return Object.keys(cores).length ? { cores } : {}
}

/** Pinta de novo os elementos de papel extra: contraste, madeira, destaque e destaque só nas frentes. */
function pintarTintas(els, ov, estilo) {
  for (const el of els) {
    const soFrente = el.tinta === 'destaque-frente', tex = el.tinta && estilo[soFrente ? 'destaque' : el.tinta]
    if (!tex) continue
    // pinta de novo só este elemento com marcadores para saber quais peças são frente (frente e interno podem ter o mesmo tom)
    const marca = soFrente ? pintar([el], { ...estilo, frente: '#frente', interno: '#interno' }) : null
    for (const k of Object.keys(ov)) if (k.startsWith(`${el.id}/`) && (!soFrente || marca[k]?.tex === '#frente')) ov[k] = { tex }
  }
}

const CHAPA_MAX = 100

/** Medidas da chapa grossa como bloco: largura, altura e fundo pela orientação. */
function blocoDaChapa(el) {
  if (el.orient === 'vertical') return { L: el.L, A: el.A, P: el.e }
  if (el.orient === 'lateral') return { L: el.e, A: el.A, P: el.P }
  return { L: el.L, A: el.e, P: el.P }
}

/**
 * Chapa mais grossa que 100 não existe: base reta de móvel vira caixa fechada (entra no corte);
 * estofado vira estofado solto no tecido do estilo e bloco arredondado vira volume solto (os dois fora do corte e do preço).
 */
export function semChapaGrossa(el) {
  if (el.tipo !== 'painel' || (el.e || 0) <= CHAPA_MAX) return el
  const { x, y, z, rot = 0, id, papel, tinta } = el, medidas = blocoDaChapa(el), cor = { ...(papel ? { papel } : {}), ...(tinta ? { tinta } : {}) }
  if (!el.raio && tinta !== 'tecido') return { tipo: 'caixa', id, x, y, z, rot, ...medidas, e: 18, D: 0, N: 0, n: 0, R: 0, fundo: true, ...cor }
  return { tipo: 'aparelho', ap: tinta === 'tecido' ? 'estofado' : 'volume', id, x, y, z, rot, ...medidas, ...(el.raio ? { raio: el.raio } : {}), ...cor }
}

/** Textura do volume solto: a tinta do estilo ou o papel (preto, frente), senão o interno. */
function pintarVolumes(els, ov, estilo) {
  for (const el of els.filter((o) => o.ap === 'volume')) {
    const tinta = el.tinta && estilo[el.tinta === 'destaque-frente' ? 'destaque' : el.tinta]
    ov[`${el.id}/ap1`] = { tex: tinta || (el.papel === 'preto' ? 'preto-tx' : el.papel === 'frente' ? estilo.frente : estilo.interno) }
  }
}

/** Elementos locais do móvel i, prontos para a parede: na altura do chão e com o papel de cor. */
function locaisDoMovel(resultado, i, estilo) {
  const mv = resultado.arranjo.moveis[i]
  return structuredClone(resultado.moveis[i]).flatMap((el) => emModulosPeloTamanho(el)).map(({ cor, id, movel, ...el }) => ({
    ...el,
    y: (el.y || 0) + (mv.altura_do_chao_mm || 0),
    ...(PAPEL[cor] && !(cor === 'contraste' && estilo.contraste) ? { papel: PAPEL[cor] } : {}),
    ...(TINTAS.has(cor) || (cor === 'contraste' && estilo.contraste) ? { tinta: cor } : {}),
  })).map(semChapaGrossa)
}

// móveis do motor que não encostam numa parede: a conferência mede a ilha pelo corredor e não cobra parede dos soltos
const SOLTOS = { Ilha: 'ilha', 'Mesa de refeição': 'chao', Conversa: 'chao', Pufe: 'chao', 'Conversa e TV': 'chao', 'Área de brincar': 'chao', 'Varal de teto': 'teto' }

/**
 * Bloco da chapa gerada: as de um armário feito peça por peça já vêm com o bloco dele; as outras ficam
 * no bloco do móvel, para o "Montar no vão" não juntar chapas de móveis vizinhos. A API só aceita
 * bloco em minúsculas: a maiúscula do nome da peça vira hífen e minúscula, e o bloco segue único.
 */
function blocoDoMotor(el, movel) {
  if (el.tipo !== 'painel') return {}
  return { bloco: el.bloco ? `b${el.bloco.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`)}` : `b${movel}` }
}

/**
 * Projeto do montador ({ moveis, elementos, ov, cores }) a partir do resultado de um motor
 * ({ arranjo, moveis, cores }) na planta do cômodo.
 */
export function projetoDoMotor(resultado, planta) {
  const ps = paredesDoComodo(normalizar(planta)), estilo = paletaDoMotor(resultado.cores)
  const els = [], moveis = []
  resultado.arranjo.moveis.forEach((mv, i) => {
    const p = ps.find((x) => x.letra === mv.parede)
    for (const el of levarAoMundo(p, mv.inicio_mm, locaisDoMovel(resultado, i, estilo)).elementos) {
      els.push({ ...el, id: `e${els.length + 1}`, movel: `m${i + 1}`, ...blocoDoMotor(el, `m${i + 1}`) })
    }
    moveis.push({ id: `m${i + 1}`, nome: mv.nome.slice(0, 80), ...(SOLTOS[mv.nome] ? { solto: SOLTOS[mv.nome] } : {}) })
  })
  const ov = pintar(els, estilo)
  pintarTintas(els, ov, estilo)
  pintarVolumes(els, ov, estilo)
  return {
    moveis,
    elementos: els.map(({ papel, tinta, ...el }) => paraOContrato(el)),
    ov,
    ...coresDoEstilo(estilo),
  }
}
