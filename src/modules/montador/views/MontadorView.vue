<script setup>
// Montador em tela cheia: 3D, menu flutuante do elemento, adicionar, arrastar, teclado e menu do botão direito.
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { obterOrcamento, projetoDaVersao } from '@/modules/orcamentos/services/orcamentos'
import { projetoVazio, useProjetoStore } from '../stores/projeto.js'
import { conflitosDeCamada, pecasQueAparecem, polimentoDeFaces } from '../nucleo/render/camadas.js'
import { abrirMovelSalvo } from '../services/moveisSalvos.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { criarCena } from '../nucleo/cena.js'
import { temModelo } from '../nucleo/biblioteca/visual.js'
import { cameraInicial, deslocar, enquadrar, gestoDaRoda, limites, meio, mostrarCaixa, pivoPerto, precisaEnquadrar, VISTAS } from '../nucleo/camera.js'
import { criarFluidez } from '../nucleo/fluidez.js'
import { TECLAS, useFerramentasStore } from '../stores/ferramentas.js'
import BarraFerramentas from '../components/BarraFerramentas.vue'
import CamadaVista from '../components/CamadaVista.vue'
import BarraStatus from '../components/BarraStatus.vue'
import JanelaMontarMovel from '../components/JanelaMontarMovel.vue'
import { caixaDe, PASSO, PASSO_FINO, pontosGuia } from '../nucleo/edicao.js'
import PainelElemento from '../components/PainelElemento.vue'
import MenuContexto from '../components/MenuContexto.vue'
import MenuAdicionar from '../components/MenuAdicionar.vue'
import BibliotecaItens from '../components/BibliotecaItens.vue'
import SwitchDeslizante from '../components/SwitchDeslizante.vue'
import PainelRender from '../components/PainelRender.vue'
import JanelaModelo from '../components/JanelaModelo.vue'
import BotaoMontador from '../components/BotaoMontador.vue'
import PainelTexturas from '../components/PainelTexturas.vue'
import PainelAmbiente from '../components/PainelAmbiente.vue'
import JanelaPlanta from '../components/JanelaPlanta.vue'
import { usePlantaStore } from '../stores/planta.js'
import JanelaProducao from '../components/JanelaProducao.vue'
import PainelMontagem from '../components/PainelMontagem.vue'
import ImpressaoProducao from '../components/ImpressaoProducao.vue'
import JanelaSalvar from '../components/JanelaSalvar.vue'
import JanelaAR from '../components/JanelaAR.vue'
import { planoDaOrdem } from '@/modules/producao/services/producao'
import MenuMoveisSalvos from '../components/MenuMoveisSalvos.vue'
import { useTemaStore } from '@/stores/tema'
import '../montador.css'

const store = useProjetoStore()
const f = useFerramentasStore()
const janela = ref(null)
const planta = usePlantaStore()
const canvas = ref(null)
const bib = ref(null)
const soltarAqui = ref(false)
// modo render: o estúdio usa o renderer da cena com câmera própria; enquanto ele existe, a cena do montador não desenha
const estudio = shallowRef(null)
const estadoRender = ref({ fase: 'previa', amostras: 0, alvo: 0, ms: 0, mexeu: 0 })
/** Render em andamento: as ações da barra de cima ficam paradas, para nada interromper (só o botão Parar). */
const renderizando = computed(() => store.render.aberto && estadoRender.value.fase === 'renderizando')
provide('estudio', estudio)
provide('estadoRender', estadoRender)
const cam = shallowRef(cameraInicial())
/** Zoom em % para a barra (só muda quando o número muda, para a tela não se refazer a cada quadro). */
const zoomTela = computed(() => Math.round(cam.value.zoom * 100))
const semMovimento = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const fluidez = criarFluidez({
  ler: () => cam.value,
  escrever: (c) => { cam.value = c },
  tamanho: () => [canvas.value?.clientWidth || 1, canvas.value?.clientHeight || 1],
  macio: () => !semMovimento(),
})
const menu = ref(null)
const tema = useTemaStore()
const atalhos = computed(() => store.menuAberto === 'atalhos')
const maisAberto = computed(() => store.menuAberto === 'mais-faixa')
/** Clique fora do "Mais" da faixa fecha o menu. */
const fecharMaisAoClicarFora = (ev) => maisAberto.value && !ev.target.closest?.('.montador__mais') && store.alternarMenu('mais-faixa', false)
let observador = null
let cena = null
let gesto = null
let apagaAviso = null
const SETAS = { ArrowUp: ['y', 1], ArrowDown: ['y', -1], ArrowLeft: ['x', -1], ArrowRight: ['x', 1] }

/** Aberturas da planta que têm móvel batendo (arco vermelho no piso). */
const idsBatidas = () => [...new Set(store.batidas.map((b) => b.abertura))]

/** Peças que a vista precisa enquadrar (no Ambiente, as paredes também). */
function pecasVista() {
  if (!store.comParedes) return store.pecas
  const { L, P, A, planta } = store.ambiente
  if (planta) {
    const xs = planta.cantos.map((c) => c[0]), zs = planta.cantos.map((c) => c[1])
    return [...store.pecas, { x0: Math.min(...xs) - 60, x1: Math.max(...xs) + 60, y0: 0, y1: A, z0: Math.min(...zs) - 60, z1: Math.max(...zs) }]
  }
  return [...store.pecas, { x0: -60, x1: L + 60, y0: 0, y1: A, z0: -60, z1: P }]
}

/** Caixa que envolve os elementos selecionados (onde a guia de movimentação aparece). */
function caixaSelecao() {
  if (!store.selecao.length || store.montagem.aberta) return null
  const cs = store.selecionados.map(caixaDe)
  if (!cs.length) return null
  const min = (k) => Math.min(...cs.map((c) => c[k]))
  const max = (k) => Math.max(...cs.map((c) => c[k]))
  return { x0: min('x0'), x1: max('x1'), y0: min('y0'), y1: max('y1'), z0: min('z0'), z1: max('z1') }
}

/** Posição e texto da etiqueta da guia (x · y · z do canto do elemento), para a camada de desenho. */
function rotuloDaGuia() {
  const c = f.ferramenta === 'selecionar' && caixaSelecao()
  if (!c || !cena) return null
  const pt = cena.projetar([(c.x0 + c.x1) / 2, c.y0, (c.z0 + c.z1) / 2])
  return { x: pt.x, y: pt.y, texto: `x ${Math.round(c.x0)} · y ${Math.round(c.y0)} · z ${Math.round(c.z0)}` }
}

let quadro = 0
let ultimoQuadro = 0

/** Pede um desenho no próximo quadro da tela (vários pedidos no mesmo quadro viram um só). */
function render() {
  pararRefino()
  if (!quadro) quadro = requestAnimationFrame(aoQuadro)
}

/** Um quadro: anda a câmera, as portas e as luzes, desenha e continua enquanto algo se mexe. */
function aoQuadro(agora) {
  quadro = 0
  if (!cena || estudio.value) return void (ultimoQuadro = 0)
  // depois de parado, o primeiro quadro conta como um quadro comum, e não como o tempo que ficou parado
  const dt = ultimoQuadro ? Math.min(0.1, Math.max(0.001, (agora - ultimoQuadro) / 1000)) : 1 / 60
  fluidez.passo(dt)
  cena.avancar(dt)
  desenharJa()
  const continua = fluidez.ativa() || cena.emMovimento()
  ultimoQuadro = continua ? agora : 0
  if (!continua) return void (parada = setTimeout(refinarParada, 120))
  medirRitmo(dt)
  render()
}

let parada = 0
let refino = 0
let lentos = 0
let escala = 1

/** Em máquina lenta, a imagem perde resolução só enquanto se mexe, para o movimento seguir solto. */
function medirRitmo(dt) {
  lentos = dt > 0.028 ? lentos + 1 : Math.max(0, lentos - 1)
  if (lentos < 12 || escala <= 0.5) return
  lentos = 0
  escala -= 0.25
  cena.definirEscala(escala)
}

/** Com a vista parada, a imagem ganha uma amostra por quadro até a sombra ficar macia. */
function refinarParada() {
  refino = 0
  if (cena && !estudio.value && cena.refinar()) refino = requestAnimationFrame(refinarParada)
}

/** Interrompe a imagem que está refinando (algo vai se mexer, ou a tela vai fechar). */
function pararRefino() {
  clearTimeout(parada)
  cancelAnimationFrame(refino)
}

/** Desenha na hora com a câmera atual (foto e quadro). */
function desenharJa() {
  if (estudio.value) return
  cena?.aplicarCamera(cam.value)
  f.tick++
}

let lugar = null

/**
 * Um painel do lado abriu ou fechou: o móvel continua no mesmo ponto da tela, para o segundo clique cair na
 * mesma porta. Se o selecionado ficou fora da vista, ela desliza só o que falta para ele aparecer.
 */
