<script setup>
// Funil de negociação: vistas Em andamento (quadro das 4 etapas abertas), Ganhas e Perdidas (tabela).
// Arrastar ou setas do teclado mudam a etapa; Ganho e Perdido aparecem embaixo enquanto arrasta.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { diaMes, hojeIso, iniciais, moeda } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import FichaNegociacao from '../components/FichaNegociacao.vue'
import NovoPossivelClienteModal from '../components/NovoPossivelClienteModal.vue'
import PerdidoModal from '../components/PerdidoModal.vue'
import { listarFunil, mudarEtapa, obterNegociacao } from '../services/negociacoes'
import { ABERTAS, ETAPA, ETAPAS, MOTIVO, etiqueta } from '../services/rotulos'

const route = useRoute()
const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const veTodos = computed(() => sessao.pode('ver_todas_carteiras'))

const POR_PAGINA = 10
const VISTAS = [
  { valor: 'andamento', rotulo: 'Em andamento' },
  { valor: 'ganhas', rotulo: 'Ganhas' },
  { valor: 'perdidas', rotulo: 'Perdidas' },
]

const listas = ref({ andamento: [], ganhas: [], perdidas: [] })
const vista = ref('andamento')
const pagina = ref(0)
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
  const filtros = { busca: busca.value, vendedor_id: vendedorId.value }
  try {
    const [andamento, ganhas, perdidas] = await Promise.all(VISTAS.map((v) => listarFunil({ ...filtros, vista: v.valor })))
    listas.value = { andamento, ganhas, perdidas }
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
watch(vista, () => (pagina.value = 0))

const somar = (lista) => lista.reduce((t, c) => t + Number(c.valor ?? 0), 0)
const cartoes = computed(() => [...listas.value.andamento, ...listas.value.ganhas, ...listas.value.perdidas])
const colunas = computed(() =>
  ETAPAS.filter((e) => ABERTAS.includes(e.valor)).map((e) => {
    const lista = listas.value.andamento.filter((c) => c.etapa === e.valor)
    return { ...e, cartoes: lista, soma: somar(lista) }
  }),
)
const resumo = computed(() => {
  const n = listas.value.andamento.length
  const total = somar(listas.value.andamento)
  return `${n} ${n === 1 ? 'negociação' : 'negociações'} em andamento${total ? ` · ${moeda(total)}` : ''}`
})
const fechadas = computed(() => listas.value[vista.value] ?? [])
const paginaFechadas = computed(() => fechadas.value.slice(pagina.value * POR_PAGINA, (pagina.value + 1) * POR_PAGINA))
const opcoesVendedor = computed(() => [{ valor: '', rotulo: 'Todos os vendedores' }, ...vendedores.value.map((v) => ({ valor: v.id, rotulo: v.nome }))])

// "há 3 dias na etapa" pelo dia de Brasília; sem data, nada.
function diasNaEtapa(cartao) {
  if (!cartao.etapa_desde) return ''
  const dias = Math.round((Date.parse(hojeIso()) - Date.parse(hojeIso(new Date(cartao.etapa_desde)))) / 864e5)
  if (dias <= 0) return 'Entrou hoje'
  return `há ${dias} ${dias === 1 ? 'dia' : 'dias'} na etapa`
}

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
        <p aria-live="polite">{{ estado === 'pronto' ? resumo : '' }}</p>
      </div>
      <div class="cab-acoes">
        <button class="btn bp" type="button" @click="novo = 'direto'">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Novo possível cliente
        </button>
      </div>
    </div>

    <div class="filtros">
      <div class="seg" role="group" aria-label="Quais negociações">
        <button v-for="v in VISTAS" :key="v.valor" type="button" :aria-pressed="vista === v.valor" @click="vista = v.valor">
          {{ v.rotulo }} <span class="seg-n">{{ listas[v.valor].length }}</span>
        </button>
      </div>
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar no funil</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" placeholder="Buscar cliente" maxlength="100" />
      </label>
      <SelectBusca v-if="veTodos" id="filtro-vendedor" v-model="vendedorId" class="sel-filtro" :opcoes="opcoesVendedor" rotulo="Vendedor" />
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar o funil. Recarregue a página.</p>

    <template v-if="vista === 'andamento'">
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
          <div class="kh" :style="{ '--cor-etapa': `var(${c.cor})` }">
            <i /><span class="kh-nome">{{ c.rotulo }}</span><span class="n">{{ c.cartoes.length }}</span>
            <span class="kh-v">{{ c.soma ? moeda(c.soma) : '–' }}</span>
          </div>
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
            <small>{{ d.ambientes }}</small>
            <small class="orc">Sem orçamento ainda</small>
            <div class="mt">
              <span v-if="etiqueta(d)" :class="etiqueta(d).classe">{{ etiqueta(d).texto }}<template v-if="d.proximo_retorno"> · {{ diaMes(d.proximo_retorno) }}</template></span>
              <small v-else>{{ diasNaEtapa(d) }}</small>
              <span class="who" :title="d.vendedor.nome">{{ iniciais(d.vendedor.nome) }}</span>
            </div>
          </div>
          <div v-if="estado === 'pronto' && !c.cartoes.length" class="kfoot">Nenhuma negociação nesta etapa</div>
        </div>
      </div>
      <p class="nota">Arraste o card para outra etapa ou selecione e use as setas do teclado. Para fechar ou perder, arraste até as áreas que aparecem embaixo.</p>
    </template>

    <div v-else class="card rolagem-x">
      <table class="tbl tbl-clicavel" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Cliente</th><th>Cômodos</th><th>Valor</th><th>Situação</th><th>Desde</th><th>Vendedor</th></tr>
        </thead>
        <tbody>
          <tr v-for="d in paginaFechadas" :key="d.id" tabindex="0" @click="abrir(d.id)" @keydown.enter="abrir(d.id)">
            <td><strong>{{ d.cliente_nome }}</strong></td>
            <td class="sub-linha">{{ d.ambientes }}</td>
            <td class="num"><strong>{{ d.valor ? moeda(d.valor) : '–' }}</strong></td>
            <td>
              <span v-if="d.etapa === 'ganho'" class="tag ok">Ganho</span>
              <span v-else class="tag">{{ MOTIVO[d.motivo_perda] ?? 'Perdido' }}</span>
            </td>
            <td class="num sub-linha">{{ diaMes((d.etapa_desde ?? d.atualizado_em).slice(0, 10)) }}</td>
            <td>{{ d.vendedor.nome }}</td>
          </tr>
          <tr v-if="estado === 'pronto' && !fechadas.length">
            <td colspan="6" class="sub-linha">Nada por aqui com esses filtros.</td>
          </tr>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="fechadas.length" />
    </div>

    <div v-if="arrastando" class="drop-fim" role="group" aria-label="Fechar negociação">
      <div class="dz ok" :class="{ on: alvo === 'ganho' }" @dragover.prevent="alvo = 'ganho'" @dragleave="alvo = null" @drop.prevent="soltar('ganho')">
        <strong>Ganho</strong><span>Solte aqui para fechar a venda</span>
      </div>
      <div class="dz er" :class="{ on: alvo === 'perdido' }" @dragover.prevent="alvo = 'perdido'" @dragleave="alvo = null" @drop.prevent="soltar('perdido')">
        <strong>Perdido</strong><span>Solte aqui e informe o motivo</span>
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
