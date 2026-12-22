<script setup>
// Painel da esquerda no modo render: vistas guardadas (com miniatura), luz, qualidade e a imagem pronta.
// O estúdio (nucleo/render/estudio.js) vem da tela do montador; o botão Renderizar fica no topo deste painel.
import { computed, inject, ref, watch } from 'vue'
import { LUZES, PISOS, QUALIDADES } from '../nucleo/render/opcoes.js'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import SwitchDeslizante from './SwitchDeslizante.vue'
import { confirmar } from '@/components/global/feedback/confirmar'

const store = useProjetoStore()
const estudio = inject('estudio')
const estado = inject('estadoRender')
const ativa = ref(-1)
const minis = ref([])
const pronto = computed(() => estado.value.fase === 'pronto')
/** Render em andamento: vistas, luz e câmera ficam travadas; só o Parar interrompe (Pedro, 17/12). */
const renderizando = computed(() => estado.value.fase === 'renderizando')

/** Começa ou para o render na câmera atual. */
function alternarRenderizacao() {
  if (estado.value.fase === 'renderizando') estudio.value?.parar()
  else estudio.value?.renderizar(store.render.qualidade)
}
const vistas = computed(() => store.projeto.vistas || [])
const MAX_VISTAS = 12
const MAX_NA_PROPOSTA = 6
const FOTO_MAXIMA = 1_900_000
const pondo = ref(false)
const naProposta = computed(() => store.render.naProposta)
const podePor = computed(() => pronto.value && !!store.vinculo && !pondo.value && naProposta.value.length < MAX_NA_PROPOSTA)
const OP_LUZ = Object.entries(LUZES).map(([id, l]) => [id, l.nome])
const OP_PISO = Object.entries(PISOS).map(([id, p]) => [id, p.nome])
const OP_QUALIDADE = Object.entries(QUALIDADES).map(([id, q]) => [id, q.nome])

/** Refaz as miniaturas das vistas (na luz atual). */
function refazerMinis() {
  if (estudio.value) minis.value = store.vistasDoRender().map((v) => estudio.value.miniDaVista(v))
}

watch(estudio, (e) => {
  if (!e) return
  if (!store.vistasDoRender().length) store.vistasDoRender().push({ nome: 'Vista 1', ...e.vistaAtual() })
  ativa.value = 0
  e.definirLuz(store.render.luz)
  e.irPara(store.vistasDoRender()[0])
  refazerMinis()
  store.carregarRendersDaProposta()
}, { immediate: true })

watch(() => estado.value.mexeu, () => { ativa.value = -1 })

/** Vai para a vista guardada. */
function irPara(i) {
  ativa.value = i
  estudio.value?.irPara(store.vistasDoRender()[i])
}

/** Guarda a câmera atual como vista nova. */
function guardarVista() {
  if (vistas.value.length >= MAX_VISTAS) return store.avisar(`Cabem ${MAX_VISTAS} vistas por projeto.`)
  const v = { nome: `Vista ${store.vistasDoRender().length + 1}`, ...estudio.value.vistaAtual() }
  store.vistasDoRender().push(v)
  minis.value = [...minis.value, estudio.value.miniDaVista(v)]
  ativa.value = store.vistasDoRender().length - 1
}

/** Põe a câmera dentro do cômodo, na altura dos olhos. */
function entrarNoComodo() {
  estudio.value?.alturaDosOlhos()
  ativa.value = -1
}

/** Tira a vista da lista. */
function tirarVista(i) {
  store.vistasDoRender().splice(i, 1)
  minis.value.splice(i, 1)
  if (ativa.value === i) ativa.value = -1
}

/** Troca a luz (para o render que estiver rodando) e refaz as miniaturas. */
function trocarLuz(l) {
  store.render.luz = l
  estudio.value?.definirLuz(l)
  refazerMinis()
}

