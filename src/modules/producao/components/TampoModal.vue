<script setup>
// Projeto do tampo de pedra para a marmoraria parceira: desenho com cotas, recortes e observações.
import { onBeforeUnmount } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import DesenhoTampo from '@/modules/montador/components/DesenhoTampo.vue'

defineProps({ pedido: { type: Object, required: true } })
const emit = defineEmits(['fechar'])

const html = document.documentElement
let temaAntes = null
function imprimir() {
  temaAntes = html.dataset.theme
  html.dataset.theme = 'light'
  html.classList.add('imprimir-janela')
  window.addEventListener('afterprint', terminar, { once: true })
  window.print()
}
function terminar() {
  html.classList.remove('imprimir-janela')
  if (temaAntes) html.dataset.theme = temaAntes
  temaAntes = null
}
onBeforeUnmount(terminar)
</script>

<template>
  <JanelaModal :titulo="`Projeto do tampo · ${pedido.codigo}`" :subtitulo="`${pedido.ordem} · ${pedido.cliente}`" larga @fechar="emit('fechar')">
    <strong>{{ pedido.pedido.titulo }}</strong>
    <DesenhoTampo :pedido="pedido.pedido" />
    <table class="tbl">
      <tbody>
        <tr v-for="[k, v] in pedido.pedido.linhas" :key="k + v"><td class="sub-linha sem-quebra">{{ k }}</td><td>{{ v }}</td></tr>
        <tr v-if="pedido.quantidade > 1"><td class="sub-linha">Quantidade</td><td>{{ pedido.quantidade }} tampos iguais</td></tr>
      </tbody>
    </table>
    <ul class="nota">
      <li v-for="n in pedido.pedido.notas" :key="n">{{ n }}</li>
    </ul>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Fechar</button>
      <button class="btn bp" type="button" @click="imprimir">Imprimir ou salvar PDF</button>
    </template>
  </JanelaModal>
</template>
