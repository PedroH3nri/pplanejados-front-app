<script setup>
// Modal do pedido do cliente: o texto livre, os itens com ✕ e as perguntas do cômodo (PedidoMotor).
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import PedidoMotor from './PedidoMotor.vue'

const emit = defineEmits(['fechar'])
</script>

<template>
  <JanelaModal titulo="Pedido do cliente" subtitulo="O que o cliente quer neste cômodo. O motor gera só o que está na lista." larga @fechar="emit('fechar')">
    <div class="jp montador">
      <PedidoMotor em-modal />
    </div>
    <template #rodape>
      <button class="btn bp" type="button" @click="emit('fechar')">Pronto</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.jp {
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 4px;
}
</style>
