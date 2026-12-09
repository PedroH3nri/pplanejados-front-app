<script setup>
// Equipe e próximo compromisso da montagem (dia e observação, ex.: "às 08:00").
import { computed, onMounted, reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useAvisosStore } from '@/stores/avisos'
import { agendarMontagem, listarEquipes } from '../services/montagens'

const props = defineProps({ montagem: { type: Object, required: true } })
const emit = defineEmits(['fechar', 'salvo'])
const avisos = useAvisosStore()
const equipes = ref([])
const f = reactive({
  equipe_id: props.montagem.equipe_id,
  proximo_em: props.montagem.proximo_em ?? '',
  proximo_nota: props.montagem.proximo_nota ?? '',
})
const salvando = ref(false)
const erro = ref('')

const opcoes = computed(() => [
  { valor: null, rotulo: 'Sem equipe' },
  ...equipes.value.map((e) => ({ valor: e.id, rotulo: `${e.nome} · ${e.membros.map((p) => p.nome.split(' ')[0]).join(' e ') || 'sem pessoas'}` })),
])

onMounted(async () => {
  try {
    equipes.value = await listarEquipes()
  } catch {
    erro.value = 'Não foi possível carregar as equipes.'
  }
})

async function salvar() {
  salvando.value = true
  erro.value = ''
  try {
    const dados = { equipe_id: f.equipe_id, proximo_em: f.proximo_em || null, proximo_nota: f.proximo_nota.trim() || null }
    emit('salvo', await agendarMontagem(props.montagem.id, dados))
    avisos.mostrar(`${props.montagem.cliente}: agenda da montagem salva.`)
  } catch (e) {
    erro.value = e.message || 'Não foi possível salvar.'
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="`Agendar ${montagem.proximo_passo.toLowerCase()}`" :subtitulo="`${montagem.codigo} · ${montagem.cliente}`" @fechar="emit('fechar')">
    <div class="grade-campos">
      <div class="campo campo-largo">
        <label for="ag-equipe">Equipe</label>
        <SelectBusca id="ag-equipe" v-model="f.equipe_id" :opcoes="opcoes" vazio="Sem equipe" />
      </div>
      <div class="campo">
        <label for="ag-dia">Dia</label>
        <input id="ag-dia" v-model="f.proximo_em" class="in" type="date" />
      </div>
      <div class="campo">
        <label for="ag-nota">Observação <span class="dica">opcional</span></label>
        <input id="ag-nota" v-model="f.proximo_nota" class="in" maxlength="80" placeholder="às 08:00, dia 2 de 3…" />
      </div>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando" @click="salvar">{{ salvando ? 'Salvando…' : 'Salvar' }}</button>
    </template>
  </JanelaModal>
</template>
