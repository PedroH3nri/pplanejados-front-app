<script setup>
// Proposta para o cliente em A4, impressa ou salva em PDF pelo navegador (sem biblioteca nova).
// Só preço, desconto e pagamento: custo, margem e indicação nunca entram. Imprime no tema claro.
import { computed, nextTick, onBeforeUnmount, onMounted } from 'vue'
import { diaMes, hojeIso } from '@/services/formatos'
import { unidade } from '@/services/medidas'
import { condicao, reais } from '../services/proposta'
import FolhaPlanta from '@/components/global/planta/FolhaPlanta.vue'
import VistaCotada from '@/modules/montador/components/VistaCotada.vue'

const props = defineProps({
  orcamento: { type: Object, required: true },
  proposta: { type: Object, required: true },
  comodos: { type: Array, required: true },
  moveis: { type: Array, required: true },
  formas: { type: Array, required: true },
  renders: { type: Array, default: () => [] },
  vistas: { type: Array, default: () => [] },
})
const emit = defineEmits(['fim'])

const grupos = computed(() =>
  props.comodos
    .map((c) => ({ nome: c.nome, itens: props.moveis.filter((m) => m.comodo_id === c.id) }))
    .filter((g) => g.itens.length),
)
const rendersDo = (item) => props.renders.filter((r) => r.item === item)
const plantas = computed(() => props.comodos.filter((c) => c.planta))
const linhas = computed(() => props.proposta.pagamentos.map((p) => ({ forma_id: p.forma_id, valor: p.valor, parcelas: p.parcelas })))
const formasDaProposta = computed(() => [
  ...props.formas,
  ...props.proposta.pagamentos.map((p) => ({ id: p.forma_id, frase: p.frase })),
])
const condicaoTexto = computed(() => condicao(linhas.value, formasDaProposta.value))

const html = document.documentElement
const temaAntes = html.dataset.theme
function terminar() {
  if (temaAntes) html.dataset.theme = temaAntes
  emit('fim')
}
/** Espera as imagens do render carregarem, para não imprimir a folha com o espaço em branco. */
function imagensCarregadas() {
  const imgs = [...document.querySelectorAll('.impressao-proposta img')].filter((i) => !i.complete)
  return Promise.all(imgs.map((i) => new Promise((ok) => { i.onload = i.onerror = ok })))
}
onMounted(async () => {
  html.dataset.theme = 'light'
  window.addEventListener('afterprint', terminar, { once: true })
  await nextTick()
  await imagensCarregadas()
  window.print()
})
onBeforeUnmount(() => {
  window.removeEventListener('afterprint', terminar)
  if (temaAntes) html.dataset.theme = temaAntes
})
</script>

<template>
  <Teleport to="body">
    <div class="impressao impressao-proposta">
      <header class="ip-cabeca">
        <div>
          <strong class="ip-marca">Real Planejados</strong>
          <span>Proposta {{ orcamento.codigo }} · versão {{ proposta.versao }}</span>
        </div>
        <span>{{ diaMes(hojeIso()) }}</span>
      </header>
      <section class="ip-bloco">
        <div><b>Cliente:</b> {{ orcamento.cliente.nome }}</div>
        <div><b>Endereço:</b> {{ orcamento.endereco.linha }}</div>
        <div><b>Vendedor:</b> {{ orcamento.vendedor.nome }}</div>
      </section>
      <section v-for="g in grupos" :key="g.nome" class="ip-bloco">
        <h2>{{ g.nome }}</h2>
        <table>
          <tbody>
            <template v-for="m in g.itens" :key="m.item">
            <tr>
              <td>
                <b>{{ m.nome }}</b>
                <div class="ip-sub">{{ m.medidas }}{{ m.quantidade > 1 ? ` · ${m.quantidade} unidades` : '' }}</div>
              </td>
              <td class="ip-valor">{{ reais(m.preco_total) }}</td>
            </tr>
            <tr v-if="rendersDo(m.item).length" class="ip-renders">
              <td colspan="2">
                <figure v-for="r in rendersDo(m.item)" :key="r.id">
                  <img :src="r.imagem" :alt="r.legenda || `Imagem de ${m.nome}`" />
                  <figcaption v-if="r.legenda" class="ip-sub">{{ r.legenda }}</figcaption>
                </figure>
              </td>
            </tr>
            </template>
          </tbody>
        </table>
      </section>
      <section class="ip-bloco ip-totais">
        <div><span>Subtotal</span><span>{{ reais(proposta.subtotal) }}</span></div>
        <div v-if="proposta.desconto"><span>Desconto ({{ String(proposta.desconto_pct).replace('.', ',') }}%)</span><span>−{{ reais(proposta.desconto) }}</span></div>
        <div class="ip-total"><span>Total</span><span>{{ reais(proposta.total) }}</span></div>
        <div v-if="condicaoTexto" class="ip-sub">{{ condicaoTexto }}</div>
      </section>
      <section class="ip-bloco ip-sub">
        <div>Prazo: {{ proposta.prazo_dias }} dias úteis após aprovar o projeto executivo.</div>
        <div>Proposta válida até {{ diaMes(proposta.validade_ate) }}.</div>
        <div>Cada móvel segue o projeto do montador desta versão. Não inclusos: eletrodomésticos e cubas.</div>
      </section>
      <section v-for="c in plantas" :key="`planta-${c.id}`" class="ip-planta">
        <FolhaPlanta :planta="c.planta" :titulo="`Planta do cômodo · ${c.nome}`" :subtitulo="`Proposta ${orcamento.codigo}`" />
      </section>
      <section v-for="v in vistas" :key="v.chave" class="ip-vista">
        <h2>{{ v.titulo }}</h2>
        <div class="ip-sub">{{ v.vista.nome }} · medidas em {{ unidade }}, a conferir na obra antes da produção</div>
        <VistaCotada :vista="v.vista" />
      </section>
    </div>
  </Teleport>
</template>

<style>
@media screen {
  .impressao-proposta {
    display: none;
  }
}
@media print {
  body > *:not(.impressao) {
    display: none !important;
  }
  .impressao-proposta {
    color: var(--texto);
    background: var(--cartao);
    font-size: 12px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .impressao-proposta h2 {
    margin: 0 0 6px;
    font-size: 14px;
  }
  .impressao-proposta table {
    width: 100%;
    border-collapse: collapse;
  }
  .impressao-proposta td {
    padding: 6px 0;
    border-bottom: 1px solid var(--borda);
    vertical-align: top;
  }
  .ip-cabeca {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid var(--texto);
    padding-bottom: 8px;
  }
  .ip-cabeca div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ip-marca {
    font-size: 18px;
  }
  .ip-bloco {
    break-inside: avoid;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .ip-sub {
    color: var(--texto-suave);
  }
  .ip-valor {
    text-align: right;
    white-space: nowrap;
  }
  .ip-totais > div {
    display: flex;
    justify-content: space-between;
  }
  .ip-renders td {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
    border-bottom: none;
  }
  .ip-renders figure {
    margin: 0;
    break-inside: avoid;
  }
  .ip-renders img {
    display: block;
    width: 100%;
    border-radius: var(--raio);
  }
  .ip-planta {
    break-before: page;
    break-inside: avoid;
    height: 250mm;
  }
  .ip-vista {
    break-inside: avoid;
    height: 122mm;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .ip-vista svg {
    flex: 1;
    min-height: 0;
  }
  .ip-total {
    font-size: 15px;
    font-weight: 600;
    border-top: 1px solid var(--texto);
    padding-top: 4px;
  }
}
</style>
