<script setup>
// Menu "Adicionar elemento": chapa primeiro (lateral, deitada, de frente), depois os atalhos prontos.
import { ref } from 'vue'
import { TIPOS } from '../nucleo/edicao.js'
import BotaoMontador from './BotaoMontador.vue'

const emit = defineEmits(['adicionar'])
const aberto = ref(false)
const CHAPAS = [['lateral', 'Chapa lateral'], ['horizontal', 'Chapa deitada'], ['vertical', 'Chapa de frente']]
const PRONTOS = ['caixa', 'gaveteiro', 'nicho', 'metalon', 'pes', 'aparelho']

/** Escolhe o tipo e fecha o menu. */
function escolher(tipo, extra) {
  emit('adicionar', tipo, extra)
  aberto.value = false
}
</script>

<template>
  <div class="adicionar">
    <BotaoMontador primario :aria-expanded="aberto" @click="aberto = !aberto">+ Adicionar elemento</BotaoMontador>
    <ul v-if="aberto" class="adicionar__lista" role="menu">
      <li v-for="[o, t] in CHAPAS" :key="o" role="none">
        <button type="button" role="menuitem" :title="TIPOS.painel.desc" @click="escolher('painel', { orient: o })">{{ t }}</button>
      </li>
      <li class="adicionar__sep" role="separator" />
      <li v-for="t in PRONTOS" :key="t" role="none">
        <button type="button" role="menuitem" :title="TIPOS[t].desc" @click="escolher(t)">{{ TIPOS[t].nome }}</button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.adicionar {
  position: relative;
}
.adicionar__lista {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  width: 224px;
  list-style: none;
  margin: 0;
  padding: 4px;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--montador-sombra);
  z-index: 2;
}
.adicionar__lista button {
  width: 100%;
  text-align: left;
  font: inherit;
  font-size: 13px;
  color: var(--color-text);
  background: transparent;
  border: 0;
  border-radius: var(--radius);
  padding: 7px 8px;
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
}
.adicionar__lista button:hover,
.adicionar__lista button:focus-visible {
  background: var(--montador-destaque);
  color: var(--color-bg);
  outline: none;
}
.adicionar__sep {
  height: 1px;
  margin: 4px 0;
  background: var(--color-muted);
  opacity: 0.3;
}
@media (prefers-reduced-motion: reduce) {
  .adicionar__lista button {
    transition: none;
  }
}
</style>
