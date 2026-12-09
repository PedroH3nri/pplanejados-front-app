<script setup>
// Campos do item selecionado na planta: porta, janela, vão, pilar, ponto ou detalhe da parede.
import { computed } from 'vue'
import { usePlantaStore } from '../stores/planta.js'
import { LETRAS } from '../nucleo/planta.js'
import { ABERTURAS, DETALHES, PONTOS } from '../nucleo/desenhoPlanta.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'

const pl = usePlantaStore()
const item = computed(() => pl.item)
const tipo = computed(() => pl.sel?.tipo)
const titulo = computed(() => {
  const o = item.value
  if (!o) return ''
  if (tipo.value === 'abertura') return ABERTURAS[o.tipo]
  if (tipo.value === 'ponto') return PONTOS[o.tipo].rotulo
  if (tipo.value === 'detalhe') return DETALHES[o.tipo]
  return 'Pilar'
})
const campos = computed(() => {
  const o = item.value
  if (!o) return []
  const lista = [['x', 'Distância do canto esquerdo', 0]]
  if (tipo.value === 'ponto') return [...lista, ['y', 'Altura do chão (centro)', 0]]
  lista.push(['largura', 'Largura', 10])
  if (tipo.value === 'pilar') return [...lista, ['prof', 'Avanço para dentro', 10]]
  const alt = tipo.value === 'detalhe' && (o.tipo === 'viga' || o.tipo === 'rebaixo') ? 'Altura (desce do teto)' : tipo.value === 'detalhe' ? 'Altura do chão até' : 'Altura'
  lista.push(['altura', alt, 10])
  if (o.tipo === 'janela') lista.push(['peitoril', 'Peitoril (do chão)', 0])
  return lista
})
const nota = computed(() => {
  const o = item.value
  if (!o) return ''
  if (o.tipo === 'janela') return 'Balcão passa por baixo se o peitoril tiver 950 mm ou mais. O aéreo não cobre a janela.'
  if (tipo.value === 'abertura') return 'Nenhum móvel pode ficar na passagem nem no giro da porta.'
  if (tipo.value === 'pilar') return 'Móveis nesta parede param no pilar ou são recortados.'
  if (tipo.value === 'ponto') return 'Medida até o centro do ponto. O montador avisa se ele ficar escondido atrás de um móvel.'
  if (o.tipo === 'revestimento') return 'Ajuda a decidir a fixação e a rodabanca.'
  return 'Aéreos e torres param abaixo dele.'
})

/** Muda um campo do item. */
const mudar = (k, v, min) => pl.mudarItem({ [k]: Math.max(min, Math.round(v)) })
/** Escolha de uma opção (dobradiça, lado de abrir). */
const opcao = (k, v) => pl.mudarItem({ [k]: v })
/** Volta para a parede do item. */
const voltar = () => (pl.etapa === 'baixa' ? pl.selecionarParede(item.value.parede) : (pl.sel = null))
</script>

<template>
  <section v-if="item" class="pi" aria-label="Item selecionado">
    <button type="button" class="pi__voltar" @click="voltar">‹ Parede {{ LETRAS[item.parede] }}</button>
    <h3 class="pi__titulo">{{ titulo }}</h3>
    <CampoMedida v-for="[k, rot, min] in campos" :key="k" :rotulo="rot" :model-value="item[k] || 0" :minimo="min" @update:model-value="mudar(k, $event, min)" @passo="(d, p) => mudar(k, (item[k] || 0) + d * p, min)" />
    <div v-if="item.tipo === 'porta'" class="pi__opcoes">
      <span>Dobradiça</span>
      <button v-for="[v, r] in [['esq', 'Esquerda'], ['dir', 'Direita']]" :key="v" type="button" class="pi__op" :aria-pressed="item.lado === v" @click="opcao('lado', v)">{{ r }}</button>
      <span>Abre para</span>
      <button v-for="[v, r] in [['dentro', 'Dentro'], ['fora', 'Fora']]" :key="v" type="button" class="pi__op" :aria-pressed="item.abre === v" @click="opcao('abre', v)">{{ r }}</button>
    </div>
    <div v-if="tipo === 'ponto' && item.tipo === 'tomada'" class="pi__opcoes">
      <span>Altura padrão</span>
      <button v-for="[v, r] in [[300, 'Baixa'], [1100, 'Média'], [2200, 'Alta']]" :key="v" type="button" class="pi__op" :aria-pressed="item.y === v" @click="opcao('y', v)">{{ r }}</button>
    </div>
    <label v-if="tipo === 'ponto'" class="pi__obs">Observação <input :value="item.obs" maxlength="200" @change="opcao('obs', $event.target.value.slice(0, 200))"></label>
    <p class="pi__nota">{{ nota }}</p>
    <BotaoMontador perigo @click="pl.removerItem()">Tirar da planta</BotaoMontador>
  </section>
</template>

<style scoped>
.pi { display: grid; gap: 8px; background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-cartao); padding: 12px; }
.pi__voltar { justify-self: start; font: inherit; font-size: 12px; color: var(--destaque); background: none; border: 0; padding: 2px 0; cursor: pointer; border-radius: var(--raio-pequeno); transition: color var(--tempo) ease; }
.pi__voltar:hover { color: var(--botao-hover); text-decoration: underline; }
.pi__voltar:focus-visible, .pi__op:focus-visible, .pi__obs input:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--anel-foco); }
.pi__titulo { margin: 0; font-size: 15px; }
.pi__opcoes { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; font-size: 12px; color: var(--texto-suave); }
.pi__opcoes span { width: 100%; }
.pi__op { font: inherit; font-size: 12px; color: var(--texto); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); padding: 4px 10px; cursor: pointer; transition: background var(--tempo) ease, border-color var(--tempo) ease, transform var(--tempo) ease; }
.pi__op:hover { border-color: var(--texto-suave); transform: translateY(-1px); }
.pi__op:active { transform: scale(0.97); }
.pi__op[aria-pressed='true'] { background: var(--destaque-suave); border-color: var(--destaque); color: var(--destaque); }
.pi__obs { display: grid; gap: 4px; font-size: 12px; color: var(--texto-suave); }
.pi__obs input { font: inherit; font-size: 13px; color: var(--texto); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); padding: 6px 8px; transition: background var(--tempo) ease, border-color var(--tempo) ease; }
.pi__obs input:hover { background: var(--superficie); }
.pi__nota { margin: 0; font-size: 12px; color: var(--texto-suave); }
@media (prefers-reduced-motion: reduce) {
  .pi__voltar, .pi__op, .pi__obs input { transition: none; }
}
</style>
