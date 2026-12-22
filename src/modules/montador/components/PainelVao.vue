<script setup>
// "Montar no vão": largura das colunas e fundo do móvel, o mapa dos módulos e, para os módulos marcados,
// juntar ou dividir, a frente (porta, gavetas...) e o que vai dentro (prateleiras, cabideiro),
// cada item com as suas medidas. Cada clique já aplica; Ctrl+Z desfaz.
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { dentroDe, maximoDeslizantes, vaoDe } from '../nucleo/vaos.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import BotaoMontador from './BotaoMontador.vue'
import CampoMedida from './CampoMedida.vue'
import { marcadasDoVao } from './marcadasDoVao.js'
import { abertos } from './GrupoPainel.vue'

const props = defineProps({
  /** Prévia da caixa ainda inteira ({ projeto, el, v }): o primeiro clique separa a caixa em chapas e aplica. */
  previa: { type: Object, default: null },
})
const store = useProjetoStore()
// Depois do primeiro clique a caixa já virou chapas: o mapa passa a ler o projeto de verdade.
const naPrevia = computed(() => !!props.previa && store.ativo?.tipo !== 'painel')
const projeto = computed(() => (naPrevia.value ? props.previa.projeto : store.projeto))
const v = computed(() => (naPrevia.value ? props.previa.v : vaoDe(store.projeto.elementos, store.ativo)))
// Fica fora da instância: a caixa que vira chapas troca de painel, mas os módulos marcados seguem.
const marcadas = marcadasDoVao
const FRENTES = [['aberto', 'Sem frente'], ['porta', 'Porta'], ['p2', '2 portas'], ['pc', 'Basculante'], ['gav', 'Gavetas']]
const LARGURA_MAPA = 220
const ALTURA_MAPA = 300
const mm = (x) => Math.round(x).toLocaleString('pt-BR')

watch(() => store.ativo?.id, () => (marcadas.value = []))

/** Escala do mapa para caber na largura do painel. */
const escala = computed(() => {
  if (!v.value) return 1
  const { V } = v.value
  return Math.min(LARGURA_MAPA / (V.x1 - V.x0), ALTURA_MAPA / (V.y1 - V.y0))
})

/** Posição do módulo no mapa (y para cima, como no móvel). */
function estiloCelula(r) {
  const s = escala.value, { V } = v.value
  return { left: `${(r.a - V.x0) * s}px`, bottom: `${(r.c - V.y0) * s}px`, width: `${(r.b - r.a) * s - 2}px`, height: `${(r.d - r.c) * s - 2}px` }
}

const elementosDe = (ids) => ids.map((id) => projeto.value.elementos.find((o) => o.id === id)).filter(Boolean)

/** Frente atual do módulo: aberto, porta (com o lado), p2, pc ou gav (com a quantidade). */
function frenteDe(r) {
  const els = elementosDe(r.fills)
  const gav = els.find((o) => o.tipo === 'gavetas')
  if (gav) return { modo: 'gav', G: gav.G }
  if (els.length > 1) return { modo: 'p2' }
  const lado = els[0]?.cfgPortas?.[0]?.lado
  if (!els.length) return { modo: 'aberto' }
  return lado === 'cima' ? { modo: 'pc' } : { modo: 'porta', lado: lado === 'direita' ? 'direita' : 'esquerda' }
}

/** Rótulo do módulo no mapa: frente, prateleiras e cabideiro. */
function rotulo(r) {
  const f = frenteDe(r)
  const frente = { aberto: '', porta: f.lado === 'direita' ? 'Porta →' : 'Porta ←', p2: '2 portas', pc: 'Basc.', gav: `${f.G} gav.` }[f.modo]
  const gi = elementosDe(r.internas)[0]
  return [frente, gi ? `${gi.G} ${gi.bandeja ? 'desl.' : 'gav. int.'}` : '', r.cabides.length ? 'Cabide' : '', r.soltas.length ? `${r.soltas.length} prat.` : ''].filter(Boolean).join(' · ') || 'Aberto'
}

/** Marca ou desmarca um módulo. */
const alternar = (i) => (marcadas.value = marcadas.value.includes(i) ? marcadas.value.filter((x) => x !== i) : [...marcadas.value, i])

/** Marca de uma vez os módulos dados; se já estavam todos marcados, desmarca. */
function marcarVarios(idx) {
  const todos = idx.every((i) => marcadas.value.includes(i))
  marcadas.value = todos ? marcadas.value.filter((i) => !idx.includes(i)) : [...new Set([...marcadas.value, ...idx])]
}

