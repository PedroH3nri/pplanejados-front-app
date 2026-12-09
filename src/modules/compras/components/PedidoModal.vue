<script setup>
// Detalhes do pedido de compra: itens pedidos e recebidos. Editor remarca a entrega, recebe ou encerra o que não vem mais.
import { onMounted, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { quantidade as qtd } from '@/modules/catalogo/services/unidades'
import { reais } from '@/modules/orcamentos/services/proposta'
import { diaMes, hojeIso, quando } from '@/services/formatos'
import { SITUACOES, diasDeAtraso, encerrarPedido, mudarEntrega, obterPedido, pedidoAberto } from '../services/compras'

const props = defineProps({
  pedidoId: { type: String, required: true },
  podeEditar: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'mudou', 'receber'])
const hoje = hojeIso()
const pedido = ref(null)
const modo = ref('')
const novaData = ref('')
const motivo = ref('')
const erro = ref('')
const enviando = ref(false)

function abrir(qual) {
  modo.value = qual
  motivo.value = ''
  novaData.value = pedido.value.entrega_prevista < hoje ? hoje : pedido.value.entrega_prevista
  erro.value = ''
}

async function salvar() {
  erro.value = ''
  if (motivo.value.trim().length < 3) {
    erro.value = 'Escreva o motivo.'
    return
  }
  if (modo.value === 'encerrar') {
    const ok = await confirmar({
      titulo: `Encerrar o ${pedido.value.codigo}?`,
      texto: 'O que ainda não chegou deixa de contar como "a caminho" nas sugestões de compra.',
      botao: 'Encerrar pedido',
      perigo: true,
    })
    if (!ok) return
  }
  enviando.value = true
  try {
    pedido.value = modo.value === 'encerrar'
      ? await encerrarPedido(props.pedidoId, motivo.value.trim())
      : await mudarEntrega(props.pedidoId, { entrega_prevista: novaData.value, motivo: motivo.value.trim() })
    modo.value = ''
    emit('mudou', pedido.value)
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  try {
    pedido.value = await obterPedido(props.pedidoId)
  } catch (e) {
    erro.value = e.message
  }
})
</script>

<template>
  <JanelaModal :titulo="pedido?.codigo ?? 'Pedido de compra'" :subtitulo="pedido?.fornecedor.nome_fantasia ?? ''" larga @fechar="emit('fechar')">
    <template v-if="pedido">
      <div class="linha-acoes">
        <span :class="SITUACOES[pedido.situacao].classe">{{ SITUACOES[pedido.situacao].rotulo }}</span>
        <span v-if="pedido.situacao === 'atrasado'" class="sub-linha">{{ diasDeAtraso(pedido.entrega_prevista, hoje) }} dias de atraso</span>
      </div>
      <dl class="dl">
        <dt>Pedido em</dt><dd>{{ diaMes(pedido.pedido_em) }}</dd>
        <dt>Entrega prevista</dt><dd>{{ diaMes(pedido.entrega_prevista) }}</dd>
        <dt>Frete previsto</dt><dd>{{ reais(pedido.frete) }}</dd>
        <template v-if="pedido.recebido_em"><dt>Recebido</dt><dd>{{ quando(pedido.recebido_em) }}</dd></template>
        <template v-if="pedido.encerrado_em"><dt>Encerrado</dt><dd>{{ quando(pedido.encerrado_em) }}: {{ pedido.motivo_encerramento }}</dd></template>
        <template v-if="pedido.observacoes"><dt>Observações</dt><dd>{{ pedido.observacoes }}</dd></template>
      </dl>
      <div class="rolagem-x">
        <table class="tbl tbl-compacta">
          <thead><tr><th>Produto</th><th class="direita">Pedido</th><th class="direita">Recebido</th><th class="direita">Custo previsto</th></tr></thead>
          <tbody>
            <tr v-for="i in pedido.itens" :key="i.produto.id">
              <td><strong>{{ i.produto.nome }}</strong><span class="sub-linha bloco">{{ i.produto.codigo }}</span></td>
              <td class="direita num sem-quebra">{{ qtd(i.quantidade, i.produto.unidade) }}</td>
              <td class="direita num sem-quebra" :class="{ 'texto-alerta': Number(i.recebido) < Number(i.quantidade) && Number(i.recebido) > 0 }">{{ qtd(i.recebido, i.produto.unidade) }}</td>
              <td class="direita num sem-quebra">{{ i.custo_previsto === null ? '–' : reais(i.custo_previsto) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <fieldset v-if="modo" class="sem-borda grade-campos">
        <legend class="sr-only">{{ modo === 'encerrar' ? 'Encerrar pedido' : 'Remarcar entrega' }}</legend>
        <label v-if="modo === 'remarcar'" class="campo">Nova entrega prevista<input v-model="novaData" class="in" type="date" :min="pedido.pedido_em" /></label>
        <label class="campo" :class="{ 'campo-largo': modo === 'encerrar' }">Motivo<input v-model="motivo" class="in" maxlength="300" :placeholder="modo === 'encerrar' ? 'fornecedor sem estoque, item cancelado…' : 'fornecedor avisou atraso…'" /></label>
      </fieldset>
    </template>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <template v-if="podeEditar && pedido && pedidoAberto(pedido)">
        <template v-if="!modo">
          <button class="btn bg" type="button" @click="abrir('encerrar')">Encerrar</button>
          <button class="btn bg" type="button" @click="abrir('remarcar')">Remarcar entrega</button>
          <button class="btn bp" type="button" @click="emit('receber', pedido)">Receber</button>
        </template>
        <template v-else>
          <button class="btn bg" type="button" @click="modo = ''">Voltar</button>
          <button :class="modo === 'encerrar' ? 'btn bd' : 'btn bp'" type="button" :disabled="enviando" @click="salvar">{{ modo === 'encerrar' ? 'Encerrar pedido' : 'Salvar nova data' }}</button>
        </template>
      </template>
      <button v-else class="btn bg empurra" type="button" @click="emit('fechar')">Fechar</button>
    </template>
  </JanelaModal>
</template>
