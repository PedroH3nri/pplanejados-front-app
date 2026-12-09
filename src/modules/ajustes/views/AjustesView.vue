<script setup>
// Ajustes da empresa (protótipo aprovado): dados fiscais e formas de pagamento;
// os outros cartões (unidade de medida, agenda, Google Agenda, integrações do site) chegam nas fases deles.
import DadosFiscaisCartao from '@/modules/empresa/components/DadosFiscaisCartao.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import FormasPagamentoCartao from '@/modules/vendas/components/FormasPagamentoCartao.vue'

const sessao = useSessaoStore()
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Ajustes</h1>
        <p>Regras da empresa que valem para toda a equipe.</p>
      </div>
    </div>
    <DadosFiscaisCartao v-if="sessao.pode('editar_dados_fiscais')" />
    <FormasPagamentoCartao />
  </section>
</template>