/** Colunas do vão, com o título em cima do mapa. */
const colunas = computed(() => (v.value ? v.value.vaos.map(([a, b], k) => ({ k, a, b, idx: v.value.celulas.map((r, i) => (r.a > a - 1 && r.b < b + 1 ? i : -1)).filter((i) => i >= 0) })) : []))

/** Linhas que se repetem em mais de uma coluna, com o título à esquerda. */
const linhas = computed(() => {
  if (!v.value || v.value.vaos.length < 2) return []
  const chave = (r) => `${Math.round(r.c / 5)}-${Math.round(r.d / 5)}`
  const grupos = new Map()
  v.value.celulas.forEach((r, i) => grupos.set(chave(r), [...(grupos.get(chave(r)) || []), i]))
  return [...grupos.values()].filter((idx) => idx.length > 1).map((idx) => ({ c: v.value.celulas[idx[0]].c, d: v.value.celulas[idx[0]].d, idx })).sort((p, q) => q.c - p.c)
})
const estiloColuna = (c) => ({ left: `${(c.a - v.value.V.x0) * escala.value}px`, width: `${(c.b - c.a) * escala.value - 2}px` })
const estiloLinha = (l) => ({ bottom: `${(l.c - v.value.V.y0) * escala.value}px`, height: `${(l.d - l.c) * escala.value - 2}px` })

/** Larguras internas das colunas, em mm. */
const larguras = computed(() => (v.value ? v.value.vaos.map(([a, b]) => Math.round(b - a)) : []))

/** Aplica no vão; com a caixa ainda inteira, separa em chapas antes (o mapa é o mesmo da prévia). */
function montar(oque, n, celulas) {
  if (naPrevia.value) {
    if (!store.separarCaixa(props.previa.el.id)) return
    abertos().vao = true
  }
  store.montarNoVao(oque, n, celulas)
}

/** Muda a largura de uma coluna; a última (ou a anterior, se for a última) compensa. */
function mudarLargura(k, w) {
  const ws = [...larguras.value]
  const outra = k === ws.length - 1 ? k - 1 : ws.length - 1
  ws[outra] += ws[k] - w
  ws[k] = w
  montar('larguras', ws)
}

/** Faz a mudança e mantém marcados os módulos que ficaram no lugar dos que estavam marcados. */
function mantendo(acao) {
  const antes = marcadas.value.map((i) => v.value.celulas[i]).filter(Boolean)
  acao()
  // Folga de uma chapa: ao juntar, o meio do módulo novo cai onde estava a prateleira tirada.
  const f = (v.value?.e || 18) + 2
  const dentro = (r, q) => (r.a + r.b) / 2 > q.a - f && (r.a + r.b) / 2 < q.b + f && (r.c + r.d) / 2 > q.c - f && (r.c + r.d) / 2 < q.d + f
  marcadas.value = (v.value?.celulas || []).map((r, i) => (antes.some((q) => dentro(r, q)) ? i : -1)).filter((i) => i >= 0)
}

const um = computed(() => (v.value && marcadas.value.length ? v.value.celulas[marcadas.value[0]] : null))
const titulo = computed(() => {
  if (!um.value) return ''
  if (marcadas.value.length > 1) return `${marcadas.value.length} módulos marcados`
  const r = um.value
  return `Módulo da coluna ${r.coluna + 1} · ${mm(r.b - r.a)} × ${mm(r.d - r.c)} mm`
})
const frente = computed(() => (um.value ? frenteDe(um.value) : { modo: 'aberto' }))
const dentro = computed(() => (um.value ? dentroDe(projeto.value, v.value, um.value) : null))
const mostrarPrat = ref(false)
/** Quantidades de prateleira deslizante que cabem na altura do módulo. */
const niveisDeslizantes = computed(() => (um.value ? Array.from({ length: Math.max(0, maximoDeslizantes(um.value)) }, (_, i) => [i + 1, String(i + 1)]) : []))
watch(() => marcadas.value.join(), () => (mostrarPrat.value = false))

/** Junta os módulos marcados num só (precisam formar um retângulo). */
const juntar = () => mantendo(() => montar('regiao', { modo: 'aberto', juntar: true }, marcadas.value))

/** Divide cada módulo marcado em n módulos na altura. */
const dividir = (n) => mantendo(() => montar('regiao', { modo: 'mod', N: n }, marcadas.value))

