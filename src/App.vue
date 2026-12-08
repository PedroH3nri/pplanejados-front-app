<script setup>
import AvisoToast from '@/components/global/feedback/AvisoToast.vue'
import JanelaConfirmar from '@/components/global/feedback/JanelaConfirmar.vue'
</script>

<template>
  <RouterView />
  <AvisoToast />
  <JanelaConfirmar />
</template>
