<script setup>
// Modal "Texturas do móvel" (protótipo navegável aprovado pelo Pedro em 17/12): prévia do móvel ao lado e as
// partes por tipo (portas, gavetas, caixa, tampo, interno, rodapé, metalon), cada uma só com as texturas do seu
// material. Clicar numa textura muda só a prévia; o móvel muda no Aplicar (um só Desfazer).
import { computed, ref } from 'vue'
import { useProjetoStore, nomeElemento } from '../stores/projeto.js'
import { TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import { mudancasDoRascunho, partesDaSelecao, texturasDaParte } from '../nucleo/texturasDoMovel.js'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import BotaoMontador from './BotaoMontador.vue'
import PreviaTexturasMovel from './PreviaTexturasMovel.vue'

const emit = defineEmits(['fechar'])
const store = useProjetoStore()

const pecasSel = store.pecas.filter((p) => store.selecao.includes(p.el))
const partes = partesDaSelecao(pecasSel, store.selecionados)
const parteDe = new Map(partes.flatMap((pt) => pt.pecas.map((p) => [`${p.el}/${p.id}`, pt.id])))
const pecasDaPrevia = pecasSel.map((p) => ({ ...p, parte: parteDe.get(`${p.el}/${p.id}`) || '' }))
const rascunho = ref(Object.fromEntries(partes.map((pt) => [pt.id, pt.tex])))
const aberta = ref(partes[0]?.id || '')
const passando = ref('')
const filtro = ref('todas')
const busca = ref('')
const vista = ref('3d')

const primeiro = store.selecionados[0]
const rot = ((primeiro?.rot || 0) * Math.PI) / 180
const frente = [Math.sin(rot), 0, Math.cos(rot)]
const nome = store.selecionados.length === 1 ? nomeElemento(store.projeto, primeiro) : `${store.selecionados.length} elementos`

const textura = (id) => TEXTURAS_PADRAO.find((t) => t.id === id)
const temMetalon = partes.some((pt) => pt.material === 'metalon')
const FILTROS = [['todas', 'Todas as partes'], ['chapa', 'Chapa MDF'], ...(temMetalon ? [['metalon', 'Metalon']] : [])]
const visiveis = computed(() => partes.filter((pt) => filtro.value === 'todas' || pt.material === filtro.value))
const cores = computed(() => Object.fromEntries(partes.map((pt) => [pt.id, textura(rascunho.value[pt.id])?.base])))
const foco = computed(() => passando.value || aberta.value)
const mudancas = computed(() => mudancasDoRascunho(partes, rascunho.value))
const partesMudadas = computed(() => partes.filter((pt) => rascunho.value[pt.id] !== pt.tex).length)

/** Texturas da parte aberta que batem com a busca, agrupadas. */
function grupos(pt) {
  const termo = busca.value.trim().toLowerCase()
  const lista = texturasDaParte(pt).filter((t) => !termo || `${t.nome} ${t.grupo}`.toLowerCase().includes(termo))
  return [...new Set(lista.map((t) => t.grupo))].map((g) => ({ nome: g, itens: lista.filter((t) => t.grupo === g) }))
}

/** Abre ou fecha a parte na lista. */
function alternar(id) {
  aberta.value = aberta.value === id ? '' : id
  busca.value = ''
}
/** Clique na prévia: abre a parte da peça e rola a lista até ela. */
function escolherNaPrevia(id) {
  aberta.value = id
  busca.value = ''
  if (filtro.value !== 'todas' && partes.find((pt) => pt.id === id)?.material !== filtro.value) filtro.value = 'todas'
  requestAnimationFrame(() => document.querySelector(`[data-parte="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
}
/** Troca o filtro; a parte aberta fecha se sair da lista. */
function filtrar(f) {
  filtro.value = f
  if (aberta.value && f !== 'todas' && partes.find((pt) => pt.id === aberta.value)?.material !== f) aberta.value = ''
}
/** Usa a textura da parte em todas as partes de chapa. */
function usarEmTodas(tex) {
  for (const pt of partes) if (pt.material === 'chapa') rascunho.value[pt.id] = tex
}
/** Aplica o rascunho no móvel e fecha. */
function aplicar() {
  store.aplicarTexturasDasPartes(mudancas.value)
  emit('fechar')
}
</script>

<template>
  <JanelaModal :titulo="`Texturas do móvel · ${nome}`" tela @fechar="emit('fechar')">
    <div class="tm montador">
      <div class="tm__previa">
        <div class="seg tm__vista" role="group" aria-label="Vista da prévia">
          <button type="button" :aria-pressed="vista === '3d'" @click="vista = '3d'">3D</button>
          <button type="button" :aria-pressed="vista === 'frente'" @click="vista = 'frente'">Frente</button>
        </div>
        <span class="m-nota tm__dica">Clique numa parte do móvel para abrir a textura dela. Arraste para girar.</span>
        <PreviaTexturasMovel :pecas="pecasDaPrevia" :cores="cores" :foco="foco" :vista="vista" :frente="frente" @escolher="escolherNaPrevia" @passar="passando = $event" />
        <p v-if="foco" class="m-nota tm__foco">{{ partes.find((pt) => pt.id === foco)?.nome }} em destaque; o resto do móvel fica apagado.</p>
      </div>
      <div class="tm__lista">
        <div class="tm__chips" role="group" aria-label="Filtrar partes">
          <button v-for="[id, rotulo] in FILTROS" :key="id" type="button" class="tm__chip" :aria-pressed="filtro === id" @click="filtrar(id)">{{ rotulo }}</button>
        </div>
        <p v-if="!partes.length" class="m-nota">Nada na seleção leva textura de chapa ou pintura do metalon.</p>
        <section v-for="pt in visiveis" :key="pt.id" class="tm__parte" :class="{ 'tm__parte--aberta': aberta === pt.id, 'tm__parte--foco': passando === pt.id && aberta !== pt.id }" :data-parte="pt.id" @mouseenter="passando = pt.id" @mouseleave="passando = ''">
          <button type="button" class="tm__cab" :aria-expanded="aberta === pt.id" @click="alternar(pt.id)">
            <span class="tm__amostra tm__amostra--grande" :style="{ '--base': textura(rascunho[pt.id])?.base, '--veio': textura(rascunho[pt.id])?.veio || textura(rascunho[pt.id])?.base }" />
            <span class="tm__textos">
              <b>{{ pt.nome }}</b>
              <small>{{ pt.dica }} · {{ pt.pecas.length }} {{ pt.pecas.length === 1 ? 'peça' : 'peças' }} · {{ textura(rascunho[pt.id])?.nome }}<span v-if="rascunho[pt.id] !== pt.tex" class="tm__mudou"> · mudou</span></small>
            </span>
            <span class="tm__tag">{{ pt.material === 'metalon' ? 'Metalon' : 'Chapa MDF' }}</span>
            <svg class="tm__seta" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
          </button>
          <div v-if="aberta === pt.id" class="tm__corpo">
            <input v-if="pt.material === 'chapa'" v-model="busca" class="m-entrada" type="search" placeholder="Buscar textura de chapa" aria-label="Buscar textura de chapa" />
            <template v-for="g in grupos(pt)" :key="g.nome">
              <h3 class="m-menu__titulo">{{ g.nome }}</h3>
              <div class="tm__grade" role="radiogroup" :aria-label="`${pt.nome}: ${g.nome}`">
                <button v-for="t in g.itens" :key="t.id" type="button" role="radio" class="tm__tx" :aria-checked="rascunho[pt.id] === t.id" @click="rascunho[pt.id] = t.id">
                  <span class="tm__amostra" :style="{ '--base': t.base, '--veio': t.veio || t.base }" />
                  <span>{{ t.nome }}</span>
                </button>
              </div>
            </template>
            <p v-if="!grupos(pt).length" class="m-nota">Nenhuma textura com esse nome.</p>
            <button v-if="pt.material === 'chapa' && partes.filter((o) => o.material === 'chapa').length > 1" type="button" class="tm__todas" @click="usarEmTodas(rascunho[pt.id])">Usar {{ textura(rascunho[pt.id])?.nome }} em todas as partes de chapa</button>
            <p v-if="pt.material === 'metalon'" class="m-nota">No metalon só entra a pintura do metalon. As texturas de chapa não aparecem aqui.</p>
          </div>
        </section>
      </div>
    </div>
    <template #rodape>
      <p class="m-nota tm__rodape">{{ partesMudadas ? `${partesMudadas} ${partesMudadas === 1 ? 'parte mudou' : 'partes mudaram'} na prévia. O móvel só muda ao Aplicar; Ctrl+Z desfaz.` : 'Clicar numa textura só muda a prévia ao lado. O móvel muda ao Aplicar; Ctrl+Z desfaz.' }}</p>
      <BotaoMontador secundario @click="emit('fechar')">Cancelar</BotaoMontador>
      <BotaoMontador primario :disabled="!partesMudadas" @click="aplicar">Aplicar</BotaoMontador>
    </template>
  </JanelaModal>
</template>

<style scoped>
.tm {
  display: flex;
  height: min(620px, calc(100vh - 220px));
  margin: 0 -24px;
  border-top: 1px solid var(--linha);
}
.tm__previa {
  position: relative;
  flex: 1;
  min-width: 0;
  background: var(--montador-sutil);
  border-right: 1px solid var(--linha);
}
.tm__vista {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 1;
}
.tm__dica {
  position: absolute;
  top: 16px;
  right: 14px;
  z-index: 1;
  pointer-events: none;
}
.tm__foco {
  position: absolute;
  bottom: 12px;
  left: 0;
  right: 0;
  text-align: center;
  pointer-events: none;
}
.tm__lista {
  width: 460px;
  flex: none;
  padding: 14px 18px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tm__chips {
  display: flex;
  gap: 6px;
}
.tm__chip {
  font: inherit;
  font-size: 12px;
  border: 1px solid var(--linha);
  border-radius: 999px;
  padding: 3px 10px;
  background: var(--cartao);
  color: var(--texto);
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.tm__chip:hover {
  border-color: var(--destaque);
}
.tm__chip[aria-pressed='true'] {
  border-color: var(--destaque);
  color: var(--destaque);
  background: var(--destaque-suave);
  font-weight: 600;
}
.tm__parte {
  border: 1px solid var(--linha);
  border-radius: var(--raio-cartao, 8px);
  transition: border-color 0.15s, box-shadow 0.15s;
}
.tm__parte--foco {
  border-color: var(--destaque);
}
.tm__parte--aberta {
  border-color: var(--destaque);
  box-shadow: var(--anel-foco);
}
.tm__cab {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  border-radius: var(--raio-cartao, 8px);
  transition: background 0.15s;
}
.tm__cab:hover {
  background: var(--montador-hover);
}
.tm__textos {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tm__textos small {
  color: var(--texto-suave);
  font-size: 12px;
}
.tm__mudou {
  color: var(--destaque);
  font-weight: 600;
}
.tm__tag {
  margin-left: auto;
  font-size: 12px;
  color: var(--texto-suave);
  border: 1px solid var(--linha);
  border-radius: 999px;
  padding: 2px 8px;
  white-space: nowrap;
}
.tm__seta {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--texto-suave);
  transition: transform 0.15s;
}
.tm__parte--aberta .tm__seta {
  transform: rotate(90deg);
}
.tm__corpo {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid var(--linha);
}
.tm__grade {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}
.tm__tx {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-size: 12px;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.tm__tx .tm__amostra {
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  border-radius: 6px;
  transition: transform 0.15s, box-shadow 0.15s;
}
.tm__tx:hover .tm__amostra {
  transform: translateY(-1px);
  box-shadow: var(--sombra-botao);
}
.tm__tx[aria-checked='true'] {
  font-weight: 600;
}
.tm__tx[aria-checked='true'] .tm__amostra {
  outline: 3px solid var(--destaque);
  outline-offset: -1px;
}
.tm__amostra {
  display: block;
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 4px;
  border: 1px solid var(--linha);
  background: repeating-linear-gradient(100deg, var(--base) 0 6px, var(--veio) 6px 8px);
}
.tm__amostra--grande {
  width: 28px;
  height: 28px;
  border-radius: 6px;
}
.tm__todas {
  align-self: flex-start;
  border: 0;
  background: none;
  padding: 0;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  color: var(--destaque);
  cursor: pointer;
}
.tm__todas:hover {
  text-decoration: underline;
}
.tm__rodape {
  flex: 1;
  margin: 0;
}
@media (prefers-reduced-motion: reduce) {
  .tm__chip,
  .tm__parte,
  .tm__cab,
  .tm__seta,
  .tm__tx .tm__amostra {
    transition: none;
  }
}
</style>
