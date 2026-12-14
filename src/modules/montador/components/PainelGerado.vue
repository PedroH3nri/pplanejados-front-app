<script setup>
// Resultado do "Gerar ambiente" (motor ou regras): por que ficou assim, avisos, outra opção, usar ou desfazer.
import { computed } from 'vue'
import { useAmbientesStore } from '../stores/ambientes.js'
import BotaoMontador from './BotaoMontador.vue'

const ambientes = useAmbientesStore()
const g = computed(() => ambientes.gerado)
</script>

<template>
  <section v-if="ambientes.motor.gerando" class="gerado" aria-live="polite" aria-label="Gerando o ambiente">
    <h3><span class="gerado__gira" aria-hidden="true" />Gerando o ambiente</h3>
    <p class="m-nota">O motor confere as zonas da planta e as regras de cada móvel; leva alguns segundos.</p>
    <div class="gerado__acoes">
      <BotaoMontador @click="ambientes.cancelarMotor()">Cancelar</BotaoMontador>
    </div>
  </section>
  <section v-else-if="g" class="gerado" aria-label="Ambiente gerado">
    <h3>Por que ficou assim</h3>
    <ul>
      <li v-for="(m, i) in g.motivos" :key="i">{{ m }}</li>
    </ul>
    <ul v-if="g.avisos.length" class="gerado__avisos">
      <li v-for="(a, i) in g.avisos" :key="i">{{ a }}</li>
    </ul>
    <p class="m-nota">Tudo continua editável: mova, troque ou apague qualquer móvel.</p>
    <div class="gerado__acoes">
      <BotaoMontador primario :disabled="!g.projeto" @click="ambientes.usarGerado()">Usar este</BotaoMontador>
      <BotaoMontador :disabled="g.opcoes < 2" @click="ambientes.outraOpcao()">Outra opção ({{ g.variante + 1 }} de {{ g.opcoes }})</BotaoMontador>
      <BotaoMontador @click="ambientes.desfazerGerado()">Desfazer</BotaoMontador>
    </div>
  </section>
</template>

<style scoped>
.gerado {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  gap: 8px;
  padding: 16px;
  border-bottom: 1px solid var(--linha);
  background: var(--montador-sutil);
}
.gerado h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 0;
}
.gerado ul {
  margin: 0;
  padding-left: 16px;
  display: grid;
  gap: 4px;
  font-size: 13px;
}
.gerado__avisos {
  color: var(--montador-alerta);
}
.gerado__gira {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid var(--linha);
  border-top-color: var(--destaque);
  animation: gira 0.8s linear infinite;
}
@keyframes gira {
  to {
    transform: rotate(360deg);
  }
}
.gerado__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
@media (prefers-reduced-motion: reduce) {
  .gerado__gira {
    animation-duration: 2.4s;
  }
}
</style>
