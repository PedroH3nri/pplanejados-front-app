<script setup>
// Montador em tela cheia: 3D, menu flutuante do elemento, adicionar, arrastar, teclado e menu do botão direito.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { obterOrcamento, projetoDaVersao } from '@/modules/orcamentos/services/orcamentos'
import { projetoVazio, useProjetoStore } from '../stores/projeto.js'
import { abrirMovelSalvo } from '../services/moveisSalvos.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { criarCena } from '../nucleo/cena.js'
import { aplicarZoom, cameraInicial, enquadrar, girar, precisaEnquadrar } from '../nucleo/camera.js'
import { arrastarComIma, caixaDe, facesDeEncosto, imaNaParede, PASSO, PASSO_FINO, pontosGuia } from '../nucleo/edicao.js'
import PainelElemento from '../components/PainelElemento.vue'
import MenuContexto from '../components/MenuContexto.vue'
import MenuAdicionar from '../components/MenuAdicionar.vue'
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

const store = useProjetoStore()
const planta = usePlantaStore()
const canvas = ref(null)
const cam = ref(cameraInicial())
const menu = ref(null)
const rotuloGuia = ref(null)
let cena = null
let gesto = null
let apagaAviso = null
const SETAS = { ArrowUp: ['y', 1], ArrowDown: ['y', -1], ArrowLeft: ['x', -1], ArrowRight: ['x', 1] }

