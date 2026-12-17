<script setup>
// Editor da planta do cômodo em tela cheia: planta baixa, paredes (planta alta) e a folha da proposta.
// Salvar põe a planta no Ambiente do montador e no cômodo do orçamento, e abre o 3D.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { usePlantaStore } from '../stores/planta.js'
import { useProjetoStore } from '../stores/projeto.js'
import BotaoMontador from './BotaoMontador.vue'
import PlantaBaixa from './PlantaBaixa.vue'
import PlantaParedes from './PlantaParedes.vue'
import PlantaProposta from './PlantaProposta.vue'
import JanelaPonto from './JanelaPonto.vue'
import JanelaItemPlanta from './JanelaItemPlanta.vue'

const pl = usePlantaStore()
const store = useProjetoStore()
const salvando = ref(false)
const ETAPAS = [['baixa', 'Planta baixa'], ['paredes', 'Paredes'], ['proposta', 'Na proposta']]
const titulo = computed(() => (store.destino?.comodoNome ? `Planta do cômodo · ${store.destino.comodoNome}` : 'Planta do cômodo'))

/** Fecha sem salvar (pergunta antes se algo mudou). */
async function cancelar() {
  if (pl.mexeu && !(await confirmar({ titulo: 'Sair sem salvar a planta?', texto: 'As mudanças desta planta se perdem.', botao: 'Sair sem salvar', perigo: true }))) return
  pl.fechar()
}

/** Põe a planta no Ambiente e no cômodo do orçamento, e abre o 3D. */
async function salvar() {
  if (pl.erro || salvando.value) return
  salvando.value = true
  try {
    store.aplicarPlanta(pl.planta)
    store.entrarAmbiente()
    const noOrcamento = await store.guardarPlantaNoComodo()
    store.avisar(noOrcamento ? 'Planta salva no cômodo do orçamento' : 'Planta aplicada no ambiente')
    pl.fechar()
  } catch (e) {
    store.avisar(`A planta está no 3D, mas não foi salva no orçamento: ${e.message}`)
    pl.fechar()
  } finally {
    salvando.value = false
  }
}

