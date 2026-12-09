<script setup>
// Menu flutuante do Ambiente: paredes, vãos do projeto, móveis (posição, alinhar, apoiar) e conexões.
import { computed, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { mm } from '../nucleo/conexoes.js'
import { area, LETRAS, paredes } from '../nucleo/planta.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import PainelLinha from './PainelLinha.vue'
import EsteAmbiente from './EsteAmbiente.vue'
import PainelGerado from './PainelGerado.vue'
import { useAmbientesStore } from '../stores/ambientes.js'

const store = useProjetoStore()
const ambientes = useAmbientesStore()
const emit = defineEmits(['planta'])
const aberto = ref(true)
const linhaAberta = ref(false)
const conexaoSel = ref(null)
const EXEMPLOS = [['referencia', 'Cozinha completa'], ['ilha', 'Cozinha com ilha'], ['industrial', 'Cozinha industrial'], ['sala', 'Sala e cozinha integradas']]
const PAREDES = [['L', 'Largura da parede do fundo'], ['P', 'Parede lateral'], ['A', 'Pé-direito']]
const VAOS = [['vaoMin', 'Vão mínimo bancada e aéreo'], ['vaoCook', 'Vão mínimo sobre o cooktop']]
const POSICAO = [['x', 'Da parede esquerda', 'x0'], ['y', 'Do chão', 'y0'], ['z', 'Da parede do fundo', 'z0']]

const conf = computed(() => store.conferencia)
const planta = computed(() => store.ambiente.planta || null)
const resumoPlanta = computed(() => {
  const p = planta.value
  if (!p) return ''
  const n = p.cantos.length, m2 = (area(p.cantos) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return `${n} paredes (${LETRAS[0]} a ${LETRAS[n - 1]}), ${m2} m², ${p.aberturas.length} aberturas, ${p.pontos.length} pontos`
})
const paredesPlanta = computed(() => (planta.value ? paredes(planta.value.cantos).map((w) => `${LETRAS[w.i]} ${mm(w.comprimento)}`).join(' · ') : ''))
const movel = computed(() => store.moveis.find((m) => m.id === store.movelSel))
const caixa = computed(() => (movel.value ? store.caixaMovel(movel.value.id) : null))
const outros = computed(() => store.moveis.filter((m) => m.id !== store.movelSel && store.caixaMovel(m.id)))
const apoios = computed(() => outros.value.filter((m) => store.caixaMovel(m.id).y0 < 1000))

/** Medidas do móvel para a lista (largura × altura × profundidade). */
function medidas(mid) {
  const c = store.caixaMovel(mid)
  return c ? `${mm(c.x1 - c.x0)} × ${mm(c.y1 - c.y0)} × ${mm(c.z1 - c.z0)}` : 'sem peças'
}

/** Realça os elementos de uma conexão (clicar de novo tira). */
function realcar(i, c) {
  conexaoSel.value = conexaoSel.value === i ? null : i
  store.movelSel = null
  store.selecao = conexaoSel.value === null ? [] : [...c.ids]
}

/** Abre o móvel selecionado no montador do elemento. */
function editar() {
  const ids = store.projeto.elementos.filter((e) => (e.movel || 'm1') === store.movelSel).map((e) => e.id)
  store.sairAmbiente()
  store.selecao = ids.slice(0, 1)
}
</script>

<template>
  <aside class="amb" :class="{ 'amb--fechado': !aberto }" aria-label="Ambiente">
    <button type="button" class="amb__aba" :aria-expanded="aberto" @click="aberto = !aberto">{{ aberto ? '‹' : '›' }}</button>
    <div v-if="aberto" class="amb__corpo">
      <header>
        <h2 class="amb__titulo">Ambiente</h2>
        <p class="amb__resumo" :class="conf?.pontos_para_conferir ? 'amb__resumo--aviso' : 'amb__resumo--ok'" role="status">{{ conf?.resumo }}</p>
      </header>

      <PainelGerado />
      <EsteAmbiente />

      <div v-if="store.antesDoExemplo && !ambientes.gerado" class="amb__faixa">
        <BotaoMontador @click="store.voltarDoExemplo()">Voltar ao meu projeto</BotaoMontador>
        <BotaoMontador @click="store.manterExemplo()">Ficar com este</BotaoMontador>
      </div>

      <section class="amb__grupo">
        <h3>Exemplos e linha de cozinha</h3>
        <div class="amb__opcoes">
          <button v-for="[k, t] in EXEMPLOS" :key="k" type="button" class="amb__opcao" @click="store.abrirExemplo(k)">{{ t }}</button>
        </div>
        <BotaoMontador :aria-expanded="linhaAberta" @click="linhaAberta = !linhaAberta">{{ linhaAberta ? 'Fechar a linha de cozinha' : 'Linha de cozinha' }}</BotaoMontador>
        <PainelLinha v-if="linhaAberta" />
      </section>

      <section class="amb__grupo">
        <h3>Móveis</h3>
        <p class="amb__desc">Clique para selecionar, ou clique numa peça do desenho.</p>
        <button v-for="m in store.moveis" :key="m.id" type="button" class="amb__movel" :aria-pressed="store.movelSel === m.id" @click="store.selecionarMovel(store.movelSel === m.id ? null : m.id)">
          <b>{{ m.nome }}</b><span>{{ medidas(m.id) }}{{ m.solto ? ` · ${{ ilha: 'ilha', teto: 'no teto', chao: 'solto' }[m.solto]}` : '' }}</span>
        </button>
      </section>

      <section v-if="movel && caixa" class="amb__grupo">
        <h3>Posição: {{ movel.nome }}</h3>
        <label class="amb__linha">Nome <input :value="movel.nome" maxlength="80" @change="store.renomearMovel(movel.id, $event.target.value)"></label>
        <CampoMedida v-for="[eixo, t, k] in POSICAO" :key="eixo" :rotulo="t" :model-value="Math.round(caixa[k])" :minimo="eixo === 'y' ? 0 : -50000" @update:model-value="store.posicionarMovel(movel.id, eixo, $event)" @passo="(d, p) => store.moverMovel(movel.id, eixo === 'x' ? d * p : 0, eixo === 'y' ? d * p : 0, eixo === 'z' ? d * p : 0)" />
        <label v-if="outros.length" class="amb__linha">Alinhar a esquerda com
          <select value="" @change="store.alinharMovel(movel.id, $event.target.value); $event.target.value = ''">
            <option value="" disabled>escolha</option>
            <option v-for="o in outros" :key="o.id" :value="o.id">{{ o.nome }}</option>
          </select>
        </label>
        <label v-if="apoios.length" class="amb__linha">Apoiar em cima de
          <select value="" @change="store.apoiarMovel(movel.id, $event.target.value); $event.target.value = ''">
            <option value="" disabled>escolha</option>
            <option v-for="o in apoios" :key="o.id" :value="o.id">{{ o.nome }}</option>
          </select>
        </label>
        <div class="amb__opcoes">
          <BotaoMontador @click="store.encostarMovel(movel.id)">Encostar na parede</BotaoMontador>
          <BotaoMontador @click="editar">Editar no montador</BotaoMontador>
        </div>
      </section>

      <section class="amb__grupo">
        <h3>Conexões entre os móveis</h3>
        <div v-for="(c, i) in conf?.conexoes || []" :key="i" class="amb__conexao" :class="[`amb__conexao--${c.tipo}`, { 'amb__conexao--sel': conexaoSel === i }]" role="button" tabindex="0" @click="realcar(i, c)" @keydown.enter="realcar(i, c)">
          <b>{{ c.titulo }}</b>
          <span>{{ c.detalhe }}</span>
          <BotaoMontador v-if="c.correcao" @click.stop="store.corrigir(c)">{{ c.correcao.texto }}</BotaoMontador>
        </div>
      </section>

      <section class="amb__grupo">
        <h3>Vãos deste projeto</h3>
        <CampoMedida v-for="[k, t] in VAOS" :key="k" :rotulo="t" :model-value="store.ambiente[k]" :minimo="0" @update:model-value="store.atualizarAmbiente({ [k]: $event })" @passo="(d, p) => store.atualizarAmbiente({ [k]: Math.max(0, store.ambiente[k] + d * p) })" />
      </section>

      <section v-if="planta" class="amb__grupo">
        <h3>Planta do cômodo</h3>
        <p class="amb__desc">{{ resumoPlanta }}</p>
        <p class="amb__desc">{{ paredesPlanta }} mm</p>
        <div class="amb__opcoes">
          <BotaoMontador @click="emit('planta', 'baixa')">Editar a planta</BotaoMontador>
          <BotaoMontador @click="emit('planta', 'paredes')">Pontos e paredes</BotaoMontador>
          <BotaoMontador @click="emit('planta', 'proposta')">Folha da proposta</BotaoMontador>
        </div>
      </section>

      <section v-else class="amb__grupo">
        <h3>Paredes medidas na obra</h3>
        <BotaoMontador @click="emit('planta', 'baixa')">Desenhar a planta do cômodo</BotaoMontador>
        <CampoMedida v-for="[k, t] in PAREDES" :key="k" :rotulo="t" :model-value="store.ambiente[k]" :minimo="500" @update:model-value="store.atualizarAmbiente({ [k]: Math.max(500, $event) })" @passo="(d, p) => store.atualizarAmbiente({ [k]: Math.max(500, store.ambiente[k] + d * p) })" />
      </section>
    </div>
  </aside>
</template>

<style scoped>
.amb {
  position: absolute;
  top: calc(var(--montador-espaco) * 5);
  left: var(--montador-espaco);
  bottom: calc(var(--montador-espaco) * 4);
  width: 300px;
  display: flex;
  background: var(--superficie);
  border-radius: var(--raio-cartao);
  box-shadow: var(--montador-sombra);
  transition: width var(--tempo) ease;
}
.amb--fechado {
  width: 28px;
  bottom: auto;
}
.amb__aba {
  order: 2;
  width: 28px;
  border: 0;
  background: transparent;
  color: var(--texto-suave);
  cursor: pointer;
  transition: color var(--tempo) ease;
}
.amb__aba:hover {
  color: var(--montador-destaque);
}
.amb__corpo {
  flex: 1;
  overflow-y: auto;
  padding: var(--montador-espaco);
  display: grid;
  align-content: start;
  gap: var(--montador-espaco);
}
.amb__titulo {
  font-size: 16px;
  margin: 0;
}
.amb__resumo {
  margin: 6px 0 0;
  font-size: 13px;
  font-weight: 600;
  padding: 6px 10px;
  border-radius: var(--raio-cartao);
  border-left: 3px solid;
}
.amb__resumo--ok {
  color: var(--montador-ok);
}
.amb__resumo--aviso {
  color: var(--montador-alerta);
}
.amb__faixa,
.amb__opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.amb__grupo {
  display: grid;
  gap: 6px;
}
.amb__grupo h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
  margin: 0;
}
.amb__desc {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 0;
}
.amb__opcao,
.amb__movel {
  font: inherit;
  font-size: 12px;
  text-align: left;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 5px 8px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease, transform var(--tempo) ease;
}
.amb__movel {
  display: grid;
  gap: 2px;
}
.amb__movel span {
  color: var(--texto-suave);
  font-size: 11px;
}
.amb__opcao:hover,
.amb__movel:hover {
  border-color: var(--montador-destaque);
  transform: translateY(-1px);
}
.amb__opcao:active,
.amb__movel:active {
  transform: scale(0.98);
}
.amb__movel[aria-pressed='true'] {
  border-color: var(--montador-destaque);
  background: var(--montador-selecao);
}
.amb__linha {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.amb__linha input,
.amb__linha select {
  flex: 1;
  min-width: 0;
  font: inherit;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 3px 6px;
  transition: border-color var(--tempo) ease;
}
.amb__linha input:hover,
.amb__linha input:focus-visible,
.amb__linha select:hover,
.amb__linha select:focus-visible {
  border-color: var(--montador-destaque);
}
.amb__conexao {
  display: grid;
  gap: 4px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--raio-cartao);
  border-left: 3px solid var(--montador-ok);
  background: var(--cartao);
  cursor: pointer;
  transition: background-color var(--tempo) ease;
}
.amb__conexao span {
  color: var(--texto-suave);
}
.amb__conexao--aviso {
  border-left-color: var(--montador-alerta);
}
.amb__conexao--erro {
  border-left-color: var(--montador-erro);
}
.amb__conexao--sel,
.amb__conexao:hover {
  background: var(--montador-selecao);
}
@media (prefers-reduced-motion: reduce) {
  .amb,
  .amb__aba,
  .amb__opcao,
  .amb__movel,
  .amb__linha input,
  .amb__linha select,
  .amb__conexao {
    transition: none;
  }
}
</style>
