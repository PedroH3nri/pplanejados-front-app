<script setup>
// Lateral direita (presa na borda, como a lateral de uma issue do GitHub): seleção e textura das peças.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { emLinha, materialDaPeca, materialDaTextura, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import { FAIXAS_APARELHOS, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import CampoMedida from './CampoMedida.vue'
import { distribuir, PONTOS_CONTRASTE, proporcao } from '../nucleo/contraste.js'
import BotaoMontador from './BotaoMontador.vue'

const store = useProjetoStore()
const busca = ref('')
const aberto = ref(true)

/** Texturas que batem com a busca, agrupadas. */
const grupos = computed(() => {
  void store.catalogo
  const termo = busca.value.trim().toLowerCase()
  const lista = emLinha(TEXTURAS_PADRAO).filter((t) => store.materiaisDaSelecao.has(materialDaTextura(t)) && (!termo || `${t.nome} ${t.grupo}`.toLowerCase().includes(termo)))
  return [...new Set(lista.map((t) => t.grupo))].map((g) => ({ nome: g, itens: lista.filter((t) => t.grupo === g) }))
})

/** Texturas usadas nas peças selecionadas que levam textura (ferragens e itens da casa não contam). */
const usadas = computed(() => {
  const conta = new Map()
  const els = new Map(store.projeto.elementos.map((el) => [el.id, el]))
  for (const p of store.pecas) if (store.selecao.includes(p.el) && materialDaPeca(p, els.get(p.el))) conta.set(p.tex || 'padrao', (conta.get(p.tex || 'padrao') || 0) + 1)
  return conta
})
/** A seleção tem chapa (MDF)? Só ela leva a textura com contraste. */
const temChapa = computed(() => store.materiaisDaSelecao.has('chapa'))
/** Só itens da casa (cortina, eletrodomésticos): não levam textura, então a lateral mostra as medidas do item. */
const soItens = computed(() => store.materiaisDaSelecao.size === 0)
const item = computed(() => (soItens.value && store.ativo?.tipo === 'aparelho' ? store.ativo : null))
/** Campos de medida do item: a cortina mede largura, altura e altura do chão; os outros, largura, altura e profundidade. */
const camposDoItem = computed(() => (item.value?.ap === 'cortina' ? [['L', 'Largura'], ['A', 'Altura'], ['y', 'Altura do chão']] : [['L', 'Largura'], ['A', 'Altura'], ['P', 'Profundidade']]))
const nomeDoItem = computed(() => NOMES_APARELHOS[item.value?.ap] || 'Item')
/** Muda uma medida do item, recusando o que sai do tamanho que o item aceita. */
function medirItem(k, v) {
  const faixa = FAIXAS_APARELHOS[item.value.ap]?.[k]
  const [min, max] = faixa || (k === 'y' ? [0, 50000] : [1, 50000])
  if (!(v >= min && v <= max)) return store.avisar(`${camposDoItem.value.find(([c]) => c === k)[1]} da ${nomeDoItem.value.toLowerCase()}: de ${min} a ${max} mm.`)
  store.atualizar(item.value.id, { [k]: Math.round(v) })
}
/** Textura comum às peças selecionadas (null quando estão misturadas). */
const atual = computed(() => (usadas.value.size === 1 ? [...usadas.value.keys()][0] : null))
const textura = (id) => emLinha(TEXTURAS_PADRAO).find((t) => t.id === id) || TEXTURAS_PADRAO.find((t) => t.id === id)
const lista = ref(null)

/** Ao trocar a seleção ou a textura, rola a lista até a textura marcada. */
watch(() => [store.selecao.join(','), atual.value], () => nextTick(() => lista.value?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })))

/** Texturas de chapa que servem para principal e contraste (sem pintura do metalon nem miolo da moldura). */
const deChapa = computed(() => {
  void store.catalogo
  return emLinha(TEXTURAS_PADRAO).filter((t) => materialDaTextura(t) === 'chapa' && t.grupo !== 'Miolo da moldura')
})
const modo = ref('uma')
const sessao = ref(0)
const aplicado = ref(false)
const combo = computed(() => store.contraste)

