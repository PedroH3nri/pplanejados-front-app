<script setup>
// Painel que entra pela direita (ficha da negociação no protótipo). Fecha com Esc, no véu ou no X.
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  rotulo: { type: String, required: true },
  titulo: { type: String, required: true },
  subtitulo: { type: String, default: '' },
})
const emit = defineEmits(['fechar'])
const painel = ref(null)
const anterior = document.activeElement

function teclado(evento) {
  if (evento.key === 'Escape' && !document.querySelector('.janela-fundo')) emit('fechar')
}

onMounted(async () => {
  document.addEventListener('keydown', teclado)
  await nextTick()
  painel.value?.querySelector('.fechar')?.focus()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', teclado)
  anterior?.focus?.()
})
</script>

<template>
  <Teleport to="body">
    <div class="veu-painel" @click="emit('fechar')" />
    <aside ref="painel" class="drawer" role="dialog" aria-modal="true" :aria-label="`${rotulo}: ${titulo}`">
      <div class="janela-cab">
        <div>
          <span class="drawer-rotulo">{{ rotulo }}</span>
          <h2>{{ titulo }}</h2>
          <span v-if="subtitulo" class="drawer-sub">{{ subtitulo }}</span>
        </div>
        <button class="btn bg bs bi fechar" type="button" aria-label="Fechar" @click="emit('fechar')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <slot />
    </aside>
  </Teleport>
</template>
