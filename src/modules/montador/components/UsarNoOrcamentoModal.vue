<script setup>
// "Usar no orçamento" (Móveis salvos) e "Colar no cômodo" (Ambientes salvos): escolhe um orçamento em
// rascunho e o cômodo, depois abre o montador naquele cômodo já com a cópia do móvel ou do ambiente.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { listarOrcamentos, obterOrcamento } from '@/modules/orcamentos/services/orcamentos'

const props = defineProps({
  movel: { type: Object, required: true },
  chave: { type: String, default: 'movel' }, // 'movel' ou 'ambiente' (vai na consulta do montador)
  titulo: { type: String, default: '' },
  subtitulo: { type: String, default: 'Entra como um móvel novo no cômodo; o original não muda.' },
})
const emit = defineEmits(['fechar'])
const router = useRouter()
const orcamentos = ref([])
const orcamentoId = ref(null)
const comodos = ref([])
const comodoId = ref(null)
const erro = ref('')

const opcoesOrcamento = computed(() =>
  orcamentos.value.map((o) => ({ valor: o.id, rotulo: `${o.codigo} · ${o.cliente.nome}` })),
)
const opcoesComodo = computed(() => comodos.value.map((c) => ({ valor: c.id, rotulo: c.nome })))

onMounted(async () => {
  try {
    orcamentos.value = (await listarOrcamentos({ situacao: 'rascunho', limite: 100 })).itens
  } catch (e) {
    erro.value = e.message || 'Não foi possível carregar os orçamentos.'
  }
})

watch(orcamentoId, async (id) => {
  comodos.value = []
  comodoId.value = null
  if (!id) return
  try {
    comodos.value = (await obterOrcamento(id)).comodos
    if (comodos.value.length === 1) comodoId.value = comodos.value[0].id
  } catch (e) {
    erro.value = e.message || 'Não foi possível abrir o orçamento.'
  }
})

/** Abre o montador no cômodo escolhido com a cópia do móvel ou do ambiente. */
function usar() {
  router.push({ name: 'montador', query: { orcamento: orcamentoId.value, comodo: comodoId.value, [props.chave]: props.movel.id } })
}
</script>

<template>
  <JanelaModal :titulo="titulo || `Usar “${movel.nome}” no orçamento`" :subtitulo="subtitulo" @fechar="emit('fechar')">
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <div class="campo">
      <label for="uo-orcamento">Orçamento em rascunho</label>
      <SelectBusca id="uo-orcamento" v-model="orcamentoId" :opcoes="opcoesOrcamento" vazio="Escolha o orçamento" />
    </div>
    <p v-if="!erro && !orcamentos.length" class="nota">Nenhum orçamento em rascunho. Abra um pelo endereço do cliente.</p>
    <div v-if="orcamentoId" class="campo">
      <label for="uo-comodo">Cômodo</label>
      <SelectBusca id="uo-comodo" v-model="comodoId" :opcoes="opcoesComodo" vazio="Escolha o cômodo" />
    </div>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="!orcamentoId || !comodoId" @click="usar">Abrir no montador</button>
    </template>
  </JanelaModal>
</template>
