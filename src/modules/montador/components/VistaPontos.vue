<script setup>
// Parede vista de frente, na mesma escala na largura e na altura, com cada ponto no tamanho real e a zona morta
// pontilhada em volta. No painel, clicar num ponto abre o modal dele; no modal, mostra o ponto em edição, que pode
// ser arrastado (ou movido pelas setas), com as guias de alinhamento e as cotas até os vizinhos.
import { computed, ref } from 'vue'
import { ABERTURAS, COR_PONTO, PONTOS } from '../nucleo/desenhoPlanta.js'
import { LETRAS, alturaCanto, paredes } from '../nucleo/planta.js'
import { tamanhoDoPonto } from '../nucleo/pontosParede.js'

const props = defineProps({
  planta: { type: Object, required: true },
  parede: { type: Number, required: true },
  rascunho: { type: Object, default: null },
  clicavel: { type: Boolean, default: false },
  arrastavel: { type: Boolean, default: false },
  grande: { type: Boolean, default: false },
  destaque: { type: String, default: null },
  guias: { type: Array, default: () => [] },
  cotas: { type: Array, default: () => [] },
})
const emit = defineEmits(['ponto', 'arrastar', 'soltar'])
const svg = ref(null)
const arraste = ref(null)
const ENCAIXE_PX = 8

const w = computed(() => paredes(props.planta.cantos)[props.parede])
const L = computed(() => w.value.comprimento)
const h0 = computed(() => alturaCanto(props.planta, props.parede))
const h1 = computed(() => alturaCanto(props.planta, props.parede + 1))
const topo = computed(() => Math.max(h0.value, h1.value))
const margem = computed(() => Math.max(L.value, topo.value) * 0.04)
const vb = computed(() => `${-margem.value} ${-margem.value} ${L.value + 2 * margem.value} ${topo.value + 2 * margem.value}`)
const fs = computed(() => Math.max(L.value, topo.value) / 18)
const Y = (altura) => topo.value - altura
const contorno = computed(() => `0,${Y(0)} ${L.value},${Y(0)} ${L.value},${Y(h1.value)} 0,${Y(h0.value)}`)
const aberturas = computed(() => props.planta.aberturas.filter((o) => o.parede === props.parede).map((o) => {
  const base = o.tipo === 'janela' ? o.peitoril || 0 : 0
  return { id: o.id, x: o.x, y: Y(base + o.altura), w: o.largura, h: o.altura, rotulo: ABERTURAS[o.tipo] }
}))

/** Pontos da parede (com o rascunho do modal no lugar do ponto que ele edita). */
const pontos = computed(() => {
  const r = props.rascunho
  const lista = props.planta.pontos.filter((q) => q.parede === props.parede && PONTOS[q.tipo] && q.id !== r?.id).map((q) => ({ ...q, ...tamanhoDoPonto(q), atual: false, medido: !!q.ocupa }))
  if (r) lista.push({ ...r, atual: true, medido: true })
  return lista.map((q) => ({
    ...q,
    cor: `var(${COR_PONTO[q.tipo]})`,
    sigla: PONTOS[q.tipo].sigla,
    rot: `${PONTOS[q.tipo].rotulo}${q.medido ? '' : ' (tamanho a medir)'}`,
    caixa: { x: q.x - q.L / 2, y: Y(q.y + q.A / 2), w: q.L, h: q.A },
    zonaCaixa: q.zona > 0 ? { x: q.x - q.L / 2 - q.zona, y: Y(q.y + q.A / 2 + q.zona), w: q.L + 2 * q.zona, h: q.A + 2 * q.zona } : null,
  }))
})
const apagar = computed(() => !!props.rascunho)

/** Clique ou Enter num ponto do painel. */
const abrir = (q) => props.clicavel && !q.atual && emit('ponto', q.id)

