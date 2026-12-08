<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessaoStore } from '../stores/sessao'
import MarcaRP from '@/components/global/marca/MarcaRP.vue'

const sessao = useSessaoStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const senha = ref('')
const erro = ref('')
const enviando = ref(false)
const ajuda = ref(false)

// Só volta para caminho interno (nunca para outro site).
function destinoSeguro() {
  const voltar = route.query.voltar
  return typeof voltar === 'string' && voltar.startsWith('/') && !voltar.startsWith('//') ? voltar : '/'
}

async function enviar() {
  erro.value = ''
  if (!email.value.trim() || !senha.value) {
    erro.value = 'Preencha e-mail e senha.'
    return
  }
  enviando.value = true
  try {
    await sessao.login(email.value.trim(), senha.value)
    router.replace(destinoSeguro())
  } catch (e) {
    erro.value = e.message
    senha.value = ''
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <main class="entrar">
    <div class="entrar-caixa">
      <div class="entrar-marca">
        <MarcaRP :tamanho="40" />
        <div><strong>REAL</strong><small>Gestão interna</small></div>
      </div>
      <form class="card" novalidate @submit.prevent="enviar">
        <div>
          <h1>Entrar</h1>
          <p class="sub">Use o e-mail da empresa.</p>
        </div>
        <label class="campo">
          E-mail
          <input v-model="email" class="in" type="email" autocomplete="username" autofocus />
        </label>
        <label class="campo">
          Senha
          <input v-model="senha" class="in" type="password" autocomplete="current-password" />
          <span class="dica">Depois de 5 tentativas erradas o acesso trava por 15 minutos.</span>
        </label>
        <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
        <button class="btn bp" type="submit" :disabled="enviando">
          {{ enviando ? 'Entrando…' : 'Entrar' }}
        </button>
        <button class="lk entrar-ajuda" type="button" :aria-expanded="ajuda" @click="ajuda = !ajuda">Esqueci a senha</button>
        <p v-if="ajuda" class="sub entrar-ajuda">Peça ao gerente: ele cria uma senha nova para você.</p>
      </form>
    </div>
  </main>
</template>
