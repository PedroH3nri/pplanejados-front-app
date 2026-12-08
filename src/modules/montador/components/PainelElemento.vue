<script setup>
// Menu flutuante da esquerda: configura o elemento selecionado (medidas, posição, girar, encostar).
import { computed, ref } from 'vue'
import { nomeElemento, useProjetoStore } from '../stores/projeto.js'
import { TIPOS } from '../nucleo/edicao.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import PainelVao from './PainelVao.vue'
import PainelFrentes from './PainelFrentes.vue'
import PainelAparelho from './PainelAparelho.vue'
import OpcoesBotoes from './OpcoesBotoes.vue'

const store = useProjetoStore()
const aberto = ref(true)
const alvo = ref('')
const el = computed(() => store.ativo)
const outros = computed(() => store.projeto.elementos.filter((o) => o.id !== el.value?.id))
const LADOS = [
  ['esq', 'Esquerda'], ['dir', 'Direita'], ['cima', 'Em cima'], ['baixo', 'Embaixo'],
  ['frente', 'Na frente'], ['tras', 'Atrás'], ['dentroB', 'Dentro, na base'], ['dentroT', 'Dentro, no topo'],
]
const MEDIDAS = [['L', 'Largura'], ['A', 'Altura'], ['P', 'Profundidade']]
const POSICAO = [['x', 'Da esquerda', 'x'], ['y', 'Do chão', 'y'], ['z', 'Da parede (fundo)', 'z']]
const ORIENT = [['lateral', 'Lateral'], ['horizontal', 'Deitada'], ['vertical', 'De frente']]

/** Campos de medida que valem para o elemento (chapa usa espessura no lugar de um deles). */
const medidas = computed(() => {
  if (el.value?.tipo === 'porta') return [['L', 'Largura'], ['A', 'Altura'], ['e', 'Espessura']]
  if (el.value?.tipo !== 'painel') return MEDIDAS
  const sem = { lateral: 'L', horizontal: 'A', vertical: 'P' }[el.value.orient]
  return [...MEDIDAS.filter(([k]) => k !== sem), ['e', 'Espessura']]
})

const temRaio = computed(() => ['caixa', 'nicho'].includes(el.value?.tipo) || (el.value?.tipo === 'painel' && el.value.orient !== 'lateral'))
const temLed = computed(() => ['caixa', 'nicho', 'gaveteiro'].includes(el.value?.tipo))

/** Muda uma medida aceitando só valor positivo. */
const medir = (k, v) => v > 0 && store.atualizar(el.value.id, { [k]: v })

/** Encosta no alvo escolhido. */
const encostar = (lado) => alvo.value && store.encostarAtivo(alvo.value, lado)
</script>

