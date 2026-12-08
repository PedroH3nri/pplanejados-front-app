<script setup>
// Rodapé de tabela: 10 itens por página em todas as tabelas (regra do Pedro).
import { computed } from 'vue'

const POR_PAGINA = 10

const props = defineProps({ total: { type: Number, required: true } })
const pagina = defineModel('pagina', { type: Number, default: 0 })

const ultima = computed(() => Math.max(0, Math.ceil(props.total / POR_PAGINA) - 1))
const faixa = computed(() => {
  if (!props.total) return 'Nenhum registro'
  const inicio = pagina.value * POR_PAGINA + 1
  const fim = Math.min(props.total, inicio + POR_PAGINA - 1)
  return `${inicio}–${fim} de ${props.total.toLocaleString('pt-BR')}`
})
</script>

<template>
  <div class="pgr">
    <span>{{ faixa }}</span>
    <div class="pgb">
      <button class="btn bg bs" type="button" :disabled="pagina === 0" aria-label="Página anterior" @click="pagina--">‹</button>
      <span>Página {{ pagina + 1 }} de {{ ultima + 1 }}</span>
      <button class="btn bg bs" type="button" :disabled="pagina >= ultima" aria-label="Próxima página" @click="pagina++">›</button>
    </div>
  </div>
</template>
