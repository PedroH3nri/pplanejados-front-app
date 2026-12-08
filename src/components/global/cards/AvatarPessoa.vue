<script setup>
// Bolinha com as iniciais do nome.
import { computed } from 'vue'
import { iniciais } from '@/services/formatos'

const props = defineProps({ nome: { type: String, default: '' } })
const letras = computed(() => iniciais(props.nome))
</script>

<template>
  <span class="avatar" aria-hidden="true">{{ letras }}</span>
</template>
