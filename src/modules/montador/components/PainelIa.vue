<script setup>
// Submenu "Gerar com IA" em forma de chat: o usuário responde as perguntas do cômodo, a IA monta cada
// móvel peça por peça e responde com o que fez e o porquê; depois o usuário pede ajustes.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useProjetoStore } from '../stores/projeto.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import BotaoMontador from './BotaoMontador.vue'
import PerguntasIa from './PerguntasIa.vue'
import { NIVEIS_IA, PRIORIDADES_IA } from '../nucleo/gerador/index.js'

const props = defineProps({
  tipo: { type: String, default: '' },
  estilo: { type: String, default: '' },
  dica: { type: String, default: '' },
  bloqueada: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar'])

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const ESTADOS = { montando: 'montando', corrigindo: 'corrigindo', pronto: 'conferido', falhou: 'vai pelas regras' }
const NOME_PRIORIDADE = Object.fromEntries(PRIORIDADES_IA)
const NOME_NIVEL = Object.fromEntries(NIVEIS_IA.map(([v, rotulo]) => [v, rotulo]))
const texto = ref('')
const campo = ref(null)
const lista = ref(null)
const mensagens = computed(() => ambientes.chat.mensagens)
const pensando = computed(() => !!ambientes.ia.etapa)
const refazer = ref(false)
// Depois que a IA gerou, as próximas mensagens viram ajuste do mesmo pedido.
const emAjuste = computed(() => ambientes.gerado?.origem === 'ia' && !refazer.value)
const limite = 500
const resta = computed(() => limite - texto.value.length)
const ultimaIa = computed(() => [...mensagens.value].reverse().find((m) => m.de === 'ia'))

/** Rola a conversa até a última mensagem. */
function rolar() {
  nextTick(() => {
    if (lista.value) lista.value.scrollTop = lista.value.scrollHeight
  })
}

/** Resposta da IA a partir do ambiente gerado (ou do motivo de ter caído nas regras). */
function resposta(g) {
  if (!g) return { de: 'ia', erro: true, texto: 'Não consegui gerar desta vez. Tente de novo ou use “Gerar ambiente”.' }
  if (g.origem !== 'ia') return { de: 'ia', erro: true, texto: `${g.falhaIa || 'A IA não conseguiu desta vez.'} Montei pelo gerador por regras.`, motivos: g.motivos, avisos: g.avisos }
  return { de: 'ia', texto: g.resumoIa || 'Pronto, o ambiente está no 3D.', motivos: g.motivos, avisos: g.avisos }
}

/** Resumo das respostas, como a mensagem do usuário na conversa. */
function resumoRespostas(r) {
  const tem = [...r.precisa, ...(r.precisa_outros ? [r.precisa_outros] : [])].join(', ')
  return [`Precisa ter: ${tem}.`, `Prioridade: ${NOME_PRIORIDADE[r.prioridade] || r.prioridade}.`, `Nível: ${NOME_NIVEL[r.nivel] || 'Intermediário'}.`, r.preferencias ? `Preferências: ${r.preferencias}` : ''].filter(Boolean).join('\n')
}

/** Gera com as respostas das perguntas (os móveis atuais saem; dá para desfazer). */
async function gerar(respostas) {
  if (pensando.value || props.bloqueada) return
  if (store.projeto.elementos.length && !(await confirmar({ titulo: 'Gerar o ambiente com IA?', texto: 'Os móveis atuais saem do desenho. Dá para voltar com “Desfazer”.', botao: 'Gerar com IA' }))) return
  refazer.value = false
  await conversar({ de: 'voce', texto: resumoRespostas(respostas) }, () => ambientes.gerarIa(respostas))
}

/** Envia um ajuste do ambiente gerado, com as mesmas respostas. */
async function enviar() {
  const msg = texto.value.trim().slice(0, limite)
  if (pensando.value || props.bloqueada || !msg || !emAjuste.value) return
  texto.value = ''
  await conversar({ de: 'voce', texto: msg }, () => ambientes.gerarIa(ambientes.gerado.respostas, msg))
}

/** Põe a mensagem do usuário, chama a IA e põe a resposta (ignora se foi cancelado). */
async function conversar(minha, chamar) {
  ambientes.chat.mensagens.push(minha)
  rolar()
  const antes = ambientes.gerado, rodada = ambientes.ia.rodada + 1
  await chamar()
  if (ambientes.ia.rodada !== rodada) return
  ambientes.chat.mensagens.push(resposta(ambientes.gerado !== antes ? ambientes.gerado : null))
  rolar()
}

/** Volta às perguntas para gerar de novo (a conversa e o desenho continuam). */
function refazerPerguntas() {
  refazer.value = true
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

/** Esc recolhe o submenu (a conversa continua guardada). */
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
      <BotaoMontador v-if="emAjuste" icone invisivel pequeno aria-label="Refazer perguntas" title="Refazer perguntas" :disabled="pensando" @click="refazerPerguntas">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.705 8.005a.75.75 0 0 1 .834.656 5.5 5.5 0 0 0 9.592 2.97l-1.204-1.204a.25.25 0 0 1 .177-.427h3.646a.25.25 0 0 1 .25.25v3.646a.25.25 0 0 1-.427.177l-1.38-1.38A7.002 7.002 0 0 1 1.05 8.84a.75.75 0 0 1 .656-.834ZM8 2.5a5.487 5.487 0 0 0-4.131 1.869l1.204 1.204A.25.25 0 0 1 4.896 6H1.25A.25.25 0 0 1 1 5.75V2.104a.25.25 0 0 1 .427-.177l1.38 1.38A7.002 7.002 0 0 1 14.95 7.16a.75.75 0 0 1-1.49.178A5.5 5.5 0 0 0 8 2.5Z" /></svg>
      </BotaoMontador>
      <BotaoMontador v-if="mensagens.length" icone invisivel pequeno aria-label="Nova conversa" title="Nova conversa" :disabled="pensando" @click="nova">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z" /></svg>
      </BotaoMontador>
      <BotaoMontador icone invisivel pequeno aria-label="Recolher o chat" title="Recolher o chat (Esc)" @click="emit('fechar')">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg>
      </BotaoMontador>
    </header>

    <div ref="lista" class="m-lateral__corpo ia__conversa" role="log" aria-live="polite" aria-label="Conversa com a IA">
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
        <p v-if="ambientes.ia.moveis.length" class="m-nota">Arranjo pronto: {{ ambientes.ia.moveis.length }} {{ ambientes.ia.moveis.length === 1 ? 'móvel' : 'móveis' }}</p>
        <ul v-if="ambientes.ia.moveis.length" class="ia__etapas" aria-label="Móveis">
          <li v-for="mv in ambientes.ia.moveis" :key="mv.nome" :class="`ia__movel--${mv.estado}`">
            {{ mv.nome }}: {{ ESTADOS[mv.estado] }}<template v-if="mv.estado === 'pronto'"> ({{ mv.elementos }} {{ mv.elementos === 1 ? 'elemento' : 'elementos' }})</template>
          </li>
        </ul>
        <div class="ia__acoes"><BotaoMontador pequeno @click="cancelar">Cancelar</BotaoMontador></div>
      </div>

      <div v-if="!emAjuste && !pensando" class="ia__msg ia__msg--ia ia__perguntas">
        <span class="ia__autor"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4z M12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" /></svg>IA</span>
        <PerguntasIa :bloqueada="bloqueada" :pensando="pensando" @gerar="gerar" />
      </div>
    </div>

    <footer class="ia__compor">
      <p v-if="dica" class="ia__aviso">{{ dica }}</p>
      <div v-if="emAjuste" class="ia__caixa">
        <label class="m-oculto" for="ia-texto">Pedir ajuste</label>
        <textarea id="ia-texto" ref="campo" v-model="texto" class="ia__texto" rows="3" :maxlength="limite" :disabled="bloqueada" placeholder="Peça um ajuste. Ex.: troca as portas para giro" @keydown="teclaCampo" />
        <div class="ia__barra">
          <span class="m-nota">{{ resta }} · Enter envia, Shift+Enter quebra a linha</span>
          <BotaoMontador primario icone pequeno aria-label="Enviar ajuste" title="Enviar ajuste" :disabled="bloqueada || pensando || !texto.trim()" @click="enviar">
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
.ia__movel--pronto {
  color: var(--montador-ok);
}
.ia__movel--montando,
.ia__movel--corrigindo {
  color: var(--texto);
}
.ia__movel--falhou {
  color: var(--montador-alerta);
}
.ia__perguntas {
  max-width: 100%;
  align-self: stretch;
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
  .ia__caixa {
    transition: none;
  }
}
</style>
