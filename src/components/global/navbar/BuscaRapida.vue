<script setup>
// Busca rápida (Ctrl K) em janela central: clientes pelo nome, telefone ou documento e as telas do menu.
// Setas escolhem, Enter abre, Esc fecha. Só mostra o que o perfil pode ver.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { MENU, telasDasAcoes } from '@/router/menu'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { listarClientes } from '@/modules/clientes/services/clientes'
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import AvatarPessoa from '@/components/global/cards/AvatarPessoa.vue'

const emit = defineEmits(['fechar'])
const router = useRouter()
const sessao = useSessaoStore()

const termo = ref('')
const clientes = ref([])
const buscando = ref(false)
const escolhido = ref(0)
const campo = ref(null)
let espera = null
let pedido = 0

const telas = computed(() => {
  const t = termo.value.trim().toLowerCase()
  return telasDasAcoes(MENU, sessao.acoes).filter((tela) => !t || tela.rotulo.toLowerCase().includes(t))
})

const itens = computed(() => [
  ...clientes.value.map((c) => ({ tipo: 'cliente', chave: `c-${c.id}`, titulo: c.nome, sub: [c.telefone, c.cidade].filter(Boolean).join(' · '), destino: { name: 'clientes', query: { busca: c.nome } } })),
  ...telas.value.map((t) => ({ tipo: 'tela', chave: `t-${t.chave}`, titulo: t.rotulo, sub: 'Tela', icone: t.icone ?? t.chave, destino: t.rota })),
])

async function buscarClientes(texto) {
  const meu = ++pedido
  if (texto.length < 2 || !sessao.pode('ver_clientes')) {
    clientes.value = []
    return
  }
  buscando.value = true
  try {
    const resposta = await listarClientes({ busca: texto, limite: 6 })
    if (meu === pedido) clientes.value = (resposta.itens ?? resposta).slice(0, 6)
  } catch {
    if (meu === pedido) clientes.value = []
  } finally {
    if (meu === pedido) buscando.value = false
  }
}

watch(termo, (texto) => {
  escolhido.value = 0
  clearTimeout(espera)
  espera = setTimeout(() => buscarClientes(texto.trim()), 200)
})

// A lista rola junto com as setas para o item escolhido nunca ficar fora da vista.
watch(escolhido, async (i) => {
  await nextTick()
  const item = itens.value[i]
  if (item) document.getElementById(`cmdk-${item.chave}`)?.scrollIntoView?.({ block: 'nearest' })
})

function abrir(item) {
  if (!item) return
  emit('fechar')
  router.push(item.destino)
}

function teclas(evento) {
  if (evento.key === 'Escape') emit('fechar')
  else if (evento.key === 'ArrowDown') {
    evento.preventDefault()
    escolhido.value = Math.min(escolhido.value + 1, itens.value.length - 1)
  } else if (evento.key === 'ArrowUp') {
    evento.preventDefault()
    escolhido.value = Math.max(escolhido.value - 1, 0)
  } else if (evento.key === 'Enter') {
    evento.preventDefault()
    abrir(itens.value[escolhido.value])
  }
}

onMounted(async () => {
  await nextTick()
  campo.value?.focus()
})
onBeforeUnmount(() => clearTimeout(espera))
</script>

<template>
  <Teleport to="body">
    <div class="cmdk-veu" @click="emit('fechar')" />
    <div class="cmdk-caixa" role="dialog" aria-modal="true" aria-label="Buscar" @keydown="teclas">
      <div class="cmdk-campo">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          ref="campo"
          v-model="termo"
          type="search"
          placeholder="Buscar cliente, telefone ou tela"
          maxlength="100"
          aria-label="Buscar cliente, telefone ou tela"
          aria-controls="cmdk-lista"
          :aria-activedescendant="itens[escolhido] ? `cmdk-${itens[escolhido].chave}` : undefined"
        />
        <kbd class="tecla">Esc</kbd>
      </div>
      <ul id="cmdk-lista" class="cmdk-lista" role="listbox">
        <li v-if="clientes.length" class="cmdk-grupo" role="presentation">Clientes</li>
        <template v-for="(item, i) in itens" :key="item.chave">
          <li v-if="item.tipo === 'tela' && (i === 0 || itens[i - 1].tipo !== 'tela')" class="cmdk-grupo" role="presentation">Telas</li>
          <li :id="`cmdk-${item.chave}`" role="option" :aria-selected="i === escolhido">
            <button class="cmdk-item" :class="{ on: i === escolhido }" type="button" tabindex="-1" @click="abrir(item)" @mousemove="escolhido = i">
              <AvatarPessoa v-if="item.tipo === 'cliente'" :nome="item.titulo" />
              <span v-else class="cmdk-ic"><IconeMenu :nome="item.icone" /></span>
              <span class="cmdk-tx"><b>{{ item.titulo }}</b><small v-if="item.sub">{{ item.sub }}</small></span>
            </button>
          </li>
        </template>
        <li v-if="!itens.length" class="cmdk-vazio" role="presentation">
          {{ buscando ? 'Buscando…' : 'Nada encontrado com esse termo.' }}
        </li>
      </ul>
      <div class="cmdk-pe">
        <span><kbd class="tecla">↑</kbd><kbd class="tecla">↓</kbd> escolher</span>
        <span><kbd class="tecla">Enter</kbd> abrir</span>
        <span><kbd class="tecla">Esc</kbd> fechar</span>
      </div>
    </div>
  </Teleport>
</template>
