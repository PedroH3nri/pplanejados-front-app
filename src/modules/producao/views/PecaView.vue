<script setup>
// Tela que o QR da etiqueta abre (protótipo aprovado 21/12): a peça em destaque no móvel da ordem,
// medidas, material, fita, usinagem e com quais peças ela encaixa. Pensada para o celular na bancada.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { encaixes } from '@/modules/montador/nucleo/desenhos.js'
import { pecasNoAmbiente } from '@/modules/montador/nucleo/geometria.js'
import VistaPeca from '../components/VistaPeca.vue'
import { planoDaOrdem } from '../services/producao'

const rota = useRoute()
const router = useRouter()
const plano = ref(null)
const erro = ref('')
const explodido = ref(false)

const item = computed(() => Number(rota.params.item) || 0)
const movel = computed(() => plano.value?.moveis[item.value] ?? null)
const etiquetas = computed(() => movel.value?.etiquetas ?? [])
const indice = computed(() => etiquetas.value.findIndex((e) => e.n === Number(rota.params.peca)))
const etiqueta = computed(() => etiquetas.value[indice.value] ?? null)
// só os elementos que viram peça (sem aparelhos) e, num ambiente com vários móveis, só o móvel da peça
const elementos = computed(() => {
  const els = movel.value?.projeto.elementos ?? []
  const comPeca = new Set(etiquetas.value.map((e) => e.el))
  const dono = els.find((el) => el.id === etiqueta.value?.el)?.movel
  return els.filter((el) => comPeca.has(el.id) && (!dono || el.movel === dono))
})
const pecasGeo = computed(() => elementos.value.flatMap((el) => pecasNoAmbiente(el).map((p) => ({ ...p, el: el.id }))))
const vizinhas = computed(() => {
  if (!etiqueta.value) return []
  const perto = new Set(encaixes(pecasGeo.value, etiqueta.value.el, etiqueta.value.id).map((p) => `${p.el}/${p.id}`))
  return etiquetas.value.filter((e) => perto.has(`${e.el}/${e.id}`))
})
const dados = computed(() => {
  const e = etiqueta.value
  return e ? [['Medidas', `${e.medidas} mm`], ['Material', e.material], ['Chapa', e.chapa], ['Fita', e.fita], ['Usinagem', e.usinagem]].filter(([, v]) => v) : []
})

/** Troca para outra peça do mesmo móvel, sem empilhar no histórico. */
function irPara(n) {
  router.replace({ name: 'producao-peca', params: { ...rota.params, peca: String(n) } })
}
/** Peça anterior ou seguinte na ordem das etiquetas (dá a volta). */
function passo(d) {
  const lista = etiquetas.value
  if (lista.length) irPara(lista[(indice.value + d + lista.length) % lista.length].n)
}

async function carregar() {
  erro.value = ''
  try {
    plano.value = await planoDaOrdem(String(rota.params.ordem))
  } catch (e) {
    erro.value = e.status === 404 ? 'Ordem de produção não encontrada.' : e.message || 'Não foi possível abrir a peça.'
  }
}
onMounted(carregar)
watch(() => rota.params.ordem, (novo, velho) => { if (novo !== velho) carregar() })
</script>

<template>
  <section class="tela peca">
    <div class="peca__barra">
      <RouterLink class="peca__voltar" :to="{ name: 'producao' }">‹ Produção</RouterLink>
      <b v-if="plano">{{ plano.codigo }}<template v-if="movel"> · {{ movel.nome }}</template></b>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <p v-else-if="!plano" class="sub-linha" aria-busy="true">Abrindo a peça…</p>
    <p v-else-if="!etiqueta" class="aviso-erro" role="alert">Esta peça não está mais no plano da ordem.</p>
    <template v-else>
      <div class="peca__cab">
        <h1>{{ etiqueta.cod }}</h1>
        <span>{{ etiqueta.nome }} · {{ etiqueta.el_nome }}</span>
      </div>
      <VistaPeca :pecas="pecasGeo" :el="etiqueta.el" :id="etiqueta.id" :explodido="explodido" />
      <div class="seg peca__vista" role="group" aria-label="Vista">
        <button type="button" :aria-pressed="!explodido" @click="explodido = false">Montado</button>
        <button type="button" :aria-pressed="explodido" @click="explodido = true">Explodido</button>
      </div>
      <dl class="peca__dados">
        <template v-for="[rotulo, valor] in dados" :key="rotulo"><dt>{{ rotulo }}</dt><dd>{{ valor }}</dd></template>
      </dl>
      <div v-if="vizinhas.length" class="peca__encaixa">
        <span class="sub-linha">Encaixa com</span>
        <button v-for="e in vizinhas" :key="e.n" type="button" class="peca__chip" @click="irPara(e.n)">{{ e.cod }} {{ e.nome }}</button>
      </div>
      <div class="peca__acoes">
        <button type="button" class="btn bg" @click="passo(-1)">‹ Peça anterior</button>
        <button type="button" class="btn bg" @click="passo(1)">Próxima peça ›</button>
        <RouterLink class="btn bp peca__projeto" :to="{ name: 'montador', query: { ordem: rota.params.ordem, item: item } }">Abrir o projeto completo</RouterLink>
      </div>
    </template>
  </section>
</template>

<style scoped>
.peca {
  max-width: 560px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.peca__barra {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 14px;
}
.peca__voltar {
  color: var(--destaque);
  text-decoration: none;
  padding: 6px 2px;
  border-radius: var(--raio-pequeno);
}
.peca__voltar:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.peca__cab h1 {
  margin: 0;
  font-size: 32px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.peca__cab span {
  display: block;
  margin-top: 4px;
  color: var(--texto-suave);
}
.peca__vista {
  align-self: stretch;
}
.peca__vista button {
  flex: 1;
}
.peca__dados {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 14px;
  margin: 0;
}
.peca__dados dt {
  color: var(--texto-suave);
}
.peca__dados dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.peca__encaixa {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.peca__encaixa .sub-linha {
  flex-basis: 100%;
}
.peca__chip {
  min-height: 36px;
  padding: 4px 12px;
  border: 1px solid var(--linha);
  border-radius: 99px;
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: border-color 0.18s var(--curva), background-color 0.18s var(--curva);
}
.peca__chip:hover {
  border-color: var(--botao);
  background: var(--destaque-suave);
}
.peca__chip:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.peca__acoes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.peca__acoes .btn {
  min-height: 44px;
  justify-content: center;
}
.peca__projeto {
  grid-column: 1 / -1;
  text-decoration: none;
}
@media (prefers-reduced-motion: reduce) {
  .peca__chip {
    transition: none;
  }
}
</style>
