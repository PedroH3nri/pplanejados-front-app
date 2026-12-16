<script setup>
// Um bloco do relatório: barras deitadas, colunas por mês ou tabela (as tabelas ocupam a largura toda).
import { computed } from 'vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { alturas, larguras } from '../services/relatorios'

const props = defineProps({ bloco: { type: Object, required: true } })
const linhas = computed(() => {
  if (props.bloco.tipo === 'barras') return larguras(props.bloco)
  if (props.bloco.tipo === 'colunas') return alturas(props.bloco)
  return []
})
</script>

<template>
  <div class="card rel-bloco" :class="{ largo: bloco.largo }">
    <div class="rel-bloco-cab">
      <h2>{{ bloco.titulo }}</h2>
      <span v-if="bloco.dica" class="nota">{{ bloco.dica }}</span>
    </div>

    <div v-if="bloco.tipo === 'barras'" class="rel-barras">
      <div v-for="l in linhas" :key="l.rotulo" class="rel-hb">
        <span class="rel-hb-r">{{ l.rotulo }}</span>
        <span class="rel-trilho"><i :style="{ width: `${l.largura}%` }" /></span>
        <span class="rel-hb-t">{{ l.texto }}</span>
      </div>
      <p v-if="!linhas.length" class="nota rel-nada">Nada no período.</p>
    </div>

    <div v-else-if="bloco.tipo === 'colunas'" class="rel-colunas" role="img" :aria-label="`${bloco.titulo}: ${linhas.map((l) => `${l.rotulo} ${l.texto}`).join(', ')}`">
      <div v-for="l in linhas" :key="l.rotulo" class="rel-col">
        <b>{{ l.valor ? l.texto : '' }}</b>
        <span class="rel-col-area"><i :class="{ atual: l.destaque }" :style="{ height: `${l.altura}%` }" /></span>
        <span>{{ l.rotulo }}</span>
      </div>
    </div>

    <div v-else class="rolagem-x rel-tabela">
      <table class="tbl tbl-compacta">
        <thead>
          <tr><th v-for="h in bloco.cabecalho" :key="h" scope="col">{{ h }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="(linha, i) in bloco.celulas" :key="i">
            <td v-for="(c, j) in linha" :key="j">{{ c }}</td>
          </tr>
          <LinhaVazia v-if="!bloco.celulas.length" :colunas="bloco.cabecalho.length" compacto icone="relatorios" titulo="Nada no período" texto="Tente um período maior." />
        </tbody>
      </table>
    </div>
    <p v-if="bloco.tipo === 'colunas' && !linhas.some((l) => l.valor)" class="nota rel-nada">Nada no período.</p>
  </div>
</template>
