<script setup>
// Versão já enviada ao cliente (somente leitura): itens, valores e pagamento como foram enviados.
// A parte interna (custo e margem) só vem do back para quem vê custos.
import { computed } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { diaMes } from '@/services/formatos'
import { reais } from '../services/proposta'

const props = defineProps({ codigo: { type: String, required: true }, versao: { type: Object, required: true } })
const emit = defineEmits(['fechar'])
const d = computed(() => props.versao.dados)
const pagamentos = computed(() =>
  d.value.pagamentos.map((p) => (p.parcelas > 1 ? `${reais(p.valor)} em ${p.parcelas}x ${p.frase}` : `${reais(p.valor)} ${p.frase}`)).join(' + '),
)
</script>

<template>
  <JanelaModal :titulo="`${codigo} · v${versao.numero}`" :subtitulo="`Enviada em ${diaMes(versao.enviado_em.slice(0, 10))}, congelada`" larga @fechar="emit('fechar')">
    <div class="rolagem-x">
      <table class="tbl">
        <thead>
          <tr><th>Móvel</th><th>Cômodo</th><th>Versão</th><th class="num">Valor</th></tr>
        </thead>
        <tbody>
          <tr v-for="i in d.itens" :key="i.item">
            <td>
              {{ i.nome }}<span class="sub-linha bloco">{{ i.medidas }}{{ i.quantidade > 1 ? ` · ${i.quantidade} un.` : '' }}</span>
            </td>
            <td class="sub-linha">{{ i.comodo }}</td>
            <td><span class="tag ac">v{{ i.versao }}</span></td>
            <td class="num">{{ reais(i.preco_total) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <dl class="linhas-resumo caixa-resumo">
      <div><dt>Subtotal</dt><dd class="num">{{ reais(d.subtotal) }}</dd></div>
      <div v-if="d.desconto"><dt>Desconto ({{ String(d.desconto_pct).replace('.', ',') }}%)</dt><dd class="num">−{{ reais(d.desconto) }}</dd></div>
      <div v-if="d.indicacao"><dt>Indicação ({{ String(d.indicacao_pct).replace('.', ',') }}%)</dt><dd class="num">{{ reais(d.indicacao) }}</dd></div>
      <div><dt>Total</dt><dd class="num"><strong>{{ reais(d.total) }}</strong></dd></div>
      <template v-if="d.interno">
        <div><dt>Custo</dt><dd class="num">{{ reais(d.interno.custo) }}</dd></div>
        <div><dt>Margem</dt><dd class="num">{{ String(d.interno.margem).replace('.', ',') }}%</dd></div>
      </template>
    </dl>
    <p class="nota">{{ pagamentos }}. Prazo de {{ d.prazo_dias }} dias úteis; válida até {{ diaMes(d.validade_ate) }}.</p>
  </JanelaModal>
</template>
