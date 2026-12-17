<script setup>
// Etapa 1 do editor da planta: forma do cômodo, comprimento das paredes, ângulos, portas, janelas e pilares.
import { computed, onBeforeUnmount, ref } from 'vue'
import { medida, unidade } from '@/services/medidas'
import { usePlantaStore } from '../stores/planta.js'
import { LETRAS, anguloEditavel, anguloInterno, area, dentro, paredes } from '../nucleo/planta.js'
import { ABERTURAS, paredeMaisPerta } from '../nucleo/desenhoPlanta.js'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import DesenhoPlanta from '@/components/global/planta/DesenhoPlanta.vue'
import CoresParede from './CoresParede.vue'
import VistaPontos from './VistaPontos.vue'
import { PONTOS } from '../nucleo/desenhoPlanta.js'
import { resumoDoPonto } from '../nucleo/pontosParede.js'

const pl = usePlantaStore()
const desenho = ref(null)
const novo = ref(null)
const painel = ref(true)
const LARGURA_NOVO = { pilar: 300, janela: 1200, vao: 900, correr: 1600, porta: 800 }
const NA_PAREDE = [...Object.entries(ABERTURAS), ['pilar', 'Pilar']]

const ps = computed(() => paredes(pl.planta.cantos))
const n = computed(() => ps.value.length)
const cantos = computed(() => ps.value.map((_, i) => ({
  i, rotulo: `${LETRAS[(i - 1 + n.value) % n.value]}/${LETRAS[i]}`, graus: Math.round(anguloInterno(pl.planta.cantos, i) * 10) / 10, editavel: anguloEditavel(n.value, i),
})))
const paredeSel = computed(() => (pl.sel?.tipo === 'parede' ? pl.sel.i : (pl.item?.parede ?? null)))
const itensDaParede = computed(() => {
  const i = paredeSel.value
  if (i === null) return []
  return [
    ...pl.planta.aberturas.filter((o) => o.parede === i).map((o) => ({ tipo: 'abertura', id: o.id, rotulo: ABERTURAS[o.tipo], det: `${medida(o.largura)} ${unidade.value}, a ${medida(o.x)} do canto` })),
    ...pl.planta.pilares.filter((p) => p.parede === i).map((p) => ({ tipo: 'pilar', id: p.id, rotulo: 'Pilar', det: `${medida(p.largura)} × ${medida(p.prof)} ${unidade.value}` })),
  ]
})
const pontosDaParede = computed(() => (paredeSel.value === null ? [] : pl.planta.pontos.filter((q) => q.parede === paredeSel.value && PONTOS[q.tipo])))
const dicaDesenho = computed(() => {
  if (pl.soInternas) return pl.ativo !== null ? 'Parede interna: clique nos cantos dela. Esc termina a parede.' : 'Clique numa parede (ou no meio de uma parede interna) para começar uma parede interna. Arraste os pontos para ajustar.'
  const k = pl.rascunho.length
  if (!k) return 'Clique no primeiro canto do cômodo para começar a desenhar. Role o mouse para afastar ou aproximar.'
  const marcados = `${k} ${k > 1 ? 'cantos marcados' : 'canto marcado'}.`
  if (pl.ativo !== null) return 'Parede interna: clique nos cantos dela. Esc termina; Ctrl+Z tira o último ponto.'
  if (pl.pausado) return `${marcados} Parede cancelada. Clique no último ponto (piscando) para continuar, no primeiro (verde) para fechar, ou no meio de uma linha para começar uma parede interna. Arraste os pontos para girar a parede.`
  return `${marcados} Clique no próximo canto, ou no primeiro (verde) para fechar. Esc cancela a parede em andamento; Ctrl+Z tira o último ponto.`
})
const areaM2 = computed(() => (area(pl.planta.cantos) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }))

/** Começa a arrastar um item novo da paleta (sem arrastar, o clique põe na parede selecionada). */
function pegarNovo(tipo, ev) {
  if (ev.button !== 0 || pl.desenhando) return
  ev.preventDefault()
  novo.value = { tipo, x0: ev.clientX, y0: ev.clientY, movido: false, p: null, fantasma: null }
  window.addEventListener('pointermove', moverNovo)
  window.addEventListener('pointerup', soltarNovo, { once: true })
}

