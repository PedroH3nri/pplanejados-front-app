<script setup>
// Linha de resumo da barra lateral: rótulo, resumo de uma linha e, quando há, o estado (ok ou bloqueio).
// O clique abre o modal com os dados completos, para a barra mostrar só o resumo.
defineProps({
  rotulo: { type: String, required: true },
  resumo: { type: String, default: '' },
  estado: { type: String, default: '' },
})
defineEmits(['abrir'])
</script>

<template>
  <button type="button" class="lr" :class="estado && `lr--${estado}`" @click="$emit('abrir')">
    <span class="lr__textos">
      <b>{{ rotulo }}</b>
      <span v-if="resumo">{{ resumo }}</span>
    </span>
    <span v-if="estado" class="lr__estado" :aria-label="estado === 'ok' ? 'Tudo certo' : 'Tem o que conferir'" role="img">
      <svg v-if="estado === 'ok'" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" /></svg>
      <svg v-else viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.467.22a.749.749 0 0 1 .53-.22h6.006c.199 0 .389.079.53.22l4.247 4.247c.141.14.22.331.22.53v6.006a.749.749 0 0 1-.22.53l-4.247 4.247a.749.749 0 0 1-.53.22H4.997a.749.749 0 0 1-.53-.22L.22 11.533a.749.749 0 0 1-.22-.53V4.997c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.308v5.384L5.308 14.5h5.384l3.808-3.808V5.308L10.692 1.5ZM4 7.75A.75.75 0 0 1 4.75 7h6.5a.75.75 0 0 1 0 1.5h-6.5A.75.75 0 0 1 4 7.75Z" /></svg>
    </span>
    <svg class="lr__seta" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
  </button>
</template>

<style scoped>
.lr {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  cursor: pointer;
  transition: background-color var(--tempo) ease, border-color var(--tempo) ease, box-shadow var(--tempo) ease, transform var(--tempo) ease;
}
.lr:hover {
  background: var(--montador-hover);
  box-shadow: var(--sombra-botao);
  transform: translateY(-1px);
}
.lr:active {
  transform: translateY(0);
  box-shadow: none;
}
.lr:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 1px;
}
.lr__textos {
  display: grid;
  gap: 2px;
  flex: 1;
  min-width: 0;
}
.lr__textos span {
  overflow: hidden;
  font-size: 12px;
  color: var(--texto-suave);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.lr__estado {
  display: inline-flex;
}
.lr__estado svg,
.lr__seta {
  width: 16px;
  height: 16px;
  flex: none;
}
.lr--ok .lr__estado {
  color: var(--montador-ok);
}
.lr--bloqueio .lr__estado {
  color: var(--montador-erro);
}
.lr--aviso .lr__estado {
  color: var(--montador-alerta);
}
.lr__seta {
  color: var(--texto-suave);
}
@media (prefers-reduced-motion: reduce) {
  .lr,
  .lr:hover {
    transition: none;
    transform: none;
  }
}
</style>
