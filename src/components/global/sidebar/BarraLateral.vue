<script setup>
// Trilho de 96 px com ícone e rótulo; grupo abre painel de 248 px ao lado (protótipo aprovado).
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MENU, menuDasAcoes } from '@/router/menu'
import { PERFIS } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import AvatarPessoa from '@/components/global/cards/AvatarPessoa.vue'
import MarcaRP from '@/components/global/marca/MarcaRP.vue'
import IconeMenu from './IconeMenu.vue'

const props = defineProps({ itens: { type: Array, default: () => MENU } })

const sessao = useSessaoStore()
const route = useRoute()
const router = useRouter()
const grupoAberto = ref(null)
const contaAberta = ref(false)

const menu = computed(() => menuDasAcoes(props.itens, sessao.acoes))
const ativo = (item) => (item.filhos ? item.filhos.some(ativo) : route.meta.menu === item.chave)
const nome = computed(() => sessao.usuario?.nome ?? '')
const grupo = computed(() => menu.value.find((item) => item.chave === grupoAberto.value))

function alternarGrupo(item) {
  grupoAberto.value = grupoAberto.value === item.chave ? null : item.chave
  contaAberta.value = false
}

function fechar() {
  grupoAberto.value = null
  contaAberta.value = false
}

async function sair() {
  await sessao.logout()
  router.replace({ name: 'entrar' })
}

function fecharFora(evento) {
  if (!evento.target.closest('.rail, .fly, .menu-conta')) fechar()
}

function fecharEsc(evento) {
  if (evento.key !== 'Escape' || !(grupoAberto.value || contaAberta.value)) return
  const chave = grupoAberto.value
  fechar()
  document.getElementById(chave ? `${chave}-btn` : 'conta-btn')?.focus()
}

watch(() => route.fullPath, fechar)
onMounted(() => {
  document.addEventListener('click', fecharFora)
  document.addEventListener('keydown', fecharEsc)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', fecharFora)
  document.removeEventListener('keydown', fecharEsc)
})
</script>

<template>
  <nav class="rail" aria-label="Navegação">
    <MarcaRP class="rail-logo" :tamanho="34" />
    <template v-for="item in menu" :key="item.chave">
      <button
        v-if="item.filhos"
        :id="`${item.chave}-btn`"
        class="rl gr"
        :class="{ on: ativo(item), ab: grupoAberto === item.chave }"
        type="button"
        :aria-expanded="grupoAberto === item.chave"
        :aria-controls="`${item.chave}-fly`"
        @click="alternarGrupo(item)"
      >
        <IconeMenu :nome="item.icone ?? item.chave" />
        {{ item.rotulo }}
      </button>
      <RouterLink
        v-else
        :to="item.rota"
        class="rl"
        :class="{ on: ativo(item) }"
        :aria-current="ativo(item) ? 'page' : undefined"
      >
        <IconeMenu :nome="item.icone ?? item.chave" />
        {{ item.rotulo }}
      </RouterLink>
    </template>
    <div class="rail-pe">
      <button
        id="conta-btn"
        class="rl"
        type="button"
        :aria-expanded="contaAberta"
        :aria-label="`Conta de ${nome}`"
        @click="contaAberta = !contaAberta; grupoAberto = null"
      >
        <AvatarPessoa :nome="nome" />
      </button>
    </div>
  </nav>
  <div v-if="grupo" :id="`${grupo.chave}-fly`" class="fly" :aria-label="grupo.rotulo">
    <div class="fly-t">{{ grupo.rotulo }}</div>
    <RouterLink
      v-for="filho in grupo.filhos"
      :key="filho.chave"
      :to="filho.rota"
      class="fl"
      :class="{ on: ativo(filho) }"
      :aria-current="ativo(filho) ? 'page' : undefined"
    >
      <IconeMenu :nome="filho.icone ?? filho.chave" />
      {{ filho.rotulo }}
    </RouterLink>
  </div>
  <div v-if="contaAberta" class="menu-conta card" role="dialog" aria-label="Conta">
    <div>
      <strong>{{ nome }}</strong><br />
      <small>{{ PERFIS[sessao.perfil] ?? '' }}</small>
    </div>
    <button class="btn bg bs" type="button" @click="sair">
      <IconeMenu nome="sair" />
      Sair
    </button>
  </div>
</template>
