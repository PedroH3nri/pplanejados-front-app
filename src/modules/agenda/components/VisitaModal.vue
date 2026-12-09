<script setup>
// Janela da visita (protótipo aprovado): situação, endereço com "Como chegar", pedir confirmação no WhatsApp,
// remarcar, cliente confirmou, o que foi feito (vai para o histórico do cliente), cliente não compareceu
// e "Feito nesta visita" com os orçamentos abertos nela.
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { criarOrcamento } from '@/modules/orcamentos/services/orcamentos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useAvisosStore } from '@/stores/avisos'
import { hojeIso } from '@/services/formatos'
import {
  DURACOES, LEMBRETES, ROTULO_TIPO, SITUACAO, cancelarVisita, comoChegar, confirmarVisita, desligarOrcamento,
  duracaoTexto, instanteDe, noFuso, obterVisita, remarcarVisita, visitaFaltou, visitaFeita,
} from '../services/agenda'

const props = defineProps({
  id: { type: String, required: true },
  pessoas: { type: Array, required: true },
})
const emit = defineEmits(['fechar', 'mudou'])
const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const v = ref(null)
const relato = ref('')
const erro = ref('')
const ocupado = ref(false)
const remarcando = ref(false)
const r = reactive({ dia: '', hora: '', duracao_min: 60, responsavel_id: null, lembrete: 60 })

