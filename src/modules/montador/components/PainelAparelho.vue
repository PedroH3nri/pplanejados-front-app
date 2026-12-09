<script setup>
// Parte do painel do elemento para eletrodomésticos, objetos da casa e tampo de pedra (recortes).
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { MEDIDAS_PADRAO, NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { PEDRAS } from '../nucleo/catalogo.js'
import { recortesTampo } from '../nucleo/geometria.js'
import { ehCuba, FURO_DA_CUBA, tampoDaCuba } from '../nucleo/cubas.js'
import { nomeElemento } from '../stores/projeto.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import CampoMedida from './CampoMedida.vue'

const store = useProjetoStore()
const el = computed(() => store.ativo)
const tampo = computed(() => el.value?.tipo === 'painel' && el.value.orient === 'horizontal')
const pedra = computed(() => tampo.value && el.value.mat === 'pedra')
const recortes = computed(() => (tampo.value ? recortesTampo(el.value) : []))
const APARELHOS = Object.entries(NOMES_APARELHOS)
const tampoLigado = computed(() => (el.value && ehCuba(el.value) ? tampoDaCuba(store.projeto.elementos, el.value) : null))
const RECORTE_CUBA = { simples: '470 × 370', dupla: '780 × 400' }

/** Muda campos do elemento ativo. */
const mudar = (patch) => store.atualizar(el.value.id, patch)

/** Troca o aparelho já com as medidas típicas dele. */
const trocarAparelho = (ap) => mudar({ ap, ...MEDIDAS_PADRAO[ap] })

/** Passa o tampo para pedra (20 mm) ou de volta para MDF (18 mm). */
const usarPedra = (sim) => mudar(sim ? { mat: 'pedra', pedra: el.value.pedra || 'carrara', e: 20 } : { mat: 'mdf', e: 18, rodabanca: 0, borda: 'reta' })

/** Centro do recorte de cooktop ou cuba (posição na largura e na profundidade do tampo). */
const centro = (tipo, eixo, v) => mudar({ [`${tipo}${eixo}`]: v })
</script>

<template>
  <section v-if="el?.tipo === 'aparelho'" class="aparelho">
    <OpcoesBotoes rotulo="Qual aparelho" :opcoes="APARELHOS" :model-value="el.ap" @update:model-value="trocarAparelho" />
    <p v-if="ehCuba(el)" class="aparelho__info">{{ tampoLigado ? `Apoiada em ${nomeElemento(store.projeto, tampoLigado)}: o tampo ganhou o recorte de ${RECORTE_CUBA[FURO_DA_CUBA[el.ap]]} mm (vai para a marmoraria e para o custo).` : 'Ainda fora de um tampo: arraste até ficar em cima de um tampo deitado para ele ganhar o recorte.' }}</p>
    <p v-else class="aparelho__info">Volume de referência com as medidas típicas; confira o manual do aparelho. Fora do plano de corte e do preço.</p>
    <OpcoesBotoes v-if="['geladeira', 'forno', 'micro', 'coifa', 'lavalouca'].includes(el.ap)" rotulo="Acabamento" :opcoes="[[false, 'Inox'], [true, 'Inox preto']]" :model-value="!!el.escuro" @update:model-value="mudar({ escuro: $event })" />
    <OpcoesBotoes v-if="el.ap === 'coifa'" rotulo="Chaminé" :opcoes="[[false, 'Sem chaminé'], [true, 'Com chaminé até o teto']]" :model-value="!!el.chamine" @update:model-value="mudar({ chamine: $event })" />
    <OpcoesBotoes v-if="el.ap === 'pendente'" rotulo="Cúpula" :opcoes="[[false, 'Simples'], [true, 'Domo industrial']]" :model-value="!!el.domo" @update:model-value="mudar({ domo: $event })" />
    <template v-if="el.ap === 'sofa'">
      <OpcoesBotoes rotulo="Forma" :opcoes="[['nenhuma', 'Reto'], ['esquerda', 'L, chaise à esquerda'], ['direita', 'L, chaise à direita']]" :model-value="el.chaise || 'nenhuma'" @update:model-value="mudar($event === 'nenhuma' ? { chaise: $event, P: Math.min(el.P, 950) } : { chaise: $event, P: Math.max(el.P, 1600) })" />
      <OpcoesBotoes rotulo="Revestimento" :opcoes="[[false, 'Tecido'], [true, 'Couro']]" :model-value="!!el.couro" @update:model-value="mudar({ couro: $event })" />
    </template>
    <OpcoesBotoes v-if="el.ap === 'parede'" rotulo="Revestimento" :opcoes="[['tijolo', 'Tijolinho'], ['cimento', 'Cimento queimado']]" :model-value="el.rev || 'tijolo'" @update:model-value="mudar({ rev: $event })" />
    <div v-if="el.ap === 'vinhos'" class="aparelho__campos">
      <CampoMedida rotulo="Colunas" :model-value="el.cols || 5" :minimo="1" @update:model-value="mudar({ cols: Math.min(20, $event) })" @passo="(d) => mudar({ cols: Math.max(1, Math.min(20, (el.cols || 5) + d)) })" />
      <CampoMedida rotulo="Linhas" :model-value="el.rows || 3" :minimo="1" @update:model-value="mudar({ rows: Math.min(20, $event) })" @passo="(d) => mudar({ rows: Math.max(1, Math.min(20, (el.rows || 3) + d)) })" />
    </div>
  </section>

  <section v-if="tampo" class="aparelho">
    <OpcoesBotoes rotulo="Material do tampo" :opcoes="[[false, 'Chapa'], [true, 'Pedra (marmoraria)']]" :model-value="pedra" @update:model-value="usarPedra" />
    <template v-if="pedra">
      <label class="aparelho__linha">Pedra
        <select :value="el.pedra" @change="mudar({ pedra: $event.target.value })">
          <option v-for="p in PEDRAS.filter((x) => x.ativo !== false || x.id === el.pedra)" :key="p.id" :value="p.id">{{ p.nome }}</option>
        </select>
      </label>
      <OpcoesBotoes rotulo="Espessura" :opcoes="[[20, '20 mm'], [30, '30 mm']]" :model-value="el.e" @update:model-value="mudar({ e: $event })" />
      <OpcoesBotoes rotulo="Borda" :opcoes="[['reta', 'Reta'], ['boleada', 'Boleada'], ['saia', 'Meia-esquadria com saia']]" :model-value="el.borda || 'reta'" @update:model-value="mudar({ borda: $event })" />
      <OpcoesBotoes rotulo="Rodabanca" :opcoes="[[0, 'Sem'], [70, '70 mm'], [100, '100 mm']]" :model-value="el.rodabanca || 0" @update:model-value="mudar({ rodabanca: $event })" />
    </template>
    <OpcoesBotoes rotulo="Cooktop" :opcoes="[[0, 'Sem cooktop'], [4, '4 bocas'], [5, '5 bocas']]" :model-value="el.cooktop || 0" @update:model-value="mudar({ cooktop: $event })" />
    <p class="aparelho__info">{{ el.cuba && el.cuba !== 'nenhum' ? 'A cuba apoiada aqui abre o recorte sozinha; mova a cuba para mudar o centro.' : 'Cuba: adicione em Adicionar elemento › Eletrodomésticos › Cuba e apoie em cima deste tampo.' }}</p>
    <div v-for="r in recortes.filter((x) => x.tipo === 'cooktop')" :key="r.tipo" class="aparelho__campos">
      <CampoMedida :rotulo="`Centro do ${r.tipo === 'cooktop' ? 'cooktop' : 'da cuba'} (largura)`" :model-value="Math.round(r.cx)" :minimo="0" @update:model-value="centro(r.tipo, 'X', $event)" @passo="(d, p) => centro(r.tipo, 'X', Math.round(r.cx) + d * p)" />
      <CampoMedida rotulo="(profundidade)" :model-value="Math.round(r.cz)" :minimo="0" @update:model-value="centro(r.tipo, 'Z', $event)" @passo="(d, p) => centro(r.tipo, 'Z', Math.round(r.cz) + d * p)" />
      <p class="aparelho__info">{{ r.nome }}: recorte {{ r.w }} × {{ r.d }} mm (medida típica; o final segue o manual).</p>
    </div>
  </section>
</template>

<style scoped>
.aparelho {
  display: grid;
  gap: 6px;
}
.aparelho h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--texto-suave);
  margin: 0;
}
.aparelho__campos {
  display: grid;
  gap: 6px;
}
.aparelho__info {
  font-size: 11px;
  color: var(--texto-suave);
  margin: 0;
}
.aparelho__linha {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.aparelho__linha select {
  flex: 1;
  font: inherit;
  color: var(--texto);
  background: var(--cartao);
  border: 1px solid var(--texto-suave);
  border-radius: var(--raio-cartao);
  padding: 2px 4px;
  transition: border-color var(--tempo) ease;
}
.aparelho__linha select:hover,
.aparelho__linha select:focus-visible {
  border-color: var(--montador-destaque);
}
@media (prefers-reduced-motion: reduce) {
  .aparelho__linha select {
    transition: none;
  }
}
</style>
