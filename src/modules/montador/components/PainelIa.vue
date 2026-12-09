<script setup>
// Submenu "Gerar com IA" em forma de chat: o usuário pede, a IA responde com o que fez e o porquê, e o usuário pede ajustes.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useProjetoStore } from '../stores/projeto.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import BotaoMontador from './BotaoMontador.vue'

const props = defineProps({
  tipo: { type: String, default: '' },
  estilo: { type: String, default: '' },
  dica: { type: String, default: '' },
  bloqueada: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar'])

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const SUGESTOES = ['cantinho do café', 'mais gavetas', 'sem porta de vidro', 'espaço para TV', 'nicho com LED', 'tudo até o teto']
const ETAPAS = ['Pensando o arranjo', 'Montando e conferindo', 'Corrigindo o que não coube']
const texto = ref('')
const campo = ref(null)
const lista = ref(null)
const mensagens = computed(() => ambientes.chat.mensagens)
const pensando = computed(() => !!ambientes.ia.etapa)
const etapaAtual = computed(() => ETAPAS.indexOf(ambientes.ia.etapa))
// Depois que a IA gerou, as próximas mensagens viram ajuste do mesmo pedido.
const emAjuste = computed(() => ambientes.gerado?.origem === 'ia')
const limite = computed(() => (emAjuste.value ? 300 : 500))
const resta = computed(() => limite.value - texto.value.length)
const ultimaIa = computed(() => [...mensagens.value].reverse().find((m) => m.de === 'ia'))

/** Rola a conversa até a última mensagem. */
function rolar() {
  nextTick(() => {
    if (lista.value) lista.value.scrollTop = lista.value.scrollHeight
  })
}

/** Junta a sugestão ao texto, separada por vírgula. */
function sugerir(txt) {
  const atual = texto.value.replace(/[.,\s]+$/, '')
  texto.value = (atual ? `${atual}, ${txt}` : txt).slice(0, limite.value)
  campo.value?.focus()
}

/** Resposta da IA a partir do ambiente gerado (ou do motivo de ter caído nas regras). */
function resposta(g) {
  if (!g) return { de: 'ia', erro: true, texto: 'Não consegui gerar desta vez. Tente de novo ou use “Gerar ambiente”.' }
  if (g.origem !== 'ia') return { de: 'ia', erro: true, texto: `${g.falhaIa || 'A IA não conseguiu desta vez.'} Montei pelo gerador por regras.`, motivos: g.motivos, avisos: g.avisos }
  return { de: 'ia', texto: g.resumoIa || 'Pronto, o ambiente está no 3D.', motivos: g.motivos, avisos: g.avisos }
}

/** Envia o pedido (ou o ajuste) para a IA e põe a resposta na conversa. */
async function enviar() {
  const msg = texto.value.trim().slice(0, limite.value)
  if (pensando.value || props.bloqueada) return
  if (!msg && emAjuste.value) return
  const primeira = !emAjuste.value
  if (primeira && store.projeto.elementos.length && !(await confirmar({ titulo: 'Gerar o ambiente com IA?', texto: 'Os móveis atuais saem do desenho. Dá para voltar com “Desfazer”.', botao: 'Gerar com IA' }))) return
  const pedido = primeira ? msg : ambientes.gerado.pedido || ''
  ambientes.chat.mensagens.push({ de: 'voce', texto: msg || 'Gerar o ambiente sem pedido especial.' })
  texto.value = ''
  rolar()
  const antes = ambientes.gerado, rodada = ambientes.ia.rodada + 1
  await (primeira ? ambientes.gerarIa(msg) : ambientes.gerarIa(pedido, msg))
  if (ambientes.ia.rodada !== rodada) return
  ambientes.chat.mensagens.push(resposta(ambientes.gerado !== antes ? ambientes.gerado : null))
  rolar()
}

/** Para de esperar a IA e registra na conversa. */
function cancelar() {
  ambientes.cancelarIa()
  ambientes.chat.mensagens.push({ de: 'ia', erro: true, texto: 'Cancelado. O desenho ficou como estava.' })
  rolar()
}

/** Começa uma conversa nova (o desenho atual continua). */
function nova() {
  ambientes.chat.mensagens.splice(0)
  campo.value?.focus()
}

/** Enter envia; Shift+Enter quebra a linha. */
function teclaCampo(e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    enviar()
  }
}

/** Esc fecha o submenu. */
function teclas(e) {
  if (e.key === 'Escape' && !pensando.value) emit('fechar')
}

watch(() => ambientes.ia.etapa, rolar)
onMounted(() => {
  window.addEventListener('keydown', teclas)
  rolar()
  nextTick(() => campo.value?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', teclas))
</script>

<template>
  <aside class="m-lateral ia" aria-labelledby="ia-titulo">
    <header class="m-lateral__cab">
      <div class="ia__titulos">
        <h2 id="ia-titulo">Gerar com IA</h2>
        <p class="m-nota">{{ tipo || 'Cômodo sem tipo' }} · estilo {{ estilo || 'padrão' }}</p>
      </div>
      <BotaoMontador v-if="mensagens.length" icone invisivel pequeno aria-label="Nova conversa" title="Nova conversa" :disabled="pensando" @click="nova">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" /></svg>
      </BotaoMontador>
      <BotaoMontador icone invisivel pequeno aria-label="Fechar" title="Fechar (Esc)" @click="emit('fechar')">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
      </BotaoMontador>
    </header>

    <div ref="lista" class="m-lateral__corpo ia__conversa" role="log" aria-live="polite" aria-label="Conversa com a IA">
      <div v-if="!mensagens.length" class="ia__inicio">
        <p class="ia__boas">Diga o que o cliente pediu e eu monto o ambiente no 3D. Depois é só pedir ajustes aqui mesmo.</p>
        <p class="m-rotulo">Sugestões</p>
        <div class="ia__chips">
          <button v-for="s in SUGESTOES" :key="s" type="button" class="ia__chip" @click="sugerir(s)">+ {{ s }}</button>
        </div>
      </div>

      <template v-for="(m, i) in mensagens" :key="i">
        <div v-if="m.de === 'voce'" class="ia__msg ia__msg--voce"><p>{{ m.texto }}</p></div>
        <div v-else class="ia__msg ia__msg--ia" :class="{ 'ia__msg--erro': m.erro }">
          <span class="ia__autor"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4z M12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" /></svg>IA</span>
          <p>{{ m.texto }}</p>
          <details v-if="m.motivos?.length" class="ia__porque" :open="m === ultimaIa">
            <summary>Por que ficou assim</summary>
            <ul><li v-for="(t, k) in m.motivos" :key="k">{{ t }}</li></ul>
          </details>
          <ul v-if="m.avisos?.length" class="ia__avisos"><li v-for="(t, k) in m.avisos" :key="k">{{ t }}</li></ul>
          <div v-if="m === ultimaIa && ambientes.gerado && !pensando" class="ia__acoes">
            <BotaoMontador primario pequeno :disabled="!ambientes.gerado.projeto" @click="ambientes.usarGerado()">Usar este</BotaoMontador>
            <BotaoMontador pequeno @click="ambientes.desfazerGerado()">Desfazer</BotaoMontador>
          </div>
        </div>
      </template>

      <div v-if="pensando" class="ia__msg ia__msg--ia ia__pensando">
        <span class="ia__autor"><span class="ia__gira" aria-hidden="true" />IA</span>
        <p>{{ ambientes.ia.etapa }}…</p>
        <ol class="ia__etapas">
          <li v-for="(e, i) in ETAPAS" :key="e" :class="{ 'ia__etapa--feita': i < etapaAtual, 'ia__etapa--agora': i === etapaAtual }">{{ e }}</li>
        </ol>
        <div class="ia__acoes"><BotaoMontador pequeno @click="cancelar">Cancelar</BotaoMontador></div>
      </div>
    </div>

    <footer class="ia__compor">
      <p v-if="dica" class="ia__aviso">{{ dica }}</p>
      <div class="ia__caixa">
        <label class="m-oculto" for="ia-texto">{{ emAjuste ? 'Pedir ajuste' : 'O que o cliente pediu' }}</label>
        <textarea id="ia-texto" ref="campo" v-model="texto" class="ia__texto" rows="3" :maxlength="limite" :disabled="bloqueada" :placeholder="emAjuste ? 'Peça um ajuste. Ex.: troca as portas para giro' : 'O que o cliente pediu? Ex.: cantinho do café perto da janela, mais gavetas'" @keydown="teclaCampo" />
        <div class="ia__barra">
          <span class="m-nota">{{ resta }} · Enter envia, Shift+Enter quebra a linha</span>
          <BotaoMontador primario icone pequeno :aria-label="emAjuste ? 'Enviar ajuste' : 'Gerar com IA'" :title="emAjuste ? 'Enviar ajuste' : 'Gerar com IA'" :disabled="bloqueada || pensando || (emAjuste && !texto.trim())" @click="enviar">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M.989 8 .064 2.68a1.342 1.342 0 0 1 1.85-1.462l13.402 5.744a1.13 1.13 0 0 1 0 2.076L1.913 14.782a1.343 1.343 0 0 1-1.85-1.463L.99 8Zm.603-5.288L2.38 7.25h4.87a.75.75 0 0 1 0 1.5H2.38l-.788 4.538L13.929 8Z" /></svg>
          </BotaoMontador>
        </div>
      </div>
    </footer>
  </aside>
</template>

<style scoped>
.ia {
  width: 380px;
  flex: none;
  border-right: 1px solid var(--linha);
  box-shadow: 4px 0 12px -8px rgb(0 0 0 / 25%);
  animation: ia-abrir var(--tempo) var(--curva) both;
}
@keyframes ia-abrir {
  from {
    opacity: 0;
    transform: translateX(-12px);
  }
}
.ia__titulos {
  flex: 1;
  min-width: 0;
}
.ia__conversa {
  scroll-behavior: smooth;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}
.ia__inicio {
  display: grid;
  gap: 8px;
}
.ia__boas {
  margin: 0 0 8px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--texto-suave);
}
.ia__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ia__chip {
  height: 28px;
  padding: 0 12px;
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: 999px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, transform var(--tempo) ease;
}
.ia__chip:hover {
  background: var(--montador-sutil);
}
.ia__chip:active {
  transform: scale(0.96);
}
.ia__chip:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 2px;
}
.ia__msg {
  display: grid;
  gap: 6px;
  max-width: 92%;
  font-size: 14px;
  line-height: 1.5;
  animation: ia-msg var(--tempo) var(--curva) both;
}
@keyframes ia-msg {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
.ia__msg p {
  margin: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ia__msg--voce {
  align-self: flex-end;
  padding: 8px 12px;
  background: var(--destaque-suave);
  border: 1px solid var(--linha);
  border-radius: 12px 12px 4px 12px;
}
.ia__msg--ia {
  align-self: flex-start;
  padding: 8px 12px;
  background: var(--montador-sutil);
  border: 1px solid var(--linha);
  border-radius: 12px 12px 12px 4px;
}
.ia__msg--erro {
  box-shadow: inset 3px 0 0 var(--montador-alerta);
}
.ia__autor {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--montador-ia);
}
.ia__autor svg {
  width: 12px;
  height: 12px;
}
.ia__porque {
  font-size: 13px;
}
.ia__porque summary {
  cursor: pointer;
  color: var(--texto-suave);
}
.ia__porque summary:hover {
  color: var(--texto);
}
.ia__porque ul,
.ia__avisos {
  margin: 4px 0 0;
  padding-left: 16px;
  display: grid;
  gap: 2px;
  font-size: 13px;
}
.ia__avisos {
  color: var(--montador-alerta);
}
.ia__acoes {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}
.ia__etapas {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: var(--texto-suave);
}
.ia__etapa--feita {
  color: var(--montador-ok);
}
.ia__etapa--agora {
  color: var(--texto);
  font-weight: 600;
}
.ia__gira {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--linha);
  border-top-color: var(--montador-ia);
  animation: ia-gira 0.8s linear infinite;
}
@keyframes ia-gira {
  to {
    transform: rotate(360deg);
  }
}
.ia__compor {
  display: grid;
  gap: 8px;
  padding: 12px 16px 16px;
  border-top: 1px solid var(--linha);
}
.ia__aviso {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--texto-suave);
}
.ia__caixa {
  display: grid;
  border: 1px solid var(--linha);
  border-radius: 12px;
  background: var(--cartao);
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.ia__caixa:focus-within {
  border-color: var(--destaque);
  box-shadow: inset 0 0 0 1px var(--destaque);
}
.ia__texto {
  min-height: 72px;
  max-height: 200px;
  padding: 10px 12px 4px;
  font: inherit;
  font-size: 14px;
  line-height: 1.5;
  color: var(--texto);
  background: transparent;
  border: 0;
  outline: none;
  resize: vertical;
}
.ia__barra {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px 6px 12px;
}
@media (prefers-reduced-motion: reduce) {
  .ia,
  .ia__msg {
    animation: none;
  }
  .ia__conversa {
    scroll-behavior: auto;
  }
  .ia__gira {
    animation-duration: 2.4s;
  }
  .ia__chip,
  .ia__caixa {
    transition: none;
  }
}
</style>
