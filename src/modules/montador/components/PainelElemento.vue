<script setup>
// Menu flutuante da esquerda: configura o elemento selecionado em grupos recolhíveis
// (medidas, posição e movimento, montar no vão, portas e frentes, acabamento, aparelho).
import { computed, ref } from 'vue'
import { nomeElemento, useProjetoStore } from '../stores/projeto.js'
import { ORIENTACOES, TIPOS } from '../nucleo/edicao.js'
import { NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { vaoDe } from '../nucleo/vaos.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import GrupoPainel from './GrupoPainel.vue'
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
  ['esq', 'À esquerda'], ['dir', 'À direita'], ['cima', 'Em cima'], ['baixo', 'Embaixo'],
  ['frente', 'Na frente'], ['tras', 'Atrás'], ['dentroB', 'Dentro, na base'], ['dentroT', 'Dentro, no topo'],
]
const MEDIDAS = [['L', 'Largura'], ['A', 'Altura'], ['P', 'Profundidade']]
const POSICAO = [['x', 'Da esquerda', 'x'], ['y', 'Do chão', 'y'], ['z', 'Da parede (fundo)', 'z']]
const EIXOS = [['x', 'Largura'], ['y', 'Altura'], ['z', 'Profundidade']]
const BITOLAS = [[20, '20 mm'], [25, '25 mm'], [30, '30 mm'], [40, '40 mm']]

/** Campos de medida que valem para o elemento (chapa usa espessura no lugar de um deles; barra tem comprimento). */
const medidas = computed(() => {
  if (el.value?.tipo === 'barra') return [['L', 'Comprimento']]
  if (el.value?.tipo === 'porta') return [['L', 'Largura'], ['A', 'Altura'], ['e', 'Espessura']]
  if (el.value?.tipo !== 'painel') return MEDIDAS
  const sem = { lateral: 'L', horizontal: 'A', vertical: 'P' }[el.value.orient]
  return [...MEDIDAS.filter(([k]) => k !== sem), ['e', 'Espessura']]
})

const titulo = computed(() => {
  if (!el.value) return ''
  if (el.value.tipo === 'aparelho') return NOMES_APARELHOS[el.value.ap] || 'Eletrodoméstico'
  return nomeElemento(store.projeto, el.value)
})
const orientacoes = computed(() => ORIENTACOES[el.value?.tipo] || null)
const temRaio = computed(() => ['caixa', 'nicho'].includes(el.value?.tipo) || (el.value?.tipo === 'painel' && el.value.orient !== 'lateral'))
const temLed = computed(() => ['caixa', 'nicho', 'gaveteiro'].includes(el.value?.tipo))
const temFrentes = computed(() => ['caixa', 'porta', 'gaveteiro', 'gavetas'].includes(el.value?.tipo))
const temVao = computed(() => el.value?.tipo === 'painel' && !!vaoDe(store.projeto.elementos, el.value))
const temAparelho = computed(() => el.value?.tipo === 'aparelho' || (el.value?.tipo === 'painel' && el.value.orient === 'horizontal'))
const resumoMedidas = computed(() => (el.value ? medidas.value.map(([k]) => el.value[k]).join(' × ') + ' mm' : ''))
const resumoPosicao = computed(() => (el.value ? `x ${el.value.x} · y ${el.value.y} · z ${el.value.z}` : ''))
const resumoAcabamento = computed(() => {
  const e = el.value
  if (!e) return ''
  const partes = []
  if (e.raio) partes.push(`cantos ${e.raio} mm`)
  if (e.led && e.led !== 'nenhum') partes.push('LED')
  return partes.join(' · ') || 'padrão'
})

/** Muda uma medida aceitando só valor positivo. */
const medir = (k, v) => v > 0 && store.atualizar(el.value.id, { [k]: v })

/** Encosta no alvo escolhido. */
const encostar = (lado) => alvo.value && store.encostarAtivo(alvo.value, lado)
</script>

