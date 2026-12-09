<script setup>
// Janela "AR na obra" (protótipo v19): ver o móvel em escala 1:1 no lugar, pelo celular, sem IA.
// Android com WebXR abre direto aqui; iPhone abre o Quick Look com o USDZ; no computador, baixar
// o modelo (GLB ou USDZ). A foto da obra vai para o item do orçamento ligado ao móvel.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { glb, malhas } from '../nucleo/exportacao.js'
import { medidasTotais } from '../nucleo/orcamento.js'
import { abrirWebXR, reduzirFoto, temQuickLook, temWebXR, usdzAR } from '../nucleo/ar.js'
import { fotosDaObra } from '@/modules/orcamentos/services/orcamentos'
import BotaoMontador from './BotaoMontador.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'

const POR_PAGINA = 10
const store = useProjetoStore()
const fechar = ref(null)
const sobreposicao = ref(null)
const webxr = ref(false)
const quickLook = ref(temQuickLook())
const usdzUrl = ref('')
const emAR = ref(null)
const estadoAR = ref({ chao: false, colocado: false })
const erro = ref('')
const legenda = ref('')
const enviando = ref(false)
const pagina = ref(0)
const versaoFotos = ref(0)

// AR é só do móvel: no ambiente com vários móveis, vai o escolhido (sem paredes, piso e os outros móveis).
const movelAR = ref(store.movelSel || store.moveis[0]?.id || null)
const variosMoveis = computed(() => store.moveis.length > 1)
const projetoAR = computed(() => (variosMoveis.value ? { ...store.projeto, elementos: store.projeto.elementos.filter((el) => (el.movel || 'm1') === movelAR.value) } : store.projeto))
const ms = computed(() => malhas(projetoAR.value))
const pecas = computed(() => ms.value.reduce((n, m) => n + m.caixas.length, 0))
const vinculo = computed(() => store.vinculo)
const fotos = ref([])
// Fotos da obra do item, mais novas primeiro (recarrega depois de cada foto guardada).
watch([vinculo, versaoFotos], async () => {
  fotos.value = vinculo.value && store.destino ? (await fotosDaObra(store.destino.orcamentoId, vinculo.value.item).catch(() => [])).reverse() : []
}, { immediate: true })
const paginas = computed(() => Math.max(1, Math.ceil(fotos.value.length / POR_PAGINA)))
const visiveis = computed(() => fotos.value.slice(pagina.value * POR_PAGINA, (pagina.value + 1) * POR_PAGINA))
const legendaOk = computed(() => legenda.value.length <= 120 && !/[<>]/.test(legenda.value))
const nomeArquivo = computed(() => (vinculo.value ? `${vinculo.value.orcamento}-item-${vinculo.value.item}` : (store.projeto.nome || 'movel').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')))
const dica = computed(() => (!estadoAR.value.chao ? 'Aponte o celular para o chão e mova devagar até aparecer o anel.' : estadoAR.value.colocado ? 'Toque em outro ponto para mudar o móvel de lugar.' : 'Toque na tela para pôr o móvel no anel.'))
const data = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

/** Baixa um arquivo gerado no navegador. */
function baixar(dados, tipo, nome) {
  const url = URL.createObjectURL(new Blob([dados], { type: tipo }))
  const a = Object.assign(document.createElement('a'), { href: url, download: nome })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Baixa o modelo GLB (Android, visualizadores 3D). */
function baixarGLB() {
  baixar(glb(ms.value), 'model/gltf-binary', `${nomeArquivo.value}.glb`)
}

/** Baixa o modelo USDZ (iPhone e iPad). */
async function baixarUSDZ() {
  baixar(await usdzAR(ms.value), 'model/vnd.usdz+zip', `${nomeArquivo.value}.usdz`)
}

/** Entra na AR do celular (WebXR). */
async function entrarAR() {
  erro.value = ''
  try {
    emAR.value = await abrirWebXR(ms.value, { sobreposicao: sobreposicao.value, aoMudar: (e) => (estadoAR.value = e), aoSair: () => (emAR.value = null) })
  } catch (e) {
    erro.value = `Não deu para abrir a AR neste aparelho (${e.message}). Baixe o modelo e abra no celular.`
  }
}

/** Reduz e guarda a foto escolhida ou tirada na obra. */
async function aoEscolherFoto(ev) {
  const arquivo = ev.target.files?.[0]
  ev.target.value = ''
  if (!arquivo || !legendaOk.value) return
  erro.value = ''
  enviando.value = true
  try {
    await store.guardarFotoObra(await reduzirFoto(arquivo), legenda.value.trim())
    legenda.value = ''
    pagina.value = 0
    versaoFotos.value++
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

/** Vai para a janela Salvar no orçamento com a mesma foto. */
function irSalvar() {
  const foto = store.ar.foto
  store.fecharAR()
  store.abrirSalvar(foto)
}

onMounted(async () => {
  nextTick(() => fechar.value?.$el?.focus())
  webxr.value = await temWebXR()
  await prepararUsdz()
})
watch(ms, prepararUsdz)
watch(movelAR, (mid) => { if (store.ar.fotoDe) store.ar.foto = store.ar.fotoDe(mid) })

/** Gera o USDZ do Quick Look para o móvel escolhido. */
async function prepararUsdz() {
  if (usdzUrl.value) URL.revokeObjectURL(usdzUrl.value)
  usdzUrl.value = ''
  if (quickLook.value && pecas.value) usdzUrl.value = URL.createObjectURL(new Blob([await usdzAR(ms.value)], { type: 'model/vnd.usdz+zip' }))
}
onBeforeUnmount(() => {
  emAR.value?.()
  if (usdzUrl.value) URL.revokeObjectURL(usdzUrl.value)
})
</script>

<template>
  <div class="ar">
    <div class="ar__janela" role="dialog" aria-modal="true" aria-labelledby="ar-titulo">
      <header class="ar__topo">
        <div class="ar__titulo">
          <h2 id="ar-titulo">AR na obra</h2>
          <span class="ar__nota">O móvel aparece no lugar em escala 1:1, pela câmera do celular. Sem IA: é o modelo com as medidas do projeto.</span>
        </div>
        <BotaoMontador ref="fechar" icone invisivel aria-label="Fechar" title="Fechar" @click="store.fecharAR()">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </header>

      <div class="ar__corpo">
        <section class="ar__coluna">
          <img v-if="store.ar.foto" :src="store.ar.foto" class="ar__foto" alt="Móvel na vista atual" />
          <div v-if="variosMoveis" class="ar__linha"><label for="ar-movel">Móvel</label>
            <SelectBusca id="ar-movel" v-model="movelAR" class="ar__select" :opcoes="store.moveis.map((m) => ({ valor: m.id, rotulo: m.nome }))" />
          </div>
          <div class="ar__linha"><span>Medidas totais</span><b>{{ medidasTotais(projetoAR) }}</b></div>
          <div class="ar__linha"><span>Peças no modelo</span><b>{{ pecas }}</b></div>
          <span class="ar__nota">Vai só o móvel: paredes, piso e os outros móveis do ambiente ficam de fora. Eletrodomésticos, banquetas e pendentes ficam de fora: na obra aparece o que a marcenaria entrega. Vidro e espelho saem translúcidos, ferragens em metal.</span>
        </section>

        <section class="ar__coluna">
          <span class="ar__rotulo">Ver no lugar</span>
          <div v-if="!pecas" class="ar__aviso">Adicione elementos ao móvel para ver na obra.</div>
          <template v-else>
            <BotaoMontador v-if="webxr" primario @click="entrarAR">Abrir AR neste celular</BotaoMontador>
            <a v-if="quickLook && usdzUrl" class="ar__ql" rel="ar" :href="usdzUrl">
              <img v-if="store.ar.foto" :src="store.ar.foto" alt="Abrir no Quick Look" />
              <span>Abrir no iPhone (Quick Look)</span>
            </a>
            <p v-if="!webxr && !quickLook" class="ar__aviso">
              Este aparelho não abre AR. Baixe o modelo e abra no celular: GLB no Android, USDZ no iPhone. O QR code para abrir direto do celular chega junto com as rotas do sistema.
            </p>
            <div class="ar__acoes">
              <BotaoMontador @click="baixarGLB">Baixar GLB (Android)</BotaoMontador>
              <BotaoMontador @click="baixarUSDZ">Baixar USDZ (iPhone)</BotaoMontador>
            </div>
          </template>

          <span class="ar__rotulo">Foto da obra</span>
          <template v-if="vinculo">
            <span class="ar__nota">Vai para o item {{ vinculo.item }} do {{ vinculo.orcamento }} ({{ vinculo.nome }}). A foto é a da câmera, sem edição.</span>
            <div class="ar__campo">
              <label for="ar-legenda">Legenda (opcional)</label>
              <input id="ar-legenda" v-model="legenda" type="text" maxlength="120" placeholder="Parede da pia, antes da instalação" :aria-invalid="!legendaOk" />
            </div>
            <label class="ar__arquivo" :class="{ 'ar__arquivo--off': enviando || !legendaOk }">
              <input type="file" accept="image/*" capture="environment" :disabled="enviando || !legendaOk" @change="aoEscolherFoto" />
              <span>{{ enviando ? 'Guardando…' : 'Tirar ou escolher foto' }}</span>
            </label>
            <div v-if="fotos.length" class="ar__galeria">
              <figure v-for="f in visiveis" :key="f.id">
                <img :src="f.foto" :alt="f.legenda || `Foto da obra ${f.id}`" />
                <figcaption>{{ f.legenda || 'Sem legenda' }} · {{ data(f.criado_em) }}</figcaption>
              </figure>
            </div>
            <div v-if="paginas > 1" class="ar__paginas">
              <BotaoMontador :disabled="pagina === 0" @click="pagina--">Anterior</BotaoMontador>
              <span>{{ pagina + 1 }} de {{ paginas }}</span>
              <BotaoMontador :disabled="pagina >= paginas - 1" @click="pagina++">Próxima</BotaoMontador>
            </div>
          </template>
          <template v-else>
            <p class="ar__aviso">A foto da obra fica no item do orçamento. Salve o móvel num orçamento primeiro.</p>
            <div class="ar__acoes"><BotaoMontador @click="irSalvar">Salvar no orçamento</BotaoMontador></div>
          </template>
          <p v-if="erro" class="ar__erro" role="alert">{{ erro }}</p>
        </section>
      </div>
    </div>

    <div ref="sobreposicao" class="ar__xr" :hidden="!emAR">
      <p class="ar__xr-dica" role="status" aria-live="polite">{{ dica }}</p>
      <BotaoMontador primario @click="emAR?.()">Sair da AR</BotaoMontador>
    </div>
  </div>
</template>

<style scoped>
.ar {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(var(--montador-espaco) * 2);
  background: var(--veu);
}
.ar__janela {
  width: min(960px, 100%);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--texto);
  background: var(--cartao);
  border-radius: 12px;
  box-shadow: var(--montador-sombra);
}
.ar__topo {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 20px;
}
.ar__titulo {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ar__titulo h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.ar__nota {
  font-size: 12px;
  color: var(--texto-suave);
}
.ar__corpo {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  padding: 16px 20px;
  overflow: auto;
}
.ar__coluna {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.ar__foto {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  background: var(--montador-sutil);
  border-radius: var(--raio);
}
.ar__linha {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
}
.ar__linha .ar__select {
  width: 60%;
}
.ar__rotulo {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
}
.ar__rotulo:first-child {
  margin-top: 0;
}
.ar__aviso {
  margin: 0;
  padding: 8px 12px;
  font-size: 13px;
  border-left: 3px solid var(--destaque);
  background: var(--destaque-suave);
  border-radius: var(--raio);
}
.ar__erro {
  margin: 0;
  padding: 8px 12px;
  font-size: 13px;
  border-left: 3px solid var(--montador-guia);
  background: color-mix(in srgb, var(--montador-guia) 10%, var(--cartao));
  border-radius: var(--raio);
}
.ar__acoes,
.ar__paginas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ar__paginas {
  justify-content: center;
  font-size: 13px;
}
.ar__ql {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  color: var(--texto);
  text-decoration: none;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  transition: border-color var(--tempo) ease, transform var(--tempo) ease, box-shadow var(--tempo) ease;
}
.ar__ql img {
  width: 72px;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: var(--raio);
}
.ar__ql:hover {
  border-color: var(--destaque);
  transform: translateY(-1px);
  box-shadow: var(--montador-sombra);
}
.ar__ql:active {
  transform: scale(0.98);
}
.ar__ql:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: 2px;
}
.ar__campo {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.ar__campo input {
  font: inherit;
  font-size: 14px;
  padding: 7px 10px;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease;
}
.ar__campo input:hover {
  border-color: var(--texto-suave);
}
.ar__campo input:focus-visible {
  outline: none;
  border-color: var(--destaque);
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.ar__campo input[aria-invalid='true'] {
  border-color: var(--montador-guia);
}
.ar__arquivo {
  position: relative;
  align-self: flex-start;
  padding: 7px 14px;
  font-size: 13px;
  color: var(--cartao);
  background: var(--destaque);
  border: 1px solid var(--destaque);
  border-radius: var(--raio);
  cursor: pointer;
  transition: transform var(--tempo) ease, box-shadow var(--tempo) ease, filter var(--tempo) ease;
}
.ar__arquivo:hover {
  transform: translateY(-1px);
  box-shadow: var(--montador-sombra);
  filter: brightness(1.08);
}
.ar__arquivo:active {
  transform: scale(0.97);
}
.ar__arquivo:focus-within {
  outline: 2px solid var(--destaque);
  outline-offset: 2px;
}
.ar__arquivo input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.ar__arquivo--off {
  opacity: 0.45;
  pointer-events: none;
}
.ar__galeria {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 8px;
}
.ar__galeria figure {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ar__galeria img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: var(--raio);
}
.ar__galeria figcaption {
  font-size: 11px;
  color: var(--texto-suave);
}
.ar__xr {
  position: fixed;
  inset: auto 0 0 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 16px;
}
.ar__xr[hidden] {
  display: none;
}
.ar__xr-dica {
  margin: 0;
  padding: 8px 14px;
  font-size: 14px;
  color: var(--texto);
  background: var(--montador-sutil);
  border-radius: var(--raio);
}
@media (max-width: 720px) {
  .ar__corpo {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ar__ql,
  .ar__arquivo {
    transition: none;
  }
  .ar__ql:hover,
  .ar__arquivo:hover {
    transform: none;
  }
}
</style>
