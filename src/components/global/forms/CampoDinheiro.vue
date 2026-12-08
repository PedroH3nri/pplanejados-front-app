<script setup>
// Campo de dinheiro (R$) que digita da direita para a esquerda; o cursor fica sempre no fim.
import { formatarReais, valorDosDigitos } from './dinheiro'

const valor = defineModel({ type: Number, default: 0 })
defineProps({ id: { type: String, default: undefined }, invalido: { type: Boolean, default: false } })

function digitar(evento) {
  const campo = evento.target
  valor.value = valorDosDigitos(campo.value)
  campo.value = formatarReais(valor.value)
  irParaOFim(campo)
}

function irParaOFim(campo) {
  const fim = campo.value.length
  campo.setSelectionRange?.(fim, fim)
}

function aoFocar(evento) {
  const campo = evento.target
  setTimeout(() => irParaOFim(campo), 0)
}
</script>

<template>
  <span class="in-pre">
    <span aria-hidden="true">R$</span>
    <input
      :id="id"
      class="in dinheiro"
      :class="{ ruim: invalido }"
      :aria-invalid="invalido || undefined"
      inputmode="numeric"
      autocomplete="off"
      :value="formatarReais(valor)"
      @input="digitar"
      @focus="aoFocar"
      @click="aoFocar"
    />
  </span>
</template>
