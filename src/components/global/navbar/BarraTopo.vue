<script setup>
// Barra do topo (protótipo): busca de cliente, "Colar pedido do WhatsApp" e seletor de tema.
// Cada atalho só aparece para quem tem a ação que a tela de destino exige.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useTemaStore } from '@/stores/tema'

const tema = useTemaStore()
const sessao = useSessaoStore()
const router = useRouter()
const escuro = computed(() => tema.tema === 'dark')
const busca = ref('')

function buscar() {
  const termo = busca.value.trim()
  if (termo) router.push({ name: 'clientes', query: { busca: termo } })
}
</script>

<template>
  <header class="topo">
    <form v-if="sessao.pode('ver_clientes')" class="busca busca-topo" role="search" @submit.prevent="buscar">
      <label class="sr-only" for="busca-topo">Buscar cliente</label>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
      <input id="busca-topo" v-model="busca" class="in" type="search" placeholder="Buscar cliente, telefone ou bairro" maxlength="100" />
    </form>
    <slot />
    <div class="espaco" />
    <RouterLink v-if="sessao.pode('negociar')" class="btn bg" :to="{ name: 'negociacoes', query: { colar: 1 } }" aria-label="Colar pedido do WhatsApp">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></svg>
      <span class="rotulo-largo">Colar pedido do WhatsApp</span><span class="rotulo-curto" aria-hidden="true">Colar pedido</span>
    </RouterLink>
    <button
      class="btn bg bi"
      type="button"
      :aria-label="escuro ? 'Usar tema claro' : 'Usar tema escuro'"
      :aria-pressed="escuro"
      @click="tema.alternar()"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <template v-if="escuro">
          <circle cx="10" cy="10" r="3.5" />
          <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" />
        </template>
        <path v-else d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5z" />
      </svg>
    </button>
  </header>
</template>
