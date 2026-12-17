<script setup>
// Modal dos móveis do ambiente: a lista à esquerda e, do móvel escolhido, nome, posição, alinhar, apoiar e encostar.
import { computed } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useProjetoStore } from '../stores/projeto.js'
import { mm } from '../nucleo/conexoes.js'
import BotaoMontador from './BotaoMontador.vue'
import CampoMedida from './CampoMedida.vue'

const emit = defineEmits(['fechar'])
const store = useProjetoStore()
const POSICAO = [['x', 'Da parede esquerda', 'x0'], ['y', 'Do chão', 'y0'], ['z', 'Da parede do fundo', 'z0']]
const movel = computed(() => store.moveis.find((m) => m.id === store.movelSel))
const caixa = computed(() => (movel.value ? store.caixaMovel(movel.value.id) : null))
const outros = computed(() => store.moveis.filter((m) => m.id !== store.movelSel && store.caixaMovel(m.id)))
const apoios = computed(() => outros.value.filter((m) => store.caixaMovel(m.id).y0 < 1000))
const SOLTO = { ilha: 'ilha', teto: 'no teto', chao: 'solto' }

/** Medidas do móvel para a lista (largura × altura × profundidade). */
function medidas(mid) {
  const c = store.caixaMovel(mid)
  return c ? `${mm(c.x1 - c.x0)} × ${mm(c.y1 - c.y0)} × ${mm(c.z1 - c.z0)}` : 'sem peças'
}

/** Abre o móvel escolhido no montador do elemento (fecha o modal). */
function editar() {
  const ids = store.projeto.elementos.filter((e) => (e.movel || 'm1') === store.movelSel).map((e) => e.id)
  emit('fechar')
  store.sairAmbiente()
  store.selecao = ids.slice(0, 1)
}
</script>

<template>
  <JanelaModal titulo="Móveis do ambiente" :subtitulo="`${store.moveis.length} ${store.moveis.length === 1 ? 'móvel' : 'móveis'}. Escolha um para ver e mudar a posição.`" extra-larga @fechar="emit('fechar')">
    <div class="jm montador">
      <ul class="jm__lista" aria-label="Móveis">
        <li v-for="m in store.moveis" :key="m.id">
          <button type="button" class="jm__movel" :aria-pressed="store.movelSel === m.id" @click="store.selecionarMovel(m.id)">
            <b>{{ m.nome }}</b><span>{{ medidas(m.id) }}{{ m.solto ? ` · ${SOLTO[m.solto]}` : '' }}</span>
          </button>
        </li>
        <li v-if="!store.moveis.length" class="m-nota">Nenhum móvel no ambiente ainda.</li>
      </ul>
      <section v-if="movel && caixa" class="jm__detalhe" :aria-label="`Posição de ${movel.nome}`">
        <label class="jm__campo"><span class="jm__rotulo">Nome</span><input class="m-entrada" :value="movel.nome" maxlength="80" @change="store.renomearMovel(movel.id, $event.target.value)"></label>
        <div class="jm__grade">
          <CampoMedida v-for="[eixo, t, k] in POSICAO" :key="eixo" :rotulo="t" :model-value="Math.round(caixa[k])" :minimo="eixo === 'y' ? 0 : -50000" @update:model-value="store.posicionarMovel(movel.id, eixo, $event)" @passo="(d, p) => store.moverMovel(movel.id, eixo === 'x' ? d * p : 0, eixo === 'y' ? d * p : 0, eixo === 'z' ? d * p : 0)" />
        </div>
        <div v-if="outros.length" class="jm__campo">
          <label class="jm__rotulo" for="jm-alinhar">Alinhar a esquerda com</label>
          <SelectBusca id="jm-alinhar" :model-value="null" :opcoes="outros.map((o) => ({ valor: o.id, rotulo: o.nome }))" @update:model-value="store.alinharMovel(movel.id, $event)" />
        </div>
        <div v-if="apoios.length" class="jm__campo">
          <label class="jm__rotulo" for="jm-apoiar">Apoiar em cima de</label>
          <SelectBusca id="jm-apoiar" :model-value="null" :opcoes="apoios.map((o) => ({ valor: o.id, rotulo: o.nome }))" @update:model-value="store.apoiarMovel(movel.id, $event)" />
        </div>
        <div class="jm__acoes">
          <BotaoMontador secundario @click="store.encostarMovel(movel.id)">Encostar na parede</BotaoMontador>
          <BotaoMontador @click="editar">Editar no montador</BotaoMontador>
        </div>
      </section>
      <p v-else class="m-nota jm__vazio">Escolha um móvel na lista. No desenho, clicar numa peça também escolhe o móvel dela.</p>
    </div>
    <template #rodape>
      <button class="btn bp" type="button" @click="emit('fechar')">Pronto</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.jm {
  display: grid;
  grid-template-columns: minmax(220px, 300px) 1fr;
  gap: 16px;
  min-height: 320px;
}
.jm__lista {
  display: grid;
  align-content: start;
  gap: 6px;
  max-height: 60vh;
  margin: 0;
  padding: 0 4px 0 0;
  overflow-y: auto;
  list-style: none;
}
.jm__movel {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 8px 12px;
  font: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  cursor: pointer;
  transition: background-color var(--tempo) ease, border-color var(--tempo) ease;
}
.jm__movel span {
  font-size: 12px;
  color: var(--texto-suave);
}
.jm__movel:hover {
  background: var(--montador-hover);
}
.jm__movel:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.jm__movel[aria-pressed='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.jm__detalhe {
  display: grid;
  align-content: start;
  gap: 12px;
}
.jm__grade {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.jm__campo {
  display: grid;
  gap: 4px;
}
.jm__rotulo {
  font-size: 13px;
  font-weight: 600;
}
.jm__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.jm__vazio {
  align-self: center;
  text-align: center;
}
@media (max-width: 720px) {
  .jm,
  .jm__grade {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .jm__movel {
    transition: none;
  }
}
</style>
