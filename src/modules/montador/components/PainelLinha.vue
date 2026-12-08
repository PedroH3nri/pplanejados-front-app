<script setup>
// Linha de cozinha: alturas padrão, módulos da esquerda para a direita, torre por andares e acabamento único.
import { computed, reactive, ref } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { ACABAMENTO_PADRAO, ALTURAS_PADRAO, moduloPadrao, NOMES_ANDARES, NOMES_MODULOS } from '../nucleo/cozinha.js'
import { mm } from '../nucleo/conexoes.js'
import CampoMedida from './CampoMedida.vue'
import OpcoesBotoes from './OpcoesBotoes.vue'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const linha = reactive({ mods: [], acab: { ...ACABAMENTO_PADRAO } })
const alturas = reactive({ ...ALTURAS_PADRAO })
const sel = ref(-1)
const ALTURAS = [['pes', 'Pés ou rodapé'], ['corpo', 'Corpo do balcão'], ['tampo', 'Tampo'], ['topo', 'Topo dos aéreos'], ['aereo', 'Altura do aéreo'], ['profB', 'Prof. do balcão'], ['profA', 'Prof. do aéreo']]
const usada = computed(() => linha.mods.reduce((a, m) => a + Math.max(100, Math.round(m.L || 0)), 0))
const sobra = computed(() => store.ambiente.L - usada.value)
const mod = computed(() => linha.mods[sel.value])

/** Acrescenta um módulo no fim da linha e o seleciona. */
function adicionar(tipo) {
  linha.mods.push(moduloPadrao(tipo))
  sel.value = linha.mods.length - 1
}

/** Tira o módulo selecionado. */
function remover() {
  linha.mods.splice(sel.value, 1)
  sel.value = Math.min(sel.value, linha.mods.length - 1)
}

/** Troca o módulo de lugar com o vizinho. */
function mover(d) {
  const i = sel.value, j = i + d
  if (j < 0 || j >= linha.mods.length) return
  ;[linha.mods[i], linha.mods[j]] = [linha.mods[j], linha.mods[i]]
  sel.value = j
}

/** Gera a cozinha no ambiente. */
const montar = () => store.montarLinha(JSON.parse(JSON.stringify(linha)), { ...alturas })
</script>

