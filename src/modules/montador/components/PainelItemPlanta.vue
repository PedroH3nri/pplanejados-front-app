<script setup>
// Campos do item selecionado na planta: porta, janela, vão, pilar, ponto ou detalhe da parede.
import { computed } from 'vue'
import { usePlantaStore } from '../stores/planta.js'
import { LETRAS, dentro } from '../nucleo/planta.js'
import { ABERTURAS, DETALHES, PECAS, infoPonto, pecasQueBatem } from '../nucleo/desenhoPlanta.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'

defineProps({ emModal: { type: Boolean, default: false } })
const pl = usePlantaStore()
const item = computed(() => pl.item)
const tipo = computed(() => pl.sel?.tipo)
const titulo = computed(() => {
  const o = item.value
  if (!o) return ''
  if (tipo.value === 'abertura') return ABERTURAS[o.tipo]
  if (tipo.value === 'ponto') return infoPonto(o.tipo).rotulo
  if (tipo.value === 'detalhe') return DETALHES[o.tipo]
  if (tipo.value === 'coluna') return `Coluna ${o.id.slice(1)}`
  return 'Pilar'
})
const campos = computed(() => {
  const o = item.value
  if (!o) return []
  if (tipo.value === 'coluna') return []
  const lista = [['x', 'Distância do canto esquerdo', 0]]
  if (peca.value) return [['x', 'Distância do canto esquerdo até o centro', 0], ...(o.tipo === 'box' ? [['largura', 'Largura', 300], ['prof', 'Fundo', 300]] : o.tipo === 'tanque' ? [['largura', 'Largura do tanque', 300]] : [])]
  if (tipo.value === 'ponto') return [...lista, ['y', 'Altura do chão (centro)', 0]]
  lista.push(['largura', 'Largura', 10])
  if (tipo.value === 'pilar') return [...lista, ['prof', 'Avanço para dentro', 10]]
  const alt = tipo.value === 'detalhe' && (o.tipo === 'viga' || o.tipo === 'rebaixo') ? 'Altura (desce do teto)' : tipo.value === 'detalhe' ? 'Altura do chão até' : 'Altura'
  lista.push(['altura', alt, 10])
  if (o.tipo === 'janela') lista.push(['peitoril', 'Peitoril (do chão)', 0])
  return lista
})
const peca = computed(() => tipo.value === 'ponto' && PECAS[item.value?.tipo])
const batem = computed(() => (peca.value ? pecasQueBatem(pl.planta).filter((t) => t.toLowerCase().includes(PECAS[item.value.tipo].rotulo.toLowerCase())) : []))
const nota = computed(() => {
  const o = item.value
  if (!o) return ''
  if (o.tipo === 'box') return 'Área molhada: o motor não põe móvel nela, e a porta do box abre do lado mais longe do vaso.'
  if (o.tipo === 'aquecedor') return 'O motor deixa 150 mm livres de cada lado e o duto até o teto, e nunca fecha o aquecedor com porta.'
  if (peca.value) return 'Medida até o centro da peça, no eixo do esgoto que a obra já tem. O motor monta os móveis em volta e não mexe nela.'
  if (o.tipo === 'janela') return 'Balcão passa por baixo se o peitoril tiver 950 mm ou mais. O aéreo não cobre a janela.'
  if (tipo.value === 'abertura') return 'Nenhum móvel pode ficar na passagem nem no giro da porta.'
  if (tipo.value === 'pilar') return 'Móveis nesta parede param no pilar ou são recortados.'
  if (tipo.value === 'coluna') return 'Vai do chão ao teto. No desenho aparecem as medidas até as paredes. O móvel encosta nela e o montador avisa se bater.'
  if (tipo.value === 'ponto') return 'Medida até o centro do ponto. O montador avisa se ele ficar escondido atrás de um móvel.'
  if (o.tipo === 'revestimento') return 'Ajuda a decidir a fixação e a rodabanca.'
  return 'Aéreos e torres param abaixo dele.'
})

/** Muda um campo do item. */
const mudar = (k, v, min) => pl.mudarItem({ [k]: Math.max(min, Math.round(v)) })
/** Escolha de uma opção (dobradiça, lado de abrir). */
const opcao = (k, v) => pl.mudarItem({ [k]: v })
/** Volta para a parede do item (a coluna volta para a planta). */
const voltar = () => (pl.etapa === 'baixa' ? pl.selecionarParede(item.value.parede ?? 0) : (pl.sel = null))
const origem = computed(() => [Math.min(...pl.planta.cantos.map((c) => c[0])), Math.min(...pl.planta.cantos.map((c) => c[1]))])
/** Medida da coluna: largura (ou diâmetro) e profundidade. */
const medirColuna = (k, v) => pl.mudarItem(k === 'largura' && item.value.formato === 'redonda' ? { largura: v, prof: v } : { [k]: v })
/** Move o centro da coluna pela medida digitada (da parede mais à esquerda ou do fundo), se ficar dentro do cômodo. */
function posicionarColuna(eixo, v) {
  const novo = { x: item.value.x, z: item.value.z, [eixo]: Math.round(v) + origem.value[eixo === 'x' ? 0 : 1] }
  if (dentro(pl.planta, novo.x, novo.z)) pl.mudarItem(novo)
}
</script>

