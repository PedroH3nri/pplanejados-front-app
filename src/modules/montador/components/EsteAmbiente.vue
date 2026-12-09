<script setup>
// Topo do menu Ambiente: nome, tipo de cômodo e estilo; gerar pelo tipo e estilo, salvar, copiar e colar.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { useProjetoStore } from '../stores/projeto.js'
import { useAmbientesStore } from '../stores/ambientes.js'
import { TIPOS_COMODO } from '../nucleo/gerador/index.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const router = useRouter()
const amb = computed(() => store.ambiente)
const opcoesTipo = TIPOS_COMODO.map(([valor, rotulo]) => ({ valor, rotulo }))
const tipo = computed({ get: () => amb.value.tipo || null, set: (v) => store.atualizarAmbiente({ tipo: v || undefined }) })
const estiloId = computed(() => amb.value.estilo || ambientes.estilos[0]?.id)
const podeColar = computed(() => ambientes.copiado && ambientes.copiado.id !== ambientes.salvo?.id)
const pedido = ref('')
const SUGESTOES = ['cantinho do café', 'mais gavetas', 'sem porta de vidro', 'espaço para TV']
const gerandoIa = computed(() => !!ambientes.ia.etapa)
const semIa = computed(() => !ambientes.ia.configurada || ambientes.ia.restantes === 0)
const dicaIa = computed(() => {
  if (!ambientes.ia.configurada) return 'A geração com IA está desligada no servidor; use “Gerar ambiente”.'
  if (ambientes.ia.restantes === 0) return 'Acabaram as gerações com IA de hoje; amanhã tem mais. “Gerar ambiente” continua funcionando.'
  const resta = ambientes.ia.restantes ?? '–'
  return `Restam ${resta} gerações com IA hoje. A IA recebe só a planta, o estilo e este pedido: não escreva nome ou dados do cliente.`
})
const novoEstilo = computed(() => router.resolve({ name: 'estilos-montador', query: { novo: 1 } }).href)

/** Troca o nome do ambiente (sem espaços sobrando, até 80 letras). */
function renomear(e) {
  const nome = e.target.value.trim().slice(0, 80)
  if (nome !== (amb.value.nome || '')) store.atualizarAmbiente({ nome: nome || undefined })
}

/** Gera o ambiente; se já há móveis, pergunta antes (dá para desfazer). */
async function gerar() {
  const tem = store.projeto.elementos.length > 0
  if (tem && !(await confirmar({ titulo: 'Gerar o ambiente de novo?', texto: 'Os móveis atuais saem do desenho. Dá para voltar com “Desfazer”.', botao: 'Gerar' }))) return
  ambientes.gerar(0)
}

/** Junta a sugestão ao pedido, separada por vírgula. */
function sugerir(txt) {
  const atual = pedido.value.replace(/[.,\s]+$/, '')
  pedido.value = (atual ? `${atual}, ${txt}` : txt).slice(0, 500)
}

/** Gera com a IA (pergunta antes se já há móveis; dá para desfazer). */
async function gerarIa() {
  const tem = store.projeto.elementos.length > 0
  if (tem && !(await confirmar({ titulo: 'Gerar o ambiente com IA?', texto: 'Os móveis atuais saem do desenho. Dá para voltar com “Desfazer”.', botao: 'Gerar com IA' }))) return
  await ambientes.gerarIa(pedido.value)
}

/** Cola o ambiente copiado; se o cômodo já tem planta ou móveis, confirma antes de substituir. */
async function colar() {
  const tem = store.projeto.elementos.length > 0 || !!store.plantaDoAmbiente()
  if (tem && !(await confirmar({ titulo: `Colar “${ambientes.copiado.nome}”?`, texto: 'A planta e os móveis deste cômodo serão substituídos pelos do ambiente copiado.', botao: 'Substituir', perigo: true }))) return
  await ambientes.colar(ambientes.copiado.id)
}
</script>

