<script setup>
// Móvel em 3D simples com a peça da etiqueta em destaque; arrastar gira em volta do eixo vertical.
import { computed, ref } from 'vue'
import { vistaDaPeca } from '@/modules/montador/nucleo/desenhos.js'

const props = defineProps({ pecas: { type: Array, required: true }, el: { type: String, required: true }, id: { type: String, required: true }, explodido: { type: Boolean, default: false } })
const giro = ref(0.6)
const v = computed(() => vistaDaPeca(props.pecas, props.el, props.id, { giro: giro.value, explodido: props.explodido }))
let antes = null

/** Começa a girar com o dedo ou o mouse. */
function pegar(e) {
  antes = e.clientX
  e.currentTarget.setPointerCapture?.(e.pointerId)
}
/** Gira a vista conforme o arraste. */
function mover(e) {
  if (antes == null) return
  giro.value += (e.clientX - antes) / 120
  antes = e.clientX
}
/** Gira com as setas do teclado. */
function tecla(e) {
  if (e.key === 'ArrowLeft') giro.value -= 0.2
  else if (e.key === 'ArrowRight') giro.value += 0.2
}
</script>

<template>
  <div class="vp" tabindex="0" aria-label="Móvel com a peça em destaque. Arraste ou use as setas para girar." @pointerdown="pegar" @pointermove="mover" @pointerup="antes = null" @pointercancel="antes = null" @keydown="tecla">
    <svg v-if="v" :viewBox="v.vb" role="img" aria-hidden="true">
      <polygon v-for="(p, i) in v.polys" :key="i" :points="p.pontos" :class="`vp__${p.tipo}`" :stroke-width="v.traco" />
    </svg>
    <small>Peça em azul, as que encaixam nela em cinza</small>
  </div>
</template>

<style scoped>
.vp {
  position: relative;
  aspect-ratio: 1 / 1;
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  overflow: hidden;
  touch-action: none;
  cursor: grab;
  transition: box-shadow 0.18s var(--curva);
}
.vp:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.vp svg {
  display: block;
  width: 100%;
  height: 100%;
}
.vp small {
  position: absolute;
  left: 10px;
  bottom: 8px;
  font-size: 12px;
  color: var(--texto-suave);
}
polygon {
  stroke-linejoin: round;
}
.vp__alvo {
  fill: var(--montador-destaque);
  fill-opacity: 0.9;
  stroke: var(--montador-destaque-hover);
}
.vp__perto {
  fill: var(--texto-suave);
  fill-opacity: 0.22;
  stroke: var(--texto-suave);
  stroke-opacity: 0.7;
}
.vp__resto {
  fill: var(--texto-suave);
  fill-opacity: 0.06;
  stroke: var(--texto-suave);
  stroke-opacity: 0.35;
}
@media (prefers-reduced-motion: reduce) {
  .vp {
    transition: none;
  }
}
</style>
