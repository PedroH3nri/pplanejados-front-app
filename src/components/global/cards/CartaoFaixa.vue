<script setup>
// Cartão com faixa de título (protótipo aprovado): título e ações na faixa, conteúdo embaixo.
defineProps({
  titulo: { type: String, required: true },
  nivel: { type: String, default: 'h2', validator: (v) => ['h2', 'h3'].includes(v) },
  semPadding: { type: Boolean, default: false },
})
</script>

<template>
  <section class="card card-faixa">
    <header class="faixa">
      <component :is="nivel">{{ titulo }}</component>
      <slot name="extra" />
      <div v-if="$slots.acoes" class="acoes"><slot name="acoes" /></div>
    </header>
    <div class="corpo" :class="{ 'sem-padding': semPadding }"><slot /></div>
  </section>
</template>