/** Peças que a vista precisa enquadrar (no Ambiente, as paredes também). */
function pecasVista() {
  if (!store.modoAmbiente) return store.pecas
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

/** Posição e texto da etiqueta da guia (x · y · z do canto do elemento). */
function atualizarRotulo() {
  const c = caixaSelecao()
  if (!c || !cena) return (rotuloGuia.value = null)
  const pt = cena.projetar([(c.x0 + c.x1) / 2, c.y0, (c.z0 + c.z1) / 2])
  rotuloGuia.value = { x: pt.x, y: pt.y, texto: `x ${Math.round(c.x0)} · y ${Math.round(c.y0)} · z ${Math.round(c.z0)}` }
}

/** Redesenha com a câmera atual. */
function render() {
  cena?.aplicarCamera(cam.value)
  atualizarRotulo()
}

/** A fita de LED está acesa? (com sensor, só quando alguma porta do elemento está aberta) */
const acesa = (p) => !p.sensor || (store.abertas[p.el] || []).length > 0

/** Redesenha as peças com a seleção atual. */
function redesenhar() {
  const vm = store.vistaMontagem
  cena?.selecionar(vm ? [] : store.selecao)
  cena?.desenhar(vm ? store.pecas.filter(vm.visivel) : store.pecas, (p) => store.estaAberta(p), vm?.destaque, acesa)
  cena?.guiaMovimento(vm ? null : caixaSelecao())
  render()
}

/** Começa a mover a seleção só no eixo da seta da guia. */
function apertarGuia(ev, nome) {
  const [ax, ay] = cena.eixosTela()[{ x: 0, y: 1, z: 2 }[nome]]
  const origem = Object.fromEntries(store.selecionados.map((el) => [el.id, { x: el.x, y: el.y, z: el.z }]))
  gesto = { modo: 'mover', id: store.selecao[0], x: ev.clientX, y: ev.clientY, origem, eixo: { nome, ax, ay }, guia: nome, moveu: false }
  store.guardar()
}

/** Duplo clique na porta ou gaveta: abre ou fecha. */
function aoDuploClique(ev) {
  const hit = cena.pegar(ev.clientX, ev.clientY)
  if (hit) store.alternarAbertura(hit)
}

/** Botão esquerdo: na peça seleciona e prepara o arraste; no fundo vazio gira a vista. */
function aoApertar(ev) {
  if (ev.button !== 0) return
  ev.currentTarget.setPointerCapture(ev.pointerId)
  const eixoGuia = !store.montagem.aberta && store.selecao.length ? cena.pegarGuia(ev.clientX, ev.clientY) : null
  if (eixoGuia) return apertarGuia(ev, eixoGuia)
  const hit = cena.pegar(ev.clientX, ev.clientY)
  if (store.montagem.aberta) {
    if (hit && store.vistaMontagem?.destaque(hit)) store.focarPeca(hit.id)
    gesto = { modo: 'girar', x: ev.clientX, y: ev.clientY, cam: cam.value }
    return
  }
  if (!hit) {
    if (store.modoAmbiente) store.selecionarMovel(null)
    else if (!ev.shiftKey) store.selecionar(null)
    gesto = { modo: 'girar', x: ev.clientX, y: ev.clientY, cam: cam.value }
    return
  }
  if (store.modoAmbiente) store.selecionarMovel(hit.movel)
  else if (ev.shiftKey) store.selecionar(hit.el, true)
  else if (!store.selecao.includes(hit.el)) store.selecionar(hit.el)
  const origem = Object.fromEntries(store.selecionados.map((el) => [el.id, { x: el.x, y: el.y, z: el.z }]))
  const caixa = store.modoAmbiente ? caixaDasPecas(store.pecas.filter((p) => origem[p.el] && !SEM_ENCOSTO.includes(p.g))) : null
  const faces = caixa ? facesDeEncosto(store.projeto.amb?.planta, store.ambiente) : null
  gesto = { modo: 'mover', id: hit.el, x: ev.clientX, y: ev.clientY, origem, eixo: null, fundo: ev.shiftKey, caixa, faces }
}

const SEM_ENCOSTO = ['cooktop', 'queimador', 'cuba', 'rodabanca']

/** Caixa que envolve as peças que vão se mover (null sem peças). */
function caixaDasPecas(ps) {
  if (!ps.length) return null
  const r = (k, f) => f(...ps.map((p) => p[k]))
  return { x0: r('x0', Math.min), x1: r('x1', Math.max), z0: r('z0', Math.min), z1: r('z1', Math.max) }
}

/** Eixo do ambiente mais próximo do movimento do mouse na tela (com Shift, inclui a profundidade). */
function eixoDoMovimento(dx, dy, comZ) {
  const telas = cena.eixosTela()
  const nomes = comZ ? ['x', 'y', 'z'] : ['x', 'y']
  let melhor = null
  for (const [i, nome] of ['x', 'y', 'z'].entries()) {
    if (!nomes.includes(nome)) continue
    const [ax, ay] = telas[i]
    const tam = Math.hypot(ax, ay) || 1
    const proj = Math.abs((dx * ax + dy * ay) / tam)
    if (!melhor || proj > melhor.proj) melhor = { nome, ax, ay, proj }
  }
  return melhor
}

/** Gira a vista ou move a peça no eixo mais próximo, com ímã nas bordas. */
function aoMover(ev) {
  if (!gesto) {
    const sobre = store.selecao.length ? cena?.pegarGuia(ev.clientX, ev.clientY) : null
    cena?.realcarEixo(sobre || store.eixoTeclado)
    ev.currentTarget.style.cursor = sobre ? 'pointer' : ''
    if (sobre) render()
    return
  }
  const dx = ev.clientX - gesto.x, dy = ev.clientY - gesto.y
  if (gesto.modo === 'girar') {
    cam.value = girar(gesto.cam, dx, dy)
    render()
    return
  }
  if (!gesto.eixo) {
    if (Math.hypot(dx, dy) < 4) return
    gesto.eixo = eixoDoMovimento(dx, dy, gesto.fundo || ev.shiftKey)
    store.guardar()
  }
  gesto.moveu ||= Math.hypot(dx, dy) >= 4
  const { nome, ax, ay } = gesto.eixo
  const mm = (dx * ax + dy * ay) / (ax * ax + ay * ay)
  const base = gesto.origem[gesto.id][nome]
  let alvo = arrastarComIma(store.projeto.elementos, gesto.id, nome, base + mm)
  const encosto = gesto.caixa && imaNaParede(gesto.caixa, nome, alvo - base, gesto.faces)
  if (encosto) alvo = base + encosto.delta
  const delta = alvo - base
  store.aplicar((p) => {
    for (const el of p.elementos) if (gesto.origem[el.id]) el[nome] = Math.max(nome === 'y' ? 0 : -50000, gesto.origem[el.id][nome] + delta)
  })
  store.avisar(encosto ? 'Encostado na parede' : `${{ x: 'Da esquerda', y: 'Do chão', z: 'Da parede' }[nome]}: ${alvo} mm`)
}

/** Termina o gesto; um clique na seta da guia (sem arrastar) faz as setas do teclado andarem naquele eixo. */
function aoSoltar() {
  if (gesto?.guia && !gesto.moveu) {
    store.passado.pop()
    store.escolherEixo(store.eixoTeclado === gesto.guia ? null : gesto.guia)
  }
  gesto = null
}

/** Zoom pela roda: um clique por evento de roda, proporcional no trackpad. */
function aoRolar(ev) {
  ev.preventDefault()
  cam.value = aplicarZoom(cam.value, -ev.deltaY / 120)
  render()
}

/** Volta ao enquadramento das peças. */
function enquadrarAgora() {
  cam.value = enquadrar(cam.value, pecasVista())
  render()
}

/** Botão direito: seleciona a peça (se preciso) e abre o menu compacto de ações. */
function aoMenu(ev) {
  ev.preventDefault()
  if (store.montagem.aberta) return
  const hit = cena.pegar(ev.clientX, ev.clientY)
  if (hit && !store.selecao.includes(hit.el)) store.selecionar(hit.el)
  const tem = store.selecao.length > 0
  const chapa = store.ativo?.tipo === 'painel' || store.ativo?.tipo === 'barra'
  const frente = hit && (hit.porta || hit.gaveta) ? hit : null
  menu.value = {
    x: ev.clientX,
    y: ev.clientY,
    acoes: [
      ...(frente ? [{ rotulo: `${store.estaAberta(frente) ? 'Fechar' : 'Abrir'} ${frente.porta ? 'porta' : 'gaveta'}`, atalho: '2 cliques', fazer: () => store.alternarAbertura(frente) }] : []),
      { rotulo: 'Girar 90°', separar: !!frente, atalho: 'R', desabilitado: !tem, fazer: store.girarSelecao },
      ...(chapa ? [{ rotulo: store.ativo.tipo === 'barra' ? 'Mudar a direção da barra' : store.ativo.orient === 'horizontal' ? 'Levantar a chapa' : 'Deitar a chapa', atalho: 'D', fazer: store.deitarSelecao }] : []),
      { rotulo: 'Copiar', atalho: 'Ctrl+C', separar: true, desabilitado: !tem, fazer: store.copiarSelecao },
      { rotulo: 'Colar ao lado', atalho: 'Ctrl+V', desabilitado: !store.clip, fazer: store.colarClip },
      { rotulo: 'Duplicar', atalho: 'Ctrl+D', desabilitado: !tem, fazer: store.duplicarSelecao },
      { rotulo: 'Apagar elemento', atalho: 'Del', separar: true, desabilitado: !tem, fazer: store.apagarSelecao, dica: 'Apaga o(s) elemento(s) selecionado(s)' },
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

/** Abre a janela Salvar no orçamento com a foto da vista atual. */
function salvarNoOrcamento() {
  store.selecionar(null)
  redesenhar()
  render()
  store.abrirSalvar(cena?.foto() || null)
}

/** Abre a janela AR na obra com a foto da vista atual. */
function abrirAR() {
  store.selecionar(null)
  redesenhar()
  render()
  const fotoDe = (movel) => cena?.foto({ semParedes: true, movel }) || null
  store.abrirAR(fotoDe(store.moveis.length > 1 ? store.movelSel || store.moveis[0].id : null), fotoDe)
}

/** Atalhos do teclado (ignorados quando o foco está num campo). */
function aoTeclar(ev) {
  if (planta.aberta) return
  if (store.ar.aberta) {
    if (ev.key === 'Escape') store.fecharAR()
    return
  }
  if (store.salvar.aberta) {
    if (ev.key === 'Escape') store.fecharSalvar()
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
  const ctrl = ev.ctrlKey || ev.metaKey
  const k = ev.key.toLowerCase()
  const acao = ctrl
    ? { c: store.copiarSelecao, v: store.colarClip, d: store.duplicarSelecao, z: ev.shiftKey ? store.refazer : store.desfazer, y: store.refazer }[k]
    : { r: store.girarSelecao, d: store.deitarSelecao, delete: store.apagarSelecao, backspace: store.apagarSelecao, escape: () => (store.eixoTeclado ? store.escolherEixo(null) : store.selecionar(null)) }[k]
  if (acao) {
    ev.preventDefault()
    acao()
    return
  }
  const seta = SETAS[ev.key]
  if (!seta) return
  ev.preventDefault()
  if (!store.selecao.length) {
    cam.value = girar(cam.value, seta[0] === 'x' ? -seta[1] * 20 : 0, seta[0] === 'y' ? seta[1] * 20 : 0)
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

watch(() => [store.pecas, store.selecao, store.abertas, store.vistaMontagem], () => {
  redesenhar()
  if (!gesto && precisaEnquadrar(cam.value, pecasVista())) {
    cam.value = enquadrar(cam.value, pecasVista())
    render()
  }
})

watch(() => [store.modoAmbiente, store.ambiente], () => {
  cena?.paredes(store.modoAmbiente ? store.ambiente : null)
  enquadrarAgora()
})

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
  cam.value = enquadrar(cam.value, pecasVista())
  render()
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
    cam.value = enquadrar(cam.value, pecasVista())
    render()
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
  cam.value = enquadrar(cam.value, pecasVista())
  render()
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
    store.definirDestino({ orcamentoId: orc.id, codigo: orc.codigo, comodoId: c.id, comodoNome: c.nome, planta: c.planta || null, item: salvo?.item ?? null, nome: salvo?.nome ?? null, quantidade: salvo?.quantidade ?? 1 })
    redesenhar()
    cam.value = enquadrar(cam.value, pecasVista())
    render()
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
  cena = criarCena(canvas.value)
  cena.paredes(store.modoAmbiente ? store.ambiente : null)
  redesenhar()
  cam.value = enquadrar(cam.value, pecasVista())
  render()
  window.addEventListener('resize', render)
  window.addEventListener('keydown', aoTeclar)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', render)
  window.removeEventListener('keydown', aoTeclar)
  clearTimeout(apagaAviso)
  cena?.destruir()
})
</script>

<template>
  <main class="montador">
    <canvas
      ref="canvas"
      class="montador__cena"
      aria-label="Vista 3D do móvel"
      @pointerdown="aoApertar"
      @pointermove="aoMover"
      @pointerup="aoSoltar"
      @pointercancel="aoSoltar"
      @wheel="aoRolar"
      @contextmenu="aoMenu"
      @dblclick="aoDuploClique"
    />
    <div v-if="rotuloGuia" class="montador__rotulo" :style="{ left: `${rotuloGuia.x}px`, top: `${rotuloGuia.y + 34}px` }">{{ rotuloGuia.texto }}</div>
    <BotaoMontador class="montador__sair" :title="store.destino ? `Sair e voltar ao ${store.destino.codigo}` : 'Sair do montador'" @click="sair">← Sair<span v-if="store.destino"> · {{ store.destino.codigo }} · {{ store.destino.comodoNome }}</span></BotaoMontador>
    <div class="montador__barra">
      <MenuAdicionar @adicionar="store.adicionar" />
      <MenuMoveisSalvos />
      <BotaoMontador :disabled="!store.podeDesfazer" title="Desfazer (Ctrl+Z)" @click="store.desfazer()">↶</BotaoMontador>
      <BotaoMontador :disabled="!store.podeRefazer" title="Refazer (Ctrl+Y)" @click="store.refazer()">↷</BotaoMontador>
      <BotaoMontador :aria-pressed="store.modoAmbiente" @click="alternarAmbiente">{{ store.modoAmbiente ? 'Voltar ao móvel' : 'Ambiente' }}</BotaoMontador>
      <BotaoMontador :disabled="!store.projeto.elementos.length" :aria-pressed="store.montagem.aberta" @click="store.montagem.aberta ? store.sairMontagem() : store.mostrarProducao()">Produção e montagem</BotaoMontador>
      <BotaoMontador :disabled="!store.projeto.elementos.length" @click="abrirAR">AR na obra</BotaoMontador>
      <BotaoMontador @click="enquadrarAgora">Zoom {{ Math.round(cam.zoom * 100) }}% · enquadrar</BotaoMontador>
      <BotaoMontador primario :disabled="!store.projeto.elementos.length" @click="salvarNoOrcamento">Salvar no orçamento</BotaoMontador>
    </div>
    <PainelMontagem v-if="store.montagem.aberta" />
    <PainelAmbiente v-else-if="store.modoAmbiente" @planta="abrirPlanta" />
    <PainelElemento v-else />
    <PainelTexturas />
    <p class="montador__aviso" role="status" aria-live="polite">{{ store.aviso }}</p>
    <p class="montador__dica">Clique seleciona · arraste a peça ou as setas coloridas da guia para mover (vermelha largura, verde altura, azul profundidade) · clique numa seta para o teclado andar nela · fundo gira · 2 cliques abre porta/gaveta · botão direito: ações</p>
    <MenuContexto v-if="menu" v-bind="menu" @fechar="menu = null" />
    <JanelaProducao v-if="store.producao.aberta" />
    <ImpressaoProducao v-if="store.impressao" />
    <JanelaSalvar v-if="store.salvar.aberta" />
    <JanelaAR v-if="store.ar.aberta" />
    <JanelaPlanta v-if="planta.aberta" />
  </main>
</template>

<style scoped>
.montador {
  position: fixed;
  inset: 0;
  background: var(--cartao);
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
.montador__barra {
  position: absolute;
  top: var(--montador-espaco);
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  gap: calc(var(--montador-espaco) / 2);
  padding: calc(var(--montador-espaco) / 2);
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  box-shadow: var(--montador-sombra);
}
.montador__barra :deep(.botao) {
  white-space: nowrap;
}
.montador__sair {
  position: absolute;
  top: var(--montador-espaco);
  left: var(--montador-espaco);
  box-shadow: var(--montador-sombra);
}
.montador__rotulo {
  position: absolute;
  transform: translateX(-50%);
  pointer-events: none;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--texto);
  background: var(--superficie);
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
  padding: 2px 8px;
  white-space: nowrap;
}
.montador__aviso {
  position: absolute;
  bottom: calc(var(--montador-espaco) * 3);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  font-size: 13px;
  color: var(--texto);
  background: var(--superficie);
  border-left: 3px solid var(--montador-guia);
  border-radius: var(--raio-cartao);
  padding: 6px 12px;
  box-shadow: var(--montador-sombra);
}
.montador__aviso:empty {
  display: none;
}
.montador__dica {
  position: absolute;
  bottom: calc(var(--montador-espaco) / 2);
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  font-size: 11px;
  color: var(--texto-suave);
  white-space: nowrap;
}
</style>
