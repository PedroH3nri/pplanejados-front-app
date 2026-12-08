<script setup>
// Marca a negociação como perdida; o motivo entra no relatório de perdas (protótipo: "Marcar como perdido").
import { ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { MOTIVOS_PERDA } from '../services/rotulos'

defineProps({ subtitulo: { type: String, required: true } })
const emit = defineEmits(['fechar', 'confirmar'])
const motivo = ref('preco')
const detalhe = ref('')

function confirmar() {
  emit('confirmar', { etapa: 'perdido', motivo: motivo.value, detalhe: detalhe.value.trim() || null })
}
</script>

<template>
  <JanelaModal titulo="Marcar como perdido" :subtitulo="subtitulo" @fechar="emit('fechar')">
    <label class="campo">
      Motivo
      <select v-model="motivo" class="in">
        <option v-for="m in MOTIVOS_PERDA" :key="m.valor" :value="m.valor">{{ m.rotulo }}</option>
      </select>
    </label>
    <label class="campo">
      Observação (opcional)
      <textarea v-model="detalhe" class="in" rows="3" maxlength="500" placeholder="Ex.: achou caro o tampo de pedra" />
    </label>
    <p class="nota">O motivo entra no relatório de perdas.</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" @click="confirmar">Marcar como perdido</button>
    </template>
  </JanelaModal>
</template>