/** Posição do ponteiro na parede, em mm (x da esquerda, altura do chão), e quantos mm valem 8 px na tela. */
function naParede(ev) {
  const m = svg.value.getScreenCTM(), p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse())
  return { x: p.x, y: Y(p.y), tol: ENCAIXE_PX / Math.abs(m.a || 1) }
}

/** Pega o ponto em edição para arrastar (guarda a distância entre o ponteiro e o centro). */
function pegar(ev, q) {
  if (!props.arrastavel || !q.atual) return
  ev.preventDefault()
  const p = naParede(ev)
  arraste.value = { dx: q.x - p.x, dy: q.y - p.y }
  ev.currentTarget.setPointerCapture?.(ev.pointerId)
}

/** Arrastando: manda o centro novo (Shift solta o encaixe). */
function mover(ev) {
  if (!arraste.value) return
  const p = naParede(ev)
  emit('arrastar', { x: p.x + arraste.value.dx, y: p.y + arraste.value.dy, tol: p.tol, encaixar: !ev.shiftKey })
}

/** Solta o ponto. */
function soltar() {
  if (!arraste.value) return
  arraste.value = null
  emit('soltar')
}

/** Setas movem o ponto em edição 10 mm (com Shift, 100 mm), sem encaixe. */
function seta(ev, q) {
  const passo = ev.shiftKey ? 100 : 10, d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] }[ev.key]
  if (!props.arrastavel || !q.atual || !d) return
  ev.preventDefault()
  emit('arrastar', { x: q.x + d[0], y: q.y + d[1], tol: 0, encaixar: false, teclado: true })
}
const mmTxt = (v) => Math.round(v).toLocaleString('pt-BR')
</script>

<template>
  <svg ref="svg" class="vp" :class="{ 'vp--arrastavel': arrastavel, 'vp--grande': grande }" :viewBox="vb" preserveAspectRatio="xMidYMid meet" role="img" :aria-label="`Parede ${LETRAS[parede]} vista de frente, com ${pontos.length} ${pontos.length === 1 ? 'ponto' : 'pontos'}`">
    <polygon class="vp__parede" :points="contorno" />
    <rect v-for="o in aberturas" :key="o.id" class="vp__vao" :class="{ 'vp__vao--destaque': o.id === destaque }" :x="o.x" :y="o.y" :width="o.w" :height="o.h"><title>{{ o.rotulo }}</title></rect>
    <g v-for="q in pontos" :key="q.id || 'novo'" class="vp__ponto" :class="{ 'vp__ponto--atual': q.atual, 'vp__ponto--apagado': apagar && !q.atual, 'vp__ponto--clicavel': clicavel, 'vp__ponto--a-medir': !q.medido, 'vp__ponto--arrasta': arrastavel && q.atual, 'vp__ponto--pego': arraste && q.atual }" :tabindex="clicavel || (arrastavel && q.atual) ? 0 : undefined" :role="clicavel ? 'button' : arrastavel && q.atual ? 'slider' : undefined" :aria-label="clicavel ? `${q.rot}: abrir os dados` : arrastavel && q.atual ? `${q.rot}: arraste ou use as setas para mover` : undefined" @click="abrir(q)" @keydown.enter.prevent="abrir(q)" @keydown.space.prevent="abrir(q)" @keydown="seta($event, q)" @pointerdown="pegar($event, q)" @pointermove="mover" @pointerup="soltar" @pointercancel="soltar">
      <title>{{ q.rot }}</title>
      <rect v-if="q.zonaCaixa" class="vp__zona" :x="q.zonaCaixa.x" :y="q.zonaCaixa.y" :width="q.zonaCaixa.w" :height="q.zonaCaixa.h" />
      <rect class="vp__caixa" :x="q.caixa.x" :y="q.caixa.y" :width="q.caixa.w" :height="q.caixa.h" :style="{ fill: q.cor, stroke: q.cor }" />
      <circle v-if="clicavel" class="vp__alvo" :cx="q.x" :cy="Y(q.y)" :r="fs * 0.9" />
      <text class="vp__sigla" :x="q.x" :y="Y(q.y)" :font-size="fs" :style="{ fill: q.cor }" dy="0.35em">{{ q.sigla }}</text>
    </g>
    <g v-if="arraste" class="vp__guias" aria-hidden="true">
      <line v-for="(g, k) in guias.filter((g) => g.eixo === 'x')" :key="`x${k}`" :x1="g.v" :x2="g.v" :y1="-margem" :y2="topo + margem" />
      <line v-for="(g, k) in guias.filter((g) => g.eixo === 'y')" :key="`y${k}`" :x1="-margem" :x2="L + margem" :y1="Y(g.v)" :y2="Y(g.v)" />
      <g v-for="(c, k) in cotas.filter((c) => c.g > 1)" :key="`c${k}`" class="vp__cota" :class="{ 'vp__cota--igual': guias.some((g) => g.eixo === 'espaco') }">
        <line :x1="c.de" :x2="c.ate" :y1="Y(c.y)" :y2="Y(c.y)" />
        <text :x="(c.de + c.ate) / 2" :y="Y(c.y)" :font-size="fs * 0.8" dy="-0.4em">{{ mmTxt(c.g) }}</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.vp { display: block; width: 100%; height: auto; max-height: 220px; background: var(--superficie); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); }
