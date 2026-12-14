<script setup>
// Ajustes da empresa (protótipo aprovado): unidade de medida, lembrete da agenda, meta do mês,
// dados fiscais e formas de pagamento. Google Agenda e integrações do site esperam as credenciais.
import AjustesEquipe from '../components/AjustesEquipe.vue'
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
    <AjustesEquipe v-if="sessao.pode('editar_ajustes')" />
    <DadosFiscaisCartao v-if="sessao.pode('editar_dados_fiscais')" />
    <FormasPagamentoCartao />
  </section>
</template>