<template>
  <aside class="painel" :class="{ 'painel--fechado': !aberto }" aria-label="Elemento selecionado">
    <button type="button" class="painel__aba" :aria-expanded="aberto" :title="aberto ? 'Recolher o menu' : 'Abrir o menu'" @click="aberto = !aberto">
      {{ aberto ? '‹' : '›' }}
    </button>
    <div v-if="aberto" class="painel__corpo">
      <template v-if="el">
        <header class="painel__cabeca">
          <div>
            <h2 class="painel__titulo">{{ titulo }}</h2>
            <p class="painel__desc">{{ TIPOS[el.tipo]?.desc }}</p>
          </div>
          <button type="button" class="painel__fechar" title="Tirar a seleção (Esc)" @click="store.selecionar(null)">×</button>
        </header>

        <GrupoPainel chave="medidas" titulo="Medidas" :resumo="resumoMedidas" aberto>
          <div class="painel__campos">
            <CampoMedida v-for="[k, t] in medidas" :key="k" :rotulo="t" :model-value="el[k]" :minimo="1" @update:model-value="medir(k, $event)" @passo="(d, p) => medir(k, el[k] + d * p)" />
          </div>
          <p v-if="el.tipo === 'barra'" class="painel__rotulo">Bitola do tubo</p>
          <OpcoesBotoes v-if="el.tipo === 'barra'" rotulo="Bitola do tubo" :opcoes="BITOLAS" :model-value="el.tubo || 30" @update:model-value="store.atualizar(el.id, { tubo: $event })" />
          <p v-if="el.tipo === 'barra'" class="painel__desc">Tubo quadrado de metalon, comprado em barras de 6 m.</p>
        </GrupoPainel>

        <GrupoPainel chave="posicao" titulo="Posição e movimento" :resumo="resumoPosicao" aberto>
          <div v-if="orientacoes">
            <p class="painel__rotulo">{{ el.tipo === 'barra' ? 'Direção da barra' : 'Posição da chapa' }} <kbd>D</kbd></p>
            <OpcoesBotoes :rotulo="el.tipo === 'barra' ? 'Direção da barra' : 'Posição da chapa'" :opcoes="orientacoes" :model-value="el.orient" @update:model-value="store.atualizar(el.id, { orient: $event })" />
          </div>
          <div class="painel__campos">
            <CampoMedida v-for="[k, t, eixo] in POSICAO" :key="k" :rotulo="t" :model-value="el[k]" :minimo="k === 'y' ? 0 : -50000" @update:model-value="store.atualizar(el.id, { [k]: $event })" @passo="(d, p) => store.moverSelecao(eixo, d, p)" />
          </div>
          <div>
            <p class="painel__rotulo">Setas do teclado movem em</p>
            <div class="painel__eixos" role="radiogroup" aria-label="Eixo das setas do teclado">
              <button v-for="[k, t] in EIXOS" :key="k" type="button" role="radio" :aria-checked="store.eixoTeclado === k" class="painel__eixo" :class="`painel__eixo--${k}`" @click="store.escolherEixo(store.eixoTeclado === k ? null : k)">{{ t }}</button>
            </div>
            <p class="painel__desc">Ou arraste as setas coloridas da guia no 3D: vermelha na largura, verde na altura, azul na profundidade.</p>
          </div>
          <div class="painel__acoes">
            <BotaoMontador @click="store.girarSelecao()">Girar 90° <kbd>R</kbd></BotaoMontador>
          </div>
        </GrupoPainel>

        <GrupoPainel v-if="outros.length" chave="encostar" titulo="Encostar em outro elemento">
          <select v-model="alvo" class="painel__select" aria-label="Elemento para encostar">
            <option value="" disabled>Escolha o elemento</option>
            <option v-for="o in outros" :key="o.id" :value="o.id">{{ nomeElemento(store.projeto, o) }}</option>
          </select>
          <div class="painel__opcoes">
            <button v-for="[v, t] in LADOS" :key="v" type="button" class="painel__opcao" :disabled="!alvo" @click="encostar(v)">{{ t }}</button>
          </div>
        </GrupoPainel>

        <GrupoPainel v-if="temVao" chave="vao" titulo="Montar no vão" resumo="divisórias, prateleiras, portas">
          <PainelVao />
        </GrupoPainel>

        <GrupoPainel v-if="temFrentes" chave="frentes" :titulo="el.tipo === 'gaveteiro' || el.tipo === 'gavetas' ? 'Gavetas e frentes' : 'Portas, dobradiças e frentes'">
          <PainelFrentes />
        </GrupoPainel>

        <GrupoPainel v-if="temAparelho" chave="aparelho" :titulo="el.tipo === 'aparelho' ? 'Eletrodoméstico' : 'Tampo'" aberto>
          <PainelAparelho />
        </GrupoPainel>

        <GrupoPainel v-if="temRaio || temLed" chave="acabamento" titulo="Cantos e iluminação" :resumo="resumoAcabamento">
          <template v-if="temRaio">
            <OpcoesBotoes rotulo="Raio dos cantos" :opcoes="[[0, 'Retos'], [50, '50 mm'], [100, '100 mm'], [150, '150 mm']]" :model-value="el.raio || 0" @update:model-value="store.atualizar(el.id, { raio: $event })" />
            <OpcoesBotoes v-if="el.tipo === 'painel' && el.raio" rotulo="Quais cantos" :opcoes="[['todos', 'Todos'], ['frente', el.orient === 'horizontal' ? 'Só os da frente' : 'Só os de cima']]" :model-value="el.cantos || 'todos'" @update:model-value="store.atualizar(el.id, { cantos: $event })" />
            <p v-if="el.raio && el.tipo !== 'painel'" class="painel__desc">Laterais, base e tampo viram curva em MDF flexível; o fundo acompanha e as dobradiças passam para depois da curva.</p>
          </template>
          <template v-if="temLed">
            <p class="painel__rotulo">Iluminação LED</p>
            <OpcoesBotoes rotulo="Onde vai o LED" :opcoes="[['nenhum', 'Sem LED'], ['prateleiras', 'Sob as prateleiras'], ['laterais', 'Nas laterais'], ['embaixo', 'Embaixo do móvel']]" :model-value="el.led || 'nenhum'" @update:model-value="store.atualizar(el.id, { led: $event })" />
            <template v-if="el.led && el.led !== 'nenhum'">
              <OpcoesBotoes rotulo="Cor da luz" :opcoes="[['quente', 'Quente 3000 K'], ['neutra', 'Neutra 4000 K']]" :model-value="el.ledCor || 'quente'" @update:model-value="store.atualizar(el.id, { ledCor: $event })" />
              <OpcoesBotoes rotulo="Acionamento" :opcoes="[['interruptor', 'Interruptor'], ['sensor', 'Sensor de porta'], ['toque', 'Toque']]" :model-value="el.ledAcion || 'interruptor'" @update:model-value="store.atualizar(el.id, { ledAcion: $event })" />
              <p class="painel__desc">Fita 12 V em perfil com difusor; fonte atrás do fundo.{{ el.ledAcion === 'sensor' ? ' Com sensor, a luz acende quando uma porta abre (2 cliques na porta).' : '' }}</p>
            </template>
          </template>
        </GrupoPainel>

        <BotaoMontador perigo class="painel__apagar" @click="store.apagarSelecao()">Apagar elemento <kbd>Del</kbd></BotaoMontador>
      </template>
      <p v-else-if="store.selecao.length > 1" class="painel__desc">{{ store.selecao.length }} elementos selecionados. Setas e a guia movem todos juntos.</p>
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
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  box-shadow: var(--montador-sombra);
  transition: width var(--tempo) ease;
}
.painel--fechado {
  width: 28px;
  bottom: auto;
}
.painel__aba {
  order: 2;
  width: 28px;
  font-size: 16px;
  color: var(--texto-suave);
  background: transparent;
  border: 0;
  cursor: pointer;
  transition: color var(--tempo) ease;
}
.painel__aba:hover {
  color: var(--texto);
}
.painel__corpo {
  flex: 1;
  overflow-y: auto;
  padding: var(--montador-espaco);
  display: grid;
  align-content: start;
  gap: 0;
}
.painel__cabeca {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
}
.painel__fechar {
  flex: none;
  width: 28px;
  height: 28px;
  font-size: 18px;
  line-height: 1;
  color: var(--texto-suave);
  background: transparent;
  border: 1px solid var(--montador-linha);
  border-radius: var(--raio-cartao);
  cursor: pointer;
  transition: color var(--tempo) ease, border-color var(--tempo) ease;
}
.painel__fechar:hover {
  color: var(--texto);
  border-color: var(--montador-destaque);
}
.painel__rotulo {
  font-size: 12px;
  font-weight: 600;
  color: var(--texto);
  margin: 0 0 6px;
}
.painel__eixos {
  display: flex;
  gap: 6px;
}
.painel__eixo {
  flex: 1;
  font: inherit;
  font-size: 12px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--montador-linha);
  border-left: 3px solid var(--cor-eixo);
  border-radius: var(--raio-cartao);
  padding: 5px 6px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease;
}
.painel__eixo--x {
  --cor-eixo: var(--montador-eixo-x);
}
.painel__eixo--y {
  --cor-eixo: var(--montador-eixo-y);
}
.painel__eixo--z {
  --cor-eixo: var(--montador-eixo-z);
}
.painel__eixo:hover {
  border-color: var(--cor-eixo);
}
.painel__eixo[aria-checked='true'] {
  color: var(--cartao);
  background: var(--cor-eixo);
  border-color: var(--cor-eixo);
}
.painel__apagar {
  margin-top: 8px;
}
.painel__titulo {
  font-size: 15px;
  margin: 0;
}
.painel__desc {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 4px 0 0;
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
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 4px 8px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease;
}
.painel__opcao:hover:not(:disabled) {
  border-color: var(--montador-destaque);
  color: var(--montador-destaque);
}
.painel__opcao[aria-checked='true'] {
  color: var(--cartao);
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
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 6px;
}
kbd {
  font-size: 10px;
  color: var(--texto-suave);
  margin-left: 4px;
}
@media (prefers-reduced-motion: reduce) {
  .painel,
  .painel__aba,
  .painel__fechar,
  .painel__eixo,
  .painel__opcao {
    transition: none;
  }
}
</style>
