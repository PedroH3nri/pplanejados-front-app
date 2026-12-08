<script setup>
// Aviso no topo de um bloco, no estilo "flash" do GitHub: erro, atenção ou tudo certo.
defineProps({
  tipo: { type: String, default: 'er', validator: (v) => ['er', 'wn', 'ok'].includes(v) },
  titulo: { type: String, required: true },
  texto: { type: String, default: '' },
})
</script>

<template>
  <div class="flash" :class="tipo" :role="tipo === 'ok' ? 'status' : 'alert'">
    <svg v-if="tipo === 'ok'" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm1.5 0a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Zm10.28-1.72-4.5 4.5a.75.75 0 0 1-1.06 0l-2-2a.751.751 0 0 1 1.042-1.042l1.488 1.47 3.97-3.97a.751.751 0 0 1 1.06 1.06Z" /></svg>
    <svg v-else viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z" /></svg>
    <div>
      <strong>{{ titulo }}</strong>
      <span v-if="texto">{{ texto }}</span>
    </div>
  </div>
</template>
