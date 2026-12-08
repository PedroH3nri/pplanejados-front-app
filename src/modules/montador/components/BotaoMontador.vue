<script setup>
// Botão padrão do montador: sobe 1 px no hover, aperta ao clicar, anel de foco.
defineProps({ primario: { type: Boolean, default: false }, perigo: { type: Boolean, default: false } })
</script>

<template>
  <button type="button" class="botao" :class="{ 'botao--primario': primario, 'botao--perigo': perigo }"><slot /></button>
</template>

<style scoped>
.botao {
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 6px 12px;
  cursor: pointer;
  transition: background var(--tempo) ease, transform var(--tempo) ease, border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.botao:hover {
  background: var(--cartao);
  border-color: var(--texto);
  transform: translateY(-1px);
  box-shadow: var(--montador-sombra);
}
.botao:active {
  transform: scale(0.97);
}
.botao:focus-visible {
  outline: 2px solid var(--montador-destaque);
  outline-offset: 2px;
}
.botao--primario {
  color: var(--cartao);
  background: var(--montador-destaque);
  border-color: var(--montador-destaque);
}
.botao--primario:hover {
  background: var(--montador-destaque-hover);
  border-color: var(--montador-destaque-hover);
}
.botao--perigo:hover {
  color: var(--montador-guia);
  border-color: var(--montador-guia);
}
.botao:disabled,
.botao:disabled:hover {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}
.botao--primario:disabled:hover {
  background: var(--montador-destaque);
}
@media (prefers-reduced-motion: reduce) {
  .botao {
    transition: none;
  }
  .botao:hover,
  .botao:active {
    transform: none;
  }
}
</style>
