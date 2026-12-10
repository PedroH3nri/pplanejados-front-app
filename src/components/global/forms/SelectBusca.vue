<script setup>
// Select com busca (no lugar do Select2): abre a lista, filtra pelo texto, setas escolhem e Enter confirma.
// A lista vai para o <body> (Teleport) com posição fixa calculada do botão: nenhum painel com rolagem,
// grupo recolhível ou janela corta ou cobre a lista; abre para cima quando falta espaço embaixo.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

const valor = defineModel({ type: [String, Number, null], default: null })
const props = defineProps({
  id: { type: String, required: true },
  opcoes: { type: Array, required: true }, // [{ valor, rotulo }]
  vazio: { type: String, default: 'Escolha…' },
  rotulo: { type: String, default: undefined }, // quando não há <label for> visível
})

const aberto = ref(false)
const termo = ref('')
const marcada = ref(0)
const raiz = ref(null)
const busca = ref(null)
const lista = ref(null)
const posicao = ref({})
const noMontador = ref(false)
const ALTURA_LISTA = 280

/** Coloca a lista colada ao botão (embaixo, ou em cima quando não cabe). */
function posicionar() {
  const b = document.getElementById(props.id)?.getBoundingClientRect()
  if (!b) return
  const embaixo = window.innerHeight - b.bottom - 8, emCima = b.top - 8
  const sobe = embaixo < Math.min(ALTURA_LISTA, 200) && emCima > embaixo
  const largura = Math.max(b.width, 200)
  const left = Math.min(b.left, window.innerWidth - largura - 8)
  posicao.value = sobe
    ? { left: `${left}px`, width: `${largura}px`, bottom: `${window.innerHeight - b.top + 4}px`, maxHeight: `${Math.min(ALTURA_LISTA, emCima)}px` }
    : { left: `${left}px`, width: `${largura}px`, top: `${b.bottom + 4}px`, maxHeight: `${Math.min(ALTURA_LISTA, embaixo)}px` }
}

const escolhida = computed(() => props.opcoes.find((o) => o.valor === valor.value) ?? null)
const filtradas = computed(() => {
  const t = termo.value.trim().toLowerCase()
  return t ? props.opcoes.filter((o) => o.rotulo.toLowerCase().includes(t)) : props.opcoes
})

async function abrir() {
  noMontador.value = !!raiz.value?.closest('.montador')
  posicionar()
  aberto.value = true
  termo.value = ''
  marcada.value = Math.max(0, filtradas.value.findIndex((o) => o.valor === valor.value))
  await nextTick()
  busca.value?.focus()
}

function fechar(devolverFoco = true) {
  aberto.value = false
  if (devolverFoco) document.getElementById(props.id)?.focus()
}

function escolher(opcao) {
  if (!opcao) return
  valor.value = opcao.valor
  fechar()
}

function teclas(evento) {
  if (evento.key === 'Escape') fechar()
  else if (evento.key === 'ArrowDown') {
    evento.preventDefault()
    marcada.value = Math.min(marcada.value + 1, filtradas.value.length - 1)
  } else if (evento.key === 'ArrowUp') {
    evento.preventDefault()
    marcada.value = Math.max(marcada.value - 1, 0)
  } else if (evento.key === 'Enter') {
    evento.preventDefault()
    escolher(filtradas.value[marcada.value])
  }
}

function fora(evento) {
  if (aberto.value && !raiz.value?.contains(evento.target) && !lista.value?.contains(evento.target)) fechar(false)
}

/** Rolagem de fora da lista ou mudança de tamanho da tela: acompanha o botão. */
function acompanhar(evento) {
  if (aberto.value && !lista.value?.contains(evento.target)) posicionar()
}

onMounted(() => {
  document.addEventListener('mousedown', fora)
  window.addEventListener('scroll', acompanhar, true)
  window.addEventListener('resize', acompanhar)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', fora)
  window.removeEventListener('scroll', acompanhar, true)
  window.removeEventListener('resize', acompanhar)
})
</script>

<template>
  <div ref="raiz" class="sel">
    <button
      :id="id"
      class="in sel-botao"
      type="button"
      aria-haspopup="listbox"
      :aria-label="rotulo ? `${rotulo}: ${escolhida?.rotulo ?? vazio}` : undefined"
      :aria-expanded="aberto"
      @click="aberto ? fechar() : abrir()"
      @keydown.down.prevent="abrir"
    >
      <span :class="{ 'vazio-sel': !escolhida }">{{ escolhida?.rotulo ?? vazio }}</span>
    </button>
    <Teleport to="body">
    <div v-if="aberto" ref="lista" class="sel-lista sel-lista--solta" :class="{ 'sel-lista--montador': noMontador }" :style="posicao" @keydown="teclas">
      <input
        ref="busca"
        v-model="termo"
        class="in"
        type="search"
        placeholder="Buscar…"
        maxlength="100"
        role="combobox"
        aria-expanded="true"
        :aria-controls="`${id}-lista`"
        :aria-activedescendant="filtradas[marcada] ? `${id}-op-${marcada}` : undefined"
        aria-label="Buscar na lista"
        @input="marcada = 0"
      />
      <ul :id="`${id}-lista`" class="sel-opcoes" role="listbox">
        <li
          v-for="(opcao, i) in filtradas"
          :id="`${id}-op-${i}`"
          :key="opcao.valor"
          class="sel-opcao"
          :class="{ on: i === marcada }"
          role="option"
          :aria-selected="opcao.valor === valor"
          @mousedown.prevent="escolher(opcao)"
          @mousemove="marcada = i"
        >
          {{ opcao.rotulo }}
        </li>
        <li v-if="!filtradas.length" class="sel-nada" role="presentation">Nada encontrado.</li>
      </ul>
    </div>
    </Teleport>
  </div>
</template>
