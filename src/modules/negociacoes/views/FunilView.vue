<script setup>
// Funil de negociação em quadro (protótipo, print 21): arrastar ou setas do teclado mudam a etapa.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes, iniciais, mil, moeda } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import FichaNegociacao from '../components/FichaNegociacao.vue'
import NovoPossivelClienteModal from '../components/NovoPossivelClienteModal.vue'
import PerdidoModal from '../components/PerdidoModal.vue'
import { listarFunil, mudarEtapa, obterNegociacao } from '../services/negociacoes'
import { ETAPA, ETAPAS, etiqueta } from '../services/rotulos'

const route = useRoute()
const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const veTodos = computed(() => sessao.pode('ver_todas_carteiras'))

const cartoes = ref([])
const estado = ref('carregando')
const busca = ref('')
const vendedorId = ref('')
const vendedores = ref([])
const arrastando = ref(null)
const alvo = ref(null)
const perdendo = ref(null)
const aberta = ref(null)
const novo = ref(null)
const quadro = ref(null)
let espera = null

async function carregar() {
  try {
    cartoes.value = await listarFunil({ busca: busca.value, vendedor_id: vendedorId.value })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(carregar, 300)
})
watch(vendedorId, carregar)

const colunas = computed(() =>
  ETAPAS.map((e) => {
    const lista = cartoes.value.filter((c) => c.etapa === e.valor)
    const soma = lista.reduce((t, c) => t + Number(c.valor ?? 0), 0)
    return { ...e, cartoes: lista, soma, qtd: lista.length === 1 ? '1 card' : `${lista.length} cards` }
  }),
)

async function abrir(id) {
  try {
    aberta.value = await obterNegociacao(id)
    router.replace({ query: { ...route.query, n: id } })
  } catch (e) {
    avisos.erro(e.message)
  }
}

function fecharFicha() {
  aberta.value = null
  const { n, ...resto } = route.query
  router.replace({ query: resto })
}

async function recarregarFicha() {
  if (aberta.value) aberta.value = await obterNegociacao(aberta.value.id)
  carregar()
}

async function mover(cartao, etapa, comTeclado = false) {
  if (!cartao || cartao.etapa === etapa) return
  if (etapa === 'ganho' && cartao.etapa !== 'proposta_enviada') {
    avisos.erro('Ganho só depois da proposta enviada.')
    return
  }
  if (etapa === 'perdido') {
    perdendo.value = cartao
    return
  }
  await enviar(cartao, { etapa }, comTeclado)
}