<template>
  <section class="este" aria-label="Este ambiente">
    <label class="este__campo">
      <span class="m-rotulo">Nome do ambiente</span>
      <input class="m-entrada" :value="amb.nome || ''" maxlength="80" placeholder="Ex.: Quarto do casal" @change="renomear">
    </label>
    <div class="este__campo">
      <label class="m-rotulo" for="amb-tipo">Tipo de cômodo</label>
      <SelectBusca id="amb-tipo" v-model="tipo" :opcoes="opcoesTipo" vazio="Escolha o tipo" />
    </div>
    <div class="este__campo" role="radiogroup" aria-label="Estilo">
      <span class="m-rotulo">Estilo</span>
      <button
        v-for="e in ambientes.estilos"
        :key="e.id"
        type="button"
        role="radio"
        class="este__estilo"
        :aria-checked="estiloId === e.id"
        @click="store.atualizarAmbiente({ estilo: e.id })"
      >
        <b>{{ e.nome }}</b><span>{{ e.descricao }}</span>
      </button>
      <a class="este__novo" :href="novoEstilo" target="_blank" rel="noopener">+ Novo estilo</a>
    </div>
    <div class="este__campo este__ia">
      <label class="m-rotulo" for="amb-pedido">O que o cliente pediu <small>(opcional)</small></label>
      <textarea id="amb-pedido" class="m-entrada" v-model="pedido" rows="3" maxlength="500" placeholder="Ex.: cantinho do café, mais gavetas, nada de porta de vidro" :disabled="gerandoIa" />
      <div class="este__chips">
        <button v-for="s in SUGESTOES" :key="s" type="button" class="este__chip" :disabled="gerandoIa" @click="sugerir(s)">+ {{ s }}</button>
        <span class="este__contador" aria-live="polite">{{ pedido.length }} de 500</span>
      </div>
    </div>
    <div class="este__acoes">
      <BotaoMontador :disabled="!amb.tipo || gerandoIa" @click="gerar">Gerar ambiente</BotaoMontador>
      <BotaoMontador primario class="este__botao-ia" :disabled="!amb.tipo || gerandoIa || semIa" :title="semIa ? dicaIa : 'A IA escolhe o que vai em cada parede; o montador desenha as peças e confere tudo.'" @click="gerarIa">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4z M12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" /></svg>
        Gerar com IA
      </BotaoMontador>
      <BotaoMontador :disabled="ambientes.salvando" @click="ambientes.salvar()">{{ ambientes.salvo ? `Salvar (versão ${ambientes.salvo.versao + 1})` : 'Salvar ambiente' }}</BotaoMontador>
      <BotaoMontador :disabled="!ambientes.salvo" title="Salve antes de copiar" @click="ambientes.copiar()">Copiar</BotaoMontador>
      <BotaoMontador v-if="podeColar" @click="colar">Colar “{{ ambientes.copiado.nome }}”</BotaoMontador>
    </div>
    <p class="m-nota">{{ dicaIa }}</p>
    <p v-if="ambientes.salvo" class="m-nota">Salvo como “{{ ambientes.salvo.nome }}”, versão {{ ambientes.salvo.versao }}.</p>
  </section>
</template>

<style scoped>
.este {
  display: grid;
  gap: 12px;
  padding: 16px;
  border-bottom: 1px solid var(--linha);
}
.este__campo {
  display: grid;
  gap: 4px;
}
.este__campo small {
  font-weight: 400;
  color: var(--texto-suave);
}
.este__estilo {
  display: grid;
  gap: 2px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 8px 12px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease;
}
.este__estilo span {
  color: var(--texto-suave);
  font-size: 12px;
}
.este__estilo:hover {
  background: var(--montador-hover);
}
.este__estilo:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.este__estilo[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.este__novo {
  justify-self: start;
  font-size: 13px;
  color: var(--destaque);
  text-decoration: none;
}
.este__novo:hover {
  text-decoration: underline;
}
.este__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.este__chip {
  font: inherit;
  font-size: 12px;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: 999px;
  padding: 0 10px;
  height: 24px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, transform var(--tempo) ease;
}
.este__chip:hover:not(:disabled) {
  background: var(--montador-sutil);
}
.este__chip:active:not(:disabled) {
  transform: scale(0.96);
}
.este__chip:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 2px;
}
.este__chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.este__contador {
  margin-left: auto;
  font-size: 12px;
  color: var(--texto-suave);
}
.este__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
@media (prefers-reduced-motion: reduce) {
  .este__estilo,
  .este__chip {
    transition: none;
  }
}
</style>