/** Mostra onde o item novo vai ficar (na parede mais perto do mouse). */
function moverNovo(ev) {
  const n = novo.value
  if (!n) return
  if (!n.movido && Math.hypot(ev.clientX - n.x0, ev.clientY - n.y0) < 4) return
  n.movido = true
  const p = desenho.value?.noDesenho(ev)
  if (n.tipo === 'coluna') {
    const ok = p && dentro(pl.planta, p[0], p[1])
    n.p = ok ? p : null
    n.fantasma = ok ? { tipo: 'coluna', x: p[0], z: p[1] } : null
    return
  }
  const alvo = p && paredeMaisPerta(pl.planta.cantos, p, LARGURA_NOVO[n.tipo])
  n.p = alvo ? p : null
  n.fantasma = alvo ? { tipo: n.tipo, ...alvo, largura: LARGURA_NOVO[n.tipo], prof: 250 } : null
}

/** Solta o item novo na parede, ou só põe na parede selecionada se foi um clique. */
function soltarNovo() {
  window.removeEventListener('pointermove', moverNovo)
  const n = novo.value
  novo.value = null
  if (!n) return
  if (!n.movido) n.tipo === 'coluna' ? pl.adicionarColuna() : pl.adicionarNaParede(n.tipo, paredeSel.value ?? 0)
  else if (n.p) pl.soltarNovo(n.tipo, n.p)
}
onBeforeUnmount(() => window.removeEventListener('pointermove', moverNovo))

/** Digitação do ângulo de um canto (aceita vírgula). */
function digitarAngulo(i, ev) {
  const v = Number(String(ev.target.value).replace(',', '.'))
  if (ev.target.value !== '' && v > 10 && v < 350) pl.angulo(i, v)
  ev.target.value = String(Math.round(anguloInterno(pl.planta.cantos, i) * 10) / 10)
}

/** Recomeça as paredes à mão só depois de confirmar: o que não couber na planta nova sai. */
async function redesenhar() {
  const ok = await confirmar({ titulo: 'Redesenhar as paredes?', texto: 'As paredes recomeçam do zero e o que não couber na planta nova (portas, janelas, pontos) sai.', botao: 'Redesenhar', perigo: true })
  if (ok) pl.redesenhar()
}
</script>

