<script setup>
// Barra do topo: ações da tela à esquerda do seletor de tema (busca e atalhos entram por fase).
import { computed } from 'vue'
import { useTemaStore } from '@/stores/tema'

const tema = useTemaStore()
const escuro = computed(() => tema.tema === 'dark')
</script>

<template>
  <header class="topo">
    <slot />
    <div class="espaco" />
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
