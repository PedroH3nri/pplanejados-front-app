<script setup>
// Abrir e fechar a bicama do móvel selecionado (peças marcadas pelo motor): ela sai 800 para o lado livre.
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
/** Peça de bicama do único móvel da seleção (nenhuma: o botão some). */
const bicama = computed(() => {
  const ms = new Set(store.selecionados.map((el) => el.movel || 'm1'))
  if (ms.size !== 1) return null
  const id = [...ms][0]
  return store.projeto.elementos.find((e) => (e.movel || 'm1') === id && e.bicama) || null
})
</script>

<template>
  <BotaoMontador v-if="bicama" :aria-pressed="!!bicama.aberta" title="Puxa a bicama para fora para ver no 3D e na proposta" @click="store.alternarBicama(bicama.movel || 'm1')">
    {{ bicama.aberta ? 'Fechar bicama' : 'Abrir bicama' }}
  </BotaoMontador>
</template>
