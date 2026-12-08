<script setup>
// Tela de entrar, do protótipo aprovado (Login.dc.html, 08/12): entrar, esqueci a senha e primeiro acesso.
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSessaoStore } from '../stores/sessao'
import { useTemaStore } from '@/stores/tema'
import MarcaRP from '@/components/global/marca/MarcaRP.vue'
import AvisoFlash from '@/components/global/feedback/AvisoFlash.vue'

const sessao = useSessaoStore()
const tema = useTemaStore()
const router = useRouter()
const route = useRoute()

const modo = ref(sessao.usuario?.deve_trocar_senha ? 'trocar' : 'entrar')
const email = ref('')
const senha = ref('')
const verSenha = ref(false)
const capsLigado = ref(false)
const enviando = ref(false)
const aviso = ref(route.query.expirou ? avisoExpirou() : null)
const travadoAte = ref(null)
const campoVazio = ref(false)

// Só no primeiro acesso logo depois do login: a senha digitada vira a "senha atual" da troca.
const senhaDoLogin = ref('')
const senhaAtual = ref('')
const nova = ref('')
const repetida = ref('')

const escuro = computed(() => tema.tema === 'dark')
const nome = computed(() => sessao.usuario?.nome?.split(' ')[0] ?? '')
const titulo = computed(() => ({ esqueci: 'Esqueceu a senha?', trocar: 'Crie sua senha' })[modo.value] ?? 'Entrar na Real')
const travado = computed(() => travadoAte.value !== null)
const regras = computed(() => [
  { texto: 'Pelo menos 10 caracteres', ok: nova.value.length >= 10 },
  { texto: 'Letras e números', ok: /\p{L}/u.test(nova.value) && /\d/.test(nova.value) },
  { texto: 'As duas iguais', ok: nova.value !== '' && nova.value === repetida.value },
])
const novaValida = computed(() => regras.value.every((r) => r.ok) && (senhaDoLogin.value || senhaAtual.value))

function avisoExpirou() {
  return { tipo: 'ok', titulo: 'Você saiu do sistema.', texto: 'Sua sessão expirou. Entre de novo para continuar.' }
}

// Só volta para caminho interno (nunca para outro site).
function destinoSeguro() {
  const voltar = route.query.voltar
  return typeof voltar === 'string' && voltar.startsWith('/') && !voltar.startsWith('//') ? voltar : '/'
}

