<script setup>
// Campo de medida no padrão GitHub, com setinhas que aparecem no hover/foco: clique anda 10 mm (Shift 1 mm), segurar repete.
// Guarda em mm; mostra e recebe na unidade da equipe (Ajustes).
import { nextTick, onBeforeUnmount } from 'vue'
import { emMm, naUnidade, unidade } from '@/services/medidas'
import { PASSO, PASSO_FINO } from '../nucleo/edicao.js'

const props = defineProps({
  rotulo: { type: String, required: true },
  modelValue: { type: Number, required: true },
  minimo: { type: Number, default: -50000 },
  erro: { type: Boolean, default: false },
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

/** Aceita só número dentro do mínimo; depois mostra o valor que ficou (quem usa pode recusar o digitado). */
async function digitar(ev) {
  const campo = ev.target, v = emMm(String(campo.value).replace(',', '.'))
  if (campo.value !== '' && Number.isFinite(v) && v >= props.minimo) emit('update:modelValue', v)
  await nextTick()
  campo.value = naUnidade(props.modelValue)
}

onBeforeUnmount(parar)
</script>

<template>
  <label class="campo" :class="{ 'campo--erro': erro }">
    <span class="campo__rotulo">{{ rotulo }}</span>
    <span class="campo__caixa">
      <input class="campo__input" type="number" :aria-invalid="erro || undefined" :step="unidade === 'cm' ? 0.1 : 1" :value="naUnidade(modelValue)" @change="digitar" @keydown="tecla" />
      <span class="campo__mm">{{ unidade }}</span>
      <span class="campo__setas">
        <button type="button" tabindex="-1" aria-label="Mais" @pointerdown.prevent="apertar(1, $event)" @pointerup="parar" @pointerleave="parar"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.22 10.53a.749.749 0 0 1 0-1.06l4.25-4.25a.749.749 0 0 1 1.06 0l4.25 4.25a.749.749 0 1 1-1.06 1.06L8 6.811 4.28 10.53a.749.749 0 0 1-1.06 0Z" /></svg></button>
        <button type="button" tabindex="-1" aria-label="Menos" @pointerdown.prevent="apertar(-1, $event)" @pointerup="parar" @pointerleave="parar"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M12.78 5.22a.749.749 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.06 0L3.22 6.28a.749.749 0 1 1 1.06-1.06L8 8.939l3.72-3.719a.749.749 0 0 1 1.06 0Z" /></svg></button>
      </span>
    </span>
  </label>
</template>

<style scoped>
.campo--erro .campo__caixa,
.campo--erro .campo__caixa:hover {
  border-color: var(--erro);
}
.campo {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.campo__rotulo {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.campo__caixa {
  position: relative;
  height: 32px;
  display: flex;
  align-items: center;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--cartao);
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease, background-color var(--tempo) ease;
}
.campo__caixa:hover {
  background: var(--montador-botao);
}
.campo__caixa:focus-within {
  border-color: var(--destaque);
  box-shadow: inset 0 0 0 1px var(--destaque);
  background: var(--cartao);
}
.campo__input {
  width: 100%;
  min-width: 0;
  height: 100%;
  font: inherit;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  color: var(--texto);
  background: transparent;
  border: 0;
  padding: 0 8px;
  outline: none;
  -moz-appearance: textfield;
}
.campo__input::-webkit-inner-spin-button {
  -webkit-appearance: none;
}
.campo__mm {
  font-size: 12px;
  color: var(--texto-suave);
  padding-right: 8px;
}
.campo__setas {
  position: absolute;
  top: 1px;
  bottom: 1px;
  right: 1px;
  display: grid;
  background: var(--cartao);
  border-left: 1px solid var(--linha);
  border-radius: 0 5px 5px 0;
  opacity: 0;
  transition: opacity var(--tempo) ease;
}
.campo__caixa:hover .campo__setas,
.campo__caixa:focus-within .campo__setas {
  opacity: 1;
}
.campo__setas button {
  display: grid;
  place-items: center;
  width: 20px;
  padding: 0;
  color: var(--texto-suave);
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color var(--tempo) ease, background-color var(--tempo) ease;
}
.campo__setas svg {
  width: 12px;
  height: 12px;
}
.campo__setas button:hover {
  color: var(--texto);
  background: var(--montador-hover);
}
.campo__setas button:active {
  color: var(--destaque);
}
@media (prefers-reduced-motion: reduce) {
  .campo__caixa,
  .campo__setas,
  .campo__setas button {
    transition: none;
  }
}
</style>
