<script setup>
// Modal do ponto da parede: tipo, modelo, as quatro distâncias como se mede na obra (até a parede esquerda,
// a direita, o chão e o teto), zona morta em volta e quanto sai da parede, com a prévia da parede ao lado.
// Valor que faria o ponto sair da parede é recusado: o anterior fica e o aviso diz o porquê.
import { computed, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { usePlantaStore } from '../stores/planta.js'
import { COR_PONTO, PONTOS, novoId } from '../nucleo/desenhoPlanta.js'
import { LETRAS } from '../nucleo/planta.js'
import { arrastarPonto, conferir, distancias, duplicarPonto, mudarDistancia, mudarTamanho, pontoDoRascunho, rascunhoDoPonto } from '../nucleo/pontosParede.js'
import CampoMedida from './CampoMedida.vue'
import VistaPontos from './VistaPontos.vue'

const pl = usePlantaStore()
const alvo = pl.janelaPonto
const salvo = alvo.id ? pl.planta.pontos.find((q) => q.id === alvo.id) : null
const r = ref(alvo.rascunho || rascunhoDoPonto(pl.planta, alvo.parede, salvo))
const erro = ref('')
const campoErrado = ref('')
const novo = !salvo
const d = computed(() => distancias(pl.planta, r.value))
const tipo = computed(() => PONTOS[r.value.tipo])
const fmt = (v) => Math.round(v).toLocaleString('pt-BR')
const LADOS = [['esq', 'Até a parede esquerda'], ['dir', 'Até a parede direita'], ['chao', 'Até o chão'], ['teto', 'Até o teto']]

/** Aplica o resultado de uma conta: guarda o rascunho, ou recusa com o aviso e marca o campo. */
function aplicar(res, campo = '') {
  if (res.erro) {
    erro.value = res.erro
    campoErrado.value = campo
    return false
  }
  r.value = res.rascunho
  erro.value = ''
  campoErrado.value = ''
  return true
}

/** Troca uma das quatro distâncias (as outras bordas ficam onde estão). */
const distancia = (lado, v) => aplicar(mudarDistancia(pl.planta, r.value, lado, Math.round(v)), lado)

/** Escolhe um modelo: preenche o tamanho e quanto sai, mantendo o centro. */
function modelo(m) {
  if (aplicar(mudarTamanho(pl.planta, r.value, m.L, m.A), 'modelo')) r.value = { ...r.value, sai: m.sai, variante: m.id }
}

/** Troca o tipo: vem o primeiro modelo e a zona morta do tipo (no ponto novo, a altura de costume); se não couber, vai para ela. */
function trocarTipo(k) {
  const t = PONTOS[k], m = t.modelos[0]
  const base = { ...r.value, tipo: k, L: m.L, A: m.A, sai: m.sai, zona: t.zona, variante: m.id, ...(novo ? { y: t.y } : {}) }
  const res = conferir(pl.planta, base)
  aplicar(res.erro ? conferir(pl.planta, { ...base, y: t.y }) : res, 'tipo')
}

const guias = ref([])
const cotas = ref([])
/** Arraste na prévia (ou setas): o ponto encaixa nas guias e os campos acompanham; posição que não cabe é ignorada. */
function arrastar({ x, y, tol, encaixar, teclado }) {
  const res = arrastarPonto(pl.planta, r.value, x, y, tol, encaixar)
  if (res.erro) return teclado && aplicar(res)
  r.value = res.rascunho
  erro.value = ''
  campoErrado.value = ''
  guias.value = res.guias
  cotas.value = res.cotas
}
/** Solta o ponto: as guias somem. */
const soltar = () => { guias.value = []; cotas.value = [] }

/** Zona morta e saída: só números dentro do limite do contrato. */
const limitar = (campo, v, max) => { r.value = { ...r.value, [campo]: Math.max(0, Math.min(max, Math.round(v))) } }

/** Guarda o ponto na planta e fecha. */
function salvar() {
  if (!aplicar(conferir(pl.planta, r.value))) return
  pl.salvarPonto(pontoDoRascunho(r.value, r.value.id || novoId(pl.planta, 'q')))
}

/** Guarda este ponto e já abre outro igual ao lado (mesmo tipo, tamanho e altura), sem sair do modal. */
function duplicar() {
  if (!aplicar(conferir(pl.planta, r.value))) return
  const ponto = pontoDoRascunho(r.value, r.value.id || novoId(pl.planta, 'q'))
  const res = duplicarPonto(pl.planta, { ...r.value, id: ponto.id })
  if (!aplicar(res)) return
  pl.duplicarPonto(ponto, res.rascunho)
}

/** Tira o ponto, depois de confirmar. */
async function tirar() {
  const ok = await confirmar({ titulo: 'Tirar este ponto?', texto: `${tipo.value.rotulo} da parede ${LETRAS[alvo.parede]} sai da planta.`, botao: 'Tirar o ponto', perigo: true })
  if (ok) pl.tirarPonto(alvo.id)
}
</script>

<template>
  <JanelaModal :titulo="novo ? `Novo ponto na parede ${LETRAS[alvo.parede]}` : `${tipo.rotulo} da parede ${LETRAS[alvo.parede]}`" subtitulo="Meça da borda do ponto até cada parede, o chão e o teto." tela sobre-tela-cheia @fechar="pl.fecharPonto()">
    <div class="jpt">
      <div class="jpt__previa">
        <VistaPontos :planta="pl.planta" :parede="alvo.parede" :rascunho="r" arrastavel grande :guias="guias" :cotas="cotas" @arrastar="arrastar" @soltar="soltar" />
        <p class="jpt__nota">Arraste o ponto na parede: ele encaixa no alinhamento dos outros pontos, dos vãos e das alturas de costume, e no mesmo espaçamento dos vizinhos (Shift solta o encaixe). As setas movem 10 mm.</p>
        <p class="jpt__tam">Tamanho: <b>{{ fmt(r.L) }} × {{ fmt(r.A) }} mm</b>, sai {{ fmt(r.sai) }} mm da parede{{ r.zona ? `, zona morta de ${fmt(r.zona)} mm em volta` : '' }}.</p>
        <p class="jpt__regra">{{ tipo.regra }}</p>
      </div>
      <div class="jpt__campos">
        <fieldset class="jpt__grupo" :class="{ 'jpt__grupo--erro': campoErrado === 'tipo' }">
          <legend>Tipo</legend>
          <div class="jpt__chips">
            <button v-for="(t, k) in PONTOS" :key="k" type="button" class="jpt__chip" :aria-pressed="r.tipo === k" @click="trocarTipo(k)"><i :style="{ background: `var(${COR_PONTO[k]})` }">{{ t.sigla }}</i>{{ t.rotulo }}</button>
          </div>
        </fieldset>
        <fieldset class="jpt__grupo" :class="{ 'jpt__grupo--erro': campoErrado === 'modelo' }">
          <legend>Modelo</legend>
          <div class="jpt__chips">
            <button v-for="m in tipo.modelos" :key="m.id" type="button" class="jpt__chip" :aria-pressed="r.variante === m.id" @click="modelo(m)">{{ m.rotulo }} <small>{{ m.L }} × {{ m.A }}</small></button>
          </div>
          <p class="jpt__nota">O modelo só preenche o tamanho. Medidas de referência: confira na obra.</p>
        </fieldset>
        <div class="jpt__grade">
          <CampoMedida v-for="[k, rot] in LADOS" :key="k" :rotulo="rot" :model-value="Math.round(d[k])" :minimo="0" :erro="campoErrado === k" @update:model-value="distancia(k, $event)" @passo="(dir, p) => distancia(k, d[k] + dir * p)" />
          <CampoMedida rotulo="Zona morta em volta" :model-value="r.zona" :minimo="0" @update:model-value="limitar('zona', $event, 1000)" @passo="(dir, p) => limitar('zona', r.zona + dir * p, 1000)" />
          <CampoMedida rotulo="Sai da parede" :model-value="r.sai" :minimo="0" @update:model-value="limitar('sai', $event, 500)" @passo="(dir, p) => limitar('sai', r.sai + dir * p, 500)" />
        </div>
        <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
      </div>
    </div>
    <template #rodape>
      <button v-if="!novo" class="btn bd jpt__tirar" type="button" @click="tirar">Tirar o ponto</button>
      <button class="btn bg" type="button" @click="pl.fecharPonto()">Cancelar</button>
      <button class="btn bg" type="button" title="Guarda este ponto e abre outro igual ao lado" @click="duplicar">Duplicar</button>
      <button class="btn bp" type="button" @click="salvar">{{ novo ? 'Adicionar ponto' : 'Salvar' }}</button>
    </template>
  </JanelaModal>
</template>

<style scoped>
.jpt { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(340px, 1fr); gap: 20px; align-items: start; }
.jpt__previa { display: grid; gap: 8px; position: sticky; top: 0; }
.jpt__tam, .jpt__regra, .jpt__nota { margin: 0; font-size: 13px; color: var(--texto-suave); }
.jpt__tam b { color: var(--texto); font-weight: 600; }
.jpt__campos { display: grid; gap: 14px; }
.jpt__grupo { margin: 0; padding: 0; border: 0; display: grid; gap: 6px; }
.jpt__grupo legend { font-size: 13px; font-weight: 600; margin-bottom: 6px; padding: 0; }
.jpt__grupo--erro .jpt__chip[aria-pressed='true'] { border-color: var(--erro); }
.jpt__chips { display: flex; flex-wrap: wrap; gap: 6px; }
.jpt__chip { font: inherit; font-size: 13px; display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; color: var(--texto); background: var(--cartao); border: 1px solid var(--linha); border-radius: var(--raio-pequeno); cursor: pointer; transition: background var(--tempo) ease, border-color var(--tempo) ease, transform var(--tempo) ease, box-shadow var(--tempo) ease; }
.jpt__chip i { font-style: normal; font-size: 10px; font-weight: 600; color: var(--sobre-destaque); border-radius: var(--raio-pequeno); padding: 1px 4px; }
.jpt__chip small { color: var(--texto-suave); font-size: 12px; }
.jpt__chip:hover { background: var(--superficie); border-color: var(--destaque); transform: translateY(-1px); box-shadow: var(--sombra-botao); }
.jpt__chip:active { transform: translateY(0); box-shadow: none; }
.jpt__chip:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--anel-foco); border-color: var(--destaque); }
.jpt__chip[aria-pressed='true'] { border-color: var(--destaque); color: var(--destaque); font-weight: 600; }
.jpt__grade { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.jpt__tirar { margin-right: auto; }
@media (max-width: 800px) {
  .jpt { grid-template-columns: 1fr; }
  .jpt__previa { position: static; }
}
@media (prefers-reduced-motion: reduce) {
  .jpt__chip { transition: none; }
  .jpt__chip:hover { transform: none; }
}
</style>
