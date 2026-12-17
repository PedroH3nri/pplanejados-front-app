<script setup>
// Modal de medidas do ambiente (vãos do projeto ou paredes medidas na obra): campos CampoMedida com mínimo.
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import CampoMedida from './CampoMedida.vue'
import { useProjetoStore } from '../stores/projeto.js'

defineProps({
  titulo: { type: String, required: true },
  subtitulo: { type: String, default: '' },
  nota: { type: String, default: '' },
  campos: { type: Array, required: true },
})
const emit = defineEmits(['fechar'])
const store = useProjetoStore()

/** Grava a medida no ambiente sem deixar passar do mínimo do campo. */
function gravar(k, minimo, v) {
  store.atualizarAmbiente({ [k]: Math.max(minimo, Number(v) || 0) })
}
</script>

<template>
  <JanelaModal :titulo="titulo" :subtitulo="subtitulo" @fechar="emit('fechar')">
    <div class="jmd montador">
      <CampoMedida
        v-for="[k, rotulo, minimo] in campos"
        :key="k"
        :rotulo="rotulo"
        :model-value="store.ambiente[k]"
        :minimo="minimo"
        @update:model-value="gravar(k, minimo, $event)"
        @passo="(d, p) => gravar(k, minimo, store.ambiente[k] + d * p)"
      />
      <p v-if="nota" class="m-nota">{{ nota }}</p>
    </div>
    <template #rodape>
      <button class="btn bp" type="button" @click="emit('fechar')">Pronto</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.jmd {
  display: grid;
  gap: 12px;
}
</style>
