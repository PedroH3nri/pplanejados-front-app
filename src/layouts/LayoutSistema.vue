<script setup>
import BarraLateral from '@/components/global/sidebar/BarraLateral.vue'
import BarraTopo from '@/components/global/navbar/BarraTopo.vue'
import { useAjustesStore } from '@/stores/ajustes'

// Ajustes da equipe (unidade de medida, lembrete padrão) valem para todas as telas do sistema.
useAjustesStore().carregar()
</script>

<template>
  <div class="shell">
    <BarraLateral />
    <div class="workspace">
      <BarraTopo />
      <main class="inner">
        <RouterView />
      </main>
    </div>
  </div>
</template>
