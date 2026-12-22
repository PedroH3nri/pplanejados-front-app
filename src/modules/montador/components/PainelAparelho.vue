<script setup>
// Parte do painel do elemento para eletrodomésticos, objetos da casa e tampo de pedra (recortes).
import { computed, ref, watch } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { FAIXAS_APARELHOS, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { PEDRAS, TONS_TIJOLO, TOM_TIJOLO_PADRAO } from '../nucleo/catalogo.js'
import { cooktopCabe, recortesTampo, tampoMinimoDoCooktop } from '../nucleo/geometria.js'
import { ehCuba, FURO_DA_CUBA, tampoDaCuba } from '../nucleo/cubas.js'
import { nomeElemento } from '../stores/projeto.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import { itemDoElemento, METAIS } from '../nucleo/biblioteca/catalogo.js'
import { ACABAMENTOS, corDoMaterial } from '../nucleo/biblioteca/materiais.js'
import { miniatura } from '../nucleo/biblioteca/miniaturas.js'

const store = useProjetoStore()
const el = computed(() => store.ativo)
const tampo = computed(() => el.value?.tipo === 'painel' && el.value.orient === 'horizontal')
const pedra = computed(() => tampo.value && el.value.mat === 'pedra')
const recortes = computed(() => (tampo.value ? recortesTampo(el.value) : []))
// cooktop só onde o recorte cabe com folga (o que já está no tampo continua marcado, para tirar)
const cooktopsQueNaoCabem = computed(() => (tampo.value ? [4, 5].filter((n) => n !== el.value.cooktop && !cooktopCabe(el.value, n)) : []))
const avisoCooktop = computed(() => cooktopsQueNaoCabem.value.map((n) => { const m = tampoMinimoDoCooktop(n); return `${n} bocas pede tampo de ${m.L} × ${m.P} mm` }).join('; '))
const doCatalogo = computed(() => itemDoElemento(el.value))
const acabamentos = computed(() => {
  const it = doCatalogo.value?.item
  return !it?.acabamentos ? [] : Object.entries(it.acabamentos === 'metal' ? METAIS : ACABAMENTOS)
})
const acabAtual = computed(() => el.value?.acab || (el.value?.escuro ? 'inox-preto' : doCatalogo.value?.item.acabPadrao || (doCatalogo.value?.item.acabamentos === 'metal' ? 'preto-fosco' : 'inox')))
const fotos = ref({})
const tampoLigado = computed(() => (el.value && ehCuba(el.value) ? tampoDaCuba(store.projeto.elementos, el.value) : null))
const faixa = computed(() => {
  const f = FAIXAS_APARELHOS[el.value?.ap]
  return f ? ['L', 'A', 'P'].map((k) => `${k} ${f[k][0]} a ${f[k][1]}`).join(' · ') : ''
})
const RECORTE_CUBA = { simples: '470 × 370', dupla: '780 × 400' }

/** Muda campos do elemento ativo. */
const mudar = (patch) => store.atualizar(el.value.id, patch)

watch(doCatalogo, (c) => {
  // miniaturas das variantes no acabamento atual, uma por quadro
  const faltam = c && c.item.variantes.length > 1 ? [...c.item.variantes] : []
  const passo = () => {
    const v = faltam.shift()
    if (!v || doCatalogo.value?.item !== c.item) return
    fotos.value = { ...fotos.value, [`${c.item.id}|${v.id}|${acabAtual.value}`]: miniatura({ ...v.el, acab: acabAtual.value }, c.item.apoio !== 'teto') }
    requestAnimationFrame(passo)
  }
  requestAnimationFrame(passo)
}, { immediate: true })

/** Troca o modelo (variante) mantendo o lugar e o acabamento. */
const usarVariante = (v) => store.trocarItem(el.value.id, doCatalogo.value.item.id, v.id)

/** Troca o acabamento (o escuro antigo acompanha o inox preto). */
const usarAcabamento = (acab) => mudar({ acab, escuro: acab === 'inox-preto' })

/** Passa o tampo para pedra (20 mm) ou de volta para MDF (18 mm). */
const usarPedra = (sim) => mudar(sim ? { mat: 'pedra', pedra: el.value.pedra || 'carrara', e: 20 } : { mat: 'mdf', e: 18, rodabanca: 0, borda: 'reta' })

/** Centro do recorte de cooktop ou cuba (posição na largura e na profundidade do tampo). */
const centro = (tipo, eixo, v) => mudar({ [`${tipo}${eixo}`]: v })
</script>

<template>
  <section v-if="el?.tipo === 'aparelho'" class="aparelho">
    <div class="aparelho__cab">
      <h3>{{ doCatalogo?.item.nome || NOMES_APARELHOS[el.ap] }}</h3>
      <BotaoMontador secundario pequeno title="Abre a biblioteca para escolher o item que entra no lugar deste" @click="store.alternarItens(true, el.id)">Trocar por outro item</BotaoMontador>
    </div>
    <template v-if="el.ap === 'lavalouca'">
      <OpcoesBotoes rotulo="Frente da lava-louças" :opcoes="[['inox', 'Inox aparente'], ['mdf', 'MDF dos armários']]" model-value="inox" @update:model-value="store.frenteDaLavaLoucas(el.id, $event)" />
      <p class="m-nota">Com MDF, a máquina some atrás de uma frente igual à dos armários vizinhos.</p>
    </template>
    <div v-if="doCatalogo?.item.variantes.length > 1" class="aparelho__campo">
      <span class="aparelho__rotulo">Modelo</span>
      <div class="aparelho__vars" role="radiogroup" aria-label="Modelo">
        <button v-for="v in doCatalogo.item.variantes" :key="v.id" type="button" role="radio" class="aparelho__var" :aria-checked="v === doCatalogo.variante" @click="usarVariante(v)">
          <img v-if="fotos[`${doCatalogo.item.id}|${v.id}|${acabAtual}`]" :src="fotos[`${doCatalogo.item.id}|${v.id}|${acabAtual}`]" alt="" />
          <span v-else class="aparelho__foto" />
          <span>{{ v.nome }}</span>
        </button>
      </div>
    </div>
    <div v-if="acabamentos.length" class="aparelho__campo">
      <span class="aparelho__rotulo">Acabamento</span>
      <div class="aparelho__acabs" role="radiogroup" aria-label="Acabamento">
        <button v-for="[id, nome] in acabamentos" :key="id" type="button" role="radio" class="aparelho__acab" :aria-checked="acabAtual === id" @click="usarAcabamento(id)">
          <i :style="{ background: corDoMaterial(id) }" aria-hidden="true" />{{ nome }}
        </button>
      </div>
    </div>
    <p v-if="ehCuba(el)" class="aparelho__info">{{ tampoLigado ? `Apoiada em ${nomeElemento(store.projeto, tampoLigado)}: o tampo ganhou o recorte de ${RECORTE_CUBA[FURO_DA_CUBA[el.ap]]} mm (vai para a marmoraria e para o custo).` : 'Ainda fora de um tampo: arraste até ficar em cima de um tampo deitado para ele ganhar o recorte.' }}</p>
    <p v-else class="aparelho__info">Volume de referência com as medidas típicas; confira o manual do aparelho. Fora do plano de corte e do preço.</p>
    <p v-if="faixa" class="aparelho__info">Tamanho típico (mm): {{ faixa }}.</p>
    <OpcoesBotoes v-if="el.ap === 'coifa'" rotulo="Chaminé" :opcoes="[[false, 'Sem chaminé'], [true, 'Com chaminé até o teto']]" :model-value="!!el.chamine" @update:model-value="mudar({ chamine: $event })" />
    <template v-if="el.ap === 'sofa'">
      <OpcoesBotoes rotulo="Forma" :opcoes="[['nenhuma', 'Reto'], ['esquerda', 'L, chaise à esquerda'], ['direita', 'L, chaise à direita']]" :model-value="el.chaise || 'nenhuma'" @update:model-value="mudar($event === 'nenhuma' ? { chaise: $event, P: Math.min(el.P, 950) } : { chaise: $event, P: Math.max(el.P, 1600) })" />
      <OpcoesBotoes rotulo="Revestimento" :opcoes="[[false, 'Tecido'], [true, 'Couro']]" :model-value="!!el.couro" @update:model-value="mudar({ couro: $event })" />
    </template>
    <template v-if="el.ap === 'parede' && el.rev !== 'cimento'">
      <span class="aparelho__rotulo">Cor do tijolinho</span>
      <OpcoesBotoes rotulo="Cor do tijolinho" :opcoes="Object.entries(TONS_TIJOLO).map(([id, t]) => [id, t.nome])" :model-value="el.tom || TOM_TIJOLO_PADRAO" @update:model-value="mudar({ tom: $event })" />
    </template>
    <OpcoesBotoes v-if="el.ap === 'parede' && !(doCatalogo?.item.variantes.length > 1)" rotulo="Revestimento" :opcoes="[['tijolo', 'Tijolinho'], ['cimento', 'Cimento queimado']]" :model-value="el.rev || 'tijolo'" @update:model-value="mudar({ rev: $event })" />
    <div v-if="el.ap === 'vinhos'" class="aparelho__campos">
      <CampoMedida rotulo="Colunas" :model-value="el.cols || 5" :minimo="1" @update:model-value="mudar({ cols: Math.min(20, $event) })" @passo="(d) => mudar({ cols: Math.max(1, Math.min(20, (el.cols || 5) + d)) })" />
      <CampoMedida rotulo="Linhas" :model-value="el.rows || 3" :minimo="1" @update:model-value="mudar({ rows: Math.min(20, $event) })" @passo="(d) => mudar({ rows: Math.max(1, Math.min(20, (el.rows || 3) + d)) })" />
    </div>
  </section>

  <section v-if="tampo" class="aparelho">
    <OpcoesBotoes rotulo="Material do tampo" :opcoes="[[false, 'Chapa'], [true, 'Pedra (marmoraria)']]" :model-value="pedra" @update:model-value="usarPedra" />
    <template v-if="pedra">
      <div class="aparelho__campo">
        <label class="aparelho__rotulo" for="aparelho-pedra">Pedra</label>
        <SelectBusca id="aparelho-pedra" :model-value="el.pedra" :opcoes="PEDRAS.filter((x) => x.ativo !== false || x.id === el.pedra).map((p) => ({ valor: p.id, rotulo: p.nome }))" @update:model-value="mudar({ pedra: $event })" />
      </div>
      <OpcoesBotoes rotulo="Espessura" :opcoes="[[20, '20 mm'], [30, '30 mm']]" :model-value="el.e" @update:model-value="mudar({ e: $event })" />
      <OpcoesBotoes rotulo="Borda" :opcoes="[['reta', 'Reta'], ['boleada', 'Boleada'], ['saia', 'Meia-esquadria com saia']]" :model-value="el.borda || 'reta'" @update:model-value="mudar({ borda: $event })" />
      <OpcoesBotoes rotulo="Rodabanca" :opcoes="[[0, 'Sem'], [70, '70 mm'], [100, '100 mm']]" :model-value="el.rodabanca || 0" @update:model-value="mudar({ rodabanca: $event })" />
    </template>
    <OpcoesBotoes rotulo="Cooktop" :opcoes="[[0, 'Sem cooktop'], [4, '4 bocas'], [5, '5 bocas']]" :desabilitadas="cooktopsQueNaoCabem" :model-value="el.cooktop || 0" @update:model-value="mudar($event ? { cooktop: $event } : { cooktop: 0, inducao: false })" />
    <p v-if="avisoCooktop" class="aparelho__info">Tampo pequeno para cooktop: {{ avisoCooktop }}.</p>
    <OpcoesBotoes v-if="el.cooktop" rotulo="Tipo do cooktop" :opcoes="[[false, 'A gás'], [true, 'Indução']]" :model-value="!!el.inducao" @update:model-value="mudar({ inducao: $event })" />
    <p class="aparelho__info">{{ el.cuba && el.cuba !== 'nenhum' ? 'A cuba apoiada aqui abre o recorte sozinha; mova a cuba para mudar o centro.' : 'Cuba: adicione em Adicionar elemento › Eletrodomésticos › Cuba e apoie em cima deste tampo.' }}</p>
    <div v-for="r in recortes.filter((x) => x.tipo === 'cooktop')" :key="r.tipo" class="aparelho__campos">
      <CampoMedida :rotulo="`Centro do ${r.tipo === 'cooktop' ? 'cooktop' : 'da cuba'} (largura)`" :model-value="Math.round(r.cx)" :minimo="0" @update:model-value="centro(r.tipo, 'X', $event)" @passo="(d, p) => centro(r.tipo, 'X', Math.round(r.cx) + d * p)" />
      <CampoMedida rotulo="(profundidade)" :model-value="Math.round(r.cz)" :minimo="0" @update:model-value="centro(r.tipo, 'Z', $event)" @passo="(d, p) => centro(r.tipo, 'Z', Math.round(r.cz) + d * p)" />
      <p class="aparelho__info">{{ r.nome }}: recorte {{ r.w }} × {{ r.d }} mm (medida típica; o final segue o manual).</p>
    </div>
  </section>
</template>

<style scoped>
.aparelho__cab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.aparelho__vars {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.aparelho__var {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  background: var(--cartao);
  color: var(--texto);
  font: inherit;
  font-size: 12px;
  line-height: 1.25;
  text-align: center;
  cursor: pointer;
  transition: border-color var(--tempo) var(--curva), background var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.aparelho__var img,
.aparelho__foto {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: contain;
  border-radius: 4px;
  background: var(--superficie);
}
.aparelho__var:hover,
.aparelho__acab:hover {
  border-color: var(--destaque);
}
.aparelho__var:focus-visible,
.aparelho__acab:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px var(--anel-foco);
}
.aparelho__var[aria-checked='true'] {
  border-color: var(--destaque);
  background: var(--destaque-suave);
  box-shadow: 0 0 0 1px var(--destaque);
  font-weight: 600;
}
.aparelho__acabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.aparelho__acab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px 4px 4px;
  border: 1px solid var(--linha);
  border-radius: 999px;
  background: var(--cartao);
  color: var(--texto);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: border-color var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.aparelho__acab[aria-checked='true'] {
  border-color: var(--destaque);
  box-shadow: 0 0 0 1px var(--destaque);
}
.aparelho__acab i {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1px solid var(--linha);
}
@media (prefers-reduced-motion: reduce) {
  .aparelho__var,
  .aparelho__acab {
    transition: none;
  }
}
.aparelho {
  display: grid;
  gap: 8px;
}
.aparelho h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 0;
}
.aparelho__campos {
  display: grid;
  gap: 8px;
}
.aparelho__info {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 0;
}
.aparelho__linha {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.aparelho__campo {
  display: grid;
  gap: 4px;
}
.aparelho__rotulo {
  font-size: 13px;
  font-weight: 600;
}
</style>