<template>
  <div class="pbt" :class="{ 'pbt--sem-painel': !painel }">
    <DesenhoPlanta ref="desenho" class="pbt__desenho" cheia :reserva-direita="painel ? 320 : 0" :planta="pl.planta" :esquadro="pl.esquadro" :pausado="pl.pausado" :sel="pl.sel" :rascunho="pl.rascunho" :ramos="pl.ramos" :ativo="pl.ativo" :so-internas="pl.soInternas" :desenhando="pl.desenhando" :ver-pontos="false" arrastavel :fantasma="novo?.fantasma" @parede="pl.selecionarParede" @item="pl.selecionar" @clique="pl.cliqueDesenho" @mover-ponto="pl.moverPonto" @inicio-arraste="pl.comecarArraste()" @arraste-angulo="pl.arrastarAngulo" @arraste-canto="pl.arrastarCanto" @arraste-interna="pl.arrastarInterna" @dividir="pl.dividirParede" @arraste-item="pl.arrastarItem" />
    <div class="pbt__vista">
      <button type="button" class="pbt__botao" title="Mostrar o cômodo inteiro" @click="desenho?.enquadrar()"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.75 10a.75.75 0 0 1 .75.75v2.5c0 .138.112.25.25.25h2.5a.75.75 0 0 1 0 1.5h-2.5A1.75 1.75 0 0 1 1 13.25v-2.5a.75.75 0 0 1 .75-.75Zm12.5 0a.75.75 0 0 1 .75.75v2.5A1.75 1.75 0 0 1 13.25 15h-2.5a.75.75 0 0 1 0-1.5h2.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 .75-.75ZM2.75 2.5a.25.25 0 0 0-.25.25v2.5a.75.75 0 0 1-1.5 0v-2.5C1 1.784 1.784 1 2.75 1h2.5a.75.75 0 0 1 0 1.5ZM10 1.75a.75.75 0 0 1 .75-.75h2.5c.966 0 1.75.784 1.75 1.75v2.5a.75.75 0 0 1-1.5 0v-2.5a.25.25 0 0 0-.25-.25h-2.5a.75.75 0 0 1-.75-.75Z" /></svg>Centralizar</button>
      <button type="button" class="pbt__botao" :aria-pressed="painel" @click="painel = !painel">{{ painel ? 'Ocultar painel' : 'Mostrar painel' }}</button>
    </div>
    <p class="pbt__dica" role="status">{{ pl.desenhando ? dicaDesenho : `Área do piso: ${areaM2} m². Arraste o fundo para mover o desenho e role o mouse para aproximar. Arraste os cantos para ajustar as paredes (ímã a cada 45°, Shift solta) e dê duplo clique numa parede para pôr um canto novo. Arraste pilar, porta ou janela da paleta até a parede, e a coluna para qualquer ponto do cômodo.` }}</p>

    <aside v-show="painel" class="etapa__painel pbt__painel" aria-label="Planta baixa">
      <section v-if="pl.interna" class="grupo">
        <h3>Parede interna</h3>
        <CampoMedida rotulo="Espessura" :model-value="pl.interna.espessura" :minimo="50" @update:model-value="pl.mudarItem({ espessura: Math.min(600, Math.max(50, $event)) })" @passo="(d, p) => pl.mudarItem({ espessura: Math.min(600, Math.max(50, pl.interna.espessura + d * p)) })" />
        <p class="grupo__nota">Vai do chão ao teto. Arraste os pontos dela no desenho para mudar o traço.</p>
        <BotaoMontador @click="pl.removerItem()">Remover a parede interna</BotaoMontador>
        <BotaoMontador @click="pl.selecionarParede(0)">Voltar</BotaoMontador>
      </section>
      <template v-else>
        <section class="grupo">
          <h3>Desenho do cômodo</h3>
          <template v-if="pl.desenhando && pl.soInternas">
            <p class="grupo__nota">Clique numa parede para começar uma parede interna e clique nos cantos dela. Esc termina a parede. Arraste os pontos para girar e esticar.</p>
            <label class="grupo__marca"><input v-model="pl.esquadro" type="checkbox"> Esquadro (paredes a 90°)</label>
            <BotaoMontador v-if="pl.ativo !== null" @click="pl.voltarPonto()">Desfazer o último ponto</BotaoMontador>
            <BotaoMontador primario @click="pl.concluirInternas()">Concluir paredes internas</BotaoMontador>
            <BotaoMontador @click="pl.pararDesenho()">Desistir</BotaoMontador>
          </template>
          <template v-else-if="pl.desenhando">
            <p class="grupo__nota">Clique em cada canto, na grade de 50 mm, e feche no primeiro ponto (verde). Esc cancela a parede em andamento (as feitas ficam). Depois do Esc: clique no último ponto para continuar, ou no meio de uma linha para começar uma parede interna. Arraste qualquer ponto para girar e esticar a parede.</p>
            <label class="grupo__marca"><input v-model="pl.esquadro" type="checkbox"> Esquadro (paredes a 90°)</label>
            <BotaoMontador v-if="pl.pausado && pl.rascunho.length" @click="pl.continuarDesenho()">Continuar o contorno</BotaoMontador>
            <BotaoMontador v-if="pl.rascunho.length || pl.ativo !== null" @click="pl.voltarPonto()">Desfazer o último ponto</BotaoMontador>
            <BotaoMontador v-if="!pl.nova" @click="pl.pararDesenho()">Desistir e manter a planta</BotaoMontador>
          </template>
          <template v-else>
            <BotaoMontador @click="pl.desenharInternas()">Desenhar paredes internas</BotaoMontador>
            <BotaoMontador secundario @click="redesenhar">Redesenhar à mão</BotaoMontador>
            <p class="grupo__nota">Redesenhar recomeça as paredes; o que não couber sai.</p>
          </template>
        </section>

        <template v-if="!pl.desenhando">
        <section class="grupo">
          <h3>{{ paredeSel !== null ? `Na parede ${LETRAS[paredeSel]}` : 'Portas, janelas e pilares' }}</h3>
          <div class="grupo__opcoes">
            <button v-for="[k, r] in NA_PAREDE" :key="k" type="button" class="op op--arrasta" :aria-label="`${r}: arraste até a parede ou clique para pôr na parede ${LETRAS[paredeSel ?? 0]}`" @pointerdown="pegarNovo(k, $event)" @keydown.enter.prevent="pl.adicionarNaParede(k, paredeSel ?? 0)" @keydown.space.prevent="pl.adicionarNaParede(k, paredeSel ?? 0)">⠿ {{ r }}</button>
          </div>
          <p class="grupo__nota">Arraste até a parede do desenho, ou clique para pôr na parede {{ LETRAS[paredeSel ?? 0] }}.</p>
          <button v-for="it in itensDaParede" :key="it.id" type="button" class="item" @click="pl.selecionar(it.tipo, it.id)"><b>{{ it.rotulo }}</b><span>{{ it.det }}</span></button>
        </section>

        <section v-if="paredeSel !== null" class="grupo">
          <div class="grupo__cab">
            <h3>Pontos da parede {{ LETRAS[paredeSel] }}</h3>
            <BotaoMontador primario @click="pl.abrirPonto(paredeSel)">+ Adicionar ponto</BotaoMontador>
          </div>
          <VistaPontos :planta="pl.planta" :parede="paredeSel" clicavel @ponto="pl.abrirPonto(paredeSel, $event)" />
          <button v-for="q in pontosDaParede" :key="q.id" type="button" class="item" @click="pl.abrirPonto(paredeSel, q.id)"><b>{{ PONTOS[q.tipo].rotulo }}</b><span>{{ resumoDoPonto(pl.planta, q) }}</span></button>
          <p class="grupo__nota">{{ pontosDaParede.length ? 'Clique no ponto para ver e mudar os dados. Pontilhado amarelo: zona morta, que o móvel não cobre.' : 'Nenhum ponto nesta parede. Tomadas, interruptores, água, gás e quadro entram aqui com o tamanho e a zona morta.' }}</p>
        </section>

        <section v-if="paredeSel !== null" class="grupo">
          <h3>Cor da parede {{ LETRAS[paredeSel] }}</h3>
          <CoresParede :parede="paredeSel" />
        </section>

        <section class="grupo">
          <h3>Colunas no meio do cômodo</h3>
          <div class="grupo__opcoes">
            <button type="button" class="op op--arrasta" aria-label="Coluna: arraste até o lugar no desenho ou clique para pôr no centro do cômodo" @pointerdown="pegarNovo('coluna', $event)" @keydown.enter.prevent="pl.adicionarColuna()" @keydown.space.prevent="pl.adicionarColuna()">⠿ Coluna</button>
          </div>
          <p class="grupo__nota">Pilar solto, do chão ao teto. Arraste até o lugar no desenho, ou clique para pôr no centro.</p>
          <button v-for="c in pl.planta.colunas" :key="c.id" type="button" class="item" @click="pl.selecionar('coluna', c.id)"><b>Coluna {{ c.id.slice(1) }}</b><span>{{ c.formato === 'redonda' ? `Ø ${medida(c.largura)}` : `${medida(c.largura)} × ${medida(c.prof)}` }} {{ unidade }}</span></button>
        </section>

        <section class="grupo">
          <h3>Paredes</h3>
          <CampoMedida v-for="w in ps" :key="w.i" :rotulo="`Parede ${LETRAS[w.i]}`" :model-value="Math.round(w.comprimento)" :minimo="10" @update:model-value="pl.comprimento(w.i, $event)" @passo="(d, p) => pl.comprimento(w.i, w.comprimento + d * p)" />
          <p class="grupo__nota">A parede paralela do outro lado acompanha, para o cômodo continuar fechado.</p>
        </section>

        <section class="grupo">
          <h3>Cantos</h3>
          <div v-for="c in cantos" :key="c.i" class="canto">
            <span>Canto {{ c.rotulo }}</span>
            <input v-if="c.editavel" class="canto__input" type="text" inputmode="decimal" :value="c.graus" :aria-label="`Ângulo do canto ${c.rotulo}`" @change="digitarAngulo(c.i, $event)">
            <span v-else class="canto__calc" :title="`A parede ${LETRAS[n - 1]} fecha o cômodo: este ângulo sai das outras paredes`">{{ c.graus.toLocaleString('pt-BR') }}° calculado</span>
            <span class="canto__un" aria-hidden="true">{{ c.editavel ? '°' : '' }}</span>
            <button type="button" class="canto__tirar" :disabled="n <= 3" :title="n <= 3 ? 'O cômodo precisa de pelo menos 3 paredes' : `Tirar o canto ${c.rotulo} (as duas paredes viram uma)`" :aria-label="`Tirar o canto ${c.rotulo}`" @click="pl.removerCanto(c.i)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
          </div>
          <p class="grupo__nota">Ângulo medido por dentro do cômodo (90° é esquadro). A parede {{ LETRAS[n - 1] }} fecha o cômodo. Também dá para arrastar os cantos no desenho; duplo clique numa parede põe um canto novo.</p>
        </section>

        <section class="grupo">
          <h3>Cor de todas as paredes</h3>
          <CoresParede parede="todas" />
        </section>

        <section class="grupo">
          <h3>Geral</h3>
          <CampoMedida rotulo="Pé-direito padrão" :model-value="pl.planta.pe_direito" :minimo="500" @update:model-value="pl.geral('pe_direito', Math.min(10000, $event))" @passo="(d, p) => pl.geral('pe_direito', Math.min(10000, Math.max(500, pl.planta.pe_direito + d * p)))" />
          <CampoMedida rotulo="Espessura das paredes" :model-value="pl.planta.espessura" :minimo="50" @update:model-value="pl.geral('espessura', Math.min(600, $event))" @passo="(d, p) => pl.geral('espessura', Math.min(600, Math.max(50, pl.planta.espessura + d * p)))" />
        </section>
        </template>
      </template>
    </aside>
  </div>
