<script setup>
import BarraCelular from '@/components/global/sidebar/BarraCelular.vue'
import BarraLateral from '@/components/global/sidebar/BarraLateral.vue'
import BarraTopo from '@/components/global/navbar/BarraTopo.vue'
import { useAjustesStore } from '@/stores/ajustes'

// Ajustes da equipe (unidade de medida, lembrete padrão) valem para todas as telas do sistema.
useAjustesStore().carregar()
</script>

<template>
  <div class="shell">
    <BarraLateral />
    <BarraCelular />
    <div class="workspace">
      <BarraTopo />
      <main class="inner">
        <RouterView v-slot="{ Component, route }">
          <Transition name="tela" mode="out-in">
            <component :is="Component" :key="route.path" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>
