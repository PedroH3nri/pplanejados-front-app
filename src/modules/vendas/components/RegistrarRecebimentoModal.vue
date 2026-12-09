<script setup>
// Registrar recebimento de uma parcela: data (até hoje) e comprovante opcional (PDF ou imagem até 5 MB).
import { ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { reais } from '@/modules/orcamentos/services/proposta'
import { diaMes, hojeIso } from '@/services/formatos'
import { TIPOS_COMPROVANTE, problemaDoComprovante } from '../services/parcelas'
import { receberParcela } from '../services/vendas'

const props = defineProps({ parcela: { type: Object, required: true } })
const emit = defineEmits(['fechar', 'recebida'])
const hoje = hojeIso()
const data = ref(hoje)
const arquivo = ref(null)
const erro = ref('')
const enviando = ref(false)

function escolher(evento) {
  const escolhido = evento.target.files?.[0] ?? null
  erro.value = problemaDoComprovante(escolhido)
  arquivo.value = erro.value ? null : escolhido
  if (erro.value) evento.target.value = ''
}

async function registrar() {
  erro.value = ''
  if (!data.value || data.value > hoje) {
    erro.value = 'A data do recebimento não pode ser depois de hoje.'
    return
  }
  enviando.value = true
  try {
    emit('recebida', await receberParcela(props.parcela.id, data.value, arquivo.value))
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal titulo="Registrar recebimento" :subtitulo="`${parcela.cliente.nome} · ${parcela.venda}`" @fechar="emit('fechar')">
    <div class="valor-venda">
      <span>{{ parcela.descricao }} · vence {{ diaMes(parcela.vencimento) }}</span>
      <strong class="num">{{ reais(parcela.valor) }}</strong>
    </div>
    <label class="pilha-curta">
      <span class="rotulo-campo">Recebido em</span>
      <input v-model="data" class="in" type="date" :max="hoje" required />
    </label>
    <label class="pilha-curta">
      <span class="rotulo-campo">Comprovante (PDF ou imagem, até 5 MB)</span>
      <input class="in" type="file" :accept="TIPOS_COMPROVANTE" @change="escolher" />
    </label>
    <p class="nota">Fica guardado quem registrou e quando. A primeira parcela recebida libera os móveis da venda para a marcenaria e a indicação para pagamento.</p>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="registrar">{{ enviando ? 'Registrando…' : 'Registrar recebimento' }}</button>
    </template>
  </JanelaModal>
</template>
