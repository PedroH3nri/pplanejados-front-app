<script setup>
// Menu do botão direito: compacto (224 px), uma ação por linha com o atalho à direita, sempre dentro da tela.
import { computed } from 'vue'

const props = defineProps({
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  acoes: { type: Array, required: true },
})
const emit = defineEmits(['fechar'])
const LARGURA = 224
const ALTURA_LINHA = 30

/** Posição que mantém o menu inteiro na tela (abre para cima/esquerda perto da borda). */
const estilo = computed(() => {
  const alt = props.acoes.length * ALTURA_LINHA + 8
  const left = props.x + LARGURA > window.innerWidth ? props.x - LARGURA : props.x
  const top = props.y + alt > window.innerHeight ? Math.max(4, props.y - alt) : props.y
  return { left: `${left}px`, top: `${top}px`, width: `${LARGURA}px` }
})

/** Executa a ação e fecha o menu. */
function executar(acao) {
  acao.fazer()
  emit('fechar')
}
</script>

<template>
  <div class="menu-fundo" @pointerdown="emit('fechar')" @contextmenu.prevent="emit('fechar')" />
  <ul class="menu" role="menu" :style="estilo">
    <template v-for="a in acoes" :key="a.rotulo">
      <li v-if="a.separar" class="menu__sep" role="separator" />
      <li role="none">
        <button type="button" role="menuitem" class="menu__item" :title="a.dica" :disabled="a.desabilitado" @click="executar(a)">
          <span>{{ a.rotulo }}</span><kbd v-if="a.atalho">{{ a.atalho }}</kbd>
        </button>
      </li>
    </template>
  </ul>
</template>

<style scoped>
.menu-fundo {
  position: fixed;
  inset: 0;
}
.menu {
  position: fixed;
  list-style: none;
  margin: 0;
  padding: 4px;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--montador-sombra);
}
.menu__item {
  width: 100%;
  height: 30px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font: inherit;
  font-size: 13px;
  color: var(--color-text);
  background: transparent;
  border: 0;
  border-radius: var(--radius);
  padding: 0 8px;
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
}
.menu__item:hover:not(:disabled),
.menu__item:focus-visible {
  background: var(--montador-destaque);
  color: var(--color-bg);
  outline: none;
}
.menu__item:disabled {
  opacity: 0.5;
  cursor: default;
}
.menu__item kbd {
  font-size: 11px;
  opacity: 0.7;
}
.menu__sep {
  height: 1px;
  margin: 4px 0;
  background: var(--color-muted);
  opacity: 0.3;
}
@media (prefers-reduced-motion: reduce) {
  .menu__item {
    transition: none;
  }
}
</style>