<template>
  <aside class="painel" :class="{ 'painel--fechado': !aberto }" aria-label="Elemento selecionado">
    <button type="button" class="painel__aba" :aria-expanded="aberto" @click="aberto = !aberto">
      {{ aberto ? '‹' : '›' }}
    </button>
    <div v-if="aberto" class="painel__corpo">
      <template v-if="el">
        <header>
          <h2 class="painel__titulo">{{ nomeElemento(store.projeto, el) }}</h2>
          <p class="painel__desc">{{ TIPOS[el.tipo]?.desc }}</p>
        </header>
        <section v-if="el.tipo === 'painel'" class="painel__grupo">
          <h3>Posição da chapa</h3>
          <div class="painel__opcoes" role="radiogroup">
            <button v-for="[v, t] in ORIENT" :key="v" type="button" role="radio" :aria-checked="el.orient === v" class="painel__opcao" @click="store.atualizar(el.id, { orient: v })">{{ t }}</button>
          </div>
        </section>
        <section class="painel__grupo">
          <h3>Medidas</h3>
          <div class="painel__campos">
            <CampoMedida v-for="[k, t] in medidas" :key="k" :rotulo="t" :model-value="el[k]" :minimo="1" @update:model-value="medir(k, $event)" @passo="(d, p) => medir(k, el[k] + d * p)" />
          </div>
        </section>
        <section class="painel__grupo">
          <h3>Posição</h3>
          <div class="painel__campos">
            <CampoMedida v-for="[k, t, eixo] in POSICAO" :key="k" :rotulo="t" :model-value="el[k]" :minimo="k === 'y' ? 0 : -50000" @update:model-value="store.atualizar(el.id, { [k]: $event })" @passo="(d, p) => store.moverSelecao(eixo, d, p)" />
          </div>
          <div class="painel__acoes">
            <BotaoMontador @click="store.girarSelecao()">Girar 90° <kbd>R</kbd></BotaoMontador>
            <BotaoMontador v-if="el.tipo === 'painel'" @click="store.deitarSelecao()">{{ el.orient === 'horizontal' ? 'Levantar' : 'Deitar' }} <kbd>D</kbd></BotaoMontador>
          </div>
        </section>
        <section v-if="temRaio" class="painel__grupo">
          <h3>Cantos</h3>
          <OpcoesBotoes rotulo="Raio dos cantos" :opcoes="[[0, 'Retos'], [50, '50 mm'], [100, '100 mm'], [150, '150 mm']]" :model-value="el.raio || 0" @update:model-value="store.atualizar(el.id, { raio: $event })" />
          <OpcoesBotoes v-if="el.tipo === 'painel' && el.raio" rotulo="Quais cantos" :opcoes="[['todos', 'Todos'], ['frente', el.orient === 'horizontal' ? 'Só os da frente' : 'Só os de cima']]" :model-value="el.cantos || 'todos'" @update:model-value="store.atualizar(el.id, { cantos: $event })" />
          <p v-if="el.raio && el.tipo !== 'painel'" class="painel__desc">Laterais, base e tampo viram curva em MDF flexível; o fundo acompanha.</p>
        </section>
        <section v-if="temLed" class="painel__grupo">
          <h3>Iluminação LED</h3>
          <OpcoesBotoes rotulo="Onde vai o LED" :opcoes="[['nenhum', 'Sem LED'], ['prateleiras', 'Sob as prateleiras'], ['laterais', 'Nas laterais'], ['embaixo', 'Embaixo do móvel']]" :model-value="el.led || 'nenhum'" @update:model-value="store.atualizar(el.id, { led: $event })" />
          <template v-if="el.led && el.led !== 'nenhum'">
            <OpcoesBotoes rotulo="Cor da luz" :opcoes="[['quente', 'Quente 3000 K'], ['neutra', 'Neutra 4000 K']]" :model-value="el.ledCor || 'quente'" @update:model-value="store.atualizar(el.id, { ledCor: $event })" />
            <OpcoesBotoes rotulo="Acionamento" :opcoes="[['interruptor', 'Interruptor'], ['sensor', 'Sensor de porta'], ['toque', 'Toque']]" :model-value="el.ledAcion || 'interruptor'" @update:model-value="store.atualizar(el.id, { ledAcion: $event })" />
            <p class="painel__desc">Fita 12 V em perfil com difusor; fonte atrás do fundo.</p>
          </template>
        </section>
        <PainelAparelho />
        <PainelFrentes />
        <PainelVao v-if="el.tipo === 'painel'" />
        <section v-if="outros.length" class="painel__grupo">
          <h3>Encostar em</h3>
          <select v-model="alvo" class="painel__select" aria-label="Elemento para encostar">
            <option value="" disabled>Escolha o elemento</option>
            <option v-for="o in outros" :key="o.id" :value="o.id">{{ nomeElemento(store.projeto, o) }}</option>
          </select>
          <div class="painel__opcoes">
            <button v-for="[v, t] in LADOS" :key="v" type="button" class="painel__opcao" :disabled="!alvo" @click="encostar(v)">{{ t }}</button>
          </div>
        </section>
        <BotaoMontador perigo @click="store.apagarSelecao()">Apagar elemento <kbd>Del</kbd></BotaoMontador>
      </template>
      <p v-else-if="store.selecao.length > 1" class="painel__desc">{{ store.selecao.length }} elementos selecionados. Setas movem todos juntos.</p>
      <p v-else class="painel__desc">Clique numa peça para configurar o elemento. Comece por “Adicionar elemento”.</p>
    </div>
  </aside>
</template>

<style scoped>
.painel {
  position: absolute;
  top: calc(var(--montador-espaco) * 5);
  left: var(--montador-espaco);
  bottom: calc(var(--montador-espaco) * 4);
  width: 280px;
  display: flex;
  background: var(--color-surface);
  border-radius: var(--radius);
  box-shadow: var(--montador-sombra);
  transition: width var(--transition);
}
.painel--fechado {
  width: 28px;
  bottom: auto;
}
.painel__aba {
  order: 2;
  width: 28px;
  font-size: 16px;
  color: var(--color-muted);
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color var(--transition);
}
.painel__aba:hover {
  color: var(--color-text);
}
.painel__corpo {
  flex: 1;
  overflow-y: auto;
  padding: var(--montador-espaco);
  display: grid;
  align-content: start;
  gap: var(--montador-espaco);
}
.painel__titulo {
  font-size: 15px;
  margin: 0;
}
.painel__desc {
  font-size: 12px;
  color: var(--color-muted);
  margin: 4px 0 0;
}
.painel__grupo h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-muted);
  margin: 0 0 6px;
}
.painel__campos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.painel__acoes,
.painel__opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.painel__opcao {
  font: inherit;
  font-size: 12px;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-muted);
  border-radius: var(--radius);
  padding: 4px 8px;
  cursor: pointer;
  transition: background var(--transition), border-color var(--transition), color var(--transition);
}
.painel__opcao:hover:not(:disabled) {
  border-color: var(--montador-destaque);
  color: var(--montador-destaque);
}
.painel__opcao[aria-checked='true'] {
  color: var(--color-bg);
  background: var(--montador-destaque);
  border-color: var(--montador-destaque);
}
.painel__opcao:disabled {
  opacity: 0.5;
  cursor: default;
}
.painel__select {
  width: 100%;
  font: inherit;
  font-size: 13px;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-muted);
  border-radius: var(--radius);
  padding: 6px;
}
kbd {
  font-size: 10px;
  color: var(--color-muted);
  margin-left: 4px;
}
@media (prefers-reduced-motion: reduce) {
  .painel,
  .painel__aba,
  .painel__opcao {
    transition: none;
  }
}
</style>