function manterNoLugar() {
  const { left, width, height } = canvas.value.getBoundingClientRect(), antes = lugar
  lugar = { meio: left + width / 2, width, janela: window.innerWidth }
  if (antes?.width && width && antes.janela === lugar.janela && antes.meio !== lugar.meio) {
    cam.value = deslocar(cam.value, antes.meio - lugar.meio, 0, width, height)
    desenharJa()
    const c = caixaSelecao()
    const x = c && projetarNaTela([(c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2]).x
    const sobra = c ? Math.max(0, x - (width - 90)) - Math.max(0, 90 - x) : 0
    if (sobra) fluidez.deslocar(-sobra, 0)
  }
  render()
}

/** Para a câmera e mostra tudo enquadrado na hora (ao abrir um projeto). */
function enquadrarSemAnimar() {
  fluidez.parar()
  cam.value = enquadrar(cam.value, pecasVista())
  render()
}

/** Projeta um ponto do ambiente na tela (para a camada de desenho). */
const projetarNaTela = (p) => cena?.projetar(p) || { x: 0, y: 0 }

/** Vai para uma vista padrão (teclas 1 a 7), com a transição curta da câmera. */
function irParaVista(n) {
  const v = VISTAS[n]
  if (!v) return
  animarPara({ ...enquadrar({ ...cam.value, yaw: v.yaw, pitch: v.pitch }, pecasVista()), yaw: v.yaw, pitch: v.pitch })
  store.avisar(`Vista: ${v.nome}`)
}

/** Leva a câmera até o alvo com arranque e parada suaves (sem animação com movimento reduzido). */
function animarPara(alvo) {
  fluidez.voarPara(alvo)
  render()
}

/** Ponto do mouse dentro do canvas, em px. */
function noCanvas(ev) {
  const r = canvas.value.getBoundingClientRect()
  return { x: ev.clientX - r.left, y: ev.clientY - r.top, w: r.width, h: r.height }
}

/** A fita de LED está acesa? (com sensor, só quando alguma porta do elemento está aberta) */
const acesa = (p) => !p.sensor || (store.abertas[p.el] || []).length > 0

/** Redesenha as peças com a seleção atual. */
function redesenhar() {
  if (estudio.value) return
  const vm = store.vistaMontagem
  cena?.selecionar(vm || store.previaTextura ? [] : store.selecao)
  cena?.definirRaioX(f.raioX)
  const visiveis = store.pecas.filter((p) => f.visivel(p.el))
  const aparelhos = new Map(store.projeto.elementos.filter((el) => temModelo(el) && f.visivel(el.id)).map((el) => [el.id, el]))
  cena?.desenhar(vm ? visiveis.filter(vm.visivel) : visiveis, (p) => store.estaAberta(p), vm?.destaque, acesa, aparelhos)
  cena?.guiaMovimento(vm ? null : caixaSelecao())
  render()
}

/** Começa a mover a seleção só no eixo da seta da guia. */
function apertarGuia(ev, nome) {
  const ponto = cena.pegarPonto(ev.clientX, ev.clientY)?.ponto || meio(store.pecas.filter((p) => store.selecao.includes(p.el)))
  gesto = { modo: 'arrastar', x: ev.clientX, y: ev.clientY, ponto, ids: [...store.selecao], guia: nome }
}

/**
 * Duplo clique: no Ambiente entra no móvel, num grupo selecionado entra nele e na cama abre a bicama; com
 * "1 clique abre" desligado, abre ou fecha a porta ou gaveta.
 */
function aoDuploClique(ev) {
  if (estudio.value) return
  const hit = cena.pegar(ev.clientX, ev.clientY)
  if (!hit) return
  if (store.duploCliqueBicama(hit)) return desfazerClique(hit)
  // no Ambiente, duplo clique num móvel abre o modo Móvel nele (Esc volta)
  if (store.modoAmbiente) {
    desfazerClique(hit)
    return store.entrarNoMovel(hit.el)
  }
  if (store.grupoSel && store.selecao.includes(hit.el) && store.entrarNoGrupo(hit.el)) return desfazerClique(hit)
  if (!f.cliqueAbre) store.alternarAbertura(hit)
}

/** Última porta ou gaveta aberta com 1 clique e quando, para o segundo clique do duplo não fechar de novo. */
let abriuNoClique = null
let apertouEm = 0

/** Um clique numa porta ou gaveta abre ou fecha (com Shift ou Ctrl só seleciona). */
function cliqueNaFrente(hit, ev) {
  if (!f.cliqueAbre || ev.type !== 'pointerup' || !(hit.porta || hit.gaveta)) return
  if (abriuNoClique && apertouEm - abriuNoClique.quando < 400 && mesmaFrente(hit, abriuNoClique.hit)) return
  store.alternarAbertura(hit, true)
  abriuNoClique = { hit, quando: ev.timeStamp }
}

const mesmaFrente = (a, b) => a.el === b.el && a.porta === b.porta && a.gaveta === b.gaveta

/** O duplo clique era para entrar no móvel ou no grupo: a porta volta como estava antes do primeiro clique. */
function desfazerClique(hit) {
  if (abriuNoClique && mesmaFrente(hit, abriuNoClique.hit)) store.alternarAbertura(abriuNoClique.hit, true)
  abriuNoClique = null
}

/**
 * Botão esquerdo: arrastar gira a vista, no fundo vazio ou numa peça que não está selecionada (o
 * clique sem arrastar seleciona); só arrastar uma peça já selecionada a move.
 */
function aoApertar(ev) {
  if (estudio.value) return
  if (ev.button === 1) {
    ev.preventDefault()
    ev.currentTarget.setPointerCapture(ev.pointerId)
    fluidez.parar()
    // duplo clique no botão do meio: o ponto clicado vira o centro da vista
    if (ev.timeStamp - ultimoMeio < 350 && recentrar(ev)) return void (ultimoMeio = 0)
    ultimoMeio = ev.timeStamp
    gesto = { modo: ev.shiftKey ? 'deslocar' : 'girar', x: ev.clientX, y: ev.clientY, pivo: ev.shiftKey ? null : pivoEm(ev) }
    return
  }
  if (ev.button !== 0) return
  apertouEm = ev.timeStamp
  ev.currentTarget.setPointerCapture(ev.pointerId)
  if (f.ferramenta === 'orbitar' || f.ferramenta === 'deslocar') {
    fluidez.parar()
    gesto = { modo: f.ferramenta === 'orbitar' ? 'girar' : 'deslocar', x: ev.clientX, y: ev.clientY, pivo: f.ferramenta === 'orbitar' ? pivoEm(ev) : null }
    return
  }
  if (f.ferramenta !== 'selecionar' && !store.montagem.aberta) {
    f.apertar(cena, ev)
    render()
    return
  }
  const eixoGuia = !store.montagem.aberta && store.selecao.length ? cena.pegarGuia(ev.clientX, ev.clientY) : null
  if (eixoGuia) return apertarGuia(ev, eixoGuia)
  const hit = cena.pegar(ev.clientX, ev.clientY)
  if (store.montagem.aberta) {
    if (hit && store.vistaMontagem?.destaque(hit)) store.focarPeca(hit.id)
    gesto = { modo: 'girar', x: ev.clientX, y: ev.clientY }
    return
  }
  if (!hit) {
    if (store.modoAmbiente) store.selecionarMovel(null)
    else if (!ev.shiftKey && !ev.ctrlKey && !ev.metaKey) store.selecionar(null)
    if ((ev.ctrlKey || ev.metaKey) && !store.modoAmbiente) {
      const p = noCanvas(ev)
      gesto = { modo: 'janela', x: ev.clientX, y: ev.clientY, somar: true }
      janela.value = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }
      return
    }
    gesto = { modo: 'girar', x: ev.clientX, y: ev.clientY, pivo: pivoEm(ev) }
    return
  }
  const jaSelecionada = store.modoAmbiente ? store.movelSel === hit.movel : store.selecao.includes(hit.el)
  if (!jaSelecionada && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey) {
    gesto = { modo: 'girar', x: ev.clientX, y: ev.clientY, clique: hit, pivo: pivoEm(ev) }
    return
  }
  if (store.modoAmbiente) store.selecionarMovel(hit.movel)
  else if (ev.shiftKey || ev.ctrlKey || ev.metaKey) store.selecionar(hit.el, true)
  else if (!store.selecao.includes(hit.el)) store.selecionar(hit.el)
  // arrastar o que está selecionado move direto no piso, como no SketchUp (para ao encostar; Alt atravessa)
  const ponto = cena.pegarPonto(ev.clientX, ev.clientY)?.ponto || cena.noPlano(ev.clientX, ev.clientY, 'y', 0)
  gesto = { modo: 'arrastar', x: ev.clientX, y: ev.clientY, ponto, ids: [...store.selecao], frente: jaSelecionada && !ev.shiftKey && !ev.ctrlKey && !ev.metaKey ? hit : null }
}

let ultimoMeio = 0

/** Ponto do giro da vista: o que está sob o cursor; senão o meio da seleção; senão o móvel mais perto do cursor. */
function pivoEm(ev) {
  const p = noCanvas(ev)
  return cena?.pegarPonto(ev.clientX, ev.clientY)?.ponto || pivoDoGiro(p.x - p.w / 2, p.y - p.h / 2)
}

/** Leva o centro da vista para o ponto clicado (false se não há nada sob o cursor). */
function recentrar(ev) {
  const p = cena?.pegarPonto(ev.clientX, ev.clientY)?.ponto
  if (!p) return false
  animarPara({ ...cam.value, centro: p })
  return true
}

