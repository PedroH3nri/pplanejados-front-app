<script setup>
// Ajustes da empresa (protótipo aprovado): unidade de medida, lembrete da agenda, meta do mês,
// dados fiscais, formas de pagamento e a chave e o modelo da IA (só gerente). Google Agenda e integrações do site esperam as credenciais.
import AjustesEquipe from '../components/AjustesEquipe.vue'
import DadosFiscaisCartao from '@/modules/empresa/components/DadosFiscaisCartao.vue'
import IaCartao from '@/modules/empresa/components/IaCartao.vue'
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
    <IaCartao v-if="sessao.pode('configurar_ia')" />
    <AjustesEquipe v-if="sessao.pode('editar_ajustes')" />
    <DadosFiscaisCartao v-if="sessao.pode('editar_dados_fiscais')" />
    <FormasPagamentoCartao />
  </section>
</template>
