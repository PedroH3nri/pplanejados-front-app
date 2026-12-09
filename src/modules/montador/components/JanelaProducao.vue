<script setup>
// Janela "Produção e montagem": plano de corte, custo com margem, marcenaria e a entrada do plano de montagem.
import { medidas } from '@/services/medidas'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useProjetoStore } from '../stores/projeto.js'
import { GRUPOS, nomeGrupo, NOME_MATERIAL } from '../nucleo/custo.js'
import { TEXTURAS_PADRAO } from '../nucleo/catalogo.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import BotaoMontador from './BotaoMontador.vue'
import AbaMarcenaria from './AbaMarcenaria.vue'

const store = useProjetoStore()
// Custo e margem só para quem vê custos (vendas vê o preço no orçamento).
const veCustos = useSessaoStore().pode('ver_custos')
const abas = [['corte', 'Plano de corte'], ...(veCustos ? [['custo', 'Custo e preço']] : []), ['marcenaria', 'Marcenaria'], ['montagem', 'Plano de montagem']]
if (!veCustos && store.producao.aba === 'custo') store.producao.aba = 'corte'
const fechar = ref(null)
// O plano de montagem acontece no próprio 3D: a aba fecha a janela e abre o passo a passo.
watch(() => store.producao.aba, (aba, antes) => {
  if (aba !== 'montagem') return
  store.producao.aba = antes
  store.abrirMontagem()
})
const contagem = computed(() => ({ corte: store.calculo.pecas.length, marcenaria: store.calculo.pecas.length }))
const grupoSel = ref(null)
const textos = ref({})

const calc = computed(() => store.calculo)
const fmt = (v, casas = 0) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const cod = (n) => `P${String(n).padStart(2, '0')}`
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

const chapas = computed(() => calc.value.plano.flatMap((g) => g.chapas))
const resumo = computed(() => {
  const todas = chapas.value, pecas = calc.value.pecas
  const areaP = pecas.reduce((a, p) => a + p.c * p.l, 0), areaC = todas.reduce((a, c) => a + c.L * c.A, 0)
  const fita = 1.1 * pecas.reduce((a, p) => a + p.fita, 0) / 1000
  const n = (o) => todas.filter((c) => c.origem === o).length
  return [
    [String(n('comprar')), n('comprar') === 1 ? 'chapa para comprar' : 'chapas para comprar'],
    [String(n('chapa')), n('chapa') === 1 ? 'chapa do estoque' : 'chapas do estoque'],
    [String(n('retalho')), n('retalho') === 1 ? 'retalho usado' : 'retalhos usados'],
    [`${areaC ? Math.round(100 * areaP / areaC) : 0}%`, 'aproveitamento'],
    [`${fmt(fita, 1)} m`, 'fita de borda (+10%)'],
  ]
})
const grupo = computed(() => calc.value.plano.find((g) => g.k === grupoSel.value) || calc.value.plano[0])
const pecasDe = (g) => calc.value.pecas.filter((p) => g.pecas.includes(p.n))
const porNumero = computed(() => Object.fromEntries(calc.value.pecas.map((p) => [p.n, p])))
const chapasDoGrupo = computed(() => (grupo.value ? grupo.value.chapas.slice().sort((a, b) => b.L * b.A - a.L * a.A) : []))
const titulo = (c, i) => `Chapa ${i + 1}: ${c.origem === 'comprar' ? 'nova, comprar' : c.origem === 'retalho' ? 'retalho do estoque' : 'inteira do estoque'}`
const estilo = (c, q) => ({ left: `${100 * q.x / c.L}%`, top: `${100 * q.y / c.A}%`, width: `${100 * q.w / c.L}%`, height: `${100 * q.h / c.A}%` })
const nomeTex = (t) => (t === 'padrao' ? 'branco' : TEXTURAS_PADRAO.find((x) => x.id === t)?.nome || t)
const estoque = computed(() => store.estoque.map((s) => {
  const usados = chapas.value.filter((c) => c.sid === s.id).length
  return { id: s.id, nome: `${s.tipo === 'chapa' ? 'Chapa' : 'Retalho'} ${NOME_MATERIAL[s.mat]} ${s.esp} mm ${nomeTex(s.tex)}`, info: `${medidas(s.L, s.A)} · ${s.qtd} em estoque · ${s.local}`, uso: usados ? `Usa ${usados}` : 'Não usa', usa: usados > 0 }
}))