/** Gira a vista ou move a peça no eixo mais próximo, com ímã nas bordas. */
function aoMover(ev) {
  if (estudio.value) return
  if (!gesto && f.ferramenta !== 'selecionar' && !store.montagem.aberta) {
    f.mover(cena, ev)
    f.tick++
    return
  }
  if (gesto?.modo === 'deslocar') {
    fluidez.deslocar(ev.clientX - gesto.x, ev.clientY - gesto.y)
    Object.assign(gesto, { x: ev.clientX, y: ev.clientY })
    render()
    return
  }
  if (gesto?.modo === 'janela') {
    const p = noCanvas(ev)
    janela.value = { ...janela.value, x1: p.x, y1: p.y }
    return
  }
  if (!gesto) {
    const sobre = store.selecao.length ? cena?.pegarGuia(ev.clientX, ev.clientY) : null
    cena?.realcarEixo(sobre || store.eixoTeclado)
    const frente = !sobre && f.cliqueAbre && !store.montagem.aberta && cena?.pegar(ev.clientX, ev.clientY)
    ev.currentTarget.style.cursor = sobre || frente?.porta || frente?.gaveta ? 'pointer' : ''
    if (sobre) render()
    return
  }
  const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y
  if (gesto.modo === 'arrastar') {
    if (!f.op && Math.hypot(dx, dy) < 4) return
    if (!f.op) f.iniciarArraste(gesto.ponto, gesto.ids, { eixo: gesto.guia, tela: noCanvas({ clientX: gesto.x, clientY: gesto.y }) })
    gesto.moveu = true
    f.moverMover(cena, ev)
    f.tick++
    return
  }
  if (gesto.modo === 'girar') {
    if (gesto.clique && !gesto.moveu && Math.hypot(dx, dy) < 4) return
    gesto.moveu = true
    gesto.pivo ||= pivoDoGiro()
    fluidez.girar(dx, dy, gesto.pivo)
    Object.assign(gesto, { x: ev.clientX, y: ev.clientY })
    render()
    return
  }
}

/** Termina o gesto; um clique na seta da guia (sem arrastar) faz as setas do teclado andarem naquele eixo. */
function aoSoltar(ev) {
  if (estudio.value) return
  f.soltar()
  if (gesto?.modo === 'arrastar' && f.op?.arrasto) f.terminarMover()
  if (gesto?.modo === 'janela') {
    const j = janela.value
    if (Math.hypot(j.x1 - j.x0, j.y1 - j.y0) > 4) f.selecionarJanela(cena, j, gesto.somar)
    janela.value = null
  }
  if (gesto?.clique && !gesto.moveu) {
    if (store.modoAmbiente) store.selecionarMovel(gesto.clique.movel)
    else store.selecionar(gesto.clique.el)
  }
  const frente = !gesto?.moveu && (gesto?.clique || gesto?.frente)
  if (frente) cliqueNaFrente(frente, ev)
  if (gesto?.guia && !gesto.moveu) {
    store.escolherEixo(store.eixoTeclado === gesto.guia ? null : gesto.guia)
  }
  gesto = null
}

/** Eixo do giro: o meio da seleção; sem seleção, o móvel mais perto do ponto x, y (px a partir do meio da tela). */
function pivoDoGiro(x = 0, y = 0) {
  if (store.selecao.length) return meio(store.pecas.filter((p) => store.selecao.includes(p.el)))
  const { clientWidth: w = 1, clientHeight: h = 1 } = canvas.value || {}
  return pivoPerto(cam.value, store.pecas.filter((p) => f.visivel(p.el)), x, y, w, h)
}

/** Zoom pela roda no ponto do cursor (o que está sob o mouse fica parado); proporcional no trackpad. */
function aoRolar(ev) {
  if (estudio.value) return
  ev.preventDefault()
  const p = noCanvas(ev), g = gestoDaRoda(ev, f.trackpad)
  if (g.tipo === 'zoom') fluidez.zoom(g.cliques, p.x - p.w / 2, p.y - p.h / 2)
  else if (g.tipo === 'deslocar') fluidez.deslocar(g.dx, g.dy)
  else fluidez.girar(g.dx, g.dy, pivoDoGiro())
  render()
}

/** Aproxima (1) ou afasta (-1) a vista um passo, pelos botões da faixa. */
function zoomPasso(cliques) {
  fluidez.zoom(cliques)
  render()
}

/** Recria a cena 3D com as cores do tema novo (a cena lê os tokens ao nascer). */
function recriarCena() {
  fecharEstudio()
  cena?.destruir()
  cena = criarCena(canvas.value, { aoAnimar: render })
  cena.paredes(store.comParedes ? store.ambiente : null, idsBatidas())
  redesenhar()
}

/** Volta ao enquadramento das peças. */
function enquadrarAgora() {
  animarPara(enquadrar(cam.value, pecasVista()))
}

/** Botão direito: seleciona a peça (se preciso) e abre o menu compacto de ações. */
function aoMenu(ev) {
  if (estudio.value) return
  ev.preventDefault()
  // No Mac, Ctrl + clique dispara o menu do sistema; aqui ele é só seleção (menu só no botão direito).
  if (store.montagem.aberta || (ev.ctrlKey && ev.button === 0)) return
  const hit = cena.pegar(ev.clientX, ev.clientY)
  if (hit && !store.selecao.includes(hit.el)) store.selecionar(hit.el)
  const tem = store.selecao.length > 0
  const chapa = store.ativo?.tipo === 'painel' || store.ativo?.tipo === 'barra'
  const frente = hit && (hit.porta || hit.gaveta) ? hit : null
  menu.value = {
    x: ev.clientX,
    y: ev.clientY,
    acoes: [
      ...(frente ? [{ rotulo: `${store.estaAberta(frente) ? 'Fechar' : 'Abrir'} ${frente.porta ? 'porta' : 'gaveta'}`, atalho: f.cliqueAbre ? '1 clique' : '2 cliques', fazer: () => store.alternarAbertura(frente) }] : []),
      ...(store.ativo?.tipo === 'painel' ? [{ rotulo: 'Montar móvel a partir desta chapa', atalho: 'A', separar: !!frente, fazer: store.abrirMontarMovel }] : []),
      ...(store.estruturaDoAtivo.length > 1 ? [{ rotulo: 'Selecionar a estrutura inteira', separar: !!frente, dica: 'Seleciona todas as barras e prateleiras desta estrutura de metalon, para mover, copiar ou apagar juntas', fazer: store.selecionarEstrutura }] : []),
      { rotulo: 'Girar 90°', separar: !!frente && store.ativo?.tipo !== 'painel', atalho: 'R', desabilitado: !tem, fazer: store.girarSelecao },
      ...(chapa ? [{ rotulo: store.ativo.tipo === 'barra' ? 'Mudar a direção da barra' : store.ativo.orient === 'horizontal' ? 'Levantar a chapa' : 'Deitar a chapa', atalho: 'D', fazer: store.deitarSelecao }] : []),
      { rotulo: 'Textura com contraste', atalho: 'C', separar: true, desabilitado: !tem, fazer: store.pedirContraste },
      { rotulo: 'Copiar', atalho: 'Ctrl+C', desabilitado: !tem, fazer: store.copiarSelecao },
      { rotulo: 'Colar ao lado', atalho: 'Ctrl+V', desabilitado: !store.clip, fazer: store.colarClip },
      { rotulo: 'Duplicar', atalho: 'Ctrl+D', desabilitado: !tem, fazer: store.duplicarSelecao },
      { rotulo: store.selecionados.some((el) => el.comp) ? 'Tornar único' : 'Criar componente', atalho: store.selecionados.some((el) => el.comp) ? '' : 'G', separar: true, desabilitado: !tem, fazer: store.selecionados.some((el) => el.comp) ? store.tornarUnico : store.criarComponente, dica: 'Cópias de um componente mudam juntas' },
      { rotulo: 'Ocultar', atalho: 'Alt+H', separar: true, desabilitado: !tem, fazer: () => f.ocultar(store.selecao) },
      { rotulo: 'Isolar', atalho: 'Alt+I', desabilitado: !tem, fazer: () => f.isolar(store.selecao) },
      { rotulo: 'Mostrar tudo', atalho: 'Alt+Shift+H', desabilitado: !f.ocultos.length && !f.isolados, fazer: f.mostrarTudo },
      { rotulo: 'Apagar elemento', atalho: 'Del', separar: true, perigo: true, desabilitado: !tem, fazer: store.apagarSelecao, dica: 'Apaga o(s) elemento(s) selecionado(s)' },
    ],
  }
}

/** Ambiente: sem planta do cômodo, desenha a planta antes do 3D. */
function alternarAmbiente() {
  if (store.modoAmbiente) return store.sairAmbiente()
  if (store.plantaDoAmbiente()) return store.entrarAmbiente()
  planta.abrir(null, store.ambiente)
}

/** Abre o editor da planta do cômodo (com a vista atual para a folha da proposta). */
function abrirPlanta(etapa = 'baixa') {
  planta.abrir(store.plantaDoAmbiente(), store.ambiente, etapa, store.modoAmbiente ? cena?.foto() || null : null)
}

