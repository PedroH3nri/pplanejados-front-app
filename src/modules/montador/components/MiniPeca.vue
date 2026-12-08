<script setup>
// Miniatura do móvel com a peça destacada no lugar (etiqueta e plano de montagem).
import { computed } from 'vue'
import { miniatura } from '../nucleo/desenhos.js'

const props = defineProps({ pecas: { type: Array, required: true }, el: { type: String, required: true }, id: { type: String, required: true }, tamanho: { type: Number, default: 56 } })
const m = computed(() => miniatura(props.pecas, props.el, props.id))
</script>

<template>
  <svg v-if="m" class="mini" :viewBox="m.vb" :width="tamanho" :height="tamanho" aria-hidden="true">
    <path :d="m.caminho" class="mini__base" :stroke-width="m.traco" />
    <polygon v-for="(pts, i) in m.alvo" :key="i" :points="pts" :class="`mini__alvo mini__alvo--${i}`" :stroke-width="m.traco * 1.6" />
  </svg>
</template>

<style scoped>
.mini {
  flex: none;
}
.mini__base {
  fill: none;
  stroke: var(--color-muted);
  opacity: 0.55;
}
.mini__alvo {
  stroke: var(--montador-destaque);
}
.mini__alvo--0 {
  fill: var(--montador-destaque);
}
.mini__alvo--1 {
  fill: color-mix(in srgb, var(--montador-destaque) 70%, var(--color-bg));
}
.mini__alvo--2 {
  fill: color-mix(in srgb, var(--montador-destaque) 80%, var(--color-text));
}
</style>
