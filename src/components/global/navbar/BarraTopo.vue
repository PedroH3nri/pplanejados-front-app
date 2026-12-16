<script setup>
// Barra do topo do protótipo aprovado (igual à do decor): trilha, busca Ctrl K e tema.
// Cor sólida, a mesma do trilho lateral.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTemaStore } from '@/stores/tema'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { MENU } from '@/router/menu'
import BuscaRapida from './BuscaRapida.vue'

const tema = useTemaStore()
const sessao = useSessaoStore()
const route = useRoute()
const escuro = computed(() => tema.tema === 'dark')
const buscaAberta = ref(false)

// Grupo da barra lateral em que a tela atual mora (ex.: Vendas › Negociação).
// Quando o grupo tem o mesmo nome da tela (Montagens › Montagens), a trilha mostra só um.
const tela = computed(() => route.meta.titulo ?? '')
const grupo = computed(() => {
  const rotulo = MENU.find((item) => item.filhos?.some((f) => f.chave === route.meta.menu))?.rotulo ?? null
  return rotulo && rotulo !== tela.value ? rotulo : null
})

function atalho(evento) {
  if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
    evento.preventDefault()
    buscaAberta.value = true
  }
}

onMounted(() => document.addEventListener('keydown', atalho))
onBeforeUnmount(() => document.removeEventListener('keydown', atalho))
</script>

<template>
  <header class="topo">
    <nav class="crumbs" aria-label="Você está em">
      <span class="meio">Real Planejados</span>
      <span class="sep meio" aria-hidden="true">/</span>
      <template v-if="grupo">
        <span class="meio">{{ grupo }}</span>
        <span class="sep meio" aria-hidden="true">/</span>
      </template>
      <span class="aqui">{{ tela }}</span>
    </nav>
    <div class="espaco" />
    <button v-if="sessao.usuario" class="cmdk" type="button" aria-label="Buscar (Ctrl K)" @click="buscaAberta = true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      Buscar cliente…
      <kbd>Ctrl K</kbd>
    </button>
    <button
      class="ib"
      type="button"
      :aria-label="escuro ? 'Usar tema claro' : 'Usar tema escuro'"
      :title="escuro ? 'Usar tema claro' : 'Usar tema escuro'"
      :aria-pressed="escuro"
      @click="tema.alternar()"
    >
      <svg v-if="escuro" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
      <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
    </button>
    <BuscaRapida v-if="buscaAberta" @fechar="buscaAberta = false" />
  </header>
</template>