/** Deixa a vista pronta para foto: sem seleção e com todas as portas e gavetas fechadas na hora. */
function fotoLimpa() {
  store.selecionar(null)
  store.fecharFrentes()
  redesenhar()
  cena?.assentar()
  fluidez.parar()
  desenharJa()
}

/** Abre a janela Salvar no orçamento com a foto da vista atual. */
function salvarNoOrcamento() {
  fotoLimpa()
  store.abrirSalvar(cena?.foto() || null)
}

/** Abre a janela AR na obra com a foto da vista atual. */
function abrirAR() {
  fotoLimpa()
  const fotoDe = (movel) => cena?.foto({ semParedes: true, movel }) || null
  store.abrirAR(fotoDe(store.moveis.length > 1 ? store.movelSel || store.moveis[0].id : null), fotoDe)
}

const EDITAR = [['planta', 'Planta', 'Desenhar o cômodo: só a planta, sem os móveis'], ['movel', 'Móvel'], ['ambiente', 'Ambiente']]

/** Abre o estúdio do modo render sobre o que está desenhado agora (sem seleção). */
async function abrirOEstudio() {
  if (!cena || estudio.value) return
  store.fecharFrentes()
  redesenhar()
  cena.assentar()
  // o path tracer só é baixado quando alguém entra no modo render
  const { abrirEstudio } = await import('../nucleo/render/estudio.js')
  if (!store.render.aberto || estudio.value || !cena) return
  estadoRender.value = { fase: 'previa', amostras: 0, alvo: 0, ms: 0, mexeu: 0 }
  const pecas = pecasQueAparecem(store.pecas.filter((p) => f.visivel(p.el)), store.projeto.elementos)
  estudio.value = abrirEstudio(cena.renderer, canvas.value, cena.copiaParaRender(), {
    peDireito: store.ambiente.A,
    ambiente: store.comParedes ? store.ambiente : null,
    piso: store.render.piso,
    faces: polimentoDeFaces(conflitosDeCamada(pecas)),
    aoMudar: (e) => { estadoRender.value = { ...estadoRender.value, ...e } },
    aoMexer: () => { estadoRender.value = { ...estadoRender.value, mexeu: estadoRender.value.mexeu + 1 } },
  })
}

/** Fecha o estúdio e volta a desenhar a montagem. */
function fecharEstudio() {
  if (!estudio.value) return
  estudio.value.fechar()
  estudio.value = null
  // no render Q e E giram a câmera; no montador são Girar e Apagar: volta sempre para Selecionar e avisa
  if (f.ferramenta !== 'selecionar') f.escolher('selecionar')
  store.avisar('De volta ao montador: ferramenta Selecionar')
  redesenhar()
}

watch(() => store.render.aberto, (sim) => nextTick(() => (sim ? abrirOEstudio() : fecharEstudio())))

/** Tempo em m:ss. */
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')}`

/** Switch Planta / Móvel / Ambiente. */
function escolherEdicao(v) {
  if (v === 'planta') abrirPlanta('baixa')
  else if ((v === 'ambiente') !== store.modoAmbiente) alternarAmbiente()
}

/** Abre a biblioteca de itens com o foco na busca (tecla /). */
function abrirBuscaDeItens() {
  store.alternarItens(true, store.itens.trocar)
  nextTick(() => bib.value?.focarBusca())
}

/** Item da biblioteca arrastado sobre o 3D: mostra onde vai entrar. */
function aoArrastarItem(ev) {
  if (!ev.dataTransfer?.types.includes('application/x-item-da-casa')) return
  ev.preventDefault()
  ev.dataTransfer.dropEffect = 'copy'
  soltarAqui.value = true
}

/** Item da biblioteca solto no 3D: entra no ponto do chão (ou em cima do tampo sob o ponteiro). */
function aoSoltarItem(ev) {
  soltarAqui.value = false
  const dado = ev.dataTransfer?.getData('application/x-item-da-casa')
  if (!dado || !cena) return
  ev.preventDefault()
  const [itemId, varId] = dado.split('|')
  const hit = cena.pegarPonto(ev.clientX, ev.clientY)
  const sobre = hit && store.projeto.elementos.find((e) => e.id === hit.el)
  const tampoId = sobre?.tipo === 'painel' && sobre.orient === 'horizontal' ? sobre.id : null
  const ponto = (tampoId && hit.ponto) || cena.noPlano(ev.clientX, ev.clientY, 'y', 0)
  store.colocarItem(itemId, varId, { ponto, tampoId })
}

/** Atalhos do SketchUp: caixa de medidas, letras das ferramentas, vistas 1 a 7, ocultar, cotas e raio-X. */
function teclaSketchup(ev) {
  const ctrl = ev.ctrlKey || ev.metaKey
  const k = ev.key.toLowerCase()
  if (!ctrl && !ev.altKey && f.digitar(ev)) return true
  if (ev.key === 'Escape') {
    if (f.cancelar()) return true
    if (f.medicoes.length) return !!(f.medicoes = [])
    if (f.ferramenta !== 'selecionar' && !store.selecao.length) return !!f.escolher('selecionar') || true
    return false
  }
  if (ev.key.startsWith('Arrow') && f.travarPorSeta(ev.key)) return true
  if (ctrl) return false
  if (ev.altKey) {
    if (ev.code === 'KeyH' && ev.shiftKey) return f.mostrarTudo() || true
    if (ev.code === 'KeyH' && store.selecao.length) return f.ocultar(store.selecao) || true
    if (ev.code === 'KeyI' && store.selecao.length) return f.isolar(store.selecao) || true
    return false
  }
  if (ev.shiftKey && k === 'z') return enquadrarAgora() || true
  if (VISTAS[ev.key] && !f.op) return irParaVista(ev.key) || true
  if (TECLAS[ev.key === ' ' ? ' ' : k] && !ev.shiftKey) return f.escolher(TECLAS[ev.key === ' ' ? ' ' : k]) || true
  if (k === 'k') return f.alternarCotas() || true
  if (k === 'x') return !!(f.raioX = !f.raioX) || true
  if (k === 'g') return store.criarComponente() || true
  if (k === 'a' && !store.modoAmbiente) return store.abrirMontarMovel() || true
  if (k === 'b') return store.alternarItens() || true
  if (ev.key === '/') return abrirBuscaDeItens() || true
  if (k === 'c') return store.pedirContraste() || true
  return false
}

/** Atalhos do teclado (ignorados quando o foco está num campo). */
function aoTeclar(ev) {
  if (store.render.aberto) {
    // durante o render o Esc não para nada (só o botão Parar); com o render pronto, volta à prévia
    if (ev.key === 'Escape' && estadoRender.value.fase !== 'renderizando') estadoRender.value.fase === 'previa' ? store.alternarRender(false) : estudio.value?.parar()
    return
  }
  if (planta.aberta || store.montarMovel.aberto || store.janelaModelo) return
  if (store.ar.aberta) {
    if (ev.key === 'Escape') store.fecharAR()
    return
  }
  if (store.salvar.aberta) {
    if (ev.key === 'Escape') store.fecharSalvar()
    return
  }
  if (atalhos.value && ev.key === 'Escape') {
    store.alternarMenu('atalhos', false)
    return
  }
  if (maisAberto.value && ev.key === 'Escape') {
    store.alternarMenu('mais-faixa', false)
    return
  }
  if (store.itens.aberta && ev.key === 'Escape' && !ev.target.closest?.('input, select, textarea')) {
    store.alternarItens(false)
    return
  }
  if (store.bibliotecaAberta && ev.key === 'Escape') {
    store.alternarBiblioteca(false)
    return
  }
  if (store.producao.aberta) {
    if (ev.key === 'Escape') store.mostrarProducao(false)
    return
  }
  if (store.montagem.aberta) {
    if (ev.target.closest?.('input, select, textarea')) return
    const passo = { arrowright: 1, arrowdown: 1, arrowleft: -1, arrowup: -1 }[ev.key.toLowerCase()]
    if (ev.key === 'Escape') store.sairMontagem()
    else if (passo) {
      ev.preventDefault()
      store.irPasso(store.passoAtual + passo)
    }
    return
  }
  if (ev.target.closest?.('input, select, textarea')) return
  if (teclaSketchup(ev)) {
    ev.preventDefault()
    render()
    return
  }
  const ctrl = ev.ctrlKey || ev.metaKey
  const k = ev.key.toLowerCase()
  const acao = ctrl
    ? { c: store.copiarSelecao, v: store.colarClip, d: store.duplicarSelecao, z: ev.shiftKey ? store.refazer : store.desfazer, y: store.refazer }[k]
    : { r: store.girarSelecao, d: store.deitarSelecao, delete: store.apagarSelecao, backspace: store.apagarSelecao, escape: () => (store.eixoTeclado ? store.escolherEixo(null) : store.subirNivel()) }[k]
  if (acao) {
    ev.preventDefault()
    acao()
    return
  }
  const seta = SETAS[ev.key]
  if (!seta) return
  ev.preventDefault()
  if (!store.selecao.length) {
    fluidez.girar(seta[0] === 'x' ? -seta[1] * 20 : 0, seta[0] === 'y' ? seta[1] * 20 : 0, pivoDoGiro())
    render()
    return
  }
  if (store.eixoTeclado) {
    store.moverSelecao(store.eixoTeclado, seta[1], ev.shiftKey ? PASSO_FINO : PASSO)
    return
  }
  const eixo = ev.altKey && seta[0] === 'y' ? 'z' : seta[0]
  store.moverSelecao(eixo, eixo === 'z' ? -seta[1] : seta[1], ev.shiftKey ? PASSO_FINO : PASSO)
}

