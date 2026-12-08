<script setup>
// Ficha lateral da negociação (protótipo, print 23): etapas, dados, ações, registrar contato e histórico.
import { computed, ref } from 'vue'
import PainelLateral from '@/components/global/feedback/PainelLateral.vue'
import { ORIGEM } from '@/modules/clientes/services/rotulos'
import { diaMes, hojeIso, moeda, quando } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import { registrarContato } from '../services/negociacoes'
import { ABERTAS, ETAPA, ETAPAS, etiqueta, proxima, TIPOS_CONTATO } from '../services/rotulos'

const props = defineProps({ negociacao: { type: Object, required: true } })
const emit = defineEmits(['fechar', 'mover', 'perder', 'atualizada'])
const avisos = useAvisosStore()

const tipo = ref('whatsapp')
const nota = ref('')
const retorno = ref('')
const erro = ref('')
const enviando = ref(false)

const n = computed(() => props.negociacao)
const aberta = computed(() => ABERTAS.includes(n.value.etapa))
const seguinte = computed(() => proxima(n.value.etapa))
const marca = computed(() => etiqueta(n.value))
const passos = computed(() => {
  const atual = ETAPA[n.value.etapa].indice
  return ETAPAS.slice(0, 5).map((e, i) => ({ ...e, classe: i < atual ? 'f' : i === atual ? 'c' : '' }))
})

async function registrar() {
  erro.value = ''
  if (!nota.value.trim()) {
    erro.value = 'Escreva o que foi conversado.'
    return
  }
  enviando.value = true
  try {
    await registrarContato(n.value.id, { tipo: tipo.value, nota: nota.value.trim(), proximo_retorno: retorno.value || null })
    nota.value = ''
    retorno.value = ''
    avisos.mostrar('Contato registrado no histórico.')
    emit('atualizada')
  } catch (e) {
    erro.value = Object.values(e.campos ?? {})[0] ?? e.message
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <PainelLateral rotulo="Negociação" :titulo="n.cliente_nome" subtitulo="Sem orçamento ainda" @fechar="emit('fechar')">
    <div class="chips">
      <span class="tag ac">{{ ETAPA[n.etapa].rotulo }}</span>
      <span v-if="marca" :class="marca.classe">{{ marca.texto }}</span>
    </div>
    <div v-if="n.etapa !== 'perdido'" class="stp" aria-label="Etapas do funil">
      <div v-for="p in passos" :key="p.valor" :class="p.classe"><i />{{ p.rotulo }}</div>
    </div>
    <dl class="dl">
      <dt>Ambientes</dt>
      <dd>{{ n.ambientes }}</dd>
      <dt>Valor</dt>
      <dd><strong>{{ n.valor ? moeda(n.valor) : 'A definir' }}</strong></dd>
      <dt>Origem</dt>
      <dd>{{ ORIGEM[n.origem] }}<template v-if="n.codigo_configurador"> · {{ n.codigo_configurador }}</template></dd>
      <dt>Vendedor</dt>
      <dd>{{ n.vendedor.nome }}</dd>
      <dt>WhatsApp</dt>
      <dd>{{ n.telefone }}</dd>
      <dt>Próximo retorno</dt>
      <dd>{{ n.proximo_retorno ? diaMes(n.proximo_retorno) : '–' }}</dd>
    </dl>
    <div class="linha-acoes">
      <button v-if="seguinte" class="btn bp bs" type="button" @click="emit('mover', n, seguinte.valor)">Avançar para {{ seguinte.rotulo }}</button>
      <button v-if="n.etapa === 'proposta_enviada'" class="btn bp bs" type="button" @click="emit('mover', n, 'ganho')">Marcar como ganho</button>
      <button v-if="aberta" class="btn bg bs" type="button" @click="emit('perder', n)">Marcar como perdido</button>
      <button v-if="n.etapa === 'perdido'" class="btn bg bs" type="button" @click="emit('mover', n, 'possivel_cliente')">Reabrir negociação</button>
    </div>
    <details v-if="n.pedido_configurador" class="secao">
      <summary>Pedido do configurador {{ n.codigo_configurador }}</summary>
      <div class="mensagem-whats">{{ n.pedido_configurador }}</div>
    </details>
    <div v-if="aberta" class="secao">
      <h3>Registrar contato</h3>
      <div class="chips" role="group" aria-label="Tipo de contato">
        <button
          v-for="t in TIPOS_CONTATO"
          :key="t.valor"
          class="btn bs"
          :class="tipo === t.valor ? 'bp' : 'bg'"
          type="button"
          :aria-pressed="tipo === t.valor"
          @click="tipo = t.valor"
        >
          {{ t.rotulo }}
        </button>
      </div>
      <label class="sr-only" for="contato-nota">O que foi conversado</label>
      <textarea id="contato-nota" v-model="nota" class="in" rows="3" maxlength="1000" placeholder="O que foi conversado" />
      <div class="linha-acoes linha-fim">
        <label class="campo campo-suave">
          Próximo retorno
          <input v-model="retorno" class="in" type="date" :min="hojeIso()" />
        </label>
        <button class="btn bg empurra" type="button" :disabled="enviando" @click="registrar">Registrar</button>
      </div>
      <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    </div>
    <div class="secao">
      <h3>Histórico</h3>
      <ul class="tl">
        <li v-for="i in n.interacoes" :key="i.id">
          {{ i.nota }}<span>{{ quando(i.criado_em) }} · {{ i.usuario_nome }}</span>
        </li>
      </ul>
    </div>
  </PainelLateral>
</template>