/** Aplica a combinação atual nas peças selecionadas (ajustes seguidos viram um só Desfazer). */
function aplicarCombo(mudanca = {}) {
  store.aplicarContraste({ ...combo.value, ...mudanca }, sessao.value)
  aplicado.value = true
}
/** Liga ou desliga um ponto de contraste. */
function alternarPonto(id) {
  const pontos = combo.value.pontos.includes(id) ? combo.value.pontos.filter((p) => p !== id) : [...combo.value.pontos, id]
  aplicarCombo({ pontos })
}
/** Troca principal e contraste de lugar. */
const inverter = () => aplicarCombo({ principal: combo.value.contraste, contraste: combo.value.principal })

/** Quanto do móvel fica em cada textura com a combinação atual. */
const parte = computed(() => proporcao(distribuir(store.pecas.filter((p) => store.selecao.includes(p.el)), store.selecionados, combo.value.pontos)))

/** Mostra as opções de contraste sem mexer no móvel (a aba só abre; aplicar é escolha do usuário). */
function verContraste() {
  modo.value = 'contraste'
  aberto.value = true
  sessao.value = Date.now()
  aplicado.value = false
}
/** Tecla C ou menu do botão direito: o pedido é explícito, então já aplica a última combinação. */
function entrarContraste() {
  verContraste()
  aplicarCombo()
}
watch(() => store.pedidoContraste, (n) => n && entrarContraste())
// No modo contraste o 3D mostra as texturas sem a cor de seleção por cima.
watch(() => modo.value === 'contraste' && store.selecao.length > 0, (sim) => (store.previaTextura = sim), { immediate: true })
onBeforeUnmount(() => (store.previaTextura = false))
watch(() => store.selecao.join(','), () => {
  if (!temChapa.value) modo.value = 'uma'
  sessao.value = Date.now()
  aplicado.value = false
})

/** Quantas peças estão nos elementos selecionados. */
const nPecas = computed(() => store.pecas.filter((p) => store.selecao.includes(p.el)).length)

</script>