/** Troca o piso do cômodo na foto. */
function trocarPiso(p) {
  store.render.piso = p
  estudio.value?.definirPiso(p)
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

/** Blob em data URL (base64), como o back recebe. */
const emDataUrl = (blob) => new Promise((ok, falha) => {
  const r = new FileReader()
  r.onload = () => ok(r.result)
  r.onerror = () => falha(r.error)
  r.readAsDataURL(blob)
})

/** Reduz a imagem para a metade, em JPEG (a imagem em alta que não coube no limite do back). */
async function metade(blob, q) {
  const img = await createImageBitmap(blob)
  const tela = document.createElement('canvas')
  tela.width = Math.round(img.width / 2)
  tela.height = Math.round(img.height / 2)
  const ctx = tela.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, tela.width, tela.height)
  img.close()
  return new Promise((ok) => tela.toBlob(ok, 'image/jpeg', q))
}

/** Imagem pronta em JPEG que cabe no limite do back (baixa a qualidade e, se ainda passar, o tamanho). */
async function imagemParaProposta() {
  for (const q of [0.88, 0.75]) {
    const blob = await estudio.value.imagem('image/jpeg', q)
    if (!blob) return null
    const url = await emDataUrl(blob)
    if (url.length <= FOTO_MAXIMA) return url
  }
  const fonte = await estudio.value.imagem('image/png')
  for (const q of [0.88, 0.75]) {
    const url = await emDataUrl(await metade(fonte, q))
    if (url.length <= FOTO_MAXIMA) return url
  }
  return null
}

/** Põe a imagem pronta na folha da proposta do móvel ligado ao orçamento. */
async function porNaProposta() {
  pondo.value = true
  try {
    const url = await imagemParaProposta()
    if (!url) return store.avisar('Não deu para gerar a imagem. Tente renderizar de novo.')
    const vista = vistas.value[ativa.value]?.nome || ''
    await store.porNaProposta(url, [store.destino?.comodoNome, vista].filter(Boolean).join(' · ').replace(/[<>]/g, '').slice(0, 120))
  } catch (e) {
    store.avisar(e.message || 'Não deu para pôr a imagem na proposta.')
  } finally {
    pondo.value = false
  }
}

/** Tira a imagem da proposta, com confirmação. */
async function tirarDaProposta(r) {
  if (!(await confirmar({ titulo: 'Tirar a imagem da proposta?', texto: 'Ela some da folha da proposta deste móvel.', botao: 'Tirar', perigo: true }))) return
  try {
    await store.tirarDaProposta(r.id)
  } catch (e) {
    store.avisar(e.message || 'Não deu para tirar a imagem.')
  }
}

/** Por que o botão da proposta está parado (a espera do render já tem a nota de cima). */
const notaProposta = computed(() => {
  if (!store.vinculo) return 'Salve o móvel num orçamento para pôr a imagem na proposta.'
  if (naProposta.value.length >= MAX_NA_PROPOSTA) return `A proposta já tem ${MAX_NA_PROPOSTA} imagens deste móvel.`
  return pronto.value ? `Vai para a proposta do item ${store.vinculo.item}.` : ''
})
</script>