/** Atalhos: desfazer, refazer e Esc para cancelar a parede em andamento ou largar o ponto. */
function tecla(ev) {
  if (pl.janelaPonto || pl.item || ev.target.closest?.('input, textarea, select')) return
  const z = (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z'
  if (z && pl.desenhando) {
    ev.preventDefault()
    pl.voltarPonto()
  } else if (z) {
    ev.preventDefault()
    if (ev.shiftKey) pl.refazer()
    else pl.desfazer()
  } else if (ev.key === 'Escape') {
    if (pl.desenhando) pl.cancelarParede()
    else if (pl.colocando) pl.colocando = null
    else if (pl.sel && pl.sel.tipo !== 'parede') pl.sel = null
  }
}
onMounted(() => window.addEventListener('keydown', tecla))
onBeforeUnmount(() => window.removeEventListener('keydown', tecla))
</script>

<template>
  <div class="jp" role="dialog" aria-modal="true" :aria-label="titulo">
    <header class="jp__topo">
      <h2 class="jp__titulo">{{ titulo }}</h2>
      <nav class="jp__passos" aria-label="Etapas da planta">
        <button v-for="([k, r], i) in ETAPAS" :key="k" type="button" class="jp__passo" :disabled="pl.nova && k !== 'baixa'" :title="pl.nova && k !== 'baixa' ? 'Feche o desenho do cômodo primeiro' : undefined" :aria-current="pl.etapa === k ? 'step' : undefined" @click="pl.irPara(k)"><i>{{ i + 1 }}</i>{{ r }}</button>
      </nav>
      <div class="jp__acoes">
        <BotaoMontador icone :disabled="!pl.passado.length" title="Desfazer (Ctrl+Z)" aria-label="Desfazer" @click="pl.desfazer()"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.22 6.28a.749.749 0 0 1 0-1.06l3.5-3.5a.749.749 0 1 1 1.06 1.06L3.561 5h7.188A4.501 4.501 0 0 1 10.5 14H8.796a.75.75 0 0 1 0-1.5H10.5a3 3 0 1 0 0-6H3.561L5.78 8.72a.749.749 0 1 1-1.06 1.06l-3.5-3.5Z" /></svg></BotaoMontador>
        <BotaoMontador icone :disabled="!pl.futuro.length" title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer" @click="pl.refazer()"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M14.78 6.28a.749.749 0 0 0 0-1.06l-3.5-3.5a.749.749 0 1 0-1.06 1.06L12.439 5H5.251A4.501 4.501 0 0 0 5.5 14h1.704a.75.75 0 0 0 0-1.5H5.5a3 3 0 1 1 0-6h6.939L10.22 8.72a.749.749 0 1 0 1.06 1.06l3.5-3.5Z" /></svg></BotaoMontador>
        <BotaoMontador secundario @click="cancelar">Cancelar</BotaoMontador>
        <BotaoMontador primario :disabled="!!pl.erro || salvando || pl.desenhando" @click="salvar">{{ salvando ? 'Salvando…' : 'Salvar e ver em 3D' }}</BotaoMontador>
      </div>
    </header>
    <p v-if="pl.erro" class="jp__erro" role="alert">{{ pl.erro }}</p>
    <main class="jp__corpo">
      <PlantaBaixa v-if="pl.etapa === 'baixa'" />
      <PlantaParedes v-else-if="pl.etapa === 'paredes'" />
      <PlantaProposta v-else />
    </main>
    <JanelaPonto v-if="pl.janelaPonto" :key="`${pl.janelaPonto.id}-${pl.janelaPonto.n || 0}`" />
    <JanelaItemPlanta v-else-if="pl.item" />
  </div>
</template>

<style scoped>
.jp { position: fixed; inset: 0; z-index: 60; display: grid; grid-template-rows: auto auto 1fr; gap: 12px; padding: 14px 18px 18px; background: var(--fundo); color: var(--texto); animation: jp-entra var(--tempo) var(--curva); }
.jp__topo { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; }
.jp__titulo { margin: 0; font-size: 16px; }
.jp__passos { display: flex; gap: 4px; background: var(--superficie); border-radius: var(--raio-cartao); padding: 3px; }
.jp__passo { display: inline-flex; gap: 6px; align-items: center; font: inherit; font-size: 13px; color: var(--texto-suave); background: transparent; border: 0; border-radius: var(--raio-pequeno); padding: 6px 12px; cursor: pointer; transition: background var(--tempo) ease, color var(--tempo) ease; }
.jp__passo i { font-style: normal; font-size: 11px; font-weight: 600; width: 18px; height: 18px; border-radius: 999px; display: inline-grid; place-items: center; background: var(--linha); color: var(--texto); transition: background var(--tempo) ease; }
.jp__passo:hover:not(:disabled) { color: var(--texto); background: var(--cartao); }
.jp__passo:disabled { opacity: 0.5; cursor: not-allowed; }
.jp__passo:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--anel-foco); }
.jp__passo[aria-current='step'] { color: var(--texto); background: var(--cartao); box-shadow: var(--sombra-cartao); font-weight: 600; }
.jp__passo[aria-current='step'] i { background: var(--destaque); color: var(--sobre-destaque); }
.jp__acoes { margin-left: auto; display: flex; gap: 8px; }
.jp__erro { margin: 0; font-size: 13px; color: var(--erro); background: var(--erro-suave); border-radius: var(--raio-pequeno); padding: 6px 10px; }
.jp__corpo { grid-row: 3; min-height: 0; }
@keyframes jp-entra { from { opacity: 0; transform: translateY(6px); } }
@media (prefers-reduced-motion: reduce) {
  .jp { animation: none; }
  .jp__passo, .jp__passo i { transition: none; }
}
</style>
