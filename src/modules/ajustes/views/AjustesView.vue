<script setup>
// Ajustes da empresa (protótipo aprovado). Nesta fase só o cartão de Formas de pagamento;
// os outros cartões (unidade de medida, agenda, Google Agenda, integrações do site) chegam nas fases deles.
import FormasPagamentoCartao from '@/modules/vendas/components/FormasPagamentoCartao.vue'
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Ajustes</h1>
        <p>Regras da empresa que valem para toda a equipe.</p>
      </div>
    </div>
    <FormasPagamentoCartao />
  </section>
</template>
