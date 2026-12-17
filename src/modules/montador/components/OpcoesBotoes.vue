<script setup>
// Grupo de botões de escolha única (rádio), usado nos painéis do montador.
defineProps({ opcoes: { type: Array, required: true }, modelValue: { type: [String, Number, Boolean], default: null }, rotulo: { type: String, required: true }, desabilitadas: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="opcoes" role="radiogroup" :aria-label="rotulo">
    <button v-for="[v, t] in opcoes" :key="String(v)" type="button" role="radio" :aria-checked="modelValue === v" class="opcoes__item" :disabled="desabilitadas.includes(v)" @click="emit('update:modelValue', v)">{{ t }}</button>
  </div>
</template>

<style scoped>
/* Controle segmentado do GitHub: trilho cinza, opção marcada branca com borda. */
.opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 2px;
  background: var(--montador-sutil);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.opcoes__item {
  flex: 1 1 auto;
  min-height: 26px;
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: transparent;
  border: 0;
  border-radius: 5px;
  padding: 0 8px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.opcoes__item:disabled {
  cursor: not-allowed;
  opacity: var(--opacidade-desabilitado);
}
.opcoes__item:hover:not([aria-checked='true'], :disabled) {
  background: var(--montador-hover);
}
.opcoes__item:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.opcoes__item[aria-checked='true'] {
  font-weight: 600;
  color: var(--destaque);
  background: var(--cartao);
  box-shadow: 0 0 0 1px var(--destaque), var(--sombra-escolhido);
}
@media (prefers-reduced-motion: reduce) {
  .opcoes__item {
    transition: none;
  }
}
</style>
