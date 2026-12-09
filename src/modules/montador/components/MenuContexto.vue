<script setup>
// Menu do botão direito (ActionList do GitHub): 224 px, uma ação por linha com o atalho à direita, sempre dentro da tela.
import { computed } from 'vue'

const props = defineProps({
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  acoes: { type: Array, required: true },
})
const emit = defineEmits(['fechar'])
const LARGURA = 224
const ALTURA_LINHA = 32

/** Posição que mantém o menu inteiro na tela (abre para cima/esquerda perto da borda). */
const estilo = computed(() => {
  const alt = props.acoes.length * ALTURA_LINHA + 16 + props.acoes.filter((a) => a.separar).length * 17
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
  <ul class="m-menu menu" role="menu" :style="estilo">
    <template v-for="a in acoes" :key="a.rotulo">
      <li v-if="a.separar" class="m-menu__sep" role="separator" />
      <li role="none">
        <button type="button" role="menuitem" class="m-acao" :class="{ 'm-acao--perigo': a.perigo }" :title="a.dica" :disabled="a.desabilitado" @click="executar(a)">
          <span class="m-acao__tx">{{ a.rotulo }}</span><kbd v-if="a.atalho" class="m-tecla">{{ a.atalho }}</kbd>
        </button>
      </li>
    </template>
  </ul>
</template>

<style scoped>
.menu-fundo {
  position: fixed;
  inset: 0;
  z-index: 19;
}
.menu {
  position: fixed;
  list-style: none;
  margin: 0;
}
</style>