<template>
  <aside v-if="store.selecao.length && !aberto" class="m-lateral tex tex--fechado" aria-label="Texturas">
    <BotaoMontador icone invisivel aria-label="Abrir texturas" title="Abrir texturas" @click="aberto = true">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.06 1.06L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg>
    </BotaoMontador>
  </aside>
  <aside v-else-if="store.selecao.length" class="m-lateral tex" aria-label="Texturas">
    <section class="tex__secao">
      <div class="tex__cab">
        <h2>Seleção</h2>
        <BotaoMontador icone invisivel pequeno aria-label="Recolher texturas" title="Recolher" @click="aberto = false">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </div>
      <p class="tex__resumo">{{ store.selecao.length }} {{ store.selecao.length > 1 ? 'elementos' : 'elemento' }} · {{ nPecas }} {{ nPecas === 1 ? 'peça' : 'peças' }}</p>
      <p v-if="usadas.size" class="tex__atual">
        <template v-if="atual">
          <span class="tex__amostra" :style="{ '--base': textura(atual)?.base, '--veio': textura(atual)?.veio || textura(atual)?.base }" />
          <span>Textura: <b>{{ textura(atual)?.nome || 'Cinza padrão' }}</b></span>
        </template>
        <span v-else>Texturas misturadas: <b>{{ usadas.size }}</b> (marcadas na lista)</span>
      </p>
    </section>
    <section v-if="soItens" class="tex__secao tex__item-casa">
      <template v-if="item">
        <h3 class="m-menu__titulo">Medidas {{ item.ap === 'cortina' ? 'da cortina' : 'do item' }}</h3>
        <div class="tex__campos">
          <CampoMedida v-for="[k, t] in camposDoItem" :key="k" :rotulo="t" :model-value="item[k]" :minimo="k === 'y' ? 0 : 1" @update:model-value="medirItem(k, $event)" @passo="(d, p) => medirItem(k, item[k] + d * p)" />
        </div>
        <p v-if="item.ap === 'cortina'" class="m-nota">A altura vai do trilho até a barra. Altura do chão é onde a barra termina.</p>
      </template>
      <p class="m-nota">{{ item ? `${nomeDoItem}: não leva` : 'Itens da casa não levam' }} textura de chapa nem pintura do metalon.</p>
    </section>
    <section v-else class="tex__secao tex__secao--lista">
      <div v-if="temChapa" class="seg tex__modo" role="group" aria-label="Como aplicar a textura">
        <button type="button" :aria-pressed="modo === 'uma'" @click="modo = 'uma'">Uma textura</button>
        <button type="button" :aria-pressed="modo === 'contraste'" title="Com contraste (tecla C aplica direto)" @click="verContraste">Com contraste</button>
      </div>
      <div v-if="modo === 'contraste'" class="tex__lista ct">
        <div v-if="!aplicado" class="ct__aplicar">
          <p class="m-nota">Nada mudou no móvel ainda. Escolha as texturas e os pontos abaixo, ou aplique a última combinação.</p>
          <BotaoMontador @click="aplicarCombo()">Aplicar esta combinação</BotaoMontador>
        </div>
        <div v-for="lado in ['principal', 'contraste']" :key="lado" class="ct__lado">
          <h3 class="m-menu__titulo">{{ lado === 'principal' ? 'Principal' : 'Contraste' }}: <b>{{ textura(combo[lado])?.nome }}</b></h3>
          <div class="ct__grade" role="radiogroup" :aria-label="lado === 'principal' ? 'Textura principal' : 'Textura de contraste'">
            <button v-for="t in deChapa" :key="t.id" type="button" role="radio" class="ct__cor" :aria-checked="combo[lado] === t.id" :title="t.nome" :aria-label="t.nome" @click="aplicarCombo({ [lado]: t.id })">
              <span class="tex__amostra" :style="{ '--base': t.base, '--veio': t.veio || t.base }" />
            </button>
          </div>
        </div>
        <button type="button" class="m-acao ct__inverter" @click="inverter">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5.22 14.78a.75.75 0 0 0 1.06-1.06L4.56 12h8.69a.75.75 0 0 0 0-1.5H4.56l1.72-1.72a.75.75 0 0 0-1.06-1.06l-3 3a.75.75 0 0 0 0 1.06l3 3Zm5.56-6.5a.75.75 0 1 1-1.06-1.06l1.72-1.72H2.75a.75.75 0 0 1 0-1.5h8.69L9.72 2.28a.75.75 0 0 1 1.06-1.06l3 3a.75.75 0 0 1 0 1.06l-3 3Z" /></svg>
          <span class="m-acao__tx">Inverter principal e contraste</span>
        </button>
        <h3 class="m-menu__titulo">Onde vai o contraste</h3>
        <button v-for="p in PONTOS_CONTRASTE" :key="p.id" type="button" role="checkbox" class="m-acao ct__ponto" :aria-checked="combo.pontos.includes(p.id)" @click="alternarPonto(p.id)">
          <span class="ct__caixa" aria-hidden="true">
            <svg v-if="combo.pontos.includes(p.id)" viewBox="0 0 16 16" fill="currentColor"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" /></svg>
          </span>
          <span class="ct__tx"><span>{{ p.nome }}</span><small>{{ p.dica }}</small></span>
        </button>
        <div class="ct__barra" role="img" :aria-label="`${parte.principal}% principal, ${parte.contraste}% contraste`">
          <span :style="{ flexGrow: parte.principal, '--base': textura(combo.principal)?.base, '--veio': textura(combo.principal)?.veio || textura(combo.principal)?.base }" />
          <span :style="{ flexGrow: parte.contraste, '--base': textura(combo.contraste)?.base, '--veio': textura(combo.contraste)?.veio || textura(combo.contraste)?.base }" />
        </div>
        <p class="m-nota ct__conta">
          <b>{{ parte.principal }}%</b> {{ textura(combo.principal)?.nome }} · <b>{{ parte.contraste }}%</b> {{ textura(combo.contraste)?.nome }}
          <template v-if="!parte.pecasContraste"><br />Nenhuma peça desses pontos nos elementos selecionados.</template>
        </p>
      </div>
      <template v-else>
      <label class="tex__busca">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M10.68 11.74a6 6 0 0 1-7.922-8.982 6 6 0 0 1 8.982 7.922l3.04 3.04a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215ZM11.5 7a4.499 4.499 0 1 0-8.997 0A4.499 4.499 0 0 0 11.5 7Z" /></svg>
        <input v-model="busca" class="m-entrada" type="search" placeholder="Buscar textura" aria-label="Buscar textura" />
      </label>
      <div ref="lista" class="tex__lista">
        <section v-for="g in grupos" :key="g.nome">
          <h3 class="m-menu__titulo">{{ g.nome }}</h3>
          <button v-for="t in g.itens" :key="t.id" type="button" class="m-acao tex__item" :class="{ 'tex__item--parte': !atual && usadas.has(t.id) }" :aria-pressed="atual === t.id" @click="store.aplicarTextura(t.id)">
            <span class="tex__amostra" :style="{ '--base': t.base, '--veio': t.veio || t.base }" />
            <span class="m-acao__tx">{{ t.nome }}</span>
            <span v-if="!atual && usadas.has(t.id)" class="tex__conta">{{ usadas.get(t.id) }} {{ usadas.get(t.id) === 1 ? 'peça' : 'peças' }}</span>
            <svg v-if="atual === t.id" class="tex__marca" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z" /></svg>
          </button>
        </section>
        <p v-if="!grupos.length" class="m-nota tex__vazio">Nenhuma textura com esse nome.</p>
      </div>
      </template>
      <p class="m-nota tex__info">{{ modo === 'contraste' ? 'A seleção fica sem destaque no 3D para mostrar as texturas.' : 'A textura muda a aparência. O material entra no preço.' }}</p>
    </section>
  </aside>
