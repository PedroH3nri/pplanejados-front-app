<script setup>
// Foto do item do cadastro (textura, puxador ou pedra). Sem foto, a textura mostra a cor base.
import { ref, watch } from 'vue'
import { fotoCadastro } from '../services/cadastros'

const props = defineProps({
  tipo: { type: String, required: true },
  item: { type: Object, required: true },
})
const foto = ref(null)

async function carregar() {
  foto.value = null
  if (!props.item.tem_foto) return
  try {
    const { foto: f } = await fotoCadastro(props.tipo, props.item.id)
    if (typeof f === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(f)) foto.value = f
  } catch {
    foto.value = null
  }
}

watch(() => [props.item.id, props.item.tem_foto], carregar, { immediate: true })
</script>

<template>
  <span class="ft cad-ft">
    <img v-if="foto" :src="foto" :alt="`Foto de ${item.nome}`" />
    <span v-else-if="item.base" class="cad-amostra" :style="{ background: item.base }" aria-hidden="true" />
    <span v-else class="ft-sigla" aria-hidden="true">{{ item.nome.slice(0, 2) }}</span>
  </span>
</template>