watch(() => [store.pecas, store.selecao, store.vistaMontagem], () => {
  redesenhar()
  if (!gesto && !f.op && (!f.navSketchup || !store.passado.length) && precisaEnquadrar(cam.value, pecasVista())) enquadrarAgora()
})

/** O que acabou de entrar no projeto aparece na tela: a vista vai até ele se ficou fora dela ou atrás de um móvel. */
function mostrarNovos(ids) {
  f.mostrarNovos(ids)
  const doNovo = (p) => ids.includes(p.el), caixa = limites(store.pecas.filter(doNovo))
  if (!caixa || !cena || estudio.value) return
  const { width, height } = canvas.value.getBoundingClientRect(), folga = 60
  const naTela = [caixa.x0, caixa.x1].every((x) => [caixa.y0, caixa.y1].every((y) => [caixa.z0, caixa.z1].every((z) => {
    const p = projetarNaTela([x, y, z])
    return p.x > folga && p.x < width - folga && p.y > folga && p.y < height - folga
  })))
  const alvo = mostrarCaixa(cam.value, caixa, store.pecas.filter((p) => !doNovo(p) && f.visivel(p.el)), naTela)
  if (alvo !== cam.value) animarPara(alvo)
}

// depois do desenho e do reenquadre, para a vista terminar no elemento novo
watch(() => store.novos, (novos) => novos && nextTick(() => mostrarNovos(novos.ids)))

watch(() => store.abertas, () => {
  if (!estudio.value) cena?.definirAberturas((p) => store.estaAberta(p), acesa)
})

watch(() => (store.comParedes ? JSON.stringify(store.ambiente) : ''), () => {
  cena?.paredes(store.comParedes ? store.ambiente : null, idsBatidas())
  enquadrarAgora()
})

watch(() => idsBatidas().join(), () => {
  cena?.paredes(store.comParedes ? store.ambiente : null, idsBatidas())
  render()
})

watch(() => [f.raioX, f.ocultos, f.isolados, store.previaTextura], redesenhar)

watch(() => store.eixoTeclado, (eixo) => {
  cena?.realcarEixo(eixo)
  render()
})

watch(() => store.guia, (al) => {
  const pts = al && pontosGuia(al, store.projeto.elementos, store.selecao)
  cena?.guia(...(pts || [null, null]))
})

watch(() => store.aviso, (texto) => {
  clearTimeout(apagaAviso)
  if (texto) apagaAviso = setTimeout(() => { store.aviso = ''; store.guia = null }, 2500)
})

const route = useRoute()
const ambientes = useAmbientesStore()
const router = useRouter()

// Aberto pelo cômodo do orçamento (?orcamento=&comodo=, e &versao= para editar um móvel salvo):
// o móvel salvo vai para aquele cômodo. Sem isso, o montador abre solto e não salva no orçamento.
/** Abre o destino (cômodo do orçamento) e, com ?movel=, já traz um móvel salvo. */
async function carregarDestino() {
  if (route.query.ordem) return abrirDaOrdem(String(route.query.ordem), Number(route.query.item) || 0)
  await abrirDestino()
  if (route.query.ambiente) return abrirAmbienteSalvo(String(route.query.ambiente))
  const movel = route.query.movel
  if (!movel) return
  if (store.destino) await store.usarMovel(String(movel), 'Móvel salvo')
  else await abrirSalvo(String(movel))
  redesenhar()
  enquadrarSemAnimar()
}

/** Abre um móvel da ordem de produção (vindo de Montagens > Ver em AR) e, com ?ar=1, já abre a AR. */
async function abrirDaOrdem(ordemId, item) {
  store.definirDestino(null)
  try {
    const { moveis } = await planoDaOrdem(ordemId)
    const movel = moveis[item] ?? moveis[0]
    if (!movel) throw new Error('Esta ordem não tem móveis.')
    store.abrir(movel.projeto)
    redesenhar()
    enquadrarSemAnimar()
    if (route.query.ar) store.abrirAR(null)
  } catch (e) {
    store.avisar(e.status === 404 ? 'Ordem de produção não encontrada.' : e.message)
  }
}

/**
 * ?ambiente=ID abre o ambiente salvo; com cômodo de orçamento, cola nele (pergunta se já tem planta).
 * ?ambiente=novo só entra no Ambiente para dar nome, tipo e estilo.
 */
async function abrirAmbienteSalvo(id) {
  if (id === 'novo') store.entrarAmbiente()
  else if (!store.destino) await ambientes.abrir(Number(id))
  else {
    const tem = store.projeto.elementos.length > 0 || !!store.plantaDoAmbiente()
    if (tem && !(await confirmar({ titulo: 'Substituir a planta deste cômodo?', texto: 'O cômodo já tem planta ou móveis; o ambiente colado fica no lugar.', botao: 'Substituir', perigo: true }))) return
    await ambientes.colar(Number(id))
  }
  redesenhar()
  enquadrarSemAnimar()
}

/** Abre o móvel salvo como projeto (sem contar como uso em orçamento). */
async function abrirSalvo(id) {
  try {
    store.abrir(await abrirMovelSalvo(id))
  } catch (e) {
    store.avisar(e.status === 404 ? 'Móvel salvo não encontrado.' : e.message)
  }
}

async function abrirDestino() {
  const { orcamento, comodo, versao } = route.query
  if (!orcamento || !comodo) return store.definirDestino(null)
  try {
    const [orc, salvo] = await Promise.all([obterOrcamento(String(orcamento)), versao ? projetoDaVersao(String(orcamento), String(versao)) : null])
    const c = orc.comodos.find((x) => x.id === comodo)
    if (!c) throw new Error('Cômodo não encontrado neste orçamento.')
    store.abrir(salvo ? salvo.projeto : { ...projetoVazio(), nome: c.nome })
    store.definirDestino({ orcamentoId: orc.id, codigo: orc.codigo, comodoId: c.id, comodoNome: c.nome, pedido: c.pedido || '', planta: c.planta || null, item: salvo?.item ?? null, nome: salvo?.nome ?? null, quantidade: salvo?.quantidade ?? 1 })
    redesenhar()
    enquadrarSemAnimar()
    if (route.query.planta) abrirPlanta('baixa')
  } catch (e) {
    store.definirDestino(null)
    store.avisar(e.status === 404 ? 'Orçamento ou móvel não encontrado.' : e.message)
  }
}

function voltarAoOrcamento() {
  router.push({ name: 'orcamento', params: { id: store.destino.orcamentoId } })
}

/** Sai do montador: volta ao orçamento de onde veio ou à tela anterior (o projeto fica salvo no orçamento só pelo "Salvar"). */
function sair() {
  if (store.destino) return voltarAoOrcamento()
  if (window.history.state?.back) return router.back()
  router.push('/')
}

onMounted(() => {
  ambientes.$reset()
  ambientes.carregarEstilos()
  carregarDestino()
  store.carregarEstoque()
  store.carregarCadastros(useSessaoStore().pode('ver_custos'))
  cena = criarCena(canvas.value, { aoAnimar: render })
  cena.paredes(store.comParedes ? store.ambiente : null, idsBatidas())
  redesenhar()
  enquadrarSemAnimar()
  window.addEventListener('resize', render)
  window.addEventListener('keydown', aoTeclar)
  window.addEventListener('pointerdown', fecharMaisAoClicarFora)
  observador = new ResizeObserver(manterNoLugar)
  observador.observe(canvas.value)
})

watch(() => tema.tema, recriarCena)

onBeforeUnmount(() => {
  window.removeEventListener('resize', render)
  window.removeEventListener('keydown', aoTeclar)
  window.removeEventListener('pointerdown', fecharMaisAoClicarFora)
  observador?.disconnect()
  clearTimeout(apagaAviso)
  cancelAnimationFrame(quadro)
  pararRefino()
  cena?.destruir()
  cena = null
})
</script>