/* na janela do ponto a prévia ocupa a maior parte da janela */
.vp--grande { max-height: min(62vh, 560px); min-height: 420px; }
@media (max-width: 800px) { .vp--grande { min-height: 260px; } }
.vp__parede { fill: var(--cartao); stroke: var(--texto-suave); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.vp__vao { fill: var(--superficie); stroke: var(--linha); stroke-width: 1; vector-effect: non-scaling-stroke; }
.vp__vao--destaque { fill: var(--destaque-suave); stroke: var(--destaque); stroke-width: 2.5; }
.vp__zona { fill: none; stroke: var(--alerta); stroke-width: 1.5; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
.vp__caixa { fill-opacity: 0.25; stroke-width: 1.5; vector-effect: non-scaling-stroke; transition: fill-opacity var(--tempo) ease; }
.vp__sigla { font-weight: 600; text-anchor: middle; paint-order: stroke; stroke: var(--cartao); stroke-width: 3px; pointer-events: none; }
.vp__alvo { fill: transparent; }
.vp__ponto { transition: opacity var(--tempo) ease; }
.vp__ponto--apagado { opacity: 0.35; }
.vp__ponto--atual .vp__caixa { fill-opacity: 0.45; stroke-width: 2.5; }
.vp__ponto--a-medir .vp__caixa { stroke-dasharray: 2 2; }
.vp__ponto--clicavel { cursor: pointer; outline: none; }
.vp--arrastavel { touch-action: none; }
.vp__ponto--arrasta { cursor: grab; outline: none; }
.vp__ponto--arrasta:hover .vp__caixa, .vp__ponto--arrasta:focus-visible .vp__caixa { fill-opacity: 0.6; }
.vp__ponto--pego { cursor: grabbing; }
.vp__guias line { stroke: var(--destaque); stroke-width: 1; stroke-dasharray: 4 3; vector-effect: non-scaling-stroke; }
.vp__cota line { stroke-dasharray: none; stroke: var(--texto-suave); }
.vp__cota text { fill: var(--texto-suave); font-weight: 600; text-anchor: middle; paint-order: stroke; stroke: var(--cartao); stroke-width: 3px; }
.vp__cota--igual line { stroke: var(--destaque); }
.vp__cota--igual text { fill: var(--destaque); }
.vp__ponto--clicavel:hover .vp__caixa, .vp__ponto--clicavel:focus-visible .vp__caixa { fill-opacity: 0.5; stroke: var(--destaque) !important; stroke-width: 2.5; }
@media (prefers-reduced-motion: reduce) {
  .vp__caixa, .vp__alvo { fill: transparent; }
.vp__ponto { transition: none; }
}
</style>
