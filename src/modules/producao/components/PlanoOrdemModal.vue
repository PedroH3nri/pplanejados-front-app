<script setup>
// Plano da ordem para a marcenaria (protótipo: Etiquetas, Plano de corte, Plano de montagem).
// Vem do back com o estoque guardado no envio, sem custo nem preço. Imprime ou salva em PDF pelo navegador.
import { medida, medidas } from '@/services/medidas'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import EtiquetaPeca from '@/modules/montador/components/EtiquetaPeca.vue'
import MiniPeca from '@/modules/montador/components/MiniPeca.vue'
import { pecasNoAmbiente } from '@/modules/montador/nucleo/geometria.js'
import { linkDaPeca, planoDaOrdem } from '../services/producao'

const props = defineProps({ ordem: { type: Object, required: true }, aba: { type: String, default: 'corte' } })
const emit = defineEmits(['fechar'])
const ABAS = [
  { id: 'etiquetas', rotulo: 'Etiquetas' },
  { id: 'corte', rotulo: 'Plano de corte' },
  { id: 'montagem', rotulo: 'Plano de montagem' },
]
const ORIGEM = { comprar: 'nova, comprar', retalho: 'retalho do estoque', chapa: 'inteira do estoque' }
const atual = ref(props.aba)
const plano = ref(null)
const indice = ref(0)
const erro = ref('')

const movel = computed(() => plano.value?.moveis[indice.value] ?? null)
const pecasGeo = computed(() => (movel.value ? movel.value.projeto.elementos.flatMap((el) => pecasNoAmbiente(el).map((p) => ({ ...p, el: el.id }))) : []))
const porNumero = computed(() => new Map((movel.value?.pecas ?? []).map((p) => [p.n, p])))
const folhas = computed(() => (movel.value?.plano ?? []).flatMap((g) =>
  g.chapas.map((c, i) => ({ chave: `${g.k}-${i}`, grupo: `${g.mat.toUpperCase()} ${g.esp} mm${g.tex === 'padrao' ? '' : ` ${g.tex}`}`, i, n: g.chapas.length, c, pecas: c.pos.map((q) => ({ ...q, p: porNumero.value.get(q.n) })) })),
))
const estilo = (c, q) => ({ left: `${(100 * q.x) / c.L}%`, top: `${(100 * q.y) / c.A}%`, width: `${(100 * q.w) / c.L}%`, height: `${(100 * q.h) / c.A}%` })
const mm = (v) => Math.round(v).toLocaleString('pt-BR')

// Imprime sempre no tema claro, só a janela, e volta ao tema da pessoa no fim.
const html = document.documentElement
let temaAntes = null
function imprimir() {
  temaAntes = html.dataset.theme
  html.dataset.theme = 'light'
  html.classList.add('imprimir-janela')
  window.print()
}
function terminar() {
  html.classList.remove('imprimir-janela')
  if (temaAntes) html.dataset.theme = temaAntes
  temaAntes = null
}

