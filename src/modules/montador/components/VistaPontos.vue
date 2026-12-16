<script setup>
// Parede vista de frente, na mesma escala na largura e na altura, com cada ponto no tamanho real e a zona morta
// pontilhada em volta. No painel, clicar num ponto abre o modal dele; no modal, mostra o ponto em edição.
import { computed } from 'vue'
import { ABERTURAS, COR_PONTO, PONTOS } from '../nucleo/desenhoPlanta.js'
import { LETRAS, alturaCanto, paredes } from '../nucleo/planta.js'
import { tamanhoDoPonto } from '../nucleo/pontosParede.js'

const props = defineProps({
  planta: { type: Object, required: true },
  parede: { type: Number, required: true },
  rascunho: { type: Object, default: null },
  clicavel: { type: Boolean, default: false },
})
const emit = defineEmits(['ponto'])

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
</script>

<template>
  <svg class="vp" :viewBox="vb" preserveAspectRatio="xMidYMid meet" role="img" :aria-label="`Parede ${LETRAS[parede]} vista de frente, com ${pontos.length} ${pontos.length === 1 ? 'ponto' : 'pontos'}`">
    <polygon class="vp__parede" :points="contorno" />
    <rect v-for="o in aberturas" :key="o.id" class="vp__vao" :x="o.x" :y="o.y" :width="o.w" :height="o.h"><title>{{ o.rotulo }}</title></rect>
    <g v-for="q in pontos" :key="q.id || 'novo'" class="vp__ponto" :class="{ 'vp__ponto--atual': q.atual, 'vp__ponto--apagado': apagar && !q.atual, 'vp__ponto--clicavel': clicavel, 'vp__ponto--a-medir': !q.medido }" :tabindex="clicavel ? 0 : undefined" :role="clicavel ? 'button' : undefined" :aria-label="clicavel ? `${q.rot}: abrir os dados` : undefined" @click="abrir(q)" @keydown.enter.prevent="abrir(q)" @keydown.space.prevent="abrir(q)">
      <title>{{ q.rot }}</title>
      <rect v-if="q.zonaCaixa" class="vp__zona" :x="q.zonaCaixa.x" :y="q.zonaCaixa.y" :width="q.zonaCaixa.w" :height="q.zonaCaixa.h" />
      <rect class="vp__caixa" :x="q.caixa.x" :y="q.caixa.y" :width="q.caixa.w" :height="q.caixa.h" :style="{ fill: q.cor, stroke: q.cor }" />
      <circle v-if="clicavel" class="vp__alvo" :cx="q.x" :cy="Y(q.y)" :r="fs * 0.9" />
      <text class="vp__sigla" :x="q.x" :y="Y(q.y)" :font-size="fs" :style="{ fill: q.cor }" dy="0.35em">{{ q.sigla }}</text>
    </g>
  </svg>
</template>

<style scoped>
.vp { display: block; width: 100%; height: auto; max-height: 220px; background: var(--superficie); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); }
.vp__parede { fill: var(--cartao); stroke: var(--texto-suave); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.vp__vao { fill: var(--superficie); stroke: var(--linha); stroke-width: 1; vector-effect: non-scaling-stroke; }
.vp__zona { fill: none; stroke: var(--alerta); stroke-width: 1.5; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
.vp__caixa { fill-opacity: 0.25; stroke-width: 1.5; vector-effect: non-scaling-stroke; transition: fill-opacity var(--tempo) ease; }
.vp__sigla { font-weight: 600; text-anchor: middle; paint-order: stroke; stroke: var(--cartao); stroke-width: 3px; pointer-events: none; }
.vp__alvo { fill: transparent; }
.vp__ponto { transition: opacity var(--tempo) ease; }
.vp__ponto--apagado { opacity: 0.35; }
.vp__ponto--atual .vp__caixa { fill-opacity: 0.45; stroke-width: 2.5; }
.vp__ponto--a-medir .vp__caixa { stroke-dasharray: 2 2; }
.vp__ponto--clicavel { cursor: pointer; outline: none; }
.vp__ponto--clicavel:hover .vp__caixa, .vp__ponto--clicavel:focus-visible .vp__caixa { fill-opacity: 0.5; stroke: var(--destaque) !important; stroke-width: 2.5; }
@media (prefers-reduced-motion: reduce) {
  .vp__caixa, .vp__alvo { fill: transparent; }
.vp__ponto { transition: none; }
}
</style>
