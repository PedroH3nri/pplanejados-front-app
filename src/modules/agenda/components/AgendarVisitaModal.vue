<script setup>
// Agendar visita (protótipo aprovado): cliente, o quê, responsável, dia, hora, duração, lembrete e endereço.
// Gerente marca para qualquer pessoa; quem não é gerente marca só para si.
import { useAjustesStore } from '@/stores/ajustes'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { listarClientes, obterCliente } from '@/modules/clientes/services/clientes'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import { hojeIso } from '@/services/formatos'
import { DURACOES, LEMBRETES, TIPOS, instanteDe, marcarVisita } from '../services/agenda'

const props = defineProps({
  inicial: { type: Object, required: true }, // { dia, hora, responsavel, cliente_id? }
  pessoas: { type: Array, required: true },
})
const emit = defineEmits(['fechar', 'salvo'])
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const escolheResponsavel = computed(() => sessao.pode('ver_todas_carteiras'))
const clientes = ref([])
const enderecos = ref([])
const f = reactive({
  cliente_id: props.inicial.cliente_id ?? null,
  endereco_id: null,
  tipo: 'medicao',
  responsavel_id: props.inicial.responsavel,
  dia: props.inicial.dia,
  hora: props.inicial.hora,
  duracao_min: 60,
  lembrete: useAjustesStore().dados.lembrete_agenda_min ?? 0,
})
const salvando = ref(false)
const erro = ref('')
const campos = ref({})

const opcoesCliente = computed(() => clientes.value.map((c) => ({ valor: c.id, rotulo: c.cidade ? `${c.nome} · ${c.cidade}` : c.nome })))
const opcoesResponsavel = computed(() => props.pessoas.map((p) => ({ valor: p.id, rotulo: p.nome })))
const opcoesEndereco = computed(() => [
  { valor: null, rotulo: 'Sem endereço (na loja ou a combinar)' },
  ...enderecos.value.map((e) => ({ valor: e.id, rotulo: `${e.apelido ? `${e.apelido} · ` : ''}${e.logradouro}, ${e.numero} · ${e.bairro}` })),
])
const nomeResponsavel = computed(() => props.pessoas.find((p) => p.id === f.responsavel_id)?.nome.split(' ')[0] ?? '')
const subtitulo = computed(() => `${f.dia.slice(8, 10)}/${f.dia.slice(5, 7)} às ${f.hora}${nomeResponsavel.value ? ` · ${nomeResponsavel.value}` : ''}`)

onMounted(async () => {
  try {
    clientes.value = (await listarClientes({ limite: 100 })).itens
  } catch {
    erro.value = 'Não foi possível carregar os clientes.'
  }
})

watch(
  () => f.cliente_id,
  async (id) => {
    enderecos.value = []
    f.endereco_id = null
    if (!id) return
    try {
      enderecos.value = (await obterCliente(id)).enderecos
      f.endereco_id = enderecos.value[0]?.id ?? null
    } catch {
      erro.value = 'Não foi possível carregar os endereços do cliente.'
    }
  },
  { immediate: true },
)

async function salvar() {
  erro.value = ''
  campos.value = {}
  if (!f.cliente_id) {
    campos.value = { cliente_id: 'Escolha o cliente.' }
    return
  }
  salvando.value = true
  try {
    const visita = await marcarVisita({
      cliente_id: f.cliente_id,
      endereco_id: f.endereco_id,
      responsavel_id: f.responsavel_id,
      tipo: f.tipo,
      inicio: instanteDe(f.dia, f.hora),
      duracao_min: Number(f.duracao_min),
      lembrete_min: Number(f.lembrete) || null,
    })
    avisos.mostrar(`Visita marcada para ${subtitulo.value}.`)
    emit('salvo', visita)
  } catch (e) {
    erro.value = e.message || 'Não foi possível agendar.'
    campos.value = e.campos ?? {}
  } finally {
    salvando.value = false
  }
}
</script>

<template>
  <JanelaModal titulo="Agendar visita" :subtitulo="subtitulo" @fechar="emit('fechar')">
    <div class="grade-campos">
      <div class="campo campo-largo">
        <label for="agn-cliente">Cliente</label>
        <SelectBusca id="agn-cliente" v-model="f.cliente_id" :opcoes="opcoesCliente" vazio="Escolha o cliente" />
        <span v-if="campos.cliente_id" class="erro-campo">{{ campos.cliente_id }}</span>
      </div>
      <div class="campo">
        <label for="agn-tipo">O quê</label>
        <SelectBusca id="agn-tipo" v-model="f.tipo" :opcoes="TIPOS" />
      </div>
      <div class="campo">
        <label for="agn-resp">Responsável</label>
        <SelectBusca v-if="escolheResponsavel" id="agn-resp" v-model="f.responsavel_id" :opcoes="opcoesResponsavel" />
        <input v-else id="agn-resp" class="in" :value="nomeResponsavel" readonly />
      </div>
      <div class="campo">
        <label for="agn-dia">Dia</label>
        <input id="agn-dia" v-model="f.dia" class="in" type="date" :min="hojeIso()" required />
      </div>
      <div class="campo">
        <label for="agn-hora">Hora</label>
        <input id="agn-hora" v-model="f.hora" class="in" type="time" step="900" required />
      </div>
      <div class="campo">
        <label for="agn-dur">Duração</label>
        <SelectBusca id="agn-dur" v-model="f.duracao_min" :opcoes="DURACOES" />
      </div>
      <div class="campo">
        <label for="agn-lem">Lembrete</label>
        <SelectBusca id="agn-lem" v-model="f.lembrete" :opcoes="LEMBRETES" />
      </div>
      <div class="campo campo-largo">
        <label for="agn-end">Endereço</label>
        <SelectBusca id="agn-end" v-model="f.endereco_id" :opcoes="opcoesEndereco" vazio="Sem endereço" />
      </div>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="salvando" @click="salvar">{{ salvando ? 'Agendando…' : 'Agendar' }}</button>
    </template>
  </JanelaModal>
</template>
