<script setup>
// Botão do montador no padrão GitHub (Primer): cinza com borda, primário azul, perigo vermelho no hover.
// Sobe 1 px no hover e afunda no clique (padrão do app). "icone" deixa quadrado; "invisivel" tira fundo e borda;
// "secundario" é o azul com contorno do app (.bg), para a ação ao lado da principal.
defineProps({
  primario: { type: Boolean, default: false },
  secundario: { type: Boolean, default: false },
  perigo: { type: Boolean, default: false },
  icone: { type: Boolean, default: false },
  invisivel: { type: Boolean, default: false },
  pequeno: { type: Boolean, default: false },
})
</script>

<template>
  <button
    type="button"
    class="botao"
    :class="{ 'botao--primario': primario || (!secundario && !perigo && !icone && !invisivel), 'botao--secundario': secundario, 'botao--perigo': perigo, 'botao--icone': icone, 'botao--invisivel': invisivel, 'botao--pequeno': pequeno }"
  >
    <slot />
  </button>
</template>

<style scoped>
.botao {
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 0 12px;
  cursor: pointer;
  transition:
    background-color var(--tempo) var(--curva),
    border-color var(--tempo) var(--curva),
    color var(--tempo) var(--curva),
    box-shadow var(--tempo) var(--curva),
    transform var(--tempo) var(--curva);
}
.botao :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--texto-suave);
}
.botao:hover:not(:disabled) {
  background: var(--montador-sutil);
  transform: translateY(-1px);
  box-shadow: var(--sombra-botao);
}
.botao:active:not(:disabled) {
  transform: none;
  box-shadow: none;
  transition-duration: 80ms;
}
.botao:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.botao[aria-pressed='true'] {
  background: var(--montador-sutil);
  box-shadow: var(--sombra-pressionado);
}
.botao--primario {
  color: var(--sobre-botao);
  background: var(--botao);
  border-color: var(--borda-botao);
}
.botao--primario[aria-pressed='true'] {
  background: var(--botao-hover);
  box-shadow: var(--sombra-pressionado);
}
.botao--primario :deep(svg) {
  color: currentColor;
}
.botao--primario :deep(.m-tecla),
.botao--primario :deep(kbd) {
  color: currentColor;
  background: var(--tecla-sobre-botao);
  border-color: var(--tecla-sobre-botao-borda);
  box-shadow: none;
}
.botao--primario:hover:not(:disabled) {
  background: var(--botao-hover);
}
.botao--secundario {
  color: var(--destaque);
  background: var(--cartao);
  border-color: var(--botao);
}
.botao--secundario :deep(svg) {
  color: currentColor;
}
.botao--secundario:hover:not(:disabled) {
  background: var(--destaque-suave);
}
.botao--perigo,
.botao--perigo :deep(svg) {
  color: var(--erro);
}
.botao--perigo:hover:not(:disabled) {
  color: var(--sobre-botao);
  background: var(--erro);
  border-color: var(--erro);
}
.botao--perigo:hover:not(:disabled) :deep(svg) {
  color: currentColor;
}
.botao--icone {
  width: 32px;
  padding: 0;
}
.botao--invisivel {
  background: transparent;
  border-color: transparent;
}
.botao--invisivel:hover:not(:disabled) {
  background: var(--montador-hover);
  transform: none;
  box-shadow: none;
}
.botao--pequeno {
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
}
.botao--pequeno.botao--icone {
  width: 28px;
  padding: 0;
}
.botao:disabled {
  opacity: var(--opacidade-desabilitado);
  cursor: not-allowed;
}
@media (prefers-reduced-motion: reduce) {
  .botao {
    transition: none;
  }
  .botao:hover:not(:disabled) {
    transform: none;
  }
}
</style>
