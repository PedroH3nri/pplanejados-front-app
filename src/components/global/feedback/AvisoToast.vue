<script setup>
import { useAvisosStore } from '@/stores/avisos'

const avisos = useAvisosStore()
</script>

<template>
  <div v-if="avisos.mensagem" class="toast" :class="{ erro: avisos.tipo === 'erro' }" role="status">
    {{ avisos.mensagem }}
  </div>
</template>