const secoes = computed(() => GRUPOS.map((g) => {
  const ls = calc.value.linhas.filter((l) => l.grupo === g)
  return { nome: g, total: ls.reduce((a, l) => a + l.total, 0), linhas: ls }
}).filter((s) => s.linhas.length))
const totais = computed(() => {
  const p = calc.value.preco
  return [['Custo total', brl(p.custo)], ['Preço de venda', brl(p.preco), true], ['Indicação', brl(p.indicacao)], ['Lucro', brl(p.lucro)], ['Margem final', `${fmt(p.margem_final, 1)}%`]]
})
const CAMPOS_PRECO = [['margem', 'Margem desejada', '%'], ['indicacao', 'Indicação (sai do lucro)', '%']]
const CAMPOS_MAO = [['valorHora', 'Valor da hora', 'R$'], ['instalacaoH', 'Horas de instalação', 'h'], ['frete', 'Frete e entrega', 'R$'], ['outros', 'Outros adicionais', 'R$']]
const LIMITES = { margem: 90, indicacao: 50 }

/** Texto do campo: o que a pessoa digitou ou o valor atual com vírgula. */
const texto = (k) => textos.value[k] ?? String(store.producao.parametros[k]).replace('.', ',')
/** Número válido do campo (≥ 0 e dentro do limite) ou null. */
function numero(k, bruto) {
  const v = Number(String(bruto).trim().replace(',', '.'))
  return String(bruto).trim() !== '' && Number.isFinite(v) && v >= 0 && v <= (LIMITES[k] ?? 1e7) ? v : null
}
/** Guarda o texto e aplica o valor quando é um número válido. */
function digitar(k, ev) {
  textos.value = { ...textos.value, [k]: ev.target.value }
  const v = numero(k, ev.target.value)
  if (v !== null) store.mudarParametro(k, v)
}
const erro = (k) => numero(k, texto(k)) === null

onMounted(() => nextTick(() => fechar.value?.$el?.focus()))
watch(() => calc.value?.plano.map((g) => g.k).join(), () => {
  if (!calc.value?.plano.some((g) => g.k === grupoSel.value)) grupoSel.value = null
})
</script>

