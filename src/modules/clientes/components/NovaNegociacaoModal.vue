<script setup>
// Nova negociação para um cliente já cadastrado (botão da ficha). Entra no funil como possível cliente.
import { ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { criarNegociacao } from '@/modules/negociacoes/services/negociacoes'

const props = defineProps({ cliente: { type: Object, required: true } })
const emit = defineEmits(['fechar', 'criada'])
const ambientes = ref('')
const valor = ref('')
const erros = ref({})
const enviando = ref(false)

async function salvar() {
  erros.value = {}
  enviando.value = true
  try {
    const dados = { cliente_id: props.cliente.id, ambientes: ambientes.value.trim() }
    if (String(valor.value).trim()) dados.valor_estimado = String(valor.value).replace(/\./g, '').replace(',', '.')
    emit('criada', await criarNegociacao(dados))
  } catch (e) {
    erros.value = { ...e.campos, _: e.message }
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal titulo="Nova negociação" :subtitulo="cliente.nome" @fechar="emit('fechar')">
    <div class="grade-campos">
      <label class="campo">
        Ambientes
        <input v-model="ambientes" class="in" maxlength="200" placeholder="Ex.: Cozinha + lavanderia" />
        <span v-if="erros.ambientes" class="erro-campo">{{ erros.ambientes }}</span>
      </label>
      <label class="campo">
        Valor estimado
        <input v-model="valor" class="in" inputmode="decimal" maxlength="15" placeholder="Opcional, em R$" />
        <span v-if="erros.valor_estimado" class="erro-campo">{{ erros.valor_estimado }}</span>
      </label>
    </div>
    <p v-if="erros._" class="aviso-erro" role="alert">{{ erros._ }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando || !ambientes.trim()" @click="salvar">Criar negociação</button>
    </template>
  </JanelaModal>
</template>
