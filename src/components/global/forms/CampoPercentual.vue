<script setup>
// Campo de percentual livre com teto (ex.: indicação até 10%); avisa quando passa do teto.
import { ref } from 'vue'
import { lerPercentual } from './dinheiro'

const valor = defineModel({ type: Number, default: 0 })
const props = defineProps({
  id: { type: String, default: undefined },
  maximo: { type: Number, default: 100 },
  avisoTeto: { type: String, default: '' },
})
const passou = ref(false)

function digitar(evento) {
  const lido = lerPercentual(evento.target.value, props.maximo)
  passou.value = lido.passou
  valor.value = lido.valor
  if (lido.passou) evento.target.value = String(lido.valor).replace('.', ',')
}

const mostrar = (numero) => String(numero ?? 0).replace('.', ',')
</script>

<template>
  <span class="pilha-curta">
    <span class="in-suf">
      <input :id="id" class="in num" inputmode="decimal" autocomplete="off" :value="mostrar(valor)" @input="digitar" />
      <span aria-hidden="true">%</span>
    </span>
    <small v-if="passou && avisoTeto" class="erro-campo" role="status">{{ avisoTeto }}</small>
  </span>
</template>