function horaDaqui(segundos) {
  const quando = new Date(Date.now() + segundos * 1000)
  return quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function lerCaps(evento) {
  capsLigado.value = Boolean(evento.getModifierState?.('CapsLock'))
}

function avisoDoErro(erro) {
  if (erro.status === 429) {
    const segundos = Number(erro.cabecalho('Retry-After')) || 15 * 60
    travadoAte.value = horaDaqui(segundos)
    return { tipo: 'wn', titulo: 'Acesso travado por 15 minutos.', texto: `Foram 5 tentativas erradas. Tente de novo às ${travadoAte.value} ou peça ao gerente uma senha nova.` }
  }
  if (erro.status === 401) {
    const restantes = Number(erro.cabecalho('X-Tentativas-Restantes'))
    const texto = Number.isFinite(restantes) && restantes > 0
      ? `Mais ${restantes} ${restantes === 1 ? 'tentativa' : 'tentativas'} antes de travar por 15 minutos.`
      : ''
    return { tipo: 'er', titulo: erro.message, texto }
  }
  return { tipo: 'er', titulo: erro.message, texto: '' }
}

async function enviar() {
  campoVazio.value = !email.value.trim() || !senha.value
  if (campoVazio.value) {
    aviso.value = { tipo: 'er', titulo: 'Preencha e-mail e senha.', texto: '' }
    return
  }
  enviando.value = true
  aviso.value = null
  try {
    await sessao.login(email.value.trim(), senha.value)
    if (sessao.usuario?.deve_trocar_senha) {
      senhaDoLogin.value = senha.value
      modo.value = 'trocar'
    } else {
      router.replace(destinoSeguro())
    }
  } catch (erro) {
    aviso.value = avisoDoErro(erro)
  } finally {
    senha.value = ''
    enviando.value = false
  }
}

async function salvarNova() {
  if (!novaValida.value) return
  enviando.value = true
  aviso.value = null
  try {
    await sessao.trocarSenha(senhaDoLogin.value || senhaAtual.value, nova.value)
    senhaDoLogin.value = ''
    router.replace(destinoSeguro())
  } catch (erro) {
    aviso.value = { tipo: 'er', titulo: erro.campos?.nova_senha ?? erro.message, texto: '' }
  } finally {
    enviando.value = false
  }
}

onMounted(() => document.getElementById(modo.value === 'trocar' ? 'nova-senha' : 'email')?.focus())
</script>

<template>
  <main class="entrar">
    <div class="entrar-caixa">
      <div class="entrar-topo">
        <MarcaRP :tamanho="48" />
        <h1>{{ titulo }}</h1>
        <p>Gestão interna da Real Móveis Planejados</p>
      </div>

      <AvisoFlash v-if="aviso && modo !== 'esqueci'" :tipo="aviso.tipo" :titulo="aviso.titulo" :texto="aviso.texto" />

      <form v-if="modo === 'entrar'" class="card entrar-card" novalidate @submit.prevent="enviar">
        <div>
          <label class="entrar-rotulo" for="email">E-mail</label>
          <input
            id="email"
            v-model="email"
            class="in"
            :class="{ ruim: campoVazio && !email.trim() }"
            type="email"
            autocomplete="username"
            maxlength="254"
            :disabled="travado"
          />
        </div>
        <div>
          <div class="entrar-rotulo">
            <label for="senha">Senha</label>
            <button class="lk" type="button" @click="modo = 'esqueci'">Esqueci a senha</button>
          </div>
          <div class="campo-senha">
            <input
              id="senha"
              v-model="senha"
              class="in"
              :class="{ ruim: (campoVazio && !senha) || aviso?.tipo === 'er' }"
              :type="verSenha ? 'text' : 'password'"
              autocomplete="current-password"
              maxlength="128"
              :disabled="travado"
              @keyup="lerCaps"
              @keydown="lerCaps"
            />
            <button class="olho" type="button" :aria-label="verSenha ? 'Esconder senha' : 'Mostrar senha'" :title="verSenha ? 'Esconder senha' : 'Mostrar senha'" @click="verSenha = !verSenha">
              <svg v-if="verSenha" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M.143 2.31a.75.75 0 0 1 1.047-.167l14.5 10.5a.75.75 0 1 1-.88 1.214l-2.248-1.628C11.346 13.19 9.792 14 8 14c-1.981 0-3.67-.992-4.933-2.078C1.797 10.832.88 9.577.43 8.9a1.619 1.619 0 0 1 0-1.797c.353-.533.995-1.42 1.868-2.305L.31 3.357A.75.75 0 0 1 .143 2.31Zm1.536 5.622A.12.12 0 0 0 1.657 8c0 .021.006.045.022.068.412.621 1.242 1.75 2.366 2.717C5.175 11.758 6.527 12.5 8 12.5c1.195 0 2.31-.488 3.29-1.191L9.063 9.695A2 2 0 0 1 6.058 7.52L3.529 5.688a14.207 14.207 0 0 0-1.85 2.244ZM8 3.5c-.516 0-1.017.09-1.499.251a.75.75 0 1 1-.473-1.423A6.207 6.207 0 0 1 8 2c1.981 0 3.67.992 4.933 2.078 1.27 1.091 2.187 2.345 2.637 3.023a1.62 1.62 0 0 1 0 1.798c-.11.166-.248.365-.41.587a.75.75 0 1 1-1.21-.887c.148-.201.272-.382.371-.53a.119.119 0 0 0 0-.137c-.412-.621-1.242-1.75-2.366-2.717C10.825 4.242 9.473 3.5 8 3.5Z" /></svg>
              <svg v-else viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 2c1.981 0 3.671.992 4.933 2.078 1.27 1.091 2.187 2.345 2.637 3.023a1.62 1.62 0 0 1 0 1.798c-.45.678-1.367 1.932-2.637 3.023C11.67 13.008 9.981 14 8 14c-1.981 0-3.671-.992-4.933-2.078C1.797 10.83.88 9.576.43 8.898a1.62 1.62 0 0 1 0-1.798c.45-.677 1.367-1.931 2.637-3.022C4.33 2.992 6.019 2 8 2ZM1.679 7.932a.12.12 0 0 0 0 .136c.411.622 1.241 1.75 2.366 2.717C5.176 11.758 6.527 12.5 8 12.5c1.473 0 2.825-.742 3.955-1.715 1.124-.967 1.954-2.096 2.366-2.717a.12.12 0 0 0 0-.136c-.412-.621-1.242-1.75-2.366-2.717C10.824 4.242 9.473 3.5 8 3.5c-1.473 0-2.825.742-3.955 1.715-1.124.967-1.954 2.096-2.366 2.717ZM8 10a2 2 0 1 1-.001-3.999A2 2 0 0 1 8 10Z" /></svg>
            </button>
          </div>
          <div v-if="capsLigado" class="caps" role="status">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5 1.5 8.5H5v4h6v-4h3.5Z" /></svg>
            Caps Lock ligado
          </div>
        </div>
        <button class="btn bp" type="submit" :disabled="enviando || travado">
          <span v-if="enviando" class="gira" aria-hidden="true" />
          {{ enviando ? 'Entrando…' : 'Entrar' }}
        </button>
      </form>

      <div v-else-if="modo === 'esqueci'" class="card entrar-card">
        <p class="nota-texto">
          Quem cria e troca senhas é o <strong>gerente</strong>. Peça a ele uma senha nova: no próximo acesso o sistema
          pede para você trocar por uma sua.
        </p>
        <p class="nota">Não mandamos senha por e-mail nem por WhatsApp. Se alguém pedir sua senha, não passe: nem o gerente precisa dela.</p>
        <button class="btn bg" type="button" @click="modo = 'entrar'">Voltar para entrar</button>
      </div>

      <form v-else class="card entrar-card" novalidate @submit.prevent="salvarNova">
        <p class="nota-texto">
          Olá, <strong>{{ nome }}</strong>. Esta senha foi criada pelo gerente: escolha uma só sua para continuar.
        </p>
        <div v-if="!senhaDoLogin">
          <label class="entrar-rotulo" for="senha-atual">Senha atual</label>
          <input id="senha-atual" v-model="senhaAtual" class="in" type="password" autocomplete="current-password" maxlength="128" />
        </div>
        <div>
          <label class="entrar-rotulo" for="nova-senha">Nova senha</label>
          <input id="nova-senha" v-model="nova" class="in" type="password" autocomplete="new-password" maxlength="128" />
        </div>
        <div>
          <label class="entrar-rotulo" for="repetir-senha">Repita a nova senha</label>
          <input
            id="repetir-senha"
            v-model="repetida"
            class="in"
            :class="{ ruim: repetida && repetida !== nova }"
            type="password"
            autocomplete="new-password"
            maxlength="128"
          />
        </div>
        <ul class="regras-senha">
          <li v-for="regra in regras" :key="regra.texto" :class="{ ok: regra.ok }">{{ regra.ok ? '✓' : '·' }} {{ regra.texto }}</li>
        </ul>
        <button class="btn bp" type="submit" :disabled="enviando || !novaValida">Salvar e entrar</button>
      </form>

      <div v-if="modo === 'entrar'" class="entrar-aux">
        <strong>Primeiro acesso?</strong> O gerente cadastra você na equipe e passa a senha inicial pessoalmente.
      </div>
    </div>

    <footer class="entrar-rod">
      <span>© {{ new Date().getFullYear() }} Real Móveis Planejados</span>
      <span>
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 4a4 4 0 0 1 8 0v2h.25c.966 0 1.75.784 1.75 1.75v5.5A1.75 1.75 0 0 1 12.25 15h-8.5A1.75 1.75 0 0 1 2 13.25v-5.5C2 6.784 2.784 6 3.75 6H4Zm8.25 3.5h-8.5a.25.25 0 0 0-.25.25v5.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-5.5a.25.25 0 0 0-.25-.25ZM10.5 6V4a2.5 2.5 0 1 0-5 0v2Z" /></svg>
        Conexão segura · acesso só da equipe
      </span>
      <button class="ib" type="button" :aria-label="escuro ? 'Usar tema claro' : 'Usar tema escuro'" :aria-pressed="escuro" @click="tema.alternar()">
        <svg v-if="escuro" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
        <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>
      </button>
    </footer>
  </main>
</template>
