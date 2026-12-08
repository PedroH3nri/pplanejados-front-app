<script setup>
// Portas e gavetas do elemento: quantidade, giro ou correr, lado, dobradiças, folha, pistão e trilho.
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { configs, dobRecomendadas, medidasGavetas } from '../nucleo/geometria.js'
import OpcoesBotoes from './OpcoesBotoes.vue'

const store = useProjetoStore()
const el = computed(() => store.ativo)
const temPortas = computed(() => el.value?.tipo === 'caixa' || el.value?.tipo === 'porta')
const temGavetas = computed(() => el.value?.tipo === 'gaveteiro' || el.value?.tipo === 'gavetas')
const cfgs = computed(() => (temPortas.value ? configs(el.value.cfgPortas, el.value.tipo === 'porta' ? 1 : el.value.n || 0) : []))
const LADOS = [['esquerda', 'Esquerda'], ['direita', 'Direita'], ['cima', 'Para cima']]
const FOLHAS = [['chapa', 'Chapa'], ['vidro', 'Vidro'], ['espelho', 'Espelho']]
const gavInfo = computed(() => {
  if (!temGavetas.value) return null
  const e = el.value, alt = e.tipo === 'gavetas' ? e.fy1 - e.fy0 + 4 : e.A
  const [g] = medidasGavetas(alt, e.P, e.tipo === 'gavetas' ? 0 : e.R || 0, e.G, e.trilho)
  return g
})

/** Muda a quantidade de portas; porta de correr fica entre 2 e 4. */
function mudarPortas(n) {
  const correr = el.value.abertura === 'correr'
  store.atualizar(el.value.id, { n: correr ? Math.min(4, Math.max(2, n)) : n, cfgPortas: (el.value.cfgPortas || []).slice(0, n) })
}

/** Troca entre portas de giro e de correr. */
function mudarAbertura(abertura) {
  const n = el.value.n || 0
  store.atualizar(el.value.id, { abertura, n: abertura === 'correr' ? Math.min(4, Math.max(2, n)) : n })
}

/** Altura (ou largura no basculante) que define as dobradiças recomendadas. */
const medidaPorta = (c) => (c.lado === 'cima' ? el.value.L / Math.max(1, cfgs.value.length) : el.value.A)
</script>

<template>
  <section v-if="temPortas" class="frentes">
    <h3>Portas e dobradiças</h3>
    <template v-if="el.tipo === 'caixa'">
      <OpcoesBotoes rotulo="Quantas portas" :opcoes="[0, 1, 2, 3, 4].map((n) => [n, n ? String(n) : 'Sem porta'])" :model-value="el.n || 0" @update:model-value="mudarPortas" />
      <OpcoesBotoes v-if="el.n" rotulo="Tipo de porta" :opcoes="[['giro', 'De giro'], ['correr', 'De correr']]" :model-value="el.abertura || 'giro'" @update:model-value="mudarAbertura" />
    </template>
    <p v-if="el.abertura === 'correr' && el.tipo === 'caixa' && el.n" class="frentes__info">2 trilhos de alumínio (frente e trás), folhas sobrepostas 40 mm. Duplo clique numa folha para correr.</p>
    <template v-else>
      <div v-for="(c, i) in cfgs" :key="i" class="frentes__porta">
        <strong>Porta {{ i + 1 }}</strong>
        <OpcoesBotoes rotulo="Abre para" :opcoes="LADOS" :model-value="c.lado" @update:model-value="store.configurarPorta(el.id, i, { lado: $event })" />
        <label class="frentes__linha">
          Dobradiças
          <select :value="c.dob" @change="store.configurarPorta(el.id, i, { dob: Number($event.target.value) })">
            <option v-for="n in 7" :key="n" :value="n - 1">{{ n - 1 }}</option>
          </select>
          <span class="frentes__info">recomendado {{ dobRecomendadas(medidaPorta(c)) }}</span>
        </label>
        <OpcoesBotoes rotulo="Folha" :opcoes="FOLHAS" :model-value="c.folha" @update:model-value="store.configurarPorta(el.id, i, { folha: $event })" />
        <label v-if="c.lado === 'cima'" class="frentes__linha">
          <input type="checkbox" :checked="c.pistao" @change="store.configurarPorta(el.id, i, { pistao: $event.target.checked })" />
          Pistão a gás (2 por porta)
        </label>
      </div>
      <p v-if="cfgs.length" class="frentes__info">Duplo clique na porta abre e fecha. Porta sem dobradiça não abre.</p>
    </template>
  </section>
  <section v-else-if="temGavetas" class="frentes">
    <h3>Gavetas</h3>
    <OpcoesBotoes rotulo="Quantas gavetas" :opcoes="[1, 2, 3, 4, 5].map((n) => [n, String(n)])" :model-value="el.G" @update:model-value="store.atualizar(el.id, { G: $event })" />
    <OpcoesBotoes rotulo="Trilho" :opcoes="[['telescopico', 'Telescópico'], ['oculto', 'Oculto']]" :model-value="el.trilho || 'telescopico'" @update:model-value="store.atualizar(el.id, { trilho: $event })" />
    <p v-if="gavInfo" class="frentes__info">
      Frente de {{ Math.round(gavInfo.hf) }} mm · trilho de {{ gavInfo.tl || 'nenhum (pouca profundidade)' }}{{ gavInfo.tl ? ' mm' : '' }} · folga de {{ gavInfo.folga }} mm por lado
    </p>
  </section>
</template>

<style scoped>
.frentes {
  display: grid;
  gap: 6px;
}
.frentes h3 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--color-muted);
  margin: 0;
}
.frentes__porta {
  display: grid;
  gap: 6px;
  padding: 8px;
  border: 1px solid var(--color-muted);
  border-radius: var(--radius);
  font-size: 12px;
}
.frentes__linha {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.frentes__linha select {
  font: inherit;
  color: var(--color-text);
  background: var(--color-bg);
  border: 1px solid var(--color-muted);
  border-radius: var(--radius);
  padding: 2px 4px;
}
.frentes__info {
  font-size: 11px;
  color: var(--color-muted);
  margin: 0;
}
</style>
