<script setup>
// Janela de confirmação no estilo do protótipo aprovado; abre por confirmar() de ./confirmar.js.
import { nextTick, ref, watch } from 'vue'
import { pedidoDeConfirmacao as pedido } from './confirmar'

const cancelar = ref(null)
let foco = null

watch(
  () => pedido.aberto,
  async (aberto) => {
    if (aberto) {
      foco = document.activeElement
      await nextTick()
      cancelar.value?.focus()
    } else {
      foco?.focus?.()
    }
  },
)

const responder = (resposta) => pedido.responder?.(resposta)
</script>

<template>
  <Teleport to="body">
    <div v-if="pedido.aberto" class="janela-fundo confirmar-fundo" @click.self="responder(false)" @keydown.esc="responder(false)">
      <div class="card confirmar" role="alertdialog" aria-modal="true" aria-labelledby="confirmar-t" aria-describedby="confirmar-x">
        <span class="confirmar-ic" :class="pedido.perigo ? 'er' : 'ok'" aria-hidden="true">
          <svg v-if="pedido.perigo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 7v6M12 17v.01" /></svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .8-1 1.5v.7M12 17v.01" /></svg>
        </span>
        <h2 id="confirmar-t">{{ pedido.titulo }}</h2>
        <p id="confirmar-x">{{ pedido.texto }}</p>
        <div class="linha-acoes">
          <button ref="cancelar" class="btn bg" type="button" @click="responder(false)">Cancelar</button>
          <button class="btn" :class="pedido.perigo ? 'bp perigo' : 'bp'" type="button" @click="responder(true)">{{ pedido.botao }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