<template>
  <section v-if="item" class="pi" :class="{ 'pi--modal': emModal }" aria-label="Item selecionado">
    <button v-if="!emModal" type="button" class="pi__voltar" @click="voltar">‹ {{ tipo === 'coluna' ? 'Planta' : `Parede ${LETRAS[item.parede]}` }}</button>
    <h3 class="pi__titulo">{{ titulo }}</h3>
    <template v-if="tipo === 'coluna'">
      <div class="pi__opcoes">
        <span>Formato</span>
        <button v-for="[v, r] in [['ret', 'Retangular'], ['redonda', 'Redonda']]" :key="v" type="button" class="pi__op" :aria-pressed="item.formato === v" @click="opcao('formato', v); v === 'redonda' && opcao('prof', item.largura)">{{ r }}</button>
      </div>
      <CampoMedida :rotulo="item.formato === 'redonda' ? 'Diâmetro' : 'Largura (x)'" :model-value="item.largura" :minimo="50" @update:model-value="medirColuna('largura', Math.min(5000, Math.max(50, $event)))" @passo="(d, p) => medirColuna('largura', Math.min(5000, Math.max(50, item.largura + d * p)))" />
      <CampoMedida v-if="item.formato !== 'redonda'" rotulo="Profundidade (z)" :model-value="item.prof" :minimo="50" @update:model-value="medirColuna('prof', Math.min(5000, Math.max(50, $event)))" @passo="(d, p) => medirColuna('prof', Math.min(5000, Math.max(50, item.prof + d * p)))" />
      <CampoMedida rotulo="Centro, da parede da esquerda" :model-value="Math.round(item.x - origem[0])" :minimo="0" @update:model-value="posicionarColuna('x', $event)" @passo="(d, p) => posicionarColuna('x', item.x - origem[0] + d * p)" />
      <CampoMedida rotulo="Centro, da parede do fundo" :model-value="Math.round(item.z - origem[1])" :minimo="0" @update:model-value="posicionarColuna('z', $event)" @passo="(d, p) => posicionarColuna('z', item.z - origem[1] + d * p)" />
    </template>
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
    <div v-if="peca && item.tipo === 'cuba'" class="pi__opcoes">
      <span>Cuba</span>
      <button v-for="[v, r] in [[false, 'Simples'], [true, 'Dupla']]" :key="r" type="button" class="pi__op" :aria-pressed="!!item.dupla === v" @click="opcao('dupla', v)">{{ r }}</button>
    </div>
    <div v-if="peca && item.tipo === 'maquina'" class="pi__opcoes">
      <span>Tipo da máquina</span>
      <button v-for="[v, r] in [['topo', 'Abre em cima'], ['frontal', 'Frontal'], ['torre', 'Torre lava e seca']]" :key="v" type="button" class="pi__op" :aria-pressed="item.modelo === v" @click="opcao('modelo', v)">{{ r }}</button>
    </div>
    <label v-if="tipo === 'ponto'" class="pi__obs">Observação <input :value="item.obs" maxlength="200" @change="opcao('obs', $event.target.value.slice(0, 200))"></label>
    <p class="pi__nota">{{ nota }}</p>
    <p v-for="t in batem" :key="t" class="pi__aviso" role="status">{{ t }}: afaste uma delas.</p>
    <BotaoMontador v-if="!emModal" perigo @click="pl.removerItem()">Tirar da planta</BotaoMontador>
  </section>
</template>

<style scoped>
.pi { display: grid; gap: 8px; background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-cartao); padding: 12px; }
.pi--modal { border: 0; padding: 0; background: none; }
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
.pi__aviso { margin: 0; font-size: 12px; color: var(--alerta); background: var(--alerta-suave); border-radius: var(--raio-pequeno); padding: 6px 8px; }
.pi__nota { margin: 0; font-size: 12px; color: var(--texto-suave); }
@media (prefers-reduced-motion: reduce) {
  .pi__voltar, .pi__op, .pi__obs input { transition: none; }
}
</style>
