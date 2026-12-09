<script setup>
// Foto do produto (exige login): baixa com o token e mostra por um endereço temporário.
// Sem foto, mostra a sigla da categoria no lugar.
import { onBeforeUnmount, ref, watch } from 'vue'
import { fotoDoProduto } from '../services/catalogo'

const props = defineProps({
  produto: { type: Object, required: true },
  grande: { type: Boolean, default: false },
})
const endereco = ref('')

async function carregar() {
  if (endereco.value) URL.revokeObjectURL(endereco.value)
  endereco.value = ''
  if (!props.produto.tem_foto) return
  try {
    endereco.value = URL.createObjectURL(await fotoDoProduto(props.produto.id))
  } catch {
    endereco.value = ''
  }
}

watch(() => [props.produto.id, props.produto.tem_foto], carregar, { immediate: true })
onBeforeUnmount(() => endereco.value && URL.revokeObjectURL(endereco.value))
</script>

<template>
  <span class="ft" :class="{ grande }">
    <img v-if="endereco" :src="endereco" :alt="`Foto de ${produto.nome}`" />
    <span v-else class="ft-sigla" aria-hidden="true">{{ produto.categoria?.nome?.slice(0, 2) ?? '' }}</span>
  </span>
</template>
