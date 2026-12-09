<script setup>
// Mão de obra e margem (só o gerente): valem para orçamentos novos e para "Recalcular com preços atuais".
import { reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import CampoPercentual from '@/components/global/forms/CampoPercentual.vue'
import { useAvisosStore } from '@/stores/avisos'
import { VALORES, salvarValores } from '../services/cadastros'

const props = defineProps({ valores: { type: Object, required: true } })
const emit = defineEmits(['fechar', 'salvo'])
const avisos = useAvisosStore()
const f = reactive({ ...props.valores })
const salvando = ref(false)
const erro = ref('')

async function salvar() {
  salvando.value = true
  erro.value = ''
  try {
    await salvarValores({ ...f })
    avisos.mostrar('Mão de obra e margem salvas. Valem para orçamentos novos.')
    emit('salvo')
  } catch (e) {
    erro.value = e.message || 'Não foi possível salvar.'
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <JanelaModal titulo="Mão de obra e margem" subtitulo="Margem e desconto valem para o orçamento inteiro. Indicação sai do lucro." larga @fechar="emit('fechar')">
    <div class="grade-campos">
      <div v-for="v in VALORES" :key="v.chave" class="campo">
        <label :for="`val-${v.chave}`">{{ v.rotulo }}</label>
        <CampoDinheiro v-if="v.tipo === 'reais'" :id="`val-${v.chave}`" v-model="f[v.chave]" />
        <CampoPercentual v-else :id="`val-${v.chave}`" v-model="f[v.chave]" :maximo="v.chave === 'desconto_maximo' ? 50 : 90" />
        <small class="nota">{{ v.uso }}</small>
      </div>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando" @click="salvar">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
    </template>
  </JanelaModal>
</template>
