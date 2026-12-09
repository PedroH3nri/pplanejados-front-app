<script setup>
// Barra do celular (aprovada em 09/12): três telas principais do perfil e "Mais", que sobe com o resto do menu.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MENU, atalhosDoCelular, menuDoMais } from '@/router/menu'
import { PERFIS } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import AvatarPessoa from '@/components/global/cards/AvatarPessoa.vue'
import IconeMenu from './IconeMenu.vue'

const props = defineProps({ itens: { type: Array, default: () => MENU } })

const sessao = useSessaoStore()
const route = useRoute()
const router = useRouter()
const aberto = ref(false)

const atalhos = computed(() => atalhosDoCelular(props.itens, sessao.acoes, sessao.perfil))
const mais = computed(() => menuDoMais(props.itens, sessao.acoes, atalhos.value))
const nome = computed(() => sessao.usuario?.nome ?? '')
const ativo = (item) => (item.filhos ? item.filhos.some(ativo) : route.meta.menu === item.chave)
const maisAtivo = computed(() => mais.value.some(ativo))

const fechar = () => (aberto.value = false)

async function sair() {
  await sessao.logout()
  router.replace({ name: 'entrar' })
}

function fecharEsc(evento) {
  if (evento.key !== 'Escape' || !aberto.value) return
  fechar()
  document.getElementById('mais-btn')?.focus()
}

watch(() => route.fullPath, fechar)
onMounted(() => document.addEventListener('keydown', fecharEsc))
onBeforeUnmount(() => document.removeEventListener('keydown', fecharEsc))
</script>

<template>
  <nav class="cel" aria-label="Navegação">
    <RouterLink
      v-for="a in atalhos"
      :key="a.chave"
      :to="a.rota"
      class="cel-i"
      :class="{ on: ativo(a) && !aberto }"
      :aria-current="ativo(a) ? 'page' : undefined"
    >
      <IconeMenu :nome="a.icone ?? a.chave" />
      <span>{{ a.curto ?? a.rotulo }}</span>
    </RouterLink>
    <button id="mais-btn" class="cel-i" :class="{ on: aberto || maisAtivo }" type="button" :aria-expanded="aberto" aria-controls="folha-mais" @click="aberto = !aberto">
      <IconeMenu nome="mais" />
      <span>Mais</span>
    </button>
  </nav>
  <Transition name="folha">
    <div v-if="aberto" class="folha-veu" @click.self="fechar">
      <div id="folha-mais" class="folha" role="dialog" aria-modal="true" aria-label="Mais opções">
        <span class="folha-alca" aria-hidden="true" />
        <div class="folha-conta">
          <AvatarPessoa :nome="nome" />
          <div>
            <strong>{{ nome }}</strong>
            <small>{{ PERFIS[sessao.perfil] ?? '' }}</small>
          </div>
          <button class="btn bg bs" type="button" @click="sair"><IconeMenu nome="sair" />Sair</button>
        </div>
        <template v-for="item in mais" :key="item.chave">
          <template v-if="item.filhos">
            <div class="fly-s hr">{{ item.rotulo }}</div>
            <RouterLink v-for="f in item.filhos" :key="f.chave" :to="f.rota" class="fl" :class="{ on: ativo(f) }" :aria-current="ativo(f) ? 'page' : undefined">
              <IconeMenu :nome="f.icone ?? f.chave" />
              {{ f.rotulo }}
            </RouterLink>
          </template>
          <RouterLink v-else :to="item.rota" class="fl" :class="{ on: ativo(item) }" :aria-current="ativo(item) ? 'page' : undefined">
            <IconeMenu :nome="item.icone ?? item.chave" />
            {{ item.rotulo }}
          </RouterLink>
        </template>
      </div>
    </div>
  </Transition>
</template>