/** Põe divisórias no módulo marcado: vira n módulos lado a lado. */
const dividirLargura = (n) => mantendo(() => montar('regiao', { modo: 'col', N: n }, marcadas.value))

/** Menor módulo que o mapa deixa criar ao dividir (largura ou altura útil, em mm). */
const MODULO_MIN = 150

/** Dividir os marcados em n deixa todo módulo com pelo menos MODULO_MIN? (eixo 'altura' ou 'largura') */
function cabeDividir(n, eixo) {
  const e = v.value?.e || 18
  return marcadas.value.every((i) => {
    const r = v.value.celulas[i]
    const t = eixo === 'altura' ? r.d - r.c : r.b - r.a
    return !r || (t - (n - 1) * e) / n >= MODULO_MIN
  })
}

/** Troca a frente dos módulos marcados (cada um com a sua). */
function mudarFrente(modo, extra = {}) {
  const lado = extra.lado || frente.value.lado || 'esquerda'
  const m = modo === 'porta' ? (lado === 'direita' ? 'pd' : 'pe') : modo
  const G = extra.G || frente.value.G || 3
  mantendo(() => montar('regiao', { modo: m, G, juntar: false }, marcadas.value))
}

/** Muda o que vai dentro dos módulos marcados (prateleiras e cabideiro). */
const mudarDentro = (patch) => mantendo(() => montar('dentro', patch, marcadas.value))

/** Altura padrão do cabideiro: sobra lugar para um maleiro em cima quando o módulo é alto. */
const cabidePadrao = (r) => Math.round(r.d - r.c > 1900 ? r.c + 1700 : r.d - 80)
</script>