onMounted(async () => {
  window.addEventListener('afterprint', terminar)
  try {
    plano.value = await planoDaOrdem(props.ordem.id)
  } catch (e) {
    erro.value = e.message || 'Não foi possível carregar o plano.'
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('afterprint', terminar)
  terminar()
})
</script>

<template>
  <JanelaModal :titulo="`${ABAS.find((a) => a.id === atual).rotulo} · ${ordem.codigo}`" :subtitulo="`${ordem.venda} · ${ordem.cliente}`" extra-larga @fechar="emit('fechar')">
    <div class="po-topo nao-imprimir">
      <div class="seg" role="group" aria-label="Ver">
        <button v-for="a in ABAS" :key="a.id" type="button" :aria-pressed="atual === a.id" @click="atual = a.id">{{ a.rotulo }}</button>
      </div>
      <div v-if="plano && plano.moveis.length > 1" class="seg" role="group" aria-label="Móvel">
        <button v-for="(m, n) in plano.moveis" :key="m.item" type="button" :aria-pressed="indice === n" @click="indice = n">{{ m.nome }}</button>
      </div>
    </div>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <p v-else-if="!plano" class="sub-linha" aria-busy="true">Carregando o plano…</p>
    <template v-else-if="movel">
      <p class="sub-linha">{{ movel.nome }} · {{ movel.ambiente }}<template v-if="movel.quantidade > 1"> · fazer {{ movel.quantidade }} iguais</template> · {{ movel.pecas.length }} peças</p>

      <div v-if="atual === 'corte'" class="po-folhas">
        <section v-for="f in folhas" :key="f.chave" class="po-folha">
          <header class="po-cab">
            <strong>{{ f.grupo }} · chapa {{ f.i + 1 }} de {{ f.n }}</strong>
            <span class="sub-linha">{{ ORIGEM[f.c.origem] }} · {{ medidas(f.c.L, f.c.A) }}<template v-if="f.c.local"> · {{ f.c.local }}</template> · {{ Math.round(f.c.aprov * 100) }}% aproveitado</span>
          </header>
          <div class="po-chapa" :style="{ aspectRatio: `${f.c.L} / ${f.c.A}` }" role="img" :aria-label="`Chapa ${f.i + 1} com ${f.pecas.length} peças`">
            <div v-for="q in f.pecas" :key="q.n" class="po-peca" :style="estilo(f.c, q)">
              <b>{{ q.p?.n ? `P${String(q.p.n).padStart(2, '0')}` : '' }}</b><span>{{ medida(q.w) }} × {{ medida(q.h) }}</span>
            </div>
          </div>
        </section>
        <p v-if="!folhas.length" class="sub-linha">Este móvel não tem peças de chapa.</p>
        <p class="nota">Serra 4 mm, refilo 10 mm. Sobras de 300 × 200 mm ou mais voltam como retalho ao concluir o corte.</p>
      </div>

      <div v-else-if="atual === 'etiquetas'" class="po-etiquetas">
        <EtiquetaPeca v-for="e in movel.etiquetas" :key="e.n" :etiqueta="e" :pecas="pecasGeo" :link="linkDaPeca(ordem.id, indice, e.n)" />
        <p v-if="!movel.etiquetas.length" class="sub-linha">Nenhuma peça para etiquetar.</p>
      </div>

      <ol v-else class="po-passos">
        <li v-for="(p, n) in movel.montagem" :key="n" class="po-passo">
          <div><strong>Passo {{ n + 1 }}: {{ p.titulo }}</strong><span class="sub-linha"> · {{ p.el_nome }}</span></div>
          <p class="po-dica">{{ p.dica }}</p>
          <div v-if="p.pecas.length" class="po-pecas">
            <span v-for="pc in p.pecas" :key="pc.id" class="po-pc">
              <MiniPeca :pecas="pecasGeo" :el="p.el" :id="pc.id" :tamanho="40" />
              <span><b>{{ pc.cod }}</b> {{ pc.nome }}<span class="sub-linha bloco">{{ pc.medidas }}</span></span>
            </span>
          </div>
          <p v-if="p.ferragens.length" class="nota">Ferragens: {{ p.ferragens.join(' · ') }}</p>
          <p class="nota">Ferramentas: {{ p.ferramentas }}</p>
        </li>
      </ol>
    </template>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Fechar</button>
      <button class="btn bp" type="button" :disabled="!plano" @click="imprimir">Imprimir ou salvar PDF</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.po-topo { display: flex; flex-wrap: wrap; gap: 10px; }
.po-folhas { display: flex; flex-direction: column; gap: 18px; }
.po-folha { display: flex; flex-direction: column; gap: 8px; break-inside: avoid; }
.po-cab { display: flex; flex-direction: column; gap: 2px; }
.po-chapa { position: relative; width: 100%; max-height: 420px; border: 1px solid var(--linha); border-radius: var(--raio-pequeno); background: var(--superficie); }
.po-peca {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--texto-suave);
  background: var(--cartao);
  font-size: 10px;
  line-height: 1.2;
  text-align: center;
}
.po-etiquetas { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
.po-passos { display: flex; flex-direction: column; gap: 14px; margin: 0; padding-left: 0; list-style: none; }
.po-passo { display: flex; flex-direction: column; gap: 6px; padding-bottom: 12px; border-bottom: 1px solid var(--linha); break-inside: avoid; }
.po-dica { margin: 0; }
.po-pecas { display: flex; flex-wrap: wrap; gap: 8px; }
.po-pc { display: inline-flex; gap: 8px; align-items: center; padding: 6px 10px 6px 6px; border: 1px solid var(--linha); border-radius: var(--raio-pequeno); font-size: 13px; }
</style>
