<script setup>
// Foto que exige login: baixa com o token e mostra por um endereço temporário do navegador.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fotoDoOrcamento } from '../services/orcamentos'

const props = defineProps({
  orcamentoId: { type: String, required: true },
  fotoId: { type: String, required: true },
  alt: { type: String, required: true },
})

const endereco = ref('')
const falhou = ref(false)

onMounted(async () => {
  try {
    endereco.value = URL.createObjectURL(await fotoDoOrcamento(props.orcamentoId, props.fotoId))
  } catch {
    falhou.value = true
  }
})
onBeforeUnmount(() => endereco.value && URL.revokeObjectURL(endereco.value))
</script>

<template>
  <img v-if="endereco" :src="endereco" :alt="alt" class="foto-img" />
  <span v-else class="foto-img foto-vazia">{{ falhou ? 'Não carregou' : '' }}</span>
</template>