<template>
  <section v-if="v" class="vao">
    <div class="vao__bloco">
      <div v-if="v.vaos.length > 1" class="vao__larguras">
        <CampoMedida v-for="(w, k) in larguras" :key="k" :rotulo="`Largura da coluna ${k + 1}`" :model-value="w" :minimo="100" @update:model-value="mudarLargura(k, $event)" @passo="(dir, p) => mudarLargura(k, w + dir * p)" />
      </div>
      <OpcoesBotoes rotulo="Fundo" :opcoes="[[0, 'Sem fundo'], [1, 'Fundo HDF 3 mm']]" :model-value="v.fundos.length ? 1 : 0" @update:model-value="montar('fundo', $event)" />
    </div>

    <span class="vao__rotulo">Módulos</span>
    <p class="vao__info">Clique num módulo para configurar. Shift soma; o título marca a coluna ou a linha.</p>
    <div class="vao__grade">
      <button type="button" class="vao__todos" title="Marcar todos" @click="marcarVarios(v.celulas.map((_, i) => i))">Todos</button>
      <div class="vao__titulos" :style="{ width: `${(v.V.x1 - v.V.x0) * escala}px` }">
        <button v-for="c in colunas" :key="c.k" type="button" class="vao__titulo" :aria-pressed="c.idx.every((i) => marcadas.includes(i))" :style="estiloColuna(c)" :title="`Marcar a coluna ${c.k + 1}`" @click="marcarVarios(c.idx)">{{ (c.b - c.a) * escala >= 48 ? `Col. ${c.k + 1}` : c.k + 1 }}</button>
      </div>
      <div class="vao__linhas" :style="{ height: `${(v.V.y1 - v.V.y0) * escala}px` }">
        <button v-for="(l, j) in linhas" :key="j" type="button" class="vao__titulo vao__titulo--linha" :aria-pressed="l.idx.every((i) => marcadas.includes(i))" :style="estiloLinha(l)" :title="`Marcar a linha ${j + 1}`" @click="marcarVarios(l.idx)">{{ j + 1 }}</button>
      </div>
      <div class="vao__mapa" :style="{ width: `${(v.V.x1 - v.V.x0) * escala}px`, height: `${(v.V.y1 - v.V.y0) * escala}px` }">
        <button v-for="(r, i) in v.celulas" :key="i" type="button" class="vao__celula" :aria-pressed="marcadas.includes(i)" :style="estiloCelula(r)" :title="`${mm(r.b - r.a)} × ${mm(r.d - r.c)} mm`" @click="$event.shiftKey || $event.ctrlKey || $event.metaKey ? alternar(i) : (marcadas = marcadas.length === 1 && marcadas[0] === i ? [] : [i])">{{ rotulo(r) }}</button>
      </div>
    </div>

    <div v-if="um" class="vao__modulo">
      <div class="vao__cabeca">
        <strong>{{ titulo }}</strong>
        <BotaoMontador invisivel @click="marcadas = []">Fechar</BotaoMontador>
      </div>
      <p v-if="marcadas.length > 1" class="vao__info">Os valores são do primeiro módulo; o que você mudar vale para todos os marcados.</p>

      <div v-if="marcadas.length > 1" class="vao__linha">
        <BotaoMontador @click="juntar">Juntar em um</BotaoMontador>
      </div>
      <div class="vao__linha">
        <span class="vao__mini vao__mini--fixo">Dividir na altura em</span>
        <BotaoMontador v-for="n in [2, 3, 4]" :key="n" pequeno :disabled="!cabeDividir(n, 'altura')" :title="cabeDividir(n, 'altura') ? '' : `Cada módulo ficaria com menos de ${MODULO_MIN} mm de altura`" @click="dividir(n)">{{ n }}</BotaoMontador>
      </div>
      <div class="vao__linha">
        <span class="vao__mini vao__mini--fixo">Dividir na largura em</span>
        <BotaoMontador v-for="n in [2, 3, 4]" :key="n" pequeno :disabled="!cabeDividir(n, 'largura')" :title="cabeDividir(n, 'largura') ? '' : `Cada módulo ficaria com menos de ${MODULO_MIN} mm de largura`" @click="dividirLargura(n)">{{ n }}</BotaoMontador>
      </div>

      <span class="vao__rotulo">Frente</span>
      <OpcoesBotoes rotulo="Frente" :opcoes="FRENTES" :model-value="frente.modo" @update:model-value="mudarFrente($event)" />
      <OpcoesBotoes v-if="frente.modo === 'porta'" rotulo="Lado da dobradiça" :opcoes="[['esquerda', 'Abre à esquerda'], ['direita', 'Abre à direita']]" :model-value="frente.lado" @update:model-value="mudarFrente('porta', { lado: $event })" />
      <OpcoesBotoes v-if="frente.modo === 'gav'" rotulo="Quantas gavetas" :opcoes="[1, 2, 3, 4, 5].map((n) => [n, `${n} gav.`])" :model-value="frente.G" @update:model-value="mudarFrente('gav', { G: $event })" />

      <span class="vao__rotulo">Dentro</span>
      <div v-if="dentro.desl" class="vao__item">
        <div class="vao__cabeca"><span>Prateleiras deslizantes</span><BotaoMontador invisivel @click="mudarDentro({ desl: null })">Tirar</BotaoMontador></div>
        <OpcoesBotoes rotulo="Quantas prateleiras deslizantes" :opcoes="niveisDeslizantes" :model-value="dentro.desl" @update:model-value="mudarDentro({ desl: $event })" />
        <p class="vao__info">Uma a cada {{ mm(dentro.altura / dentro.desl) }} mm. Um clique abre a porta e puxa as prateleiras.</p>
      </div>
      <div v-if="dentro.gavInt" class="vao__item">
        <div class="vao__cabeca"><span>Gavetas internas (atrás da porta)</span><BotaoMontador invisivel @click="mudarDentro({ gavInt: null })">Tirar</BotaoMontador></div>
        <OpcoesBotoes rotulo="Quantas gavetas internas" :opcoes="[1, 2, 3, 4].map((n) => [n, String(n)])" :model-value="dentro.gavInt" @update:model-value="mudarDentro({ gavInt: $event })" />
      </div>
      <div v-if="dentro.cabide != null" class="vao__item">
        <div class="vao__cabeca"><span>Cabideiro</span><BotaoMontador invisivel @click="mudarDentro({ cabide: null })">Tirar</BotaoMontador></div>
        <CampoMedida rotulo="Altura do chão" :model-value="dentro.cabide" :minimo="0" @update:model-value="mudarDentro({ cabide: $event })" @passo="(dir, p) => mudarDentro({ cabide: dentro.cabide + dir * p })" />
        <p class="vao__info">{{ mm(dentro.cabide - dentro.c) }} mm para pendurar; {{ mm(dentro.d - dentro.cabide) }} mm até o topo do módulo.</p>
      </div>
      <div v-if="dentro.N || mostrarPrat" class="vao__item">
        <div class="vao__cabeca"><span>Prateleiras{{ dentro.cabide != null ? ' (acima do cabideiro)' : '' }}</span><BotaoMontador invisivel @click="mudarDentro({ N: 0, espMin: null })">Tirar</BotaoMontador></div>
        <OpcoesBotoes rotulo="Quantidade" :opcoes="[1, 2, 3, 4, 5, 6].map((n) => [n, String(n)])" :model-value="dentro.espMin ? null : dentro.N" @update:model-value="mudarDentro({ N: $event, espMin: null })" />
        <CampoMedida rotulo="Ou: espaço mínimo entre elas" :model-value="dentro.espMin || dentro.espaco || 0" :minimo="60" @update:model-value="mudarDentro({ espMin: $event })" @passo="(dir, p) => mudarDentro({ espMin: Math.max(60, (dentro.espMin || dentro.espaco || 250) + dir * p) })" />
        <p class="vao__info">{{ dentro.N ? `${dentro.N} ${dentro.N === 1 ? 'prateleira' : 'prateleiras'}, ${mm(dentro.espaco)} mm entre elas` : 'Nenhuma prateleira cabe com esse espaço' }}{{ dentro.espMin ? ` (pelo mínimo de ${mm(dentro.espMin)} mm)` : '' }}.</p>
      </div>
      <div class="vao__linha">
        <BotaoMontador v-if="!dentro.N && !mostrarPrat" @click="mostrarPrat = true; mudarDentro({ N: 1, espMin: null })">+ Prateleiras</BotaoMontador>
        <BotaoMontador v-if="dentro.cabide == null" @click="mudarDentro({ cabide: cabidePadrao(um) })">+ Cabideiro</BotaoMontador>
        <BotaoMontador v-if="!dentro.desl" :disabled="!niveisDeslizantes.length" title="Entram no lugar do que está dentro do módulo" @click="mudarDentro({ desl: Math.min(3, niveisDeslizantes.length) })">+ Prateleiras deslizantes</BotaoMontador>
        <BotaoMontador v-if="!dentro.gavInt" @click="mudarDentro({ gavInt: 2 })">+ Gavetas internas</BotaoMontador>
      </div>
    </div>
  </section>
