<script setup>
// Campo de medida em mm com setinhas ▲▼: clique anda 10 mm (Shift 1 mm), segurar repete.
import { onBeforeUnmount } from 'vue'
import { PASSO, PASSO_FINO } from '../nucleo/edicao.js'

const props = defineProps({
  rotulo: { type: String, required: true },
  modelValue: { type: Number, required: true },
  minimo: { type: Number, default: -50000 },
})
const emit = defineEmits(['update:modelValue', 'passo'])
let repete = null

/** Avisa um passo para cima (1) ou para baixo (-1); quem usa decide a travadinha. */
const passo = (dir, fino) => emit('passo', dir, fino ? PASSO_FINO : PASSO)

/** Começa a repetir o passo enquanto o botão fica apertado. */
function apertar(dir, ev) {
  passo(dir, ev.shiftKey)
  parar()
  repete = setTimeout(function seguir() {
    passo(dir, ev.shiftKey)
    repete = setTimeout(seguir, 70)
  }, 400)
}

/** Para a repetição. */
function parar() {
  clearTimeout(repete)
  repete = null
}

/** Setas do teclado com o campo em foco. */
function tecla(ev) {
  if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return
  ev.preventDefault()
  passo(ev.key === 'ArrowUp' ? 1 : -1, ev.shiftKey)
}

/** Aceita só número dentro do mínimo; senão volta ao valor atual. */
function digitar(ev) {
  const v = Math.round(Number(ev.target.value))
  if (Number.isFinite(v) && v >= props.minimo) emit('update:modelValue', v)
  else ev.target.value = props.modelValue
}

onBeforeUnmount(parar)
</script>

<template>
  <label class="campo">
    <span class="campo__rotulo">{{ rotulo }}</span>
    <span class="campo__caixa">
      <input class="campo__input" type="number" :value="modelValue" @change="digitar" @keydown="tecla" />
      <span class="campo__mm">mm</span>
      <span class="campo__setas">
        <button type="button" tabindex="-1" aria-label="Mais" @pointerdown.prevent="apertar(1, $event)" @pointerup="parar" @pointerleave="parar">▲</button>
        <button type="button" tabindex="-1" aria-label="Menos" @pointerdown.prevent="apertar(-1, $event)" @pointerup="parar" @pointerleave="parar">▼</button>
      </span>
    </span>
  </label>
</template>

<style scoped>
.campo {
  display: grid;
  gap: 4px;
  font-size: 12px;
}
.campo__rotulo {
  color: var(--color-muted);
}
.campo__caixa {
  display: flex;
  align-items: center;
  border: 1px solid var(--color-muted);
  border-radius: var(--radius);
  background: var(--color-bg);
  transition: border-color var(--transition), box-shadow var(--transition);
}
.campo__caixa:hover {
  border-color: var(--color-text);
}
.campo__caixa:focus-within {
  border-color: var(--montador-destaque);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--montador-destaque) 25%, transparent);
}
.campo__input {
  width: 100%;
  min-width: 0;
  font: inherit;
  font-size: 13px;
  color: var(--color-text);
  background: transparent;
  border: 0;
  padding: 6px 8px;
  outline: none;
  -moz-appearance: textfield;
}
.campo__input::-webkit-inner-spin-button {
  -webkit-appearance: none;
}
.campo__mm {
  color: var(--color-muted);
  padding-right: 4px;
}
.campo__setas {
  display: grid;
  border-left: 1px solid var(--color-muted);
}
.campo__setas button {
  font-size: 8px;
  line-height: 1;
  padding: 2px 6px;
  color: var(--color-muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color var(--transition), background var(--transition);
}
.campo__setas button:hover {
  color: var(--color-text);
  background: var(--color-surface);
}
.campo__setas button:active {
  color: var(--montador-destaque);
}
@media (prefers-reduced-motion: reduce) {
  .campo__caixa,
  .campo__setas button {
    transition: none;
  }
}
</style>
