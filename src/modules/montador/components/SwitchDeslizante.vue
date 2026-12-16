<script setup>
// Grupo de opções em que só uma vale: a pílula branca corre até a opção clicada (180 ms; sem animação com
// prefers-reduced-motion). opcoes = [[valor, rótulo, título?], ...]. Usado no Planta / Móvel / Ambiente
// e nos seletores de luz e qualidade do render.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  opcoes: { type: Array, required: true },
  modelValue: { type: [String, Number, Boolean], default: null },
  rotulo: { type: String, required: true },
  bloco: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])
const grupo = ref(null)
const pilula = ref({ width: '0px', transform: 'translateX(0px)', opacity: 0 })
let observador = null

/** Põe a pílula embaixo da opção marcada. */
function mover() {
  const b = grupo.value?.querySelector("[aria-pressed='true']")
  pilula.value = b ? { width: `${b.offsetWidth}px`, transform: `translateX(${b.offsetLeft}px)`, opacity: 1 } : { ...pilula.value, opacity: 0 }
}

watch(() => [props.modelValue, props.opcoes], () => nextTick(mover), { deep: true })
onMounted(() => {
  mover()
  observador = new ResizeObserver(mover)
  observador.observe(grupo.value)
})
onBeforeUnmount(() => observador?.disconnect())
</script>

<template>
  <div ref="grupo" class="sd" :class="{ 'sd--bloco': bloco }" role="group" :aria-label="rotulo">
    <span class="sd__pilula" :style="pilula" aria-hidden="true" />
    <button v-for="[valor, texto, titulo] in opcoes" :key="String(valor)" type="button" :aria-pressed="modelValue === valor" :title="titulo" @click="emit('update:modelValue', valor)">{{ texto }}</button>
  </div>
</template>

<style scoped>
.sd {
  position: relative;
  display: inline-flex;
  height: 32px;
  background: var(--montador-sutil);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.sd--bloco {
  display: flex;
  width: 100%;
}
.sd--bloco button {
  flex: 1;
}
.sd__pilula {
  position: absolute;
  top: -1px;
  bottom: -1px;
  left: 0;
  border-radius: var(--raio);
  background: var(--cartao);
  box-shadow: 0 0 0 1px var(--linha);
  transition: transform 180ms var(--curva), width 180ms var(--curva), opacity var(--tempo) var(--curva);
  pointer-events: none;
}
.sd button {
  position: relative;
  margin: -1px 0;
  padding: 0 12px;
  font: inherit;
  font-size: 14px;
  white-space: nowrap;
  color: var(--texto-suave);
  background: transparent;
  border: 0;
  border-radius: var(--raio);
  cursor: pointer;
  transition: color var(--tempo) var(--curva), background-color var(--tempo) var(--curva);
}
.sd button:hover:not([aria-pressed='true']) {
  color: var(--texto);
  background: var(--montador-hover);
}
.sd button:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.sd button[aria-pressed='true'] {
  font-weight: 600;
  color: var(--texto);
}
@media (prefers-reduced-motion: reduce) {
  .sd__pilula,
  .sd button {
    transition: none;
  }
}
</style>
