<script setup>
// Resultado do "Gerar ambiente" (regras ou IA): selo, por que ficou assim, avisos, ajuste, outra opção, usar ou desfazer.
import { computed, ref } from 'vue'
import { useAmbientesStore } from '../stores/ambientes.js'
import BotaoMontador from './BotaoMontador.vue'

const ambientes = useAmbientesStore()
const ETAPAS = ['Pensando o arranjo', 'Montando e conferindo', 'Corrigindo o que não coube']
const ajuste = ref('')
const g = computed(() => ambientes.gerado)
const daIa = computed(() => g.value?.origem === 'ia')
const semIa = computed(() => !ambientes.ia.configurada || ambientes.ia.restantes === 0)
const etapaAtual = computed(() => ETAPAS.indexOf(ambientes.ia.etapa))

/** Pede à IA para mudar o ambiente gerado mantendo o resto. */
async function pedirAjuste() {
  const texto = ajuste.value.trim()
  if (!texto) return
  await ambientes.gerarIa(g.value.pedido || '', texto)
  ajuste.value = ''
}

/** Outra opção: a IA tenta de novo com o mesmo pedido; nas regras, a próxima variante. */
function outra() {
  if (daIa.value) ambientes.gerarIa(g.value.pedido || '')
  else ambientes.outraOpcao()
}
</script>

<template>
  <section v-if="ambientes.ia.etapa" class="gerado gerado--ia" aria-live="polite" aria-label="Gerando com IA">
    <h3><span class="gerado__gira" aria-hidden="true" />Gerando com IA</h3>
    <ol class="gerado__etapas">
      <li v-for="(e, i) in ETAPAS" :key="e" :class="{ 'gerado__etapa--feita': i < etapaAtual, 'gerado__etapa--agora': i === etapaAtual }">{{ e }}</li>
    </ol>
    <div class="gerado__acoes">
      <BotaoMontador @click="ambientes.cancelarIa()">Cancelar</BotaoMontador>
    </div>
  </section>
  <section v-else-if="g" class="gerado" :class="{ 'gerado--ia': daIa }" aria-label="Ambiente gerado">
    <p v-if="daIa" class="gerado__selo gerado__selo--ia">Gerado com IA</p>
    <p v-else-if="g.falhaIa" class="gerado__selo">Gerado por regras: {{ g.falhaIa }}</p>
    <p v-if="g.resumoIa" class="gerado__resumo">{{ g.resumoIa }}</p>
    <h3>Por que ficou assim</h3>
    <ul>
      <li v-for="(m, i) in g.motivos" :key="i">{{ m }}</li>
    </ul>
    <ul v-if="g.avisos.length" class="gerado__avisos">
      <li v-for="(a, i) in g.avisos" :key="i">{{ a }}</li>
    </ul>
    <form v-if="daIa" class="gerado__ajuste" @submit.prevent="pedirAjuste">
      <label for="gerado-ajuste">Pedir ajuste</label>
      <div>
        <input id="gerado-ajuste" v-model="ajuste" maxlength="300" placeholder="Ex.: troca as portas para giro" :disabled="semIa">
        <BotaoMontador :disabled="!ajuste.trim() || semIa" @click="pedirAjuste">Ajustar</BotaoMontador>
      </div>
    </form>
    <p class="gerado__nota">Tudo continua editável: mova, troque ou apague qualquer móvel.</p>
    <div class="gerado__acoes">
      <BotaoMontador primario :disabled="!g.projeto" @click="ambientes.usarGerado()">Usar este</BotaoMontador>
      <BotaoMontador v-if="daIa" :disabled="semIa" @click="outra">Outra opção</BotaoMontador>
      <BotaoMontador v-else :disabled="g.opcoes < 2" @click="outra">Outra opção ({{ g.variante + 1 }} de {{ g.opcoes }})</BotaoMontador>
      <BotaoMontador @click="ambientes.desfazerGerado()">Desfazer</BotaoMontador>
    </div>
  </section>
</template>

<style scoped>
.gerado {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--raio-cartao);
  border-left: 3px solid var(--montador-destaque);
  background: var(--cartao);
}
.gerado--ia {
  border-left-color: var(--montador-ia);
}
.gerado h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
  margin: 0;
}
.gerado ul {
  margin: 0;
  padding-left: 16px;
  display: grid;
  gap: 4px;
  font-size: 12px;
}
.gerado__selo {
  justify-self: start;
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--montador-alerta);
  border: 1px solid currentColor;
}
.gerado__selo--ia {
  color: var(--montador-ia);
  background: var(--montador-ia-fundo);
}
.gerado__resumo {
  margin: 0;
  font-size: 12px;
}
.gerado__avisos {
  color: var(--montador-alerta);
}
.gerado__etapas {
  margin: 0;
  padding-left: 18px;
  display: grid;
  gap: 4px;
  font-size: 12px;
  color: var(--texto-suave);
}
.gerado__etapa--feita {
  color: var(--montador-ok);
}
.gerado__etapa--agora {
  color: var(--texto);
  font-weight: 600;
}
.gerado__gira {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid var(--montador-ia-fundo);
  border-top-color: var(--montador-ia);
  animation: gira 0.8s linear infinite;
}
@keyframes gira {
  to {
    transform: rotate(360deg);
  }
}
.gerado__ajuste {
  display: grid;
  gap: 4px;
  font-size: 11px;
  color: var(--texto-suave);
}
.gerado__ajuste div {
  display: flex;
  gap: 6px;
}
.gerado__ajuste input {
  flex: 1 1 0;
  width: 100%;
  min-width: 0;
  font: inherit;
  font-size: 12px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 5px 8px;
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.gerado__ajuste input:hover {
  border-color: var(--montador-ia);
}
.gerado__ajuste input:focus-visible {
  outline: none;
  border-color: var(--montador-ia);
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.gerado__nota {
  margin: 0;
  font-size: 11px;
  color: var(--texto-suave);
}
.gerado__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
@media (prefers-reduced-motion: reduce) {
  .gerado__gira {
    animation-duration: 2.4s;
  }
  .gerado__ajuste input {
    transition: none;
  }
}
</style>