<template>
  <aside class="m-lateral rd" aria-label="Render">
    <header class="rd__cab">
      <h2>Render</h2>
      <p class="m-nota">Imagem com cara de foto, feita no seu navegador.</p>
      <BotaoMontador :primario="!renderizando" :perigo="renderizando" class="rd__bloco" :class="{ rd__parar: renderizando }" :disabled="!estudio" @click="alternarRenderizacao">{{ renderizando ? 'Parar' : estado.fase === 'pronto' ? 'Renderizar de novo' : 'Renderizar' }}</BotaoMontador>
      <p class="m-nota" role="status">{{ renderizando ? 'Renderizando na câmera atual. A câmera, as vistas e a luz ficam travadas até terminar; para cancelar, use Parar.' : estado.fase === 'pronto' ? 'Render pronto. Salve a imagem abaixo.' : 'Escolha o ângulo no 3D e clique em Renderizar.' }}</p>
    </header>
    <fieldset class="rd__secao rd__trava" :disabled="renderizando">
      <h3 class="m-menu__titulo">Enquadramento</h3>
      <div class="rd__vistas">
        <div v-for="(v, i) in vistas" :key="i" class="rd__vista">
          <button type="button" class="rd__vista-b" :aria-pressed="i === ativa" @click="irPara(i)">
            <img v-if="minis[i]" :src="minis[i]" alt="" />
            <span>{{ v.nome }}</span>
          </button>
          <button v-if="vistas.length > 1" type="button" class="rd__tirar" :aria-label="`Tirar ${v.nome}`" :title="`Tirar ${v.nome}`" @click="tirarVista(i)">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
          </button>
        </div>
      </div>
      <BotaoMontador secundario class="rd__bloco" :disabled="!estudio" @click="guardarVista">Guardar vista atual</BotaoMontador>
      <BotaoMontador secundario class="rd__bloco" :disabled="!estudio" @click="entrarNoComodo">Ver de dentro (altura dos olhos)</BotaoMontador>
      <p class="m-nota">Ande com W A S D ou as setas, gire com Q (esquerda) e E (direita), suba com Shift e desça com Ctrl. Arraste para girar, botão direito para deslizar e a roda para chegar perto.</p>
    </fieldset>
    <fieldset class="rd__secao rd__trava" :disabled="renderizando">
      <h3 class="m-menu__titulo">Luz</h3>
      <SwitchDeslizante bloco rotulo="Luz" :opcoes="OP_LUZ" :model-value="store.render.luz" @update:model-value="trocarLuz" />
      <p class="m-nota">{{ LUZES[store.render.luz].info }}</p>
    </fieldset>
    <fieldset v-if="store.comParedes" class="rd__secao rd__trava" :disabled="renderizando">
      <h3 class="m-menu__titulo">Piso</h3>
      <SwitchDeslizante bloco rotulo="Piso" :opcoes="OP_PISO" :model-value="store.render.piso" @update:model-value="trocarPiso" />
    </fieldset>
    <section class="rd__secao">
      <h3 class="m-menu__titulo">Qualidade</h3>
      <SwitchDeslizante bloco rotulo="Qualidade" :opcoes="OP_QUALIDADE" :model-value="store.render.qualidade" @update:model-value="trocarQualidade" />
      <p class="m-nota">{{ QUALIDADES[store.render.qualidade].info }}</p>
    </section>
    <section class="rd__secao">
      <h3 class="m-menu__titulo">Imagem</h3>
      <BotaoMontador class="rd__bloco" :disabled="!pronto" @click="salvarImagem">Salvar imagem</BotaoMontador>
      <p class="m-nota">{{ pronto ? 'Render pronto: a imagem sai em PNG.' : 'Fica liberado quando o render termina.' }}</p>
      <BotaoMontador secundario class="rd__bloco" :disabled="!podePor" @click="porNaProposta">{{ pondo ? 'Pondo na proposta…' : 'Pôr na proposta' }}</BotaoMontador>
      <p v-if="notaProposta" class="m-nota">{{ notaProposta }}</p>
    </section>
    <section v-if="naProposta.length" class="rd__secao">
      <h3 class="m-menu__titulo">Na proposta ({{ naProposta.length }})</h3>
      <div class="rd__vistas">
        <div v-for="r in naProposta" :key="r.id" class="rd__vista">
          <figure class="rd__vista-b rd__na-proposta">
            <img :src="r.imagem" alt="" />
            <figcaption>{{ r.legenda || 'Sem legenda' }}</figcaption>
          </figure>
          <button type="button" class="rd__tirar" :aria-label="`Tirar da proposta: ${r.legenda || 'imagem'}`" title="Tirar da proposta" @click="tirarDaProposta(r)">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
          </button>
        </div>
      </div>
    </section>
  </aside>
</template>

<style scoped>
.rd__trava {
  margin: 0;
  min-width: 0;
  border: 0;
}
.rd__trava:disabled {
  opacity: 0.55;
}
.rd .rd__parar {
  color: var(--sobre-botao);
  background: var(--erro);
  border-color: var(--erro);
}
.rd .rd__parar:hover:not(:disabled) {
  background: color-mix(in srgb, var(--erro) 85%, black);
  border-color: color-mix(in srgb, var(--erro) 85%, black);
}
.rd {
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
  overflow-y: auto;
}
.rd__cab {
  display: grid;
  gap: 8px;
  padding: 12px 16px;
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
.rd__na-proposta {
  margin: 0;
  cursor: default;
}
.rd__na-proposta:hover {
  border-color: var(--linha);
}
.rd__na-proposta figcaption {
  padding: 4px 8px 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
