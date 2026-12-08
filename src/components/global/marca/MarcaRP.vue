<script setup>
// Símbolo RP da Real, pintado na cor do texto em volta (fica certo no tema claro e no escuro).
import logo from '@/assets/logo-rp.png'

defineProps({ tamanho: { type: Number, default: 34 } })
const mascara = `url(${logo}) center / contain no-repeat`
</script>

<template>
  <span
    class="marca-rp"
    :style="{ width: `${tamanho}px`, height: `${tamanho}px`, mask: mascara, webkitMask: mascara }"
    aria-hidden="true"
  />
</template>

<style scoped>
.marca-rp {
  display: block;
  flex: none;
  background: currentcolor;
}
</style>
