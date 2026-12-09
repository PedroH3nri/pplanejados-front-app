<script setup>
// Plano de montagem (protótipo v18): um passo por vez, com dica, peças (código, medidas e miniatura),
// ferragens e ferramentas. O 3D mostra só até o passo atual, com as peças do passo destacadas.
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import MiniPeca from './MiniPeca.vue'

const store = useProjetoStore()
const passos = computed(() => store.saida?.montagem || [])
const i = computed(() => store.passoAtual)
const passo = computed(() => passos.value[i.value])
</script>

<template>
  <aside class="m-lateral mg" aria-label="Plano de montagem">
    <header class="m-lateral__cab">
      <div class="mg__titulo">
        <span class="mg__rotulo">Plano de montagem{{ passo ? ` · ${passo.el_nome}` : '' }}</span>
        <h2>{{ passo ? `Passo ${i + 1} de ${passos.length}: ${passo.titulo}` : 'Nada para montar' }}</h2>
      </div>
      <BotaoMontador pequeno @click="store.sairMontagem()">Sair</BotaoMontador>
    </header>
    <div v-if="passo" class="m-lateral__corpo mg__corpo">
      <div class="mg__barra" role="progressbar" :aria-valuenow="i + 1" aria-valuemin="1" :aria-valuemax="passos.length" :aria-label="`Passo ${i + 1} de ${passos.length}`">
        <span :style="{ width: `${100 * (i + 1) / passos.length}%` }" />
      </div>
      <p class="mg__dica">{{ passo.dica }}</p>
      <section v-if="passo.pecas.length" class="mg__grupo">
        <span class="mg__rotulo">Peças deste passo · clique para isolar no 3D</span>
        <button
          v-for="p in passo.pecas"
          :key="p.id"
          type="button"
          class="mg__peca"
          :aria-pressed="store.montagem.foco === p.id"
          @click="store.focarPeca(p.id)"
        >
          <MiniPeca :pecas="store.pecas" :el="passo.el" :id="p.id" :tamanho="44" />
          <span class="mg__cod">{{ p.cod }}</span>
          <span class="mg__nome"><b>{{ p.nome }}</b><span>{{ p.medidas }}</span></span>
        </button>
      </section>
      <section v-if="passo.ferragens.length" class="mg__grupo">
        <span class="mg__rotulo">Ferragens</span>
        <ul class="mg__lista">
          <li v-for="f in passo.ferragens" :key="f">{{ f }}</li>
        </ul>
      </section>
      <section class="mg__grupo">
        <span class="mg__rotulo">Ferramentas</span>
        <span class="mg__texto">{{ passo.ferramentas }}</span>
      </section>
    </div>
    <footer v-if="passo" class="m-lateral__pe mg__nav">
      <BotaoMontador :disabled="i === 0" title="Seta para a esquerda" @click="store.irPasso(i - 1)">Anterior</BotaoMontador>
      <BotaoMontador primario :disabled="i === passos.length - 1" title="Seta para a direita" @click="store.irPasso(i + 1)">Próximo</BotaoMontador>
    </footer>
    <p v-else class="mg__dica mg__vazio">Adicione elementos ao móvel para gerar o plano de montagem.</p>
  </aside>
</template>

<style scoped>
.mg {
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
}
.mg__titulo {
  flex: 1;
  min-width: 0;
}
.mg__titulo h2 {
  margin: 2px 0 0;
  font-size: 14px;
  font-weight: 600;
}
.mg__rotulo {
  font-size: 12px;
  color: var(--texto-suave);
}
.mg__corpo {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}
.mg__barra {
  height: 8px;
  background: var(--montador-sutil);
  border-radius: 999px;
  overflow: hidden;
}
.mg__barra span {
  display: block;
  height: 100%;
  background: var(--montador-ok);
  transition: width var(--tempo) ease;
}
.mg__dica {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}
.mg__vazio {
  padding: 16px;
  color: var(--texto-suave);
}
.mg__grupo {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mg__grupo > .mg__rotulo {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin-bottom: 4px;
}
.mg__peca {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--raio);
  cursor: pointer;
  transition: background-color var(--tempo) ease, border-color var(--tempo) ease;
}
.mg__peca:hover {
  background: var(--montador-hover);
}
.mg__peca:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.mg__peca[aria-pressed='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.mg__cod {
  font-family: var(--fonte-mono, ui-monospace, monospace);
  font-size: 12px;
  font-weight: 600;
  color: var(--texto-suave);
}
.mg__nome {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.mg__nome span,
.mg__texto {
  font-size: 12px;
  color: var(--texto-suave);
}
.mg__lista {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  display: grid;
  gap: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .mg__peca,
  .mg__barra span {
    transition: none;
  }
}
</style>
