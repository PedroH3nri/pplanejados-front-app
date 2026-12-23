// Gerador sem IA: os motores das rodadas aprovadas, um por cômodo. Recebe o mesmo pedido do
// gerador antigo e devolve o mesmo formato ({ projeto, motivos, avisos, opcoes }), para a tela não mudar.
import { area, normalizar, retangular } from '../planta.js'
import { cantosRetangulares } from './comum/comodo.js'
import { familiaDoEstilo } from './comum/estilos.js'
import { hidraulicaDaPlanta } from './comum/hidraulica.js'
import { acertarDobradicas } from '../dobradicas.js'
import { desmontarMetalon } from '../desmontarMetalon.js'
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
import { extrasDoPedido, pedidoEfetivo, pediuTijolinho, soAsExclusoes } from './pedidoLivre.js'
import * as extrasQuarto from './quarto/extras.js'
import { SOLICITACAO as SOL_QUARTO } from './quarto/solicitacao.js'

/** Motor de cada tipo de cômodo e a solicitação padrão (a das rodadas); banheiro e lavanderia pedem a hidráulica. */
const MOTORES = {
  banheiro: { motor: banheiro, solicitacao: SOL_BANHEIRO, hidraulica: ['vaso', 'cuba'] },
  lavabo: { motor: banheiro, solicitacao: SOL_BANHEIRO, hidraulica: ['vaso', 'cuba'] },
  lavanderia: { motor: lavanderia, solicitacao: SOL_LAVANDERIA, hidraulica: ['maquina', 'tanque'] },
  quarto_casal: { motor: quarto, solicitacao: SOL_QUARTO, extras: extrasQuarto },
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

const PECA_DA_PLANTA = { vaso: 'o vaso', cuba: 'a cuba', maquina: 'a máquina', tanque: 'o tanque' }
const NOME_DO_COMODO = { banheiro: 'o banheiro', lavabo: 'o lavabo', lavanderia: 'a lavanderia' }

/** O que falta marcar na planta para o motor gerar este cômodo (ex.: vaso e cuba do lavabo); null quando nada falta. */
export function faltaNaPlanta(tipo, planta) {
  const m = MOTORES[tipo]
  if (!m?.hidraulica || !plantaDoMotorValida(planta)) return null
  const h = hidraulicaDaPlanta(normalizar(planta)), falta = m.hidraulica.filter((k) => !h?.[k]).map((k) => PECA_DA_PLANTA[k])
  if (!falta.length) return null
  return `Marque ${falta.join(' e ')} nos pontos da parede (modo Planta, clique na parede) para gerar ${NOME_DO_COMODO[tipo]}: o motor monta em volta de onde a obra já tem a água.`
}

/** Motivo de nada caber, quando o motor diz (ex.: a bancada da cuba não cabe com a frente de 600). */
const motivoDeNadaCaber = (r) => Object.values(r.recusas || {}).find((v) => typeof v === 'string')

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

const NOME_EXTRA = { banco: 'banco nos pés da cama', poltrona: 'poltrona de leitura', penteadeira: 'penteadeira', comoda: 'cômoda', estante: 'estante de livros', espelho: 'espelho de corpo' }

// guarda-roupa menor, um passo de cada vez, para abrir lugar a um extra obrigatório que não coube
const GUARDA_PARA_EXTRAS = [2400, 1800]
// quantas combinações do motor o pedido livre experimenta para achar lugar aos extras
const OPCOES_PARA_EXTRAS = 30
const obrigatoriosFora = (t) => t.faltou.filter((f) => f.peso === 'obrigatoria').length

/**
 * Combinação do motor com os itens extras do pedido livre (poltrona, penteadeira...) e o que não
 * coube. Se um obrigatório não coube, tenta de novo com o guarda-roupa menor e fica com o que
 * acomodar mais obrigatórios.
 */
function escolherComExtras(m, r, pedido, rodar) {
  const pedidos = m.extras ? extrasDoPedido(pedido) : []
  if (!pedidos.length) return { c: r.melhores[0], faltou: [], r }
  let melhor = { ...m.extras.comExtras(r.melhores, r.L, pedidos), r }
  for (const gm of GUARDA_PARA_EXTRAS) {
    if (!obrigatoriosFora(melhor)) break
    const o = rodar(gm)
    if (!o.r.melhores.length || o.r.melhores[0].guarda.L > gm) continue
    const t = { ...m.extras.comExtras(o.r.melhores, o.r.L, pedidos), r: o.r, plm: o.plm, guardaMenor: gm }
    if (obrigatoriosFora(t) < obrigatoriosFora(melhor)) melhor = t
  }
  return melhor
}

// vão mínimo entre a bancada e o que fica suspenso sobre ela, pela regra do cômodo: o 600 do ambiente é o da cozinha;
// no banheiro a espelheira fica a 250 da bancada (torneira) e na lavanderia o aéreo a 1.450, 530 acima do tampo
const VAO_DO_COMODO = { banheiro: 200, lavabo: 200, lavanderia: 500 }

/** Por que voltou ao padrão: no quarto de dois, diz que as duas camas não couberam (Pedro, 21/12: parecia que o pedido era ignorado). */
function motivoDoPadrao(tipo, pedido) {
  if (['quarto_infantil', 'quarto_solteiro'].includes(tipo) && Number(pedido?.pessoas) > 1) return 'As duas camas não couberam nesta planta, nem com guarda-roupa e mesa menores ou sem a mesa; gerei com uma cama.'
  return 'O pedido do cliente não coube nesta planta; gerei com o padrão do cômodo.'
}

/** Onde o tijolinho do pedido vai em cada cômodo que o monta (os outros cômodos não têm o item). */
const TIJOLINHO_EM = { quarto_casal: 'na parede da TV', cozinha: 'entre a bancada e os aéreos' }

/** Onde cada extra do pedido ficou. */
const motivosDosExtras = (c) => (c.extras || []).filter((x) => NOME_EXTRA[x.id]).map((x) => `${NOME_EXTRA[x.id][0].toUpperCase()}${NOME_EXTRA[x.id].slice(1)} na parede ${x.parede}, como o cliente pediu.`)

/** Aviso de cada extra pedido que não coube (o obrigatório primeiro). */
const avisosDosExtras = (faltou) => faltou.map((f) => `Não coube ${f.peso === 'obrigatoria' ? 'o que o cliente pediu' : 'o que ficou como "se couber"'}: ${NOME_EXTRA[f.id]}.`)

/**
 * Gera o cômodo com o motor sem IA. Mesmo formato de gerarAmbiente; devolve null quando o
 * motor não atende (tipo sem motor ou planta que não fecha), para cair no gerador antigo.
 */
export function gerarComMotor({ planta, amb, tipo, estilo, pedido: pedidoDaTela }) {
  const pedido = pedidoEfetivo(tipo, pedidoDaTela)
  const pl = planta || retangular(amb.L, amb.P, amb.A)
  if (!atendeComMotor(tipo, pl)) return null
  const { motor, solicitacao } = MOTORES[tipo], familia = familiaDoEstilo(estilo)
  const rodar = (ped, guardaMax = 0) => {
    const plm = plantaDoPedido(tipo, plantaDoMotor(pl), ped), sol = structuredClone(solicitacaoDoPedido(tipo, solicitacao, ped))
    const g = guardaMax && sol.funcoes?.find((f) => f.id === 'guardar_roupa')
    if (g) Object.assign(g, { largura_max: guardaMax, largura_min: Math.min(g.largura_min, guardaMax) })
    if (MOTORES[tipo].extras && extrasDoPedido(ped).length) sol.opcoesParaExtras = OPCOES_PARA_EXTRAS
    return { plm, r: motor.gerar(plm, { ...sol, estilo: familia }, familia) }
  }
  let { plm, r } = rodar(pedido), voltou = false
  // o pedido não coube nem cedendo: gera com o padrão das rodadas, sem pôr de volta o que o cliente tirou, e avisa
  const padrao = soAsExclusoes(pedido)
  if (!r.melhores.length && Object.keys(respostasValidas(tipo, pedido)).length) ({ plm, r } = rodar(padrao), (voltou = true))
  if (!r.melhores.length) return { projeto: null, motivos: [], avisos: [`Nada coube neste cômodo, nem cedendo${motivoDeNadaCaber(r) ? `: ${motivoDeNadaCaber(r)}` : ''}.`], opcoes: 0 }
  const esc = escolherComExtras(MOTORES[tipo], r, pedido, (gm) => rodar(voltou ? padrao : pedido, gm)), { c, faltou } = esc
  if (esc.plm) ({ r, plm } = esc)
  // (Pedro, 21/12) tijolinho só quando o cliente pede: vale mesmo se o resto do pedido não coube
  const tijolinho = pediuTijolinho(pedido) && TIJOLINHO_EM[tipo]
  if (tijolinho) c.tijolinho = true
  const m0 = motor.montar(c, r.L, familia), m = MOTORES[tipo].extras ? MOTORES[tipo].extras.juntarExtras(m0, c, familia) : m0
  const projeto = acertarDobradicas(desmontarMetalon(projetoDoMotor({ ...m, cores: coresDoCadastro(m.cores, estilo) }, plm)))
  const motivos = [...(voltou ? [motivoDoPadrao(tipo, pedido)] : []), ...motivosDo(r, familia, estilo), ...(esc.guardaMenor ? [`Guarda-roupa de até ${(esc.guardaMenor / 1000).toFixed(1).replace('.', ',')} m para caber o que o cliente pediu.`] : []), ...motivosDosExtras(c), ...(c.guardaNaoCoube ? [`${c.guardaNaoCoube[0].toUpperCase()}${c.guardaNaoCoube.slice(1)}.`] : []), ...(c.camaNaoCoube ? [`${c.camaNaoCoube[0].toUpperCase()}${c.camaNaoCoube.slice(1)}.`] : []), ...(c.estanteNaoCoube ? [`${c.estanteNaoCoube[0].toUpperCase()}${c.estanteNaoCoube.slice(1)}.`] : []), ...(c.vinhosNaoCoube ? [`${c.vinhosNaoCoube[0].toUpperCase()}${c.vinhosNaoCoube.slice(1)}.`] : []), ...(c.altosNaoCouberam ? [`${c.altosNaoCouberam[0].toUpperCase()}${c.altosNaoCouberam.slice(1)}.`] : []), ...(c.mesaNaoCoube ? [`${c.mesaNaoCoube[0].toUpperCase()}${c.mesaNaoCoube.slice(1)}.`] : []), ...(c.formatoNaoCoube ? [`${c.formatoNaoCoube[0].toUpperCase()}${c.formatoNaoCoube.slice(1)}.`] : []), ...(c.bancadaNaoCoube ? [`${c.bancadaNaoCoube[0].toUpperCase()}${c.bancadaNaoCoube.slice(1)}.`] : []), ...(tijolinho && !c.tv?.ausente ? [`Tijolinho ${TIJOLINHO_EM[tipo]}, como o cliente pediu.`] : [])]
  const semTijolinho = tijolinho && c.tv?.ausente ? ['O tijolinho vai na parede da TV; sem TV no quarto, ficou de fora.'] : []
  return { projeto, motivos, avisos: [...avisosDosExtras(faltou), ...semTijolinho, ...avisosDo(motor, c, r, m0, familia)].slice(0, 8), opcoes: 1, motor: { familia }, ...(VAO_DO_COMODO[tipo] ? { vaoMin: VAO_DO_COMODO[tipo] } : {}) }
}