<template>
  <section class="linha" aria-label="Linha de cozinha">
    <h3>Alturas padrão (mm)</h3>
    <div class="linha__campos">
      <CampoMedida v-for="[k, t] in ALTURAS" :key="k" :rotulo="t" :model-value="alturas[k]" :minimo="0" @update:model-value="alturas[k] = $event" @passo="(d, p) => (alturas[k] = Math.max(0, alturas[k] + d * p))" />
    </div>
    <h3>Módulos, da esquerda para a direita</h3>
    <div class="linha__mods">
      <button v-for="(m, i) in linha.mods" :key="i" type="button" class="linha__mod" :aria-pressed="sel === i" @click="sel = i">{{ NOMES_MODULOS[m.tipo] }} · {{ mm(m.L) }}</button>
    </div>
    <p class="linha__info" :class="{ 'linha__info--passou': sobra < 0 }">Parede de {{ mm(store.ambiente.L) }} mm: usados {{ mm(usada) }} mm, {{ sobra >= 0 ? `sobram ${mm(sobra)}` : `passou ${mm(-sobra)}` }} mm</p>
    <div class="linha__add">
      <button v-for="(t, k) in NOMES_MODULOS" :key="k" type="button" class="linha__mod" @click="adicionar(k)">+ {{ t }}</button>
    </div>
    <template v-if="mod">
      <h3>{{ NOMES_MODULOS[mod.tipo] }}</h3>
      <CampoMedida rotulo="Largura" :model-value="mod.L" :minimo="100" @update:model-value="mod.L = $event" @passo="(d, p) => (mod.L = Math.max(100, mod.L + d * p))" />
      <OpcoesBotoes v-if="['portas', 'pia'].includes(mod.tipo)" rotulo="Portas" :opcoes="[[1, '1 porta'], [2, '2 portas']]" :model-value="mod.n" @update:model-value="mod.n = $event" />
      <OpcoesBotoes v-if="mod.tipo === 'gav'" rotulo="Gavetas" :opcoes="[[2, '2'], [3, '3'], [4, '4']]" :model-value="mod.G" @update:model-value="mod.G = $event" />
      <OpcoesBotoes v-if="!['torre', 'livre'].includes(mod.tipo)" rotulo="Aéreo" :opcoes="[[true, 'Com aéreo em cima'], [false, 'Sem aéreo']]" :model-value="!!mod.aereo" @update:model-value="mod.aereo = $event" />
      <div v-if="mod.tipo === 'torre'" class="linha__andares">
        <div v-for="(a, j) in mod.andares" :key="j" class="linha__andar">
          <select :value="a.t" :aria-label="`Andar ${j + 1}`" @change="a.t = $event.target.value">
            <option v-for="(t, k) in NOMES_ANDARES" :key="k" :value="k">{{ t }}</option>
          </select>
          <CampoMedida v-if="j < mod.andares.length - 1" rotulo="Altura" :model-value="a.A" :minimo="150" @update:model-value="a.A = $event" @passo="(d, p) => (a.A = Math.max(150, a.A + d * p))" />
          <span v-else class="linha__info">vai até o topo</span>
        </div>
        <BotaoMontador @click="mod.andares.splice(-1, 0, { t: 'nicho', A: 400 })">+ Andar</BotaoMontador>
      </div>
      <div class="linha__acoes">
        <BotaoMontador title="Para a esquerda" @click="mover(-1)">←</BotaoMontador>
        <BotaoMontador title="Para a direita" @click="mover(1)">→</BotaoMontador>
        <BotaoMontador perigo @click="remover">Tirar</BotaoMontador>
      </div>
    </template>
    <h3>Acabamento único</h3>
    <OpcoesBotoes rotulo="Base" :opcoes="[['pes', 'Pés palito'], ['rodape', 'Rodapé']]" :model-value="linha.acab.base" @update:model-value="linha.acab.base = $event" />
    <OpcoesBotoes rotulo="Textura" :opcoes="[['cinza-fosco', 'Cinza fosco'], ['branco-tx', 'Branco'], ['grafite', 'Grafite'], ['freijo', 'Freijó'], ['carvalho-natural', 'Carvalho']]" :model-value="linha.acab.tex" @update:model-value="linha.acab.tex = $event" />
    <OpcoesBotoes rotulo="Puxador" :opcoes="[['cava-reta', 'Cava'], ['alca-160', 'Alça 160'], ['perfil-al', 'Perfil'], ['toque', 'Toque']]" :model-value="linha.acab.pux" @update:model-value="linha.acab.pux = $event" />
    <OpcoesBotoes rotulo="Tampo de pedra" :opcoes="[['sao-gabriel', 'Preto São Gabriel'], ['branco-dallas', 'Branco Dallas'], ['carrara', 'Carrara'], ['quartzo', 'Quartzo']]" :model-value="linha.acab.pedra" @update:model-value="linha.acab.pedra = $event" />
    <OpcoesBotoes rotulo="Nichos" :opcoes="[[true, 'Pretos por dentro'], [false, 'Iguais ao móvel']]" :model-value="linha.acab.nichoPreto" @update:model-value="linha.acab.nichoPreto = $event" />
    <BotaoMontador primario :disabled="!linha.mods.length" @click="montar">Montar a cozinha</BotaoMontador>
    <p class="linha__info">Os balcões lado a lado ganham tampo de pedra contínuo, com a cuba no balcão da pia. Fogão e geladeira entram com o aparelho centralizado no vão; o aéreo em cima deles é baixo (400 mm) e o do fogão leva coifa.</p>
  </section>
</template>

<style scoped>
.linha {
  display: grid;
  gap: 6px;
}
.linha h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
  margin: 6px 0 0;
}
.linha__campos,
.linha__andares {
  display: grid;
  gap: 6px;
}
.linha__mods,
.linha__add,
.linha__acoes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.linha__mod {
  font: inherit;
  font-size: 12px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 4px 8px;
  cursor: pointer;
  transition: border-color var(--tempo) ease, background-color var(--tempo) ease, transform var(--tempo) ease;
}
.linha__mod:hover {
  border-color: var(--montador-destaque);
  transform: translateY(-1px);
}
.linha__mod:active {
  transform: scale(0.97);
}
.linha__mod[aria-pressed='true'] {
  border-color: var(--montador-destaque);
  background: var(--montador-selecao);
}
.linha__andar {
  display: grid;
  gap: 4px;
  padding: 6px;
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
}
.linha__andar select {
  font: inherit;
  font-size: 12px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
}
.linha__info {
  font-size: 11px;
  color: var(--texto-suave);
  margin: 0;
}
.linha__info--passou {
  color: var(--montador-erro);
}
@media (prefers-reduced-motion: reduce) {
  .linha__mod {
    transition: none;
  }
}
</style>
