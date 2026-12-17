<script>
const abertas = []
</script>

<script setup>
// Janela sobre a tela (protótipo: card centralizado com véu). Fecha com Esc, no fundo ou no X e devolve o foco.
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  titulo: { type: String, required: true },
  subtitulo: { type: String, default: '' },
  larga: { type: Boolean, default: false },
  extraLarga: { type: Boolean, default: false },
  tela: { type: Boolean, default: false },
  sobreTelaCheia: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar'])
const janela = ref(null)
const anterior = document.activeElement
const marca = Symbol('janela')
const idTitulo = `janela-${Math.random().toString(36).slice(2, 8)}`

function teclado(evento) {
  if (evento.key === 'Escape' && abertas.at(-1) === marca) emit('fechar')
}

onMounted(async () => {
  abertas.push(marca)
  document.addEventListener('keydown', teclado)
  await nextTick()
  janela.value?.querySelector('input, select, textarea, button:not(.fechar)')?.focus()
})
onBeforeUnmount(() => {
  abertas.splice(abertas.indexOf(marca), 1)
  document.removeEventListener('keydown', teclado)
  anterior?.focus?.()
})
</script>

<template>
  <Teleport to="body">
    <div class="janela-fundo" :class="{ 'janela-fundo--alta': sobreTelaCheia }" @click.self="emit('fechar')">
      <div ref="janela" class="card janela" :class="{ larga, extra: extraLarga, tela }" role="dialog" aria-modal="true" :aria-labelledby="idTitulo">
        <div class="janela-cab">
          <div>
            <h2 :id="idTitulo">{{ titulo }}</h2>
            <span v-if="subtitulo">{{ subtitulo }}</span>
          </div>
          <button class="btn bg bs bi fechar" type="button" aria-label="Fechar" @click="emit('fechar')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <slot />
        <div v-if="$slots.rodape" class="janela-pe"><slot name="rodape" /></div>
      </div>
    </div>
  </Teleport>
</template>
