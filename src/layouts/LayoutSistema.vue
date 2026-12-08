<script setup>
import BarraLateral from '@/components/global/sidebar/BarraLateral.vue'
import BarraTopo from '@/components/global/navbar/BarraTopo.vue'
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