<template>
  <div class="producao">
    <div class="producao__janela" role="dialog" aria-modal="true" aria-labelledby="producao-titulo">
      <header class="producao__topo">
        <div class="producao__titulo">
          <h2 id="producao-titulo">Produção e montagem</h2>
          <span class="producao__nota">Calculado a partir do móvel desenhado, do estoque e do cadastro de preços.</span>
        </div>
        <div class="producao__chave">
          <span id="pp-estoque">Usar estoque</span>
          <button type="button" role="switch" class="m-chave" :aria-checked="store.producao.usarEstoque" aria-labelledby="pp-estoque" @click="store.producao.usarEstoque = !store.producao.usarEstoque" />
        </div>
        <BotaoMontador ref="fechar" icone invisivel aria-label="Fechar" title="Fechar" @click="store.mostrarProducao(false)">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
        </BotaoMontador>
      </header>
      <nav class="m-abas producao__abas" role="tablist" aria-label="Ver">
        <button v-for="[k, t] in abas" :key="k" type="button" role="tab" :aria-selected="store.producao.aba === k" @click="store.producao.aba = k">
          <span>{{ t }}</span>
          <span v-if="contagem[k]" class="m-contador">{{ contagem[k] }}</span>
        </button>
      </nav>

      <template v-if="!calc.pecas.length && !calc.linhas.length">
        <p class="producao__vazio">Adicione elementos ao móvel para ver o plano de corte e o preço.</p>
      </template>

      <AbaMarcenaria v-else-if="store.producao.aba === 'marcenaria'" />

      <template v-else-if="store.producao.aba === 'corte'">
        <div class="producao__resumo">
          <div v-for="[v, l] in resumo" :key="l" class="producao__cartao"><b>{{ v }}</b><span>{{ l }}</span></div>
        </div>
        <aside class="producao__lado">
          <span class="producao__rotulo">Material</span>
          <button v-for="g in calc.plano" :key="g.k" type="button" class="producao__grupo" :aria-pressed="g === grupo" @click="grupoSel = g.k">
            {{ nomeGrupo(g) }} · {{ g.pecas.length }} peças
          </button>
          <span class="producao__rotulo producao__rotulo--espaco">Estoque</span>
          <span class="producao__nota">Vem do módulo de estoque. Sobras acima de 300 × 200 mm voltam como retalho.</span>
          <div v-for="s in estoque" :key="s.id" class="producao__estoque" :class="{ 'producao__estoque--usa': s.usa }">
            <div><b>{{ s.nome }}</b><span>{{ s.info }}</span></div>
            <em>{{ s.uso }}</em>
          </div>
        </aside>
        <section class="producao__principal" aria-label="Chapas do material">
          <p v-if="grupo?.nao_cabe.length" class="producao__alerta producao__alerta--erro" role="note">
            <template v-for="n in grupo.nao_cabe" :key="n">Peça {{ cod(n) }} ({{ porNumero[n].nome }}, {{ porNumero[n].c }} × {{ porNumero[n].l }} mm) é maior que a chapa. Vai precisar de emenda ou chapa especial. </template>
          </p>
          <div v-for="(c, i) in chapasDoGrupo" :key="i" class="producao__chapa" :class="{ 'producao__chapa--comprar': c.origem === 'comprar' }">
            <div class="producao__linha-titulo">
              <b>{{ titulo(c, i) }}</b>
              <span class="producao__nota">{{ medidas(c.L, c.A) }}{{ c.local ? ` · ${c.local}` : '' }} · {{ Math.round(c.aprov * 100) }}% aproveitado</span>
            </div>
            <div class="producao__desenho" :style="{ aspectRatio: `${c.L} / ${c.A}`, width: `${Math.min(100, 100 * c.L / 2750)}%` }">
              <div v-for="q in c.pos" :key="q.n" class="producao__peca" :style="estilo(c, q)" :title="`${porNumero[q.n].nome} · ${q.w} × ${q.h} mm`">{{ cod(q.n) }}</div>
            </div>
            <span v-if="c.sobras.length" class="producao__nota">Sobra que volta ao estoque como retalho: {{ c.sobras.map(([w, h]) => medidas(w, h)).join(', ') }}.</span>
          </div>
          <span class="producao__rotulo">Peças deste material</span>
          <div class="producao__tabela">
            <div v-for="p in grupo ? pecasDe(grupo) : []" :key="p.n" class="producao__tr">
              <span class="producao__cod">{{ cod(p.n) }}</span>
              <span class="producao__nome">{{ p.nome }} <em>· {{ p.el_nome }}</em></span>
              <span>{{ medidas(p.c, p.l) }}</span>
              <span class="producao__nota producao__col">{{ p.fita_txt }}{{ p.girar ? '' : ' · veio no comprimento' }}</span>
            </div>
          </div>
          <template v-if="calc.ferragens.length">
            <span class="producao__rotulo">Ferragens e parafusos do móvel</span>
            <span class="producao__nota">Não passam pela serra, mas saem junto com as chapas para a marcenaria. Parafusos em quantidade estimada.</span>
            <div class="producao__tabela">
              <div v-for="f in calc.ferragens" :key="f.nome" class="producao__tr">
                <span class="producao__nome">{{ f.nome }}</span>
                <span>{{ fmt(f.qtd) }} {{ f.un }}</span>
                <span class="producao__nota producao__col">{{ f.obs }}</span>
              </div>
            </div>
          </template>
        </section>
      </template>

      <template v-else-if="veCustos">
        <div class="producao__resumo">
          <div v-for="[l, v, on] in totais" :key="l" class="producao__cartao" :class="{ 'producao__cartao--on': on }"><b>{{ v }}</b><span>{{ l }}</span></div>
        </div>
        <aside class="producao__lado">
          <span class="producao__rotulo">Preço</span>
          <div v-for="[k, rot, un] in CAMPOS_PRECO" :key="k" class="producao__campo">
            <label :for="`pp-${k}`">{{ rot }}</label>
            <input :id="`pp-${k}`" :value="texto(k)" type="text" inputmode="decimal" :aria-invalid="erro(k)" :aria-describedby="erro(k) ? `pp-${k}-h` : undefined" @input="digitar(k, $event)" />
            <span class="producao__un">{{ un }}</span>
            <span v-if="erro(k)" :id="`pp-${k}-h`" class="producao__erro">Digite um número de 0 a {{ LIMITES[k] }}.</span>
          </div>
          <p v-if="calc.preco.abaixo_minima" class="producao__alerta" role="note">Margem final abaixo da mínima de {{ store.producao.parametros.minima }}% do orçamento. Precisa de aprovação do gerente.</p>
          <span class="producao__rotulo producao__rotulo--espaco">Fita de borda</span>
          <OpcoesBotoes :model-value="store.producao.parametros.fita" rotulo="Espessura da fita" :opcoes="[['045', '0,45 mm'], ['1', '1 mm']]" @update:model-value="store.mudarParametro('fita', $event)" />
          <span class="producao__rotulo producao__rotulo--espaco">Mão de obra e adicionais</span>
          <div v-for="[k, rot, un] in CAMPOS_MAO" :key="k" class="producao__campo">
            <label :for="`pp-${k}`">{{ rot }}</label>
            <input :id="`pp-${k}`" :value="texto(k)" type="text" inputmode="decimal" :aria-invalid="erro(k)" :aria-describedby="erro(k) ? `pp-${k}-h` : undefined" @input="digitar(k, $event)" />
            <span class="producao__un">{{ un }}</span>
            <span v-if="erro(k)" :id="`pp-${k}-h`" class="producao__erro">Digite um número.</span>
          </div>
          <span class="producao__nota">Horas da marcenaria estimadas: 6 min por peça, 30 min por elemento, 15 min por porta e 18 min por gaveta ({{ fmt(calc.preco.horas_marcenaria, 1) }} h).</span>
          <span class="producao__nota">Preços de chapas e ferragens vêm do cadastro. Só gerente e marceneiro editam.</span>
        </aside>
        <section class="producao__principal" aria-label="Custo por grupo">
          <div v-for="s in secoes" :key="s.nome" class="producao__tabela">
            <div class="producao__tr producao__tr--cabeca"><b class="producao__nome">{{ s.nome }}</b><b>{{ brl(s.total) }}</b></div>
            <div v-for="l in s.linhas" :key="l.nome + l.unit" class="producao__tr">
              <span class="producao__nome">{{ l.nome }}</span>
              <span class="producao__nota producao__num">{{ l.qtd.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) }} {{ l.un }}</span>
              <span class="producao__nota producao__num">{{ brl(l.unit) }}</span>
              <span class="producao__num producao__total">{{ brl(l.total) }}</span>
            </div>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.producao {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--veu);
}
.producao__janela {
  width: min(1180px, 100%);
  height: min(820px, 100%);
  display: grid;
  grid-template-columns: 300px 1fr;
  grid-template-rows: auto auto auto minmax(0, 1fr);
  overflow: hidden;
  color: var(--texto);
  background: var(--cartao);
  border-radius: 12px;
  box-shadow: var(--montador-sombra);
  animation: m-abrir var(--tempo) var(--curva) both;
}
.producao__abas {
  grid-column: 1 / -1;
}
.producao__topo {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px 16px 8px;
}
.producao__titulo {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-right: auto;
}
.producao__titulo h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.producao__nota {
  font-size: 12px;
  color: var(--texto-suave);
}
.producao__chave {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
}
.producao__vazio {
  grid-column: 1 / -1;
  padding: 40px;
  color: var(--texto-suave);
}
.producao__resumo {
  grid-column: 1 / -1;
  display: flex;
  gap: 8px;
  padding: 16px;
  border-bottom: 1px solid var(--linha);
}
.producao__cartao {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 16px;
  background: var(--cartao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.producao__cartao b {
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.producao__cartao span {
  font-size: 12px;
  color: var(--texto-suave);
}
.producao__cartao--on {
  border-color: var(--destaque);
}
.producao__cartao--on b {
  color: var(--destaque);
}
.producao__lado {
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  background: var(--montador-sutil);
  border-right: 1px solid var(--linha);
}
.producao__rotulo {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
}
.producao__rotulo--espaco {
  margin-top: 14px;
}
.producao__grupo {
  font: inherit;
  font-size: 14px;
  text-align: left;
  color: var(--texto);
  background: transparent;
  border: 0;
  border-radius: var(--raio);
  padding: 6px 8px;
  cursor: pointer;
  transition: background-color var(--tempo) ease;
}
.producao__grupo:hover {
  background: var(--montador-hover);
}
.producao__grupo:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.producao__grupo[aria-pressed='true'] {
  font-weight: 600;
  background: var(--montador-hover);
  box-shadow: inset 2px 0 0 var(--destaque);
}
.producao__estoque {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  font-size: 12px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.producao__estoque div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.producao__estoque span {
  color: var(--texto-suave);
}
.producao__estoque em {
  margin-left: auto;
  font-style: normal;
  white-space: nowrap;
  color: var(--texto-suave);
}
.producao__estoque--usa em {
  color: var(--montador-ok);
  font-weight: 600;
}
.producao__principal {
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px 22px 24px;
}
.producao__alerta {
  margin: 0;
  padding: 10px 12px;
  font-size: 13px;
  border-radius: var(--raio);
  border: 1px solid var(--montador-alerta);
  color: var(--montador-alerta);
  background: color-mix(in srgb, var(--montador-alerta) 10%, var(--cartao));
}
.producao__alerta--erro {
  border-color: var(--montador-erro);
  color: var(--montador-erro);
  background: color-mix(in srgb, var(--montador-erro) 10%, var(--cartao));
}
.producao__chapa {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.producao__chapa--comprar {
  box-shadow: inset 3px 0 0 var(--destaque);
}
.producao__linha-titulo {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 14px;
}
.producao__desenho {
  position: relative;
  background: var(--superficie);
  border: 1px solid var(--linha);
  border-radius: 3px;
}
.producao__peca {
  position: absolute;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-size: 11px;
  font-weight: 600;
  color: var(--texto);
  background: color-mix(in srgb, var(--montador-selecao) 45%, var(--cartao));
  border: 1px solid var(--destaque);
  border-radius: 2px;
  transition: background var(--tempo) ease, color var(--tempo) ease;
}
.producao__peca:hover {
  background: var(--destaque);
  color: var(--cartao);
}
.producao__tabela {
  flex: none;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  overflow: hidden;
}
.producao__tr {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  font-size: 13px;
  border-top: 1px solid var(--linha);
}
.producao__tr:first-child {
  border-top: 0;
}
.producao__tr--cabeca {
  background: var(--montador-sutil);
}
.producao__nome {
  flex: 1;
  min-width: 0;
}
.producao__nome em {
  font-style: normal;
  color: var(--texto-suave);
}
.producao__col {
  width: 170px;
  text-align: right;
}
.producao__num {
  width: 100px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.producao__total {
  font-weight: 600;
}
.producao__cod {
  flex: none;
  width: 32px;
  height: 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--fonte-mono);
  font-size: 12px;
  font-weight: 600;
  border-radius: var(--raio);
  background: var(--montador-sutil);
}
.producao__campo {
  display: grid;
  grid-template-columns: 1fr 90px 24px;
  align-items: center;
  gap: 4px 8px;
  font-size: 14px;
}
.producao__campo input {
  height: 32px;
  font: inherit;
  font-size: 14px;
  text-align: right;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  padding: 0 8px;
  transition: border-color var(--tempo) ease, box-shadow var(--tempo) ease, background-color var(--tempo) ease;
}
.producao__campo input:hover {
  background: var(--montador-botao);
}
.producao__campo input:focus {
  outline: none;
  border-color: var(--destaque);
  box-shadow: inset 0 0 0 1px var(--destaque);
  background: var(--cartao);
}
.producao__campo input[aria-invalid='true'] {
  border-color: var(--montador-erro);
}
.producao__un {
  font-size: 12px;
  color: var(--texto-suave);
}
.producao__erro {
  grid-column: 1 / -1;
  font-size: 12px;
  color: var(--montador-erro);
}
@media (prefers-reduced-motion: reduce) {
  .producao__grupo,
  .producao__peca,
  .producao__campo input {
    transition: none;
  }
  .producao__janela {
    animation: none;
  }
}
</style>