</template>

<style scoped>
.vao {
  display: grid;
  gap: 8px;
}
.vao__bloco,
.vao__modulo,
.vao__item {
  display: grid;
  gap: 8px;
}
.vao__modulo {
  padding: 10px;
  border: 1px solid var(--destaque);
  border-radius: var(--raio);
  background: var(--cartao);
}
.vao__item {
  padding: 8px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.vao__cabeca {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: var(--texto);
}
.vao__linha {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.vao__mini {
  font-size: 12px;
  color: var(--texto-suave);
}
.vao__mini--fixo {
  flex: 1;
  white-space: nowrap;
}
.vao__info {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 0;
}
.vao__rotulo {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 4px 0 -4px;
}
.vao__grade {
  display: grid;
  grid-template-columns: 22px auto;
  grid-template-rows: 22px auto;
  gap: 4px;
  justify-content: start;
}
.vao__titulos,
.vao__linhas {
  position: relative;
}
.vao__titulo,
.vao__todos {
  position: absolute;
  font: inherit;
  font-size: 10px;
  color: var(--texto-suave);
  background: var(--fundo);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  margin: 1px;
  height: 20px;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease;
}
.vao__todos {
  position: static;
  width: 20px;
  padding: 0;
  font-size: 8px;
}
.vao__titulo--linha {
  width: 20px;
  height: auto;
}
.vao__titulo:hover,
.vao__todos:hover {
  background: var(--montador-hover);
  color: var(--texto);
}
.vao__titulo[aria-pressed='true'] {
  color: var(--destaque);
  border-color: var(--destaque);
  background: var(--destaque-suave);
}
.vao__larguras {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.vao__mapa {
  position: relative;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.vao__celula {
  position: absolute;
  font: inherit;
  font-size: 10px;
  line-height: 1.2;
  color: var(--texto-suave);
  background: var(--cartao);
  border: 1px dashed var(--linha);
  margin: 1px;
  padding: 2px;
  overflow: hidden;
  cursor: pointer;
  transition: background var(--tempo) ease, border-color var(--tempo) ease, color var(--tempo) ease;
}
.vao__celula:hover {
  background: var(--montador-hover);
  color: var(--texto);
}
.vao__celula[aria-pressed='true'] {
  color: var(--destaque);
  background: var(--destaque-suave);
  border: 1px solid var(--destaque);
}
@media (prefers-reduced-motion: reduce) {
  .vao__celula,
  .vao__titulo,
  .vao__todos {
    transition: none;
  }
}
</style>
