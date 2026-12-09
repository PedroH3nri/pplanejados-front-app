<script setup>
// Grupo recolhível do painel do elemento: título com resumo, abre e fecha com animação.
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
      <span class="grupo__seta" aria-hidden="true">›</span>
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
  border-top: 1px solid var(--montador-linha);
}
.grupo__cabeca {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  font: inherit;
  color: var(--texto);
  background: transparent;
  border: 0;
  border-radius: var(--raio-cartao);
  padding: 10px 4px;
  cursor: pointer;
  text-align: left;
  transition: background var(--tempo) ease, color var(--tempo) ease;
}
.grupo__cabeca:hover {
  color: var(--montador-destaque);
  background: var(--cartao);
}
.grupo__cabeca:focus-visible {
  outline: 2px solid var(--montador-destaque);
  outline-offset: 1px;
}
.grupo__titulo {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.grupo__resumo {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--texto-suave);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
}
.grupo__seta {
  margin-left: auto;
  font-size: 16px;
  color: var(--texto-suave);
  transition: transform var(--tempo) ease;
}
.grupo--aberto .grupo__seta {
  transform: rotate(90deg);
}
.grupo__corpo {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--tempo) ease;
}
.grupo--aberto .grupo__corpo {
  grid-template-rows: 1fr;
}
.grupo__dentro {
  overflow: hidden;
}
.grupo__conteudo {
  display: grid;
  gap: 10px;
  padding: 2px 4px 14px;
}
@media (prefers-reduced-motion: reduce) {
  .grupo__cabeca,
  .grupo__seta,
  .grupo__corpo {
    transition: none;
  }
}
</style>
