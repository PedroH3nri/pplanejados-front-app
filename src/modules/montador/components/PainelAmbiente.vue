<script setup>
// Menu flutuante do Ambiente: paredes, vãos do projeto, móveis (posição, alinhar, apoiar) e conexões.
import { computed, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { mm } from '../nucleo/conexoes.js'
import { area, LETRAS, paredes } from '../nucleo/planta.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import PainelLinha from './PainelLinha.vue'
import EsteAmbiente from './EsteAmbiente.vue'
import PainelGerado from './PainelGerado.vue'
import { useAmbientesStore } from '../stores/ambientes.js'

const store = useProjetoStore()
const ambientes = useAmbientesStore()
// O que veio da IA (resultado, andamento ou queda para as regras) aparece só no chat da IA.
const pendenteIa = computed(() => ambientes.gerado?.origem === 'ia' || !!ambientes.ia.etapa)
const daIa = computed(() => ambientes.chat.aberto || !!ambientes.ia.etapa || ambientes.gerado?.origem === 'ia' || !!ambientes.gerado?.falhaIa)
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
  <aside v-if="!aberto" class="m-lateral amb amb--fechado" aria-label="Ambiente">
    <BotaoMontador icone invisivel aria-label="Abrir o painel do ambiente" title="Abrir o painel do ambiente" @click="aberto = true">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
    </BotaoMontador>
  </aside>
  <aside v-else class="m-lateral amb" aria-label="Ambiente">
    <header class="m-lateral__cab">
      <div class="amb__titulos">
        <h2>Ambiente</h2>
        <p class="amb__resumo" :class="conf?.pontos_para_conferir ? 'amb__resumo--aviso' : 'amb__resumo--ok'" role="status"><span class="amb__ponto" aria-hidden="true" />{{ conf?.resumo }}</p>
      </div>
      <BotaoMontador v-if="!ambientes.chat.aberto" pequeno class="amb__chat" :disabled="!store.ambiente.tipo" :title="store.ambiente.tipo ? 'Abrir o chat da IA' : 'Escolha o tipo de cômodo para usar a IA'" @click="ambientes.chat.aberto = true">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4z M12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z" /></svg>
        Chat IA
        <span v-if="pendenteIa" class="amb__pendente" aria-label="resultado da IA esperando Usar ou Desfazer" />
      </BotaoMontador>
      <BotaoMontador icone invisivel pequeno aria-label="Recolher o painel" title="Recolher o painel" @click="aberto = false">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg>
      </BotaoMontador>
    </header>
    <div class="m-lateral__corpo amb__corpo">
      <PainelGerado v-if="!daIa" />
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
        <p class="m-nota">Clique para selecionar, ou clique numa peça do desenho.</p>
        <button v-for="m in store.moveis" :key="m.id" type="button" class="amb__movel" :aria-pressed="store.movelSel === m.id" @click="store.selecionarMovel(store.movelSel === m.id ? null : m.id)">
          <b>{{ m.nome }}</b><span>{{ medidas(m.id) }}{{ m.solto ? ` · ${{ ilha: 'ilha', teto: 'no teto', chao: 'solto' }[m.solto]}` : '' }}</span>
        </button>
      </section>

      <section v-if="movel && caixa" class="amb__grupo">
        <h3>Posição: {{ movel.nome }}</h3>
        <label class="amb__campo"><span class="amb__rotulo">Nome</span><input class="m-entrada" :value="movel.nome" maxlength="80" @change="store.renomearMovel(movel.id, $event.target.value)"></label>
        <CampoMedida v-for="[eixo, t, k] in POSICAO" :key="eixo" :rotulo="t" :model-value="Math.round(caixa[k])" :minimo="eixo === 'y' ? 0 : -50000" @update:model-value="store.posicionarMovel(movel.id, eixo, $event)" @passo="(d, p) => store.moverMovel(movel.id, eixo === 'x' ? d * p : 0, eixo === 'y' ? d * p : 0, eixo === 'z' ? d * p : 0)" />
        <div v-if="outros.length" class="amb__campo">
          <label class="amb__rotulo" for="amb-alinhar">Alinhar a esquerda com</label>
          <SelectBusca id="amb-alinhar" :model-value="null" :opcoes="outros.map((o) => ({ valor: o.id, rotulo: o.nome }))" @update:model-value="store.alinharMovel(movel.id, $event)" />
        </div>
        <div v-if="apoios.length" class="amb__campo">
          <label class="amb__rotulo" for="amb-apoiar">Apoiar em cima de</label>
          <SelectBusca id="amb-apoiar" :model-value="null" :opcoes="apoios.map((o) => ({ valor: o.id, rotulo: o.nome }))" @update:model-value="store.apoiarMovel(movel.id, $event)" />
        </div>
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
        <p class="m-nota">{{ resumoPlanta }}</p>
        <p class="m-nota">{{ paredesPlanta }} mm</p>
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
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
}
.amb--fechado {
  width: 48px;
  align-items: center;
  padding-top: 8px;
}
.amb__titulos {
  flex: 1;
  min-width: 0;
}
.amb__chat {
  flex: none;
}
.amb__pendente {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--montador-ia);
}
.amb__corpo {
  display: grid;
  align-content: start;
}
.amb__resumo {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--texto-suave);
}
.amb__ponto {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: currentColor;
}
.amb__resumo--ok .amb__ponto {
  color: var(--montador-ok);
}
.amb__resumo--aviso .amb__ponto {
  color: var(--montador-alerta);
}
.amb__faixa {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--linha);
}
.amb__opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.amb__grupo {
  display: grid;
  gap: 8px;
  padding: 16px;
  border-bottom: 1px solid var(--linha);
}
.amb__grupo h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 0;
}
.amb__campo {
  display: grid;
  gap: 4px;
}
.amb__rotulo {
  font-size: 13px;
  font-weight: 600;
}
.amb__opcao,
.amb__movel {
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: var(--montador-botao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 5px 12px;
  cursor: pointer;
  transition: background-color var(--tempo) ease, border-color var(--tempo) ease, box-shadow var(--tempo) ease, transform var(--tempo) ease;
}
.amb__movel {
  display: grid;
  gap: 2px;
  padding: 8px 12px;
  background: transparent;
}
.amb__movel span {
  color: var(--texto-suave);
  font-size: 12px;
}
.amb__opcao:hover {
  background: var(--montador-sutil);
  transform: translateY(-1px);
  box-shadow: var(--sombra-botao);
}
.amb__movel:hover {
  background: var(--montador-hover);
}
.amb__opcao:active,
.amb__movel:active {
  transform: translateY(0);
  box-shadow: none;
}
.amb__opcao:focus-visible,
.amb__movel:focus-visible,
.amb__conexao:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.amb__movel[aria-pressed='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.amb__conexao {
  display: grid;
  gap: 4px;
  font-size: 12px;
  padding: 8px 12px;
  border: 1px solid var(--linha);
  border-left: 3px solid var(--montador-ok);
  border-radius: var(--raio);
  cursor: pointer;
  transition: background-color var(--tempo) ease;
}
.amb__conexao b {
  font-size: 13px;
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
  background: var(--montador-hover);
}
@media (prefers-reduced-motion: reduce) {
  .amb__opcao,
  .amb__movel,
  .amb__conexao {
    transition: none;
  }
}
</style>