<template>
  <main class="montador">
    <header class="montador__topo">
      <BotaoMontador icone invisivel :disabled="renderizando" :aria-label="store.destino ? `Sair e voltar ao ${store.destino.codigo}` : 'Sair do montador'" :title="store.destino ? `Sair e voltar ao ${store.destino.codigo}` : 'Sair do montador'" @click="sair">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.78 12.53a.75.75 0 0 1-1.06 0L2.47 8.28a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.06 1.06L4.81 7h7.44a.75.75 0 0 1 0 1.5H4.81l2.97 2.97a.75.75 0 0 1 0 1.06Z" /></svg>
      </BotaoMontador>
      <nav class="montador__trilha" aria-label="Você está em">
        <template v-if="store.destino">
          <button type="button" class="montador__elo" :disabled="renderizando" @click="sair">{{ store.destino.codigo }}</button>
          <span class="montador__sep" aria-hidden="true">/</span>
          <span class="montador__meio">{{ store.destino.comodoNome }}</span>
          <span class="montador__sep" aria-hidden="true">/</span>
        </template>
        <template v-else>
          <span class="montador__meio">Montador</span>
          <span class="montador__sep" aria-hidden="true">/</span>
        </template>
        <span class="montador__aqui">{{ store.modoAmbiente ? 'Ambiente' : store.projeto.nome }}</span>
      </nav>
      <span class="montador__espaco" />
      <BotaoMontador :disabled="!store.projeto.elementos.length || renderizando" :aria-pressed="store.montagem.aberta" title="Plano de corte, marcenaria e plano de montagem" @click="store.montagem.aberta ? store.sairMontagem() : store.mostrarProducao()">Produção e montagem</BotaoMontador>
      <BotaoMontador :disabled="!store.projeto.elementos.length || store.render.aberto" title="Ver o móvel no local, pelo celular" @click="abrirAR">AR na obra</BotaoMontador>
      <BotaoMontador :disabled="!store.projeto.elementos.length || renderizando" :aria-pressed="store.render.aberto" title="Imagem com cara de foto para mostrar ao cliente (no seu navegador)" @click="store.alternarRender()">Render</BotaoMontador>
      <BotaoMontador primario :disabled="!store.projeto.elementos.length || renderizando" @click="salvarNoOrcamento">Salvar no orçamento</BotaoMontador>
      <BotaoMontador icone invisivel :disabled="renderizando" :aria-label="tema.tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'" :title="tema.tema === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'" :aria-pressed="tema.tema === 'dark'" @click="tema.alternar()">
        <svg v-if="tema.tema === 'dark'" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 12a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-1.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm5.657-8.157a.75.75 0 0 1 0 1.061l-1.061 1.06a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734l1.06-1.06a.75.75 0 0 1 1.06 0Zm-9.193 9.193a.75.75 0 0 1 0 1.06l-1.06 1.061a.75.75 0 1 1-1.061-1.06l1.06-1.061a.75.75 0 0 1 1.061 0ZM8 0a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0V.75A.75.75 0 0 1 8 0ZM3 8a.75.75 0 0 1-.75.75H.75a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 3 8Zm13 0a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 16 8Zm-8 5a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 8 13Zm3.536-1.464a.75.75 0 0 1 1.06 0l1.061 1.06a.75.75 0 0 1-1.06 1.061l-1.061-1.06a.75.75 0 0 1 0-1.061ZM2.343 2.343a.75.75 0 0 1 1.061 0l1.06 1.061a.751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018l-1.06-1.06a.75.75 0 0 1 0-1.06Z" /></svg>
        <svg v-else viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.598 1.591a.749.749 0 0 1 .785-.175 7.001 7.001 0 1 1-8.967 8.967.75.75 0 0 1 .961-.96 5.5 5.5 0 0 0 7.046-7.046.75.75 0 0 1 .175-.786Zm1.616 1.945a7 7 0 0 1-7.678 7.678 5.499 5.499 0 1 0 7.678-7.678Z" /></svg>
      </BotaoMontador>
    </header>

    <div class="montador__corpo">
      <PainelRender v-if="store.render.aberto" />
      <PainelMontagem v-else-if="store.montagem.aberta" />
      <PainelAmbiente v-else-if="store.modoAmbiente" />
      <PainelElemento v-else />
      <BibliotecaItens v-if="store.itens.aberta && !store.montagem.aberta && !store.render.aberto" ref="bib" />
      <div id="montador-submenu" class="montador__submenu" />

      <section class="montador__centro">
        <div v-if="!store.render.aberto" class="montador__faixa">
          <MenuAdicionar @adicionar="store.adicionar" @montar="store.abrirMontarMovel()" @modelo="store.abrirModelos()" />
          <BotaoMontador class="faixa__biblioteca" :aria-pressed="store.itens.aberta" :disabled="store.montagem.aberta" aria-label="Biblioteca" title="Biblioteca de itens da casa: eletrodomésticos, cubas, luminárias e decoração (B)" @click="store.alternarItens()">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.75 1h3.5c.966 0 1.75.784 1.75 1.75v3.5A1.75 1.75 0 0 1 5.25 8h-3.5A1.75 1.75 0 0 1 0 6.25v-3.5C0 1.784.784 1 1.75 1Zm9 0h3.5c.966 0 1.75.784 1.75 1.75v3.5A1.75 1.75 0 0 1 14.25 8h-3.5A1.75 1.75 0 0 1 9 6.25v-3.5C9 1.784 9.784 1 10.75 1Zm-9 8h3.5c.966 0 1.75.784 1.75 1.75v3.5A1.75 1.75 0 0 1 5.25 16h-3.5A1.75 1.75 0 0 1 0 14.25v-3.5C0 9.784.784 9 1.75 9Zm9 0h3.5c.966 0 1.75.784 1.75 1.75v3.5A1.75 1.75 0 0 1 14.25 16h-3.5A1.75 1.75 0 0 1 9 14.25v-3.5C9 9.784 9.784 9 10.75 9ZM1.5 2.75v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25h-3.5a.25.25 0 0 0-.25.25Zm9 0v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25h-3.5a.25.25 0 0 0-.25.25Zm-9 8v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25h-3.5a.25.25 0 0 0-.25.25Zm9 0v3.5c0 .138.112.25.25.25h3.5a.25.25 0 0 0 .25-.25v-3.5a.25.25 0 0 0-.25-.25h-3.5a.25.25 0 0 0-.25.25Z" /></svg>
            <span class="faixa__rotulo">Biblioteca</span>
          </BotaoMontador>
          <MenuMoveisSalvos />
          <div class="montador__grupo faixa__historico" role="group" aria-label="Histórico">
            <BotaoMontador icone aria-label="Desfazer" title="Desfazer (Ctrl+Z)" :disabled="!store.podeDesfazer" @click="store.desfazer()">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.22 6.28a.749.749 0 0 1 0-1.06l3.5-3.5a.749.749 0 1 1 1.06 1.06L3.561 5h7.188A4.501 4.501 0 0 1 10.5 14H8.796a.75.75 0 0 1 0-1.5H10.5a3 3 0 1 0 0-6H3.561L5.78 8.72a.749.749 0 1 1-1.06 1.06l-3.5-3.5Z" /></svg>
            </BotaoMontador>
            <BotaoMontador icone aria-label="Refazer" title="Refazer (Ctrl+Y)" :disabled="!store.podeRefazer" @click="store.refazer()">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M14.78 6.28a.749.749 0 0 0 0-1.06l-3.5-3.5a.749.749 0 1 0-1.06 1.06L12.439 5H5.251A4.501 4.501 0 0 0 5.5 14h1.704a.75.75 0 0 0 0-1.5H5.5a3 3 0 1 1 0-6h6.939L10.22 8.72a.749.749 0 1 0 1.06 1.06l3.5-3.5Z" /></svg>
            </BotaoMontador>
          </div>
          <SwitchDeslizante rotulo="O que editar" :opcoes="EDITAR" :model-value="planta.aberta ? 'planta' : store.modoAmbiente ? 'ambiente' : 'movel'" @update:model-value="escolherEdicao" />
          <span class="montador__espaco" />
          <div class="faixa__vista">
          <div class="montador__grupo" role="group" aria-label="Zoom">
            <BotaoMontador icone aria-label="Afastar" title="Afastar" @click="zoomPasso(-1)">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2 7.75A.75.75 0 0 1 2.75 7h10a.75.75 0 0 1 0 1.5h-10A.75.75 0 0 1 2 7.75Z" /></svg>
            </BotaoMontador>
            <BotaoMontador class="montador__zoom" icone title="Enquadrar o móvel" @click="enquadrarAgora">{{ zoomTela }}%</BotaoMontador>
            <BotaoMontador icone aria-label="Aproximar" title="Aproximar" @click="zoomPasso(1)">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" /></svg>
            </BotaoMontador>
          </div>
          <BotaoMontador icone invisivel aria-label="Enquadrar o móvel" title="Enquadrar o móvel" @click="enquadrarAgora">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.75 10a.75.75 0 0 1 .75.75v2.5c0 .138.112.25.25.25h2.5a.75.75 0 0 1 0 1.5h-2.5A1.75 1.75 0 0 1 1 13.25v-2.5a.75.75 0 0 1 .75-.75Zm12.5 0a.75.75 0 0 1 .75.75v2.5A1.75 1.75 0 0 1 13.25 15h-2.5a.75.75 0 0 1 0-1.5h2.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 .75-.75ZM2.75 2.5a.25.25 0 0 0-.25.25v2.5a.75.75 0 0 1-1.5 0v-2.5C1 1.784 1.784 1 2.75 1h2.5a.75.75 0 0 1 0 1.5ZM10 1.75a.75.75 0 0 1 .75-.75h2.5c.966 0 1.75.784 1.75 1.75v2.5a.75.75 0 0 1-1.5 0v-2.5a.25.25 0 0 0-.25-.25h-2.5a.75.75 0 0 1-.75-.75Z" /></svg>
          </BotaoMontador>
          </div>
          <div class="montador__mais faixa__mais">
            <BotaoMontador :aria-expanded="maisAberto" aria-label="Mais opções da barra" title="Mais: zoom, enquadrar e atalhos" @click="store.alternarMenu('mais-faixa')">
              <span class="faixa__rotulo-estreita">Mais</span>
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m4.427 7.427 3.396 3.396a.25.25 0 0 0 .354 0l3.396-3.396A.25.25 0 0 0 11.396 7H4.604a.25.25 0 0 0-.177.427Z" /></svg>
            </BotaoMontador>
            <div v-if="maisAberto" class="m-menu montador__mais-menu" role="menu" aria-label="Mais">
              <button type="button" role="menuitem" class="m-acao faixa__no-mais-biblioteca" :aria-pressed="store.itens.aberta" :disabled="store.montagem.aberta" @click="store.alternarItens(); store.alternarMenu('mais-faixa', false)"><span class="m-acao__tx">Biblioteca de itens da casa</span><kbd class="m-tecla">B</kbd></button>
              <div class="faixa__no-mais-historico">
                <p class="m-menu__titulo">Histórico</p>
                <button type="button" role="menuitem" class="m-acao" :disabled="!store.podeDesfazer" @click="store.desfazer()"><span class="m-acao__tx">Desfazer</span><kbd class="m-tecla">Ctrl+Z</kbd></button>
                <button type="button" role="menuitem" class="m-acao" :disabled="!store.podeRefazer" @click="store.refazer()"><span class="m-acao__tx">Refazer</span><kbd class="m-tecla">Ctrl+Y</kbd></button>
              </div>
              <p class="m-menu__titulo">Vista</p>
              <div class="montador__mais-zoom">
                <span>Zoom</span>
                <div class="montador__grupo" role="group" aria-label="Zoom">
                  <BotaoMontador icone aria-label="Afastar" title="Afastar" @click="zoomPasso(-1)">−</BotaoMontador>
                  <BotaoMontador class="montador__zoom" icone title="Enquadrar o móvel" @click="enquadrarAgora">{{ zoomTela }}%</BotaoMontador>
                  <BotaoMontador icone aria-label="Aproximar" title="Aproximar" @click="zoomPasso(1)">+</BotaoMontador>
                </div>
              </div>
              <button type="button" role="menuitem" class="m-acao" @click="enquadrarAgora(); store.alternarMenu('mais-faixa', false)"><span class="m-acao__tx">Enquadrar o móvel</span><kbd class="m-tecla">Shift+Z</kbd></button>
              <button type="button" role="menuitem" class="m-acao" @click="store.alternarMenu('atalhos')"><span class="m-acao__tx">Atalhos do mouse e do teclado</span></button>
            </div>
          </div>
          <div class="montador__ajuda">
            <BotaoMontador class="faixa__ajuda" icone invisivel aria-label="Atalhos do mouse e do teclado" title="Atalhos do mouse e do teclado" :aria-expanded="atalhos" @click="store.alternarMenu('atalhos')">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.92 6.085a.749.749 0 1 1-1.342-.67c.169-.339.436-.701.849-.977C6.845 4.16 7.369 4 8 4a2.756 2.756 0 0 1 1.637.525c.503.377.863.965.863 1.725 0 .448-.115.83-.329 1.15-.205.307-.47.513-.692.662-.109.072-.22.138-.313.195l-.006.004a6.24 6.24 0 0 0-.26.16.952.952 0 0 0-.276.245.75.75 0 0 1-1.248-.832c.184-.264.42-.489.692-.661.103-.067.207-.132.313-.195l.007-.004c.1-.061.182-.11.258-.161a.969.969 0 0 0 .277-.245C8.96 6.514 9 6.427 9 6.25a.612.612 0 0 0-.262-.525A1.27 1.27 0 0 0 8 5.5c-.369 0-.595.09-.74.187a1.01 1.01 0 0 0-.34.398ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z" /></svg>
            </BotaoMontador>
            <div v-if="atalhos" class="m-menu montador__atalhos" role="dialog" aria-label="Atalhos">
              <div class="montador__nav">
                <span id="nav-sketchup">
                  <strong>Navegação do SketchUp</strong>
                  <small>A vista só se reenquadra no Shift+Z, como no SketchUp. No sistema, fica em Ajustes.</small>
                </span>
                <button type="button" role="switch" class="m-chave" aria-labelledby="nav-sketchup" :aria-checked="f.navSketchup" @click="f.definirNavegacao(!f.navSketchup)" />
              </div>
              <div class="montador__nav">
                <span id="nav-trackpad">
                  <strong>Uso trackpad</strong>
                  <small>Dois dedos arrastam a vista, pinça aproxima, Shift + dois dedos orbita. Desligado, a roda do mouse aproxima.</small>
                </span>
                <button type="button" role="switch" class="m-chave" aria-labelledby="nav-trackpad" :aria-checked="f.trackpad" @click="f.definirTrackpad(!f.trackpad)" />
              </div>
              <div class="montador__nav">
                <span id="nav-clique">
                  <strong>1 clique abre portas e gavetas</strong>
                  <small>O clique seleciona e abre ou fecha. Shift + clique só seleciona. Desligado, são 2 cliques.</small>
                </span>
                <button type="button" role="switch" class="m-chave" aria-labelledby="nav-clique" :aria-checked="f.cliqueAbre" @click="f.definirCliqueAbre(!f.cliqueAbre)" />
              </div>
              <p class="m-menu__titulo">Vista</p>
              <dl>
                <dt><kbd class="m-tecla">Botão do meio</kbd></dt><dd>orbita em volta do ponto sob o cursor (arrastar com o esquerdo no fundo ou numa peça não selecionada também)</dd>
                <dt><kbd class="m-tecla">2 cliques no meio</kbd></dt><dd>centraliza a vista no ponto clicado</dd>
                <dt><kbd class="m-tecla">Shift + meio</kbd></dt><dd>arrasta a vista</dd>
                <dt><kbd class="m-tecla">Roda</kbd></dt><dd>zoom no ponto sob o cursor (no trackpad, pinça)</dd>
                <dt><kbd class="m-tecla">Shift+Z</kbd></dt><dd>enquadra tudo</dd>
                <dt><kbd class="m-tecla">1 a 7</kbd></dt><dd>isométrica, topo, frente, direita, trás, esquerda, por baixo (o piso some olhando de baixo)</dd>
                <dt><kbd class="m-tecla">K</kbd> <kbd class="m-tecla">X</kbd></dt><dd>cotas no 3D, raio-X</dd>
              </dl>
              <p class="m-menu__titulo">Ferramentas</p>
              <dl>
                <dt><kbd class="m-tecla">Espaço</kbd></dt><dd>selecionar</dd>
                <dt><kbd class="m-tecla">Shift/Ctrl + clique</kbd></dt><dd>soma ou tira peças da seleção</dd>
                <dt><kbd class="m-tecla">Arrastar o selecionado</kbd></dt><dd>move no piso e para ao encostar no vizinho ou na parede e alinha com as peças perto; Alt atravessa, ↑ sobe</dd>
                <dt><kbd class="m-tecla">Ctrl + arrastar</kbd></dt><dd>no fundo, seleciona por janela (para a esquerda, cruzando)</dd>
                <dt><kbd class="m-tecla">M</kbd></dt><dd>mover; Ctrl no 1º clique copia</dd>
                <dt><kbd class="m-tecla">Q</kbd></dt><dd>girar 90° em volta do canto clicado (o canto fica parado)</dd>
                <dt><kbd class="m-tecla">P</kbd></dt><dd>empurrar/puxar uma face: só as peças selecionadas, ou o móvel inteiro sem seleção</dd>
                <dt><kbd class="m-tecla">T</kbd></dt><dd>trena</dd>
                <dt><kbd class="m-tecla">E</kbd></dt><dd>apagar</dd>
                <dt><kbd class="m-tecla">O</kbd> <kbd class="m-tecla">H</kbd></dt><dd>orbitar, mover a vista</dd>
                <dt><kbd class="m-tecla">Número + Enter</kbd></dt><dd>medida exata na caixa de Medidas</dd>
                <dt><kbd class="m-tecla">Setas</kbd></dt><dd>no Mover, travam o eixo: → vermelho, ← verde, ↑ azul</dd>
              </dl>
              <p class="m-menu__titulo">Elemento</p>
              <dl>
                <dt><kbd class="m-tecla">A</kbd></dt><dd>montar móvel (a partir da chapa selecionada)</dd>
                <dt><kbd class="m-tecla">B</kbd> <kbd class="m-tecla">/</kbd></dt><dd>biblioteca de itens da casa, busca na biblioteca</dd>
                <dt><kbd class="m-tecla">C</kbd></dt><dd>texturas do móvel (modal com a prévia, por parte)</dd>
                <dt><kbd class="m-tecla">G</kbd></dt><dd>criar componente (cópias mudam juntas)</dd>
                <dt><kbd class="m-tecla">Alt+H</kbd> <kbd class="m-tecla">Alt+I</kbd></dt><dd>ocultar, isolar (Alt+Shift+H mostra tudo)</dd>
                <dt><kbd class="m-tecla">{{ f.cliqueAbre ? '1 clique' : '2 cliques' }}</kbd></dt><dd>na porta ou gaveta, abre e fecha</dd>
                <dt><kbd class="m-tecla">2 cliques</kbd></dt><dd>no Ambiente, entra no móvel; no grupo, entra nele; na cama, abre a bicama</dd>
                <dt><kbd class="m-tecla">Botão direito</kbd></dt><dd>ações do elemento</dd>
                <dt><kbd class="m-tecla">Esc</kbd></dt><dd>cancela a operação; dentro do grupo, volta ao grupo; no móvel aberto pelo Ambiente, volta ao Ambiente; depois, limpa a seleção</dd>
              </dl>
            </div>
          </div>
        </div>
        <div class="montador__palco">
        <BarraFerramentas v-if="!store.montagem.aberta && !store.render.aberto" />
        <div class="montador__vista">
          <canvas
            ref="canvas"
            class="montador__cena"
            :class="`montador__cena--${f.ferramenta}`"
            aria-label="Vista 3D do móvel"
            @pointerdown="aoApertar"
            @pointermove="aoMover"
            @pointerup="aoSoltar"
            @pointercancel="aoSoltar"
            @wheel="aoRolar"
            @contextmenu="aoMenu"
            @dblclick="aoDuploClique"
            @dragover="aoArrastarItem"
            @dragleave="soltarAqui = false"
            @drop="aoSoltarItem"
          />
          <p v-if="soltarAqui" class="montador__soltar" aria-hidden="true">Solte para pôr aqui</p>
          <CamadaVista v-if="!store.render.aberto" :projetar="projetarNaTela" :janela="janela" :rotulo-guia="rotuloDaGuia" />
          <div v-if="store.render.aberto && estadoRender.fase !== 'previa'" class="montador__progresso" role="status">
            <span class="montador__barra"><span :style="{ width: `${Math.min(100, (estadoRender.amostras / Math.max(1, estadoRender.alvo)) * 100)}%` }" /></span>
            <span>{{ estadoRender.fase === 'pronto' ? `Pronto em ${mmss(estadoRender.ms)}` : `${estadoRender.amostras} de ${estadoRender.alvo} amostras · ${mmss(estadoRender.ms)}` }}</span>
          </div>
          <p class="montador__aviso" role="status" aria-live="polite">{{ store.aviso }}</p>
          <ul v-if="store.comParedes && store.batidas.length && !store.montagem.aberta && !store.render.aberto" class="montador__batidas" aria-label="Batidas nas portas e janelas">
            <li v-for="(b, i) in store.batidas" :key="i">{{ b.texto }}</li>
          </ul>
        </div>
        </div>
        <BarraStatus v-if="!store.montagem.aberta && !store.render.aberto" />
      </section>

      <PainelTexturas />
    </div>

    <MenuContexto v-if="menu" v-bind="menu" @fechar="menu = null" />
    <JanelaProducao v-if="store.producao.aberta" />
    <ImpressaoProducao v-if="store.impressao" />
    <JanelaSalvar v-if="store.salvar.aberta" />
    <JanelaAR v-if="store.ar.aberta" />
    <JanelaPlanta v-if="planta.aberta" />
    <JanelaModelo v-if="store.janelaModelo" />
    <JanelaMontarMovel v-if="store.montarMovel.aberto" />
  </main>
