// Gerador sem IA: os motores das rodadas aprovadas, um por cômodo. Recebe o mesmo pedido do
// gerador antigo e devolve o mesmo formato ({ projeto, motivos, avisos, opcoes }), para a tela não mudar.
import { area, normalizar, retangular } from '../planta.js'
import { cantosRetangulares } from './comum/comodo.js'
import { familiaDoEstilo } from './comum/estilos.js'
import { hidraulicaDaPlanta } from './comum/hidraulica.js'
import { projetoDoMotor } from './comum/projeto.js'
import * as banheiro from './banheiro/motor.js'
import { SOLICITACAO as SOL_BANHEIRO } from './banheiro/solicitacao.js'
import * as cozinha from './cozinha/motor.js'
import { SOLICITACAO as SOL_COZINHA } from './cozinha/solicitacao.js'
import * as homeOffice from './home_office/motor.js'
import { SOLICITACAO as SOL_HOME } from './home_office/solicitacao.js'
import * as infantil from './infantil/motor.js'
import * as lavanderia from './lavanderia/motor.js'
import { SOLICITACAO as SOL_LAVANDERIA } from './lavanderia/solicitacao.js'
import { SOLICITACAO as SOL_INFANTIL } from './infantil/solicitacao.js'
import * as quarto from './quarto/motor.js'
import * as sala from './sala/motor.js'
import { SOLICITACAO as SOL_SALA, SOLICITACAO_ESTAR as SOL_ESTAR } from './sala/solicitacao.js'
import { plantaDoPedido, respostasValidas, solicitacaoDoPedido } from './pedido.js'
import { SOLICITACAO as SOL_QUARTO } from './quarto/solicitacao.js'

/** Motor de cada tipo de cômodo e a solicitação padrão (a das rodadas); banheiro e lavanderia pedem a hidráulica. */
const MOTORES = {
  banheiro: { motor: banheiro, solicitacao: SOL_BANHEIRO, hidraulica: ['vaso', 'cuba'] },
  lavabo: { motor: banheiro, solicitacao: SOL_BANHEIRO, hidraulica: ['vaso', 'cuba'] },
  lavanderia: { motor: lavanderia, solicitacao: SOL_LAVANDERIA, hidraulica: ['maquina', 'tanque'] },
  quarto_casal: { motor: quarto, solicitacao: SOL_QUARTO },
  cozinha: { motor: cozinha, solicitacao: SOL_COZINHA },
  sala: { motor: sala, solicitacao: SOL_SALA },
  sala_estar: { motor: sala, solicitacao: SOL_ESTAR },
  home_office: { motor: homeOffice, solicitacao: SOL_HOME },
  quarto_infantil: { motor: infantil, solicitacao: SOL_INFANTIL },
  quarto_solteiro: { motor: infantil, solicitacao: SOL_INFANTIL },
}

/** A planta é um retângulo com os cantos em esquadro? */
export const plantaRetangular = (planta) => cantosRetangulares(planta.cantos || [])

/**
 * Os motores leem qualquer polígono fechado (paredes em diagonal, canto recortado, L): o piso é o polígono
 * e peça nenhuma sai dele. Só fica de fora o desenho que não fecha um cômodo.
 */
export function plantaDoMotorValida(planta) {
  const cs = planta.cantos || []
  return cs.length >= 3 && area(cs) > 1e6
}

/** O motor sem IA atende este tipo de cômodo nesta planta (polígono fechado e, onde pede, as peças da hidráulica marcadas)? */
export function atendeComMotor(tipo, planta) {
  const m = MOTORES[tipo]
  if (!m || !plantaDoMotorValida(planta)) return false
  const h = m.hidraulica && hidraulicaDaPlanta(normalizar(planta))
  return !m.hidraulica || m.hidraulica.every((k) => h?.[k])
}

/** Planta no formato dos motores: pontos pela altura do centro (a planta do app guarda em y) e a hidráulica. */
function plantaDoMotor(planta) {
  const pl = normalizar(planta), hidraulica = hidraulicaDaPlanta(pl)
  return { ...pl, pontos: pl.pontos.map((q) => ({ ...q, altura: q.y })), ...(hidraulica ? { hidraulica } : {}) }
}

/** Cores do motor; um estilo do cadastro que não é família do motor manda nas cores principais. */
function coresDoCadastro(cores, estilo) {
  if (!estilo || familiaDoEstilo(estilo) === estilo.id) return cores
  const proprias = Object.fromEntries(['frente', 'interno', 'tampo', 'puxador'].filter((k) => estilo[k]).map((k) => [k, estilo[k]]))
  return { ...cores, ...proprias, id: estilo.id }
}

/** Frases de motivo: o que o motor cedeu e o estilo aplicado. */
function motivosDo(resultado, familia, estilo) {
  const cessoes = resultado.cessoes || []
  return [
    ...(cessoes.length ? [`Para caber, o motor cedeu: ${cessoes.join('; ')}.`] : []),
    `Arranjo das rodadas aprovadas do ${familia === 'claro' ? 'estilo claro' : `estilo ${familia}`}${estilo?.nome ? ` (${estilo.nome})` : ''}.`,
  ]
}

/** O que o verificador do motor ainda acusa (zero nas rodadas aprovadas) e os limites da planta. */
function avisosDo(motor, c, r, m, familia) {
  if (!motor.falhas) return []
  const v = motor.falhas(c, r.L, m, familia, (r.cessoesTentadas || []).length > 0)
  return [...v.falhas.map((t) => `Conferir: ${t}.`), ...v.limites.map((t) => `Limite da planta: ${t}.`)].slice(0, 8)
}

/**
 * Gera o cômodo com o motor sem IA. Mesmo formato de gerarAmbiente; devolve null quando o
 * motor não atende (tipo sem motor ou planta que não fecha), para cair no gerador antigo.
 */
export function gerarComMotor({ planta, amb, tipo, estilo, pedido }) {
  const pl = planta || retangular(amb.L, amb.P, amb.A)
  if (!atendeComMotor(tipo, pl)) return null
  const { motor, solicitacao } = MOTORES[tipo], familia = familiaDoEstilo(estilo)
  const rodar = (ped) => {
    const plm = plantaDoPedido(tipo, plantaDoMotor(pl), ped)
    return { plm, r: motor.gerar(plm, { ...solicitacaoDoPedido(tipo, solicitacao, ped), estilo: familia }, familia) }
  }
  let { plm, r } = rodar(pedido), voltou = false
  // o pedido não coube nem cedendo: gera com o padrão das rodadas e avisa
  if (!r.melhores.length && Object.keys(respostasValidas(tipo, pedido)).length) ({ plm, r } = rodar(null), (voltou = true))
  if (!r.melhores.length) return { projeto: null, motivos: [], avisos: ['Nada coube neste cômodo, nem cedendo.'], opcoes: 0 }
  const c = r.melhores[0], m = motor.montar(c, r.L, familia)
  const projeto = projetoDoMotor({ ...m, cores: coresDoCadastro(m.cores, estilo) }, plm)
  const motivos = [...(voltou ? ['O pedido do cliente não coube nesta planta; gerei com o padrão do cômodo.'] : []), ...motivosDo(r, familia, estilo)]
  return { projeto, motivos, avisos: avisosDo(motor, c, r, m, familia), opcoes: 1, motor: { familia } }
}
