<script setup>
// Menu do botão direito (ActionList do GitHub): 224 px, uma ação por linha com o atalho à direita, sempre dentro da tela.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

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

const menu = ref(null)

/** Clique fora fecha o menu e segue para onde foi dado (sem fundo invisível engolindo o clique). */
function fora(ev) {
  if (!menu.value?.contains(ev.target)) emit('fechar')
}
/** Esc fecha o menu sem chegar ao montador (que limparia a seleção). */
function tecla(ev) {
  if (ev.key !== 'Escape') return
  ev.stopImmediatePropagation()
  emit('fechar')
}
onMounted(() => {
  window.addEventListener('pointerdown', fora, true)
  window.addEventListener('keydown', tecla, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', fora, true)
  window.removeEventListener('keydown', tecla, true)
})

/** Executa a ação e fecha o menu. */
function executar(acao) {
  acao.fazer()
  emit('fechar')
}
</script>

<template>
  <ul ref="menu" class="m-menu menu" role="menu" :style="estilo">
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
.menu {
  position: fixed;
  z-index: 20;
  list-style: none;
  margin: 0;
}
</style>