async function enviar(cartao, dados, comTeclado = false) {
  const de = ETAPA[cartao.etapa].rotulo
  try {
    const atualizada = await mudarEtapa(cartao.id, dados)
    avisos.mostrar(`${cartao.cliente_nome}: ${de} → ${ETAPA[atualizada.etapa].rotulo}. Registrado no histórico.`)
    if (aberta.value?.id === atualizada.id) aberta.value = atualizada
    await carregar()
    if (comTeclado) {
      await nextTick()
      quadro.value?.querySelector(`[data-id="${cartao.id}"]`)?.focus()
    }
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function confirmarPerda(dados) {
  const cartao = perdendo.value
  perdendo.value = null
  await enviar(cartao, dados)
}

function soltar(etapa) {
  const cartao = cartoes.value.find((c) => c.id === arrastando.value)
  arrastando.value = null
  alvo.value = null
  mover(cartao, etapa)
}

function iniciarArraste(evento, cartao) {
  arrastando.value = cartao.id
  evento.dataTransfer.effectAllowed = 'move'
  evento.dataTransfer.setData('text/plain', cartao.id)
}

function teclado(evento, cartao) {
  if (evento.key === 'Enter' || evento.key === ' ') {
    evento.preventDefault()
    return abrir(cartao.id)
  }
  if (evento.key !== 'ArrowRight' && evento.key !== 'ArrowLeft') return
  evento.preventDefault()
  const i = ETAPA[cartao.etapa].indice + (evento.key === 'ArrowRight' ? 1 : -1)
  if (i >= 0 && i < ETAPAS.length) mover(cartao, ETAPAS[i].valor, true)
}

async function criada(negociacao) {
  novo.value = null
  avisos.mostrar(`${negociacao.cliente_nome} entrou no funil como possível cliente.`)
  await carregar()
  aberta.value = negociacao
}

function abrirExistente(id) {
  novo.value = null
  abrir(id)
}

watch(
  () => route.query.colar,
  (colar) => {
    if (colar) {
      novo.value = 'configurador'
      const { colar: _, ...resto } = route.query
      router.replace({ query: resto })
    }
  },
  { immediate: true },
)

onMounted(() => {
  carregar()
  if (route.query.n) abrir(route.query.n)
  if (veTodos.value) vendedoresAtivos().then((v) => (vendedores.value = v)).catch(() => {})
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Funil de negociação</h1>
        <p>Arraste o card ou use as setas do teclado para mudar a etapa. Perdido pede o motivo.</p>
      </div>
      <div class="cab-acoes">
        <button class="btn bp" type="button" @click="novo = 'direto'">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Novo possível cliente
        </button>
      </div>
    </div>

    <div class="filtros">
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar no funil</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" placeholder="Buscar no funil" maxlength="100" />
      </label>
      <select v-if="veTodos" v-model="vendedorId" class="in auto" aria-label="Vendedor">
        <option value="">Todos os vendedores</option>
        <option v-for="v in vendedores" :key="v.id" :value="v.id">{{ v.nome }}</option>
      </select>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar o funil. Recarregue a página.</p>

    <div class="fbar" aria-label="Resumo do funil">
      <div v-for="c in colunas" :key="c.valor" :class="{ on: c.valor === 'proposta_enviada' || c.valor === 'ganho' }">
        <span>{{ c.rotulo }}</span>
        <b>{{ mil(c.soma) }}</b>
        <span>{{ c.qtd }}</span>
      </div>
    </div>

    <div class="kb-rolagem">
      <div ref="quadro" class="kb" :aria-busy="estado === 'carregando'">
        <div
          v-for="c in colunas"
          :key="c.valor"
          class="kcol"
          :class="{ drop: alvo === c.valor }"
          :aria-label="c.rotulo"
          @dragover.prevent="alvo = c.valor"
          @dragleave="alvo === c.valor && (alvo = null)"
          @drop.prevent="soltar(c.valor)"
        >
          <div class="kh" :style="{ '--cor-etapa': `var(${c.cor})` }"><i />{{ c.rotulo }} <span class="n">{{ c.cartoes.length }}</span></div>
          <div
            v-for="d in c.cartoes"
            :key="d.id"
            class="card deal"
            :class="{ arr: arrastando === d.id }"
            draggable="true"
            tabindex="0"
            :data-id="d.id"
            :aria-label="`${d.cliente_nome}, ${c.rotulo}. Setas mudam a etapa, Enter abre.`"
            @dragstart="iniciarArraste($event, d)"
            @dragend="arrastando = null; alvo = null"
            @click="abrir(d.id)"
            @keydown="teclado($event, d)"
          >
            <div class="tp">
              <strong>{{ d.cliente_nome }}</strong>
              <span v-if="d.valor">{{ moeda(d.valor) }}</span>
              <span v-else class="sem-valor">A definir</span>
            </div>
            <small>Sem orçamento ainda</small>
            <small>{{ d.ambientes }}</small>
            <div class="mt">
              <span v-if="etiqueta(d)" :class="etiqueta(d).classe">{{ etiqueta(d).texto }}</span>
              <span v-else />
              <span class="chips">
                <small v-if="d.proximo_retorno">{{ diaMes(d.proximo_retorno) }}</small>
                <span class="who" :title="d.vendedor.nome">{{ iniciais(d.vendedor.nome) }}</span>
              </span>
            </div>
          </div>
          <div v-if="estado === 'pronto' && !c.cartoes.length" class="kfoot">Solte um card aqui</div>
        </div>
      </div>
    </div>

    <FichaNegociacao
      v-if="aberta"
      :negociacao="aberta"
      @fechar="fecharFicha"
      @mover="mover"
      @perder="perdendo = $event"
      @atualizada="recarregarFicha"
    />
    <PerdidoModal
      v-if="perdendo"
      :subtitulo="`${perdendo.cliente_nome} · ${perdendo.valor ? moeda(perdendo.valor) : 'sem valor'}`"
      @fechar="perdendo = null"
      @confirmar="confirmarPerda"
    />
    <NovoPossivelClienteModal
      v-if="novo"
      :modo-inicial="novo"
      :vendedores="vendedores"
      :escolhe-vendedor="veTodos"
      @fechar="novo = null"
      @criada="criada"
      @abrir="abrirExistente"
    />
  </section>
</template>
