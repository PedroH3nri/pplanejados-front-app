<script setup>
// Painel da esquerda no modo render: vistas guardadas (com miniatura), luz, qualidade e a imagem pronta.
// O estúdio (nucleo/render/estudio.js) vem da tela do montador; o botão Renderizar fica na faixa.
import { computed, inject, ref, watch } from 'vue'
import { LUZES, QUALIDADES } from '../nucleo/render/opcoes.js'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import SwitchDeslizante from './SwitchDeslizante.vue'

const store = useProjetoStore()
const estudio = inject('estudio')
const estado = inject('estadoRender')
const ativa = ref(-1)
const minis = ref([])
const pronto = computed(() => estado.value.fase === 'pronto')
const OP_LUZ = Object.entries(LUZES).map(([id, l]) => [id, l.nome])
const OP_QUALIDADE = Object.entries(QUALIDADES).map(([id, q]) => [id, q.nome])

/** Refaz as miniaturas das vistas (na luz atual). */
function refazerMinis() {
  if (estudio.value) minis.value = store.render.vistas.map((v) => estudio.value.miniDaVista(v))
}

watch(estudio, (e) => {
  if (!e) return
  if (!store.render.vistas.length) store.render.vistas.push({ nome: 'Vista 1', ...e.vistaAtual() })
  ativa.value = 0
  e.definirLuz(store.render.luz)
  e.irPara(store.render.vistas[0])
  refazerMinis()
}, { immediate: true })

watch(() => estado.value.mexeu, () => { ativa.value = -1 })

/** Vai para a vista guardada. */
function irPara(i) {
  ativa.value = i
  estudio.value?.irPara(store.render.vistas[i])
}

/** Guarda a câmera atual como vista nova. */
function guardarVista() {
  const v = { nome: `Vista ${store.render.vistas.length + 1}`, ...estudio.value.vistaAtual() }
  store.render.vistas.push(v)
  minis.value = [...minis.value, estudio.value.miniDaVista(v)]
  ativa.value = store.render.vistas.length - 1
}

/** Tira a vista da lista. */
function tirarVista(i) {
  store.render.vistas.splice(i, 1)
  minis.value.splice(i, 1)
  if (ativa.value === i) ativa.value = -1
}

/** Troca a luz (para o render que estiver rodando) e refaz as miniaturas. */
function trocarLuz(l) {
  store.render.luz = l
  estudio.value?.definirLuz(l)
  refazerMinis()
}

/** Troca a qualidade (vale também para o render em andamento). */
function trocarQualidade(q) {
  store.render.qualidade = q
  estudio.value?.definirQualidade(q)
}

/** Nome do arquivo: orçamento, cômodo e luz. */
const nomeArquivo = () => [store.destino?.codigo, store.destino?.comodoNome || store.projeto.nome, LUZES[store.render.luz].nome].filter(Boolean).join(' - ').replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'render'

/** Baixa a imagem pronta em PNG. */
async function salvarImagem() {
  const blob = await estudio.value.imagem('image/png')
  if (!blob) return store.avisar('Não deu para gerar a imagem. Tente renderizar de novo.')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${nomeArquivo()}.png`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
</script>

<template>
  <aside class="m-lateral rd" aria-label="Render">
    <header class="rd__cab">
      <h2>Render</h2>
      <p class="m-nota">Imagem com cara de foto, feita no seu navegador.</p>
    </header>
    <section class="rd__secao">
      <h3 class="m-menu__titulo">Enquadramento</h3>
      <div class="rd__vistas">
        <div v-for="(v, i) in store.render.vistas" :key="i" class="rd__vista">
          <button type="button" class="rd__vista-b" :aria-pressed="i === ativa" @click="irPara(i)">
            <img v-if="minis[i]" :src="minis[i]" alt="" />
            <span>{{ v.nome }}</span>
          </button>
          <button v-if="store.render.vistas.length > 1" type="button" class="rd__tirar" :aria-label="`Tirar ${v.nome}`" :title="`Tirar ${v.nome}`" @click="tirarVista(i)">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
          </button>
        </div>
      </div>
      <BotaoMontador secundario class="rd__bloco" :disabled="!estudio" @click="guardarVista">Guardar vista atual</BotaoMontador>
    </section>
    <section class="rd__secao">
      <h3 class="m-menu__titulo">Luz</h3>
      <SwitchDeslizante bloco rotulo="Luz" :opcoes="OP_LUZ" :model-value="store.render.luz" @update:model-value="trocarLuz" />
      <p class="m-nota">{{ LUZES[store.render.luz].info }}</p>
    </section>
    <section class="rd__secao">
      <h3 class="m-menu__titulo">Qualidade</h3>
      <SwitchDeslizante bloco rotulo="Qualidade" :opcoes="OP_QUALIDADE" :model-value="store.render.qualidade" @update:model-value="trocarQualidade" />
      <p class="m-nota">{{ QUALIDADES[store.render.qualidade].info }}</p>
    </section>
    <section class="rd__secao">
      <h3 class="m-menu__titulo">Imagem</h3>
      <BotaoMontador class="rd__bloco" :disabled="!pronto" @click="salvarImagem">Salvar imagem</BotaoMontador>
      <p class="m-nota">{{ pronto ? 'Render pronto: a imagem sai em PNG.' : 'Fica liberado quando o render termina.' }}</p>
    </section>
  </aside>
</template>

<style scoped>
.rd {
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
  overflow-y: auto;
}
.rd__cab {
  padding: 12px 16px 8px;
}
.rd__cab h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.rd__secao {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--linha);
}
.rd__secao .m-menu__titulo {
  margin: 0;
  padding: 0;
}
.rd__bloco {
  width: 100%;
}
.rd__vistas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.rd__vista {
  position: relative;
}
.rd__vista-b {
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--cartao);
  color: var(--texto);
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.rd__vista-b img {
  display: block;
  width: 100%;
  aspect-ratio: 8 / 5;
  object-fit: cover;
  background: var(--superficie);
}
.rd__vista-b span {
  padding: 4px 8px 6px;
}
.rd__vista-b:hover {
  border-color: var(--destaque);
}
.rd__vista-b:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.rd__vista-b[aria-pressed='true'] {
  border-color: var(--destaque);
  box-shadow: 0 0 0 1px var(--destaque);
  font-weight: 600;
}
.rd__tirar {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 1px solid var(--linha);
  border-radius: 50%;
  background: var(--cartao);
  color: var(--texto-suave);
  cursor: pointer;
  opacity: 0;
  transition: opacity var(--tempo) var(--curva), color var(--tempo) var(--curva);
}
.rd__tirar svg {
  width: 12px;
  height: 12px;
}
.rd__vista:hover .rd__tirar,
.rd__tirar:focus-visible {
  opacity: 1;
}
.rd__tirar:hover {
  color: var(--erro);
}
@media (prefers-reduced-motion: reduce) {
  .rd__vista-b,
  .rd__tirar {
    transition: none;
  }
}
</style>
