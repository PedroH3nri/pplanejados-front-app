<script setup>
// Resultado do "Gerar ambiente": por que ficou assim, avisos, outra opção, usar ou desfazer.
import { useAmbientesStore } from '../stores/ambientes.js'
import BotaoMontador from './BotaoMontador.vue'

const ambientes = useAmbientesStore()
</script>

<template>
  <section v-if="ambientes.gerado" class="gerado" aria-label="Ambiente gerado">
    <h3>Por que ficou assim</h3>
    <ul>
      <li v-for="(m, i) in ambientes.gerado.motivos" :key="i">{{ m }}</li>
    </ul>
    <ul v-if="ambientes.gerado.avisos.length" class="gerado__avisos">
      <li v-for="(a, i) in ambientes.gerado.avisos" :key="i">{{ a }}</li>
    </ul>
    <p class="gerado__nota">Tudo continua editável: mova, troque ou apague qualquer móvel.</p>
    <div class="gerado__acoes">
      <BotaoMontador primario :disabled="!ambientes.gerado.projeto" @click="ambientes.usarGerado()">Usar este</BotaoMontador>
      <BotaoMontador :disabled="ambientes.gerado.opcoes < 2" @click="ambientes.outraOpcao()">Outra opção ({{ ambientes.gerado.variante + 1 }} de {{ ambientes.gerado.opcoes }})</BotaoMontador>
      <BotaoMontador @click="ambientes.desfazerGerado()">Desfazer</BotaoMontador>
    </div>
  </section>
</template>

<style scoped>
.gerado {
  display: grid;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--raio-cartao);
  border-left: 3px solid var(--montador-destaque);
  background: var(--cartao);
}
.gerado h3 {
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
.gerado__avisos {
  color: var(--montador-alerta);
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
</style>
