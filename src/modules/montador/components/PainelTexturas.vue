<script setup>
// Lateral direita (presa na borda, como a lateral de uma issue do GitHub): seleção e resumo das texturas.
// A escolha das texturas abre o modal "Texturas do móvel" (protótipo aprovado pelo Pedro em 17/12); a barra só resume.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { emLinha, materialDaPeca, TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import { FAIXAS_APARELHOS, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { partesDaSelecao, texturaPadrao } from '../nucleo/texturasDoMovel.js'
import CampoMedida from './CampoMedida.vue'
import BotaoBicama from './BotaoBicama.vue'
import BotaoMontador from './BotaoMontador.vue'
import JanelaTexturasMovel from './JanelaTexturasMovel.vue'

const store = useProjetoStore()
const aberto = ref(true)
const janela = ref(false)

/** Texturas usadas nas peças selecionadas que levam textura (ferragens e itens da casa não contam). */
const usadas = computed(() => {
  const conta = new Map()
  const els = new Map(store.projeto.elementos.map((el) => [el.id, el]))
  for (const p of store.pecas) {
    const material = store.selecao.includes(p.el) && materialDaPeca(p, els.get(p.el))
    if (!material) continue
    const tex = p.tex || texturaPadrao(material)
    conta.set(tex, (conta.get(tex) || 0) + 1)
  }
  return conta
})
/** Textura comum às peças selecionadas (null quando estão misturadas). */
const atual = computed(() => (usadas.value.size === 1 ? [...usadas.value.keys()][0] : null))
const textura = (id) => emLinha(TEXTURAS_PADRAO).find((t) => t.id === id) || TEXTURAS_PADRAO.find((t) => t.id === id)
/** Partes da seleção (portas, caixa, interno, metalon...), para o resumo. */
const partes = computed(() => {
  void store.catalogo
  return partesDaSelecao(store.pecas.filter((p) => store.selecao.includes(p.el)), store.selecionados)
})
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

/** Abre o modal das texturas (botão, tecla C ou menu do botão direito). */
function abrirJanela() {
  if (!partes.value.length || store.bloqueado()) return
  aberto.value = true
  janela.value = true
}
watch(() => store.pedidoContraste, (n) => n && abrirJanela())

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
      <BotaoBicama />
      <p v-if="usadas.size" class="tex__atual">
        <template v-if="atual">
          <span class="tex__amostra" :style="{ '--base': textura(atual)?.base, '--veio': textura(atual)?.veio || textura(atual)?.base }" />
          <span>Textura: <b>{{ textura(atual)?.nome || 'Cinza padrão' }}</b></span>
        </template>
        <span v-else>Texturas misturadas: <b>{{ usadas.size }}</b></span>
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
    <section v-else class="tex__secao tex__resumo-partes">
      <button type="button" class="tex__linha" @click="abrirJanela">
        <span class="tex__amostras" aria-hidden="true">
          <span v-for="t in [...new Set(partes.map((pt) => pt.tex))].slice(0, 5)" :key="t" class="tex__amostra" :style="{ '--base': textura(t)?.base, '--veio': textura(t)?.veio || textura(t)?.base }" />
        </span>
        <span class="tex__linha-tx"><b>Texturas</b><small>{{ partes.map((pt) => pt.nome).join(', ') }}</small></span>
        <span class="tex__linha-conta">{{ partes.length }} {{ partes.length === 1 ? 'parte' : 'partes' }}</span>
        <svg class="tex__seta" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
      </button>
      <BotaoMontador primario class="tex__editar" title="Abre o modal com a prévia do móvel (tecla C)" @click="abrirJanela">Editar texturas do móvel</BotaoMontador>
      <p class="m-nota">Cada parte leva a textura do seu material: chapa de MDF ou pintura do metalon. O material entra no preço.</p>
    </section>
    <JanelaTexturasMovel v-if="janela" @fechar="janela = false" />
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
.tex__item-casa,
.tex__resumo-partes {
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
.tex__amostra {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: repeating-linear-gradient(170deg, var(--base) 0 5px, var(--veio) 5px 7px);
  box-shadow: inset 0 0 0 1px var(--montador-contorno-amostra);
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
.tex__linha {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--linha);
  border-radius: var(--raio-cartao);
  background: var(--cartao);
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.tex__linha:hover {
  border-color: var(--destaque);
  background: var(--montador-hover);
}
.tex__linha:focus-visible {
  outline: none;
  box-shadow: var(--anel-foco);
}
.tex__amostras {
  display: flex;
}
.tex__amostras .tex__amostra + .tex__amostra {
  margin-left: -5px;
}
.tex__linha-tx {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tex__linha-tx small {
  font-size: 12px;
  color: var(--texto-suave);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tex__linha-conta {
  margin-left: auto;
  font-size: 12px;
  color: var(--texto-suave);
  white-space: nowrap;
}
.tex__seta {
  width: 16px;
  height: 16px;
  flex: none;
  color: var(--texto-suave);
}
.tex__editar {
  align-self: flex-start;
}
@media (prefers-reduced-motion: reduce) {
  .tex__linha {
    transition: none;
  }
}
</style>
