<script setup>
// Pedido do cliente no menu Ambiente: as perguntas do cômodo que o gerador usa (cama, TV, lugares...).
// Sem resposta, vale o padrão das rodadas aprovadas, marcado na opção.
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { PADRAO_DO_MOTOR, PERGUNTAS_DO_MOTOR } from '../nucleo/motor/pedido.js'

const store = useProjetoStore()
const tipo = computed(() => store.ambiente.tipo)
const perguntas = computed(() => PERGUNTAS_DO_MOTOR[tipo.value] || [])
const padrao = computed(() => PADRAO_DO_MOTOR[tipo.value] || '')
const pedido = computed(() => store.ambiente.pedido || {})

/** Valor escolhido (ou o padrão, quando não respondida). */
const valor = (q) => (q.id in pedido.value ? pedido.value[q.id] : q.padrao)

/** Responde uma pergunta; voltar ao padrão tira a resposta do pedido. */
function responder(q, v) {
  const novo = { ...pedido.value }
  if (v === q.padrao) delete novo[q.id]
  else novo[q.id] = v
  store.atualizarAmbiente({ pedido: Object.keys(novo).length ? novo : undefined })
}
</script>

<template>
  <section v-if="perguntas.length || padrao" class="ped" aria-labelledby="ped-titulo">
    <span id="ped-titulo" class="m-rotulo">Pedido do cliente</span>
    <div v-for="q in perguntas" :key="q.id" class="ped__perg">
      <span :id="`ped-${q.id}`" class="ped__rotulo">{{ q.rotulo }}</span>
      <div class="ped__ops" role="radiogroup" :aria-labelledby="`ped-${q.id}`">
        <button
          v-for="[v, r] in q.opcoes"
          :key="String(v)"
          type="button"
          role="radio"
          class="ped__op"
          :aria-checked="valor(q) === v"
          @click="responder(q, v)"
        >
          {{ r }}
        </button>
      </div>
      <span v-if="q.dica" class="m-nota">{{ q.dica }}</span>
    </div>
    <p v-if="padrao" class="m-nota">{{ perguntas.length ? 'E sempre: ' : 'O gerador já faz: ' }}{{ padrao }}</p>
  </section>
</template>

<style scoped>
.ped {
  display: grid;
  gap: 10px;
}
.ped__perg {
  display: grid;
  gap: 4px;
}
.ped__rotulo {
  font-size: 12px;
  color: var(--texto-suave);
}
.ped__ops {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.ped__op {
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 4px 10px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease;
}
.ped__op:hover {
  background: var(--montador-hover);
}
.ped__op:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.ped__op[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
@media (prefers-reduced-motion: reduce) {
  .ped__op {
    transition: none;
  }
}
</style>