</template>

<style scoped src="./planta-etapa.css"></style>

<style scoped>
.pbt { position: relative; height: calc(100% + 18px); margin: 0 -18px -18px; overflow: hidden; border-top: 1px solid var(--linha); background: var(--cartao); }
.pbt__desenho { position: absolute; inset: 0; }
.pbt__vista { position: absolute; top: 12px; left: 12px; display: flex; gap: 8px; }
.pbt__botao { font: inherit; font-size: 12px; display: inline-flex; align-items: center; gap: 4px; color: var(--texto); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); padding: 4px 8px; cursor: pointer; transition: background var(--tempo) ease, border-color var(--tempo) ease, transform var(--tempo) ease, box-shadow var(--tempo) ease; }
.pbt__botao:hover { background: var(--superficie); border-color: var(--texto-suave); transform: translateY(-1px); box-shadow: var(--sombra-botao); }
.pbt__botao:active { transform: scale(0.97); box-shadow: none; }
.pbt__botao svg { width: 14px; height: 14px; color: var(--texto-suave); }
.pbt__botao:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--anel-foco); border-color: var(--destaque); }
.pbt__dica { position: absolute; left: 12px; bottom: 12px; max-width: min(720px, calc(100% - 356px)); margin: 0; font-size: 12px; color: var(--texto-suave); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); padding: 4px 8px; pointer-events: none; }
.pbt--sem-painel .pbt__dica { max-width: min(720px, calc(100% - 24px)); }
.pbt__painel { position: absolute; top: 0; right: 0; bottom: 0; width: 320px; gap: 0; padding: 0; background: var(--cartao); border-left: 1px solid var(--linha); }
.pbt__painel .grupo { border: 0; border-bottom: 1px solid var(--linha); border-radius: 0; padding: 16px; }
@media (max-width: 900px) {
  .pbt__painel { top: auto; left: 0; width: auto; max-height: 45%; border-left: 0; border-top: 1px solid var(--linha); }
  .pbt__dica { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .pbt__botao { transition: none; }
  .pbt__botao:hover { transform: none; }
}
.grupo__cab { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.grupo__cab h3 { margin: 0; }
.op--arrasta { cursor: grab; touch-action: none; }
.op--arrasta:active { cursor: grabbing; }
.canto { display: grid; grid-template-columns: 1fr 80px 16px 28px; align-items: center; gap: 8px; font-size: 13px; }
.canto__tirar { font: inherit; display: inline-flex; align-items: center; justify-content: center; line-height: 1; width: 28px; height: 28px; color: var(--texto-suave); background: transparent; border: 1px solid transparent; border-radius: var(--raio-pequeno); cursor: pointer; transition: background var(--tempo) ease, color var(--tempo) ease, border-color var(--tempo) ease; }
.canto__tirar svg { width: 14px; height: 14px; }
.canto__tirar:hover:not(:disabled) { color: var(--erro); background: var(--erro-suave); border-color: var(--erro); }
.canto__tirar:active:not(:disabled) { transform: scale(0.94); }
.canto__tirar:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--anel-foco); }
.canto__tirar:disabled { opacity: var(--opacidade-desabilitado); cursor: not-allowed; }
.canto__input { font: inherit; font-size: 13px; text-align: right; color: var(--texto); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); padding: 4px 8px; transition: background var(--tempo) ease, border-color var(--tempo) ease, box-shadow var(--tempo) ease; }
.canto__input:hover { background: var(--superficie); border-color: var(--texto-suave); }
.canto__input:focus-visible { outline: none; border-color: var(--destaque); box-shadow: 0 0 0 3px var(--anel-foco); }
.canto__calc { grid-column: 2 / 4; font-size: 12px; color: var(--texto-suave); text-align: right; }
.canto__un { color: var(--texto-suave); }
@media (prefers-reduced-motion: reduce) {
  .canto__input { transition: none; }
}
</style>
