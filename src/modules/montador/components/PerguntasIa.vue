<script setup>
// Perguntas antes de gerar com IA: o que o cômodo precisa ter, a prioridade, o nível de orçamento e as preferências.
// Mostra também o que vai junto (o pedido do cliente no orçamento), só para leitura.
import { computed, reactive } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { NIVEIS_IA, OPCOES_PRECISA, PRIORIDADES_IA } from '../nucleo/gerador/index.js'
import BotaoMontador from './BotaoMontador.vue'

const props = defineProps({
  bloqueada: { type: Boolean, default: false },
  pensando: { type: Boolean, default: false },
})
const emit = defineEmits(['gerar'])

const store = useProjetoStore()
const salvas = store.ambiente.respostasIa || {}
const opcoes = computed(() => OPCOES_PRECISA[store.ambiente.tipo] || [])
const r = reactive({
  precisa: [...(salvas.precisa || [])],
  precisa_outros: salvas.precisa_outros || '',
  prioridade: salvas.prioridade || '',
  nivel: salvas.nivel || 'intermediario',
  preferencias: salvas.preferencias || '',
})
const pedidoCliente = computed(() => store.destino?.pedido?.trim() || '')
const origem = computed(() => (store.destino ? `${store.destino.codigo} · ${store.destino.comodoNome}` : ''))
const falta = computed(() => {
  if (!store.ambiente.tipo) return 'Escolha o tipo do cômodo no menu Ambiente.'
  if (!r.precisa.length && !r.precisa_outros.trim()) return 'Marque ou escreva o que o cômodo precisa ter.'
  if (!r.prioridade) return 'Escolha a prioridade.'
  return ''
})

/** Marca ou desmarca uma opção do que o cômodo precisa ter. */
function alternar(op) {
  const i = r.precisa.indexOf(op)
  if (i >= 0) r.precisa.splice(i, 1)
  else r.precisa.push(op)
}

/** Manda as respostas para gerar (só com o mínimo respondido). */
function enviar() {
  if (falta.value || props.bloqueada || props.pensando) return
  emit('gerar', { precisa: [...r.precisa], precisa_outros: r.precisa_outros.trim(), prioridade: r.prioridade, nivel: r.nivel, preferencias: r.preferencias.trim() })
}
</script>

<template>
  <form class="pg" aria-labelledby="pg-titulo" @submit.prevent="enviar">
    <p id="pg-titulo" class="pg__intro">Antes de montar, me conte sobre este cômodo. Eu monto cada móvel peça por peça a partir disso.</p>

    <fieldset class="pg__grupo">
      <legend class="pg__perg">1. O que precisa ter neste cômodo?</legend>
      <div v-if="opcoes.length" class="pg__chips">
        <button v-for="op in opcoes" :key="op" type="button" class="pg__chip" :aria-pressed="r.precisa.includes(op)" @click="alternar(op)">{{ op }}</button>
      </div>
      <label class="m-oculto" for="pg-outros">Outra coisa que precisa ter</label>
      <input id="pg-outros" v-model="r.precisa_outros" class="m-entrada" maxlength="300" placeholder="Outra coisa? Ex.: lugar para a bicicleta" />
    </fieldset>

    <fieldset class="pg__grupo">
      <legend class="pg__perg">2. O que deve ser prioridade?</legend>
      <div class="pg__prioridades" role="radiogroup" aria-label="Prioridade">
        <label v-for="[valor, rotulo] in PRIORIDADES_IA" :key="valor" class="pg__opcao" :class="{ 'pg__opcao--on': r.prioridade === valor }">
          <input v-model="r.prioridade" type="radio" name="pg-prioridade" :value="valor" />
          <span>{{ rotulo }}</span>
        </label>
      </div>
    </fieldset>

    <fieldset class="pg__grupo">
      <legend class="pg__perg">3. Qual o nível de orçamento?</legend>
      <div class="pg__niveis" role="radiogroup" aria-label="Nível de orçamento">
        <label v-for="[valor, rotulo, dica] in NIVEIS_IA" :key="valor" class="pg__opcao" :class="{ 'pg__opcao--on': r.nivel === valor }">
          <input v-model="r.nivel" type="radio" name="pg-nivel" :value="valor" />
          <span class="pg__nivel">
            <span>{{ rotulo }}</span>
            <span class="m-nota">{{ dica }}</span>
          </span>
        </label>
      </div>
    </fieldset>

    <div class="pg__grupo">
      <label class="pg__perg" for="pg-pref">4. Alguma preferência específica? <span class="m-nota">(opcional)</span></label>
      <textarea id="pg-pref" v-model="r.preferencias" class="m-entrada" rows="3" maxlength="500" placeholder="Ex.: portas de correr, nada de espelho, gavetas para sapatos" />
      <span class="m-nota">{{ 500 - r.preferencias.length }} caracteres</span>
    </div>

    <div v-if="pedidoCliente" class="pg__contexto">
      <span class="pg__perg">O que o cliente pediu <span class="m-nota">({{ origem }})</span></span>
      <p>{{ pedidoCliente }}</p>
      <span class="m-nota">Vai junto para a IA, com o contexto do estilo.</span>
    </div>

    <p v-if="falta" class="m-nota" role="status">{{ falta }}</p>
    <BotaoMontador primario :disabled="!!falta || bloqueada || pensando" @click="enviar">Gerar com IA</BotaoMontador>
  </form>
</template>

<style scoped>
.pg {
  display: grid;
  gap: 16px;
}
.pg__intro {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--texto-suave);
}
.pg__grupo {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
.pg__perg {
  padding: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--texto);
}
.pg__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pg__chip {
  height: 30px;
  padding: 0 12px;
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: 999px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, border-color var(--tempo) ease, transform var(--tempo) ease;
}
.pg__chip:hover {
  background: var(--montador-sutil);
}
.pg__chip:active {
  transform: scale(0.96);
}
.pg__chip[aria-pressed='true'] {
  color: var(--destaque);
  background: var(--destaque-suave);
  border-color: var(--destaque);
}
.pg__chip:focus-visible,
.pg__opcao:focus-within {
  outline: 2px solid var(--destaque);
  outline-offset: 2px;
}
.pg__prioridades {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.pg__niveis {
  display: grid;
  gap: 6px;
}
.pg__nivel {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 8px;
  flex: 1;
  min-width: 0;
}
.pg__opcao {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 10px;
  font-size: 13px;
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: 6px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, border-color var(--tempo) ease;
}
.pg__opcao:hover {
  background: var(--montador-sutil);
}
.pg__opcao--on {
  background: var(--destaque-suave);
  border-color: var(--destaque);
}
.pg__opcao input {
  accent-color: var(--destaque);
  margin: 0;
}
.pg__contexto {
  display: grid;
  gap: 4px;
  padding: 10px 12px;
  background: var(--montador-sutil);
  border: 1px solid var(--linha);
  border-radius: 6px;
}
.pg__contexto p {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
@media (prefers-reduced-motion: reduce) {
  .pg__chip,
  .pg__opcao {
    transition: none;
  }
}
</style>