</template>

<style scoped>
.montador {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  font-size: 14px;
  color: var(--texto);
  background: var(--fundo);
}
.montador__topo {
  height: var(--altura-topo);
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  background: var(--trilho);
  border-bottom: 1px solid var(--linha);
}
.montador__trilha {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
}
.montador__elo {
  font: inherit;
  color: var(--texto-suave);
  background: transparent;
  border: 0;
  border-radius: var(--raio);
  padding: 2px 4px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, color var(--tempo) ease;
}
.montador__elo:hover {
  color: var(--destaque);
  background: var(--montador-hover);
}
.montador__elo:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.montador__meio {
  color: var(--texto-suave);
}
.montador__sep {
  color: var(--linha);
  font-size: 20px;
  font-weight: 300;
}
.montador__aqui {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
}
.montador__espaco {
  flex: 1;
}
.montador__dica {
  overflow: hidden;
  color: var(--texto-suave);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.montador__progresso {
  position: absolute;
  bottom: 12px;
  left: 50%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border: 1px solid var(--linha);
  border-radius: 999px;
  background: var(--cartao);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
}
.montador__barra {
  width: 160px;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--superficie);
}
.montador__barra span {
  display: block;
  height: 100%;
  background: var(--destaque);
}
.montador__soltar {
  position: absolute;
  top: 12px;
  left: 50%;
  margin: 0;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--texto);
  color: var(--cartao);
  font-size: 12px;
  transform: translateX(-50%);
  pointer-events: none;
}
.montador__corpo {
  flex: 1;
  min-height: 0;
  display: flex;
}
.montador__submenu {
  display: flex;
  min-height: 0;
}
.montador__centro {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.montador__faixa {
  container: faixa / inline-size;
  height: var(--montador-faixa);
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  background: var(--cartao);
  border-bottom: 1px solid var(--linha);
  position: relative;
  z-index: 3;
}
.montador__grupo {
  display: inline-flex;
}
.montador__grupo > :deep(.botao) {
  border-radius: 0;
  margin-left: -1px;
}
.montador__grupo > :deep(.botao:first-child) {
  margin-left: 0;
  border-radius: var(--raio) 0 0 var(--raio);
}
.montador__grupo > :deep(.botao:last-child) {
  border-radius: 0 var(--raio) var(--raio) 0;
}
.montador__grupo > :deep(.botao:hover:not(:disabled)) {
  position: relative;
  transform: none;
  box-shadow: none;
}
.montador__zoom {
  width: 56px;
  padding: 0;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.montador__ajuda {
  position: relative;
}
/* G6 (aprovado 17/12): a faixa nunca passa por baixo dos painéis. Adicionar e o switch ficam sempre;
   o resto vira ícone e, sem espaço, vai para o "Mais". Os textos dos botões não mudam (ficam no title). */
.faixa__vista {
  display: flex;
  align-items: center;
  gap: 8px;
}
.montador__mais {
  position: relative;
  display: none;
}
.montador__mais-menu {
  top: calc(100% + 4px);
  right: 0;
  width: 280px;
}
.montador__mais-zoom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 4px 16px;
}
.faixa__no-mais-historico,
.faixa__no-mais-biblioteca {
  display: none;
}
@container faixa (max-width: 920px) {
  .montador__faixa :deep(.faixa__rotulo) {
    display: none;
  }
}
@container faixa (max-width: 780px) {
  .faixa__vista,
  .faixa__ajuda {
    display: none;
  }
  .montador__mais {
    display: block;
  }
}
@container faixa (max-width: 620px) {
  .faixa__historico {
    display: none;
  }
  .faixa__no-mais-historico {
    display: block;
  }
}
@container faixa (max-width: 560px) {
  .montador__faixa :deep(.faixa__rotulo-estreita),
  .faixa__biblioteca {
    display: none;
  }
  .faixa__no-mais-biblioteca {
    display: flex;
  }
}
.montador__atalhos {
  top: calc(100% + 4px);
  right: 0;
  width: 320px;
}
.montador__atalhos dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 12px;
  align-items: center;
  margin: 0;
  padding: 4px 16px 8px;
  font-size: 13px;
}
.montador__atalhos dd {
  margin: 0;
  color: var(--texto-suave);
}
.montador__palco {
  flex: 1;
  min-height: 0;
  display: flex;
}
.montador__vista {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--montador-cena-fundo);
}
.montador__cena {
  width: 100%;
  height: 100%;
  display: block;
  cursor: grab;
  touch-action: none;
}
.montador__cena:active {
  cursor: grabbing;
}
.montador__cena--mover,
.montador__cena--trena,
.montador__cena--empurrar,
.montador__cena--girar {
  cursor: crosshair;
}
.montador__cena--apagar {
  cursor: not-allowed;
}
.montador__cena--deslocar {
  cursor: move;
}
.montador__atalhos {
  max-height: calc(100vh - 140px);
  overflow-y: auto;
  width: 380px !important;
}
.montador__nav {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 8px 8px;
  padding: 8px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.montador__nav span {
  flex: 1;
  display: grid;
  gap: 2px;
}
.montador__nav small {
  color: var(--texto-suave);
  font-size: 12px;
}
.montador__aviso {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  margin: 0;
  font-size: 14px;
  color: var(--texto);
  background: var(--cartao);
  border-radius: var(--raio);
  padding: 8px 16px;
  box-shadow: var(--montador-sombra);
  animation: m-abrir var(--tempo) var(--curva) both;
}
.montador__aviso:empty {
  display: none;
}
@media (prefers-reduced-motion: reduce) {
  .montador__elo {
    transition: none;
  }
  .montador__aviso {
    animation: none;
  }
}

.montador__batidas {
  position: absolute;
  top: 12px;
  right: 12px;
  max-width: 340px;
  margin: 0;
  padding: 8px 12px 8px 26px;
  border: 1px solid var(--montador-erro);
  border-radius: var(--raio);
  background: var(--superficie);
  color: var(--texto);
  font-size: 12px;
  box-shadow: var(--sombra-flutuante);
  pointer-events: none;
}
.montador__batidas li::marker {
  color: var(--montador-erro);
}
</style>
