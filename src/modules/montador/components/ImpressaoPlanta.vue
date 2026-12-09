<script setup>
// Imprime (ou salva em PDF pelo navegador) a folha da planta do cômodo em A4 deitado, no tema claro.
import { nextTick, onBeforeUnmount, onMounted } from 'vue'
import FolhaPlanta from '@/components/global/planta/FolhaPlanta.vue'

defineProps({
  planta: { type: Object, required: true },
  subtitulo: { type: String, default: '' },
  foto: { type: String, default: null },
  verMedidas: { type: Boolean, default: true },
  verPontos: { type: Boolean, default: false },
})
const emit = defineEmits(['fim'])
const html = document.documentElement
const temaAntes = html.dataset.theme

/** Volta ao tema da pessoa e avisa que terminou. */
function terminar() {
  if (temaAntes) html.dataset.theme = temaAntes
  emit('fim')
}
onMounted(async () => {
  html.dataset.theme = 'light'
  window.addEventListener('afterprint', terminar, { once: true })
  await nextTick()
  window.print()
})
onBeforeUnmount(() => {
  window.removeEventListener('afterprint', terminar)
  if (temaAntes) html.dataset.theme = temaAntes
})
</script>

<template>
  <Teleport to="body">
    <div class="impressao impressao-planta">
      <FolhaPlanta :planta="planta" :subtitulo="subtitulo" :foto="foto" :ver-medidas="verMedidas" :ver-pontos="verPontos" />
    </div>
  </Teleport>
</template>

<style>
@page planta {
  size: A4 landscape;
  margin: 12mm;
}
@media screen {
  .impressao-planta {
    display: none;
  }
}
@media print {
  body > *:not(.impressao) {
    display: none !important;
  }
  .impressao-planta {
    page: planta;
    height: 180mm;
  }
}
</style>
