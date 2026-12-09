<script setup>
// Linha única da tabela sem registros: o aviso ocupa todas as colunas e o cabeçalho continua visível.
import EstadoVazio from './EstadoVazio.vue'

defineOptions({ inheritAttrs: false })
defineProps({ colunas: { type: Number, required: true } })
</script>

<template>
  <tr class="linha-vazia">
    <td :colspan="colunas">
      <EstadoVazio v-bind="$attrs">
        <template v-if="$slots.acoes" #acoes><slot name="acoes" /></template>
      </EstadoVazio>
    </td>
  </tr>
</template>