const SITUACOES_ABERTAS = ['agendada', 'confirmada']
const mexe = computed(() => sessao.pode('agendar') && v.value?.pode_editar)
const aberta = computed(() => SITUACOES_ABERTAS.includes(v.value?.situacao))
const quando = computed(() => (v.value ? noFuso(v.value.inicio) : null))
const titulo = computed(() => (v.value ? `${ROTULO_TIPO[v.value.tipo]} · ${v.value.cliente}` : 'Visita'))
const subtitulo = computed(() => {
  if (!v.value) return ''
  const { dia, hT } = quando.value
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)} às ${hT} · ${duracaoTexto(v.value.duracao_min)} · ${v.value.responsavel.split(' ')[0]}`
})
const lembrete = computed(() => LEMBRETES.find((l) => l.valor === (v.value?.lembrete_min ?? 0))?.rotulo ?? '')
const opcoesResponsavel = computed(() => props.pessoas.map((p) => ({ valor: p.id, rotulo: p.nome })))
const relatoValido = computed(() => relato.value.trim().length >= 3)

async function carregar() {
  try {
    v.value = await obterVisita(props.id)
  } catch {
    erro.value = 'Não foi possível abrir a visita.'
  }
}
onMounted(carregar)

async function acao(fazer, mensagem) {
  ocupado.value = true
  erro.value = ''
  try {
    v.value = await fazer()
    if (mensagem) avisos.mostrar(mensagem)
    emit('mudou')
  } catch (e) {
    erro.value = e.message || 'Não foi possível concluir.'
  } finally {
    ocupado.value = false
  }
}

const confirmou = () => acao(() => confirmarVisita(props.id), 'Comparecimento confirmado.')

function feita() {
  if (!relatoValido.value) {
    erro.value = 'Conte o que foi feito na visita antes de marcar como feita.'
    return
  }
  acao(() => visitaFeita(props.id, relato.value.trim()), 'Visita feita. O relato foi para o histórico do cliente.')
}

async function faltou() {
  const ok = await confirmar({ titulo: 'Cliente não compareceu?', texto: 'A visita fica marcada como falta. Dá para remarcar depois.', botao: 'Confirmar falta', perigo: true })
  if (ok) acao(() => visitaFaltou(props.id), 'Falta registrada.')
}

async function cancelar() {
  const ok = await confirmar({ titulo: 'Cancelar a visita?', texto: 'Ela sai da agenda da equipe.', botao: 'Cancelar visita', perigo: true })
  if (!ok) return
  await acao(() => cancelarVisita(props.id), 'Visita cancelada.')
  if (!erro.value) emit('fechar')
}

function abrirRemarcar() {
  const { dia, hT } = quando.value
  Object.assign(r, { dia: dia < hojeIso() ? hojeIso() : dia, hora: hT, duracao_min: v.value.duracao_min, responsavel_id: v.value.responsavel_id, lembrete: v.value.lembrete_min ?? 0 })
  remarcando.value = true
}

async function salvarRemarcar() {
  const dados = { inicio: instanteDe(r.dia, r.hora), duracao_min: Number(r.duracao_min), lembrete_min: Number(r.lembrete) || null }
  if (sessao.pode('ver_todas_carteiras')) dados.responsavel_id = r.responsavel_id
  await acao(() => remarcarVisita(props.id, dados), 'Visita remarcada.')
  if (!erro.value) remarcando.value = false
}

async function naoEDesta(orc) {
  const ok = await confirmar({ titulo: `${orc.codigo} não é desta visita?`, texto: 'O orçamento continua, só deixa de aparecer aqui.', botao: 'Tirar da visita' })
  if (!ok) return
  ocupado.value = true
  try {
    await desligarOrcamento(props.id, orc.id)
    await carregar()
  } catch (e) {
    erro.value = e.message || 'Não foi possível tirar o orçamento da visita.'
  } finally {
    ocupado.value = false
  }
}

async function novoOrcamento() {
  ocupado.value = true
  try {
    const orc = await criarOrcamento({ cliente_id: v.value.cliente_id, endereco_id: v.value.endereco_id, visita_id: v.value.id })
    router.push(`/orcamentos/${orc.id}`)
  } catch (e) {
    erro.value = e.message || 'Não foi possível abrir o orçamento.'
    ocupado.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="titulo" :subtitulo="subtitulo" @fechar="emit('fechar')">
    <p v-if="!v && !erro" class="nota" aria-live="polite">Carregando…</p>
    <template v-if="v">
      <div><span :class="SITUACAO[v.situacao].classe">{{ SITUACAO[v.situacao].texto }}</span></div>

      <div class="card ag-local">
        <b>{{ v.cliente }}</b>
        <span class="nota">{{ v.endereco || 'Sem endereço: na loja ou a combinar' }}</span>
        <span class="nota">Lembrete: {{ lembrete }}</span>
        <div class="ag-botoes">
          <a v-if="v.endereco" class="btn bp bs" :href="comoChegar(v.endereco)" target="_blank" rel="noopener noreferrer">Como chegar</a>
          <template v-if="aberta && mexe">
            <a class="btn bg bs" :href="v.whatsapp" target="_blank" rel="noopener noreferrer">Pedir confirmação no WhatsApp</a>
            <button class="btn bg bs" type="button" @click="abrirRemarcar">Remarcar</button>
          </template>
        </div>
      </div>

      <div v-if="remarcando" class="card ag-local">
        <b>Remarcar</b>
        <div class="grade-campos">
          <div class="campo"><label for="rm-dia">Dia</label><input id="rm-dia" v-model="r.dia" class="in" type="date" :min="hojeIso()" /></div>
          <div class="campo"><label for="rm-hora">Hora</label><input id="rm-hora" v-model="r.hora" class="in" type="time" step="900" /></div>
          <div class="campo"><label for="rm-dur">Duração</label><SelectBusca id="rm-dur" v-model="r.duracao_min" :opcoes="DURACOES" /></div>
          <div class="campo"><label for="rm-lem">Lembrete</label><SelectBusca id="rm-lem" v-model="r.lembrete" :opcoes="LEMBRETES" /></div>
          <div v-if="sessao.pode('ver_todas_carteiras')" class="campo campo-largo">
            <label for="rm-resp">Responsável</label><SelectBusca id="rm-resp" v-model="r.responsavel_id" :opcoes="opcoesResponsavel" />
          </div>
        </div>
        <div class="ag-botoes fim">
          <button class="btn bg bs" type="button" @click="remarcando = false">Voltar</button>
          <button class="btn bp bs" type="button" :disabled="ocupado" @click="salvarRemarcar">Salvar novo horário</button>
        </div>
      </div>

      <div v-if="v.situacao === 'agendada' && mexe" class="ag-linha">
        <span class="nota">O cliente confirmou que vai estar em casa?</span>
        <button class="btn bg bs" type="button" :disabled="ocupado" @click="confirmou">Cliente confirmou</button>
      </div>

      <label v-if="aberta && mexe" class="campo">
        O que foi feito na visita
        <textarea v-model="relato" class="in" rows="4" maxlength="2000" placeholder="Ex.: mediu cozinha e lavanderia, cliente quer cinza fosco, falta medir a parede da janela" />
      </label>

      <div v-if="v.situacao === 'feita'" class="ag-relato">
        <b>O que foi feito</b>
        <p>{{ v.relato }}</p>
        <span class="nota">Registrado por {{ v.responsavel.split(' ')[0] }} · aparece também no histórico do cliente</span>
      </div>

      <div v-if="v.situacao === 'faltou'" class="ag-linha">
        <span class="nota">O cliente não estava. Combine outro horário pelo WhatsApp e remarque.</span>
        <button v-if="mexe" class="btn bp bs" type="button" @click="abrirRemarcar">Remarcar</button>
      </div>

      <div v-if="v.situacao !== 'cancelada' && v.situacao !== 'faltou'" class="ag-feito">
        <b>Feito nesta visita</b>
        <div v-if="v.ligados.length" class="card sem-padding">
          <div v-for="l in v.ligados" :key="l.id" class="ag-lig">
            <span class="tag">{{ l.tipo }}</span>
            <div class="ag-lig-t"><b>{{ l.codigo }}</b><span class="nota">{{ l.situacao }}</span></div>
            <RouterLink class="btn bg bs" :to="`/orcamentos/${l.id}`">Abrir</RouterLink>
            <button v-if="mexe" class="btn bg bs" type="button" :disabled="ocupado" @click="naoEDesta(l)">Não é desta visita</button>
          </div>
        </div>
        <span v-else class="nota">Nada ainda. Orçamentos abertos durante a visita aparecem aqui.</span>
        <div v-if="aberta && sessao.pode('salvar_orcamento')" class="ag-botoes">
          <button class="btn bg bs" type="button" :disabled="ocupado || !v.endereco_id" @click="novoOrcamento">Novo orçamento desta visita</button>
          <span v-if="!v.endereco_id" class="nota">Visita sem endereço: abra o orçamento pela <RouterLink :to="`/clientes/${v.cliente_id}`">página do cliente</RouterLink>.</span>
        </div>
      </div>
    </template>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template v-if="v && aberta && mexe" #rodape>
      <button class="btn bg" type="button" :disabled="ocupado" @click="cancelar">Cancelar visita</button>
      <button class="btn bg" type="button" :disabled="ocupado" @click="faltou">Cliente não compareceu</button>
      <button class="btn bp" type="button" :disabled="ocupado" @click="feita">Marcar como feita</button>
    </template>
  </JanelaModal>
</template>
