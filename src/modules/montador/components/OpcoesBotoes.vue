<script setup>
// Grupo de botões de escolha única (rádio), usado nos painéis do montador.
defineProps({ opcoes: { type: Array, required: true }, modelValue: { type: [String, Number, Boolean], default: null }, rotulo: { type: String, required: true } })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="opcoes" role="radiogroup" :aria-label="rotulo">
    <button v-for="[v, t] in opcoes" :key="String(v)" type="button" role="radio" :aria-checked="modelValue === v" class="opcoes__item" @click="emit('update:modelValue', v)">{{ t }}</button>
  </div>
</template>

<style scoped>
.opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.opcoes__item {
  font: inherit;
  font-size: 12px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 4px 8px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease, transform var(--tempo) ease;
}
.opcoes__item:hover {
  border-color: var(--montador-destaque);
  color: var(--montador-destaque);
  transform: translateY(-1px);
}
.opcoes__item:active {
  transform: scale(0.97);
}
.opcoes__item:focus-visible {
  outline: 2px solid var(--montador-destaque);
  outline-offset: 2px;
}
.opcoes__item[aria-checked='true'] {
  color: var(--cartao);
  background: var(--montador-destaque);
  border-color: var(--montador-destaque);
}
@media (prefers-reduced-motion: reduce) {
  .opcoes__item {
    transition: none;
  }
  .opcoes__item:hover,
  .opcoes__item:active {
    transform: none;
  }
}
</style>
