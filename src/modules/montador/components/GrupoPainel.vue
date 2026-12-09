<script setup>
// Seção recolhível da lateral (padrão GitHub): título com resumo, abre e fecha com animação.
// Quais grupos ficam abertos vale para todo elemento (o usuário não precisa reabrir a cada clique).
import { computed, reactive } from 'vue'

const props = defineProps({ chave: { type: String, required: true }, titulo: { type: String, required: true }, resumo: { type: String, default: '' }, aberto: { type: Boolean, default: false } })
const estado = abertos()
const ligado = computed(() => estado[props.chave] ?? props.aberto)

/** Abre ou fecha o grupo. */
const alternar = () => (estado[props.chave] = !ligado.value)
</script>

<script>
const ESTADO = reactive({})

/** Estado compartilhado dos grupos abertos. */
export function abertos() {
  return ESTADO
}
</script>

<template>
  <section class="grupo" :class="{ 'grupo--aberto': ligado }">
    <button type="button" class="grupo__cabeca" :aria-expanded="ligado" @click="alternar">
      <span class="grupo__titulo">{{ titulo }}</span>
      <span v-if="resumo && !ligado" class="grupo__resumo">{{ resumo }}</span>
      <svg class="grupo__seta" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M12.78 5.22a.749.749 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.06 0L3.22 6.28a.749.749 0 1 1 1.06-1.06L8 8.939l3.72-3.719a.749.749 0 0 1 1.06 0Z" /></svg>
    </button>
    <div class="grupo__corpo">
      <div class="grupo__dentro">
        <div class="grupo__conteudo" :inert="!ligado"><slot /></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.grupo {
  border-bottom: 1px solid var(--linha);
}
.grupo__cabeca {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--texto);
  background: transparent;
  border: 0;
  padding: 12px 16px;
  cursor: pointer;
  text-align: left;
  transition: background-color var(--tempo) ease;
}
.grupo__cabeca:hover {
  background: var(--montador-hover);
}
.grupo__cabeca:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.grupo__titulo {
  white-space: nowrap;
}
.grupo__resumo {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-weight: 400;
  color: var(--texto-suave);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
}
.grupo__seta {
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: auto;
  color: var(--texto-suave);
  transition: transform var(--tempo) var(--curva);
}
.grupo--aberto .grupo__seta {
  transform: rotate(180deg);
}
.grupo__corpo {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--tempo) var(--curva);
}
.grupo--aberto .grupo__corpo {
  grid-template-rows: 1fr;
}
.grupo__dentro {
  overflow: hidden;
}
.grupo__conteudo {
  display: grid;
  gap: 12px;
  padding: 0 16px 16px;
}
@media (prefers-reduced-motion: reduce) {
  .grupo__cabeca,
  .grupo__seta,
  .grupo__corpo {
    transition: none;
  }
}
</style>