</template>

<style scoped>
.tex {
  width: var(--montador-lateral-dir);
  flex: none;
  border-left: 1px solid var(--linha);
}
.tex--fechado {
  width: 48px;
  align-items: center;
  padding-top: 8px;
}
.tex__secao {
  padding: 12px 16px;
  border-bottom: 1px solid var(--linha);
}
.tex__item-casa {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tex__item-casa .m-menu__titulo {
  padding: 0;
}
.tex__campos {
  display: grid;
  gap: 8px;
}
.tex__secao--lista {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-bottom: 0;
  padding-bottom: 0;
}
.tex__cab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 28px;
}
.tex__cab h2 {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--texto-suave);
}
.tex__resumo {
  margin: 0;
  font-size: 14px;
}
.tex__busca {
  position: relative;
  display: flex;
  align-items: center;
}
.tex__busca svg {
  position: absolute;
  left: 8px;
  width: 16px;
  height: 16px;
  color: var(--texto-suave);
  pointer-events: none;
}
.tex__busca .m-entrada {
  padding-left: 30px;
}
.tex__lista {
  flex: 1;
  min-height: 0;
  margin: 0 -16px;
  overflow-y: auto;
}
.tex__lista h3 {
  padding-top: 8px;
}
.tex__amostra {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: repeating-linear-gradient(170deg, var(--base) 0 5px, var(--veio) 5px 7px);
  box-shadow: inset 0 0 0 1px var(--montador-contorno-amostra);
}
.tex__marca {
  color: var(--destaque) !important;
}
.tex__item {
  position: relative;
}
.tex__item[aria-pressed='true'],
.tex__item--parte {
  color: var(--destaque);
  background: var(--destaque-suave) !important;
  box-shadow: inset 0 0 0 1px var(--destaque-suave-forte);
}
.tex__item[aria-pressed='true']::before,
.tex__item--parte::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 6px;
  bottom: 6px;
  width: 4px;
  border-radius: var(--raio);
  background: var(--destaque);
  animation: tex-marcar var(--tempo) var(--curva) both;
}
.tex__item--parte::before {
  opacity: 0.5;
}
.tex__item[aria-pressed='true'] .tex__amostra,
.tex__item--parte .tex__amostra {
  box-shadow: 0 0 0 2px var(--cartao), 0 0 0 3px var(--destaque);
}
.tex__conta {
  font-size: 12px;
  color: var(--texto-suave);
}
.tex__atual {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--texto-suave);
}
.tex__atual b {
  color: var(--texto);
}
@keyframes tex-marcar {
  from {
    transform: scaleY(0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tex__item[aria-pressed='true']::before,
  .tex__item--parte::before {
    animation: none;
  }
}
.tex__vazio {
  padding: 8px 16px;
}
.tex__modo {
  display: flex;
}
.tex__modo button {
  flex: 1;
  white-space: nowrap;
  padding-inline: 6px;
}
.ct {
  padding: 0 16px 8px;
}
.ct .m-menu__titulo {
  padding: 8px 0 6px;
}
.ct .m-menu__titulo b {
  color: var(--texto);
  font-weight: 600;
}
.ct__grade {
  display: grid;
  grid-template-columns: repeat(auto-fill, 28px);
  gap: 4px;
}
.ct__cor {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--raio);
  background: none;
  cursor: pointer;
  transition: background-color var(--tempo) var(--curva), border-color var(--tempo) var(--curva);
}
.ct__cor .tex__amostra {
  width: 20px;
  height: 20px;
  transition: transform var(--tempo) var(--curva);
}
.ct__cor:hover {
  background: var(--montador-hover);
}
.ct__cor:hover .tex__amostra {
  transform: scale(1.1);
}
.ct__cor:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 1px;
}
.ct__cor[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.ct__inverter {
  margin: 8px -8px 0;
}
.ct__ponto {
  align-items: flex-start;
  margin: 0 -8px;
}
.ct__caixa {
  flex: none;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border: 1px solid var(--linha);
  border-radius: 4px;
  background: var(--cartao);
  transition: background-color var(--tempo) var(--curva), border-color var(--tempo) var(--curva);
}
.ct__ponto[aria-checked='true'] .ct__caixa {
  border-color: var(--destaque);
  background: var(--destaque);
  color: var(--sobre-destaque);
}
.montador .ct__caixa svg {
  width: 12px;
  height: 12px;
  color: var(--sobre-destaque);
}
.montador .ct__ponto[aria-checked='true'] {
  color: var(--texto);
  background: none;
}
.montador .ct__ponto[aria-checked='true']:hover {
  background: var(--montador-hover);
}
.ct__tx {
  display: flex;
  flex-direction: column;
  gap: 1px;
  text-align: left;
}
.ct__tx small {
  font-size: 12px;
  color: var(--texto-suave);
}
.ct__barra {
  display: flex;
  height: 10px;
  margin-top: 12px;
  overflow: hidden;
  border-radius: 999px;
  box-shadow: inset 0 0 0 1px var(--montador-contorno-amostra);
}
.ct__barra span {
  flex-basis: 0;
  background: repeating-linear-gradient(170deg, var(--base) 0 5px, var(--veio) 5px 7px);
  transition: flex-grow var(--tempo) var(--curva);
}
.ct__conta {
  margin: 6px 0 0;
}
.ct__conta b {
  color: var(--texto);
}
@media (prefers-reduced-motion: reduce) {
  .ct__cor .tex__amostra,
  .ct__barra span {
    transition: none;
  }
}
.tex__info {
  padding: 8px 0 12px;
  border-top: 1px solid var(--linha);
}
.ct__aplicar {
  display: grid;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--linha);
}
.ct__aplicar .m-nota {
  margin: 0;
}
</style>
