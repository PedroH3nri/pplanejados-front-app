<script setup>
// Imagem que exige login: baixa com o token e mostra por um endereço temporário do navegador.
import { onBeforeUnmount, ref, watch } from 'vue'
import { api } from '@/services/api'

const props = defineProps({
  endereco: { type: String, required: true }, // caminho da API, ex.: /montagens/<id>/fotos/<foto>
  alt: { type: String, required: true },
})

const url = ref('')
const falhou = ref(false)

watch(
  () => props.endereco,
  async (caminho) => {
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = ''
    falhou.value = false
    try {
      url.value = URL.createObjectURL(await api.arquivo(caminho))
    } catch {
      falhou.value = true
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => url.value && URL.revokeObjectURL(url.value))
</script>

<template>
  <img v-if="url" :src="url" :alt="alt" class="img-protegida" />
  <span v-else class="img-protegida img-vazia">{{ falhou ? 'Não carregou' : '' }}</span>
</template>
