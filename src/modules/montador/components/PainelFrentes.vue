<script setup>
// Portas e gavetas do elemento: quantidade, giro ou correr, lado, dobradiças, folha, pistão e trilho.
import { computed } from 'vue'
import { useProjetoStore } from '../stores/projeto.js'
import { configs, dobRecomendadas, medidasGavetas } from '../nucleo/geometria.js'
import OpcoesBotoes from './OpcoesBotoes.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { PUXADOR_PADRAO, PUXADORES_PADRAO } from '../nucleo/catalogo.js'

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

const MIOLOS = [['chapa', 'Mesma chapa'], ['palhinha', 'Palhinha'], ['vidro', 'Vidro'], ['perfurado', 'Chapa perfurada']]
const FUROS = { palhinha: { d: [4, 6, 8], passo: [8, 10, 13, 16], padrao: [6, 10] }, perfurado: { d: [3, 5, 8, 10], passo: [8, 12, 16, 20], padrao: [5, 12] } }
const opcoesPuxador = computed(() => PUXADORES_PADRAO.filter((x) => x.ativo !== false || x.id === el.value?.puxModelo).map((m) => ({ valor: m.id, rotulo: m.nome })))
const OPCOES_DOB = Array.from({ length: 7 }, (_, n) => ({ valor: n, rotulo: String(n) }))
const temFrentes = computed(() => temPortas.value || temGavetas.value)
const furos = computed(() => FUROS[el.value?.molMiolo])

/** Parte vazada da malha de furos (círculos de diâmetro d a cada passo). */
const vazado = computed(() => {
  if (!furos.value) return 0
  const d = el.value.furoD || furos.value.padrao[0], p = el.value.furoPasso || furos.value.padrao[1]
  return Math.round(((Math.PI * d * d) / 4 / (p * p)) * 100)
})

/** Altura (ou largura no basculante) que define as dobradiças recomendadas. */
const medidaPorta = (c) => (c.lado === 'cima' ? el.value.L / Math.max(1, cfgs.value.length) : el.value.A)
</script>

<template>
  <section v-if="temFrentes" class="frentes">
    <h3>Frente e puxador</h3>
    <div class="frentes__campo">
      <label class="frentes__rotulo" for="frentes-puxador">Puxador</label>
      <SelectBusca id="frentes-puxador" :model-value="el.puxModelo || PUXADOR_PADRAO" :opcoes="opcoesPuxador" @update:model-value="store.atualizar(el.id, { puxModelo: $event })" />
    </div>
    <p class="frentes__info">Posição automática: lado que abre; aéreo perto da base, balcão perto do topo, torre a 1 m do chão.</p>
    <OpcoesBotoes rotulo="Frente" :opcoes="[['lisa', 'Lisa'], ['shaker', 'Com moldura (shaker)']]" :model-value="el.frente || 'lisa'" @update:model-value="store.atualizar(el.id, { frente: $event })" />
    <template v-if="el.frente === 'shaker'">
      <span class="frentes__info">Largura da moldura</span>
      <OpcoesBotoes rotulo="Largura da moldura" :opcoes="[50, 65, 80].map((n) => [n, `${n} mm`])" :model-value="el.molLarg || 65" @update:model-value="store.atualizar(el.id, { molLarg: $event })" />
      <span class="frentes__info">Dentro da moldura</span>
      <OpcoesBotoes rotulo="Dentro da moldura" :opcoes="MIOLOS" :model-value="el.molMiolo || 'chapa'" @update:model-value="store.atualizar(el.id, { molMiolo: $event, furoD: undefined, furoPasso: undefined })" />
      <template v-if="(el.molMiolo || 'chapa') === 'chapa'">
        <span class="frentes__info">Rebaixo e perfil da borda</span>
        <OpcoesBotoes rotulo="Rebaixo" :opcoes="[3, 4, 6].map((n) => [n, `${n} mm`])" :model-value="el.molProf || 4" @update:model-value="store.atualizar(el.id, { molProf: $event })" />
        <OpcoesBotoes rotulo="Perfil" :opcoes="[['reto', 'Reto'], ['chanfrado', 'Chanfrado'], ['boleado', 'Boleado']]" :model-value="el.molPerfil || 'reto'" @update:model-value="store.atualizar(el.id, { molPerfil: $event })" />
      </template>
      <template v-if="furos">
        <span class="frentes__info">Tamanho do furo e distância entre furos ({{ vazado }}% vazado)</span>
        <OpcoesBotoes rotulo="Tamanho do furo" :opcoes="furos.d.map((n) => [n, `${n} mm`])" :model-value="el.furoD || furos.padrao[0]" @update:model-value="store.atualizar(el.id, { furoD: $event })" />
        <OpcoesBotoes rotulo="Distância entre furos" :opcoes="furos.passo.map((n) => [n, `${n} mm`])" :model-value="el.furoPasso || furos.padrao[1]" @update:model-value="store.atualizar(el.id, { furoPasso: $event })" />
      </template>
    </template>
  </section>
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
        <div class="frentes__linha">
          <label :for="`frentes-dob-${i}`">Dobradiças</label>
          <SelectBusca :id="`frentes-dob-${i}`" class="frentes__dob" :model-value="c.dob" :opcoes="OPCOES_DOB" @update:model-value="store.configurarPorta(el.id, i, { dob: Number($event) })" />
          <span class="frentes__info">recomendado {{ dobRecomendadas(medidaPorta(c)) }}</span>
        </div>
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
  gap: 8px;
}
.frentes h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--texto);
  margin: 0;
}
.frentes__porta {
  display: grid;
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--linha);
  border-radius: var(--raio);
  font-size: 13px;
}
.frentes__linha {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.frentes__campo {
  display: grid;
  gap: 4px;
}
.frentes__rotulo {
  font-size: 13px;
  font-weight: 600;
}
.frentes__dob {
  width: 72px;
}
.frentes__info {
  font-size: 12px;
  color: var(--texto-suave);
  margin: 0;
}
</style>
