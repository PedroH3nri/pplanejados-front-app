<script setup>
// Cartão de um cômodo do rascunho: tipo, identificação, fotos, medidas, materiais e o que o cliente pediu.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { computed, ref } from 'vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { moeda } from '@/services/formatos'
import FotoProtegida from './FotoProtegida.vue'
import DesenhoPlanta from '@/components/global/planta/DesenhoPlanta.vue'
import { area } from '@/modules/montador/nucleo/planta.js'
import { PARTES, resumoMateriais } from '../services/rotulos'

const comodo = defineModel({ type: Object, required: true })
const props = defineProps({
  numero: { type: Number, required: true },
  orcamentoId: { type: String, required: true },
  opcoes: { type: Object, required: true }, // { tipos_comodo, materiais }
  unidade: { type: String, default: 'mm' },
  enviando: { type: Boolean, default: false },
  moveis: { type: Array, default: () => [] },
  editavel: { type: Boolean, default: true },
})
const emit = defineEmits(['remover', 'fotos', 'remover-foto', 'remover-movel'])
const montador = (extra = {}) => ({ name: 'montador', query: { orcamento: props.orcamentoId, comodo: comodo.value.id, ...extra } })

const entradaFotos = ref(null)
const planta = computed(() => comodo.value.planta || null)
const resumoPlanta = computed(() => {
  const p = planta.value
  if (!p) return ''
  const m2 = (area(p.cantos) / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return `${p.cantos.length} paredes · ${m2} m² · ${p.aberturas?.length || 0} aberturas · ${p.pontos?.length || 0} pontos · ${p.moveis?.length || 0} móveis desenhados`
})
const prefixo = computed(() => `comodo-${comodo.value.id}`)
const outro = computed(() => comodo.value.tipo === 'Outro')
const opcoesTipo = computed(() => props.opcoes.tipos_comodo.map((t) => ({ valor: t, rotulo: t })))
const resumo = computed(() => resumoMateriais(comodo.value.materiais))

function opcoesDaParte(parte) {
  return [{ valor: '', rotulo: 'Ainda não escolheu' }, ...props.opcoes.materiais[parte].map((o) => ({ valor: o.valor, rotulo: o.rotulo }))]
}

function amostra(parte) {
  const escolhida = props.opcoes.materiais[parte].find((o) => o.valor === comodo.value.materiais[parte])
  return escolhida?.cor ?? null
}

function mudarMaterial(parte, valor) {
  comodo.value.materiais = { ...comodo.value.materiais, [parte]: valor || null }
}

function adicionarMedida() {
  comodo.value.medidas = [...comodo.value.medidas, { onde: '', largura: '', altura: '', profundidade: '' }]
}

function removerMedida(i) {
  comodo.value.medidas = comodo.value.medidas.filter((_, j) => j !== i)
}

function escolherFotos(evento) {
  const arquivos = [...(evento.target.files ?? [])]
  evento.target.value = ''
  if (arquivos.length) emit('fotos', arquivos)
}
</script>

<template>
  <article class="card comodo">
    <header class="comodo-cab">
      <span class="comodo-n" aria-hidden="true">{{ numero }}</span>
      <div class="campo comodo-tipo">
        <label :for="`${prefixo}-tipo`">Cômodo</label>
        <SelectBusca :id="`${prefixo}-tipo`" v-model="comodo.tipo" :opcoes="opcoesTipo" vazio="Escolha o cômodo" />
      </div>
      <label class="campo comodo-ident">
        {{ outro ? 'Qual cômodo?' : 'Identificação' }}
        <input v-model="comodo.identificacao" class="in" maxlength="60" :placeholder="outro ? 'Ex.: sótão' : 'Ex.: do casal, 2'" />
      </label>
      <button class="btn bg bs" type="button" @click="emit('remover')">Remover cômodo</button>
    </header>

    <div class="comodo-corpo">
      <section class="comodo-secao" :aria-labelledby="`${prefixo}-fotos`">
        <div class="secao-titulo">
          <h3 :id="`${prefixo}-fotos`">Fotos</h3>
          <span class="nota">{{ comodo.fotos.length ? `${comodo.fotos.length} ${comodo.fotos.length > 1 ? 'fotos' : 'foto'}` : 'Nenhuma foto ainda' }}</span>
        </div>
        <div class="fotos">
          <figure v-for="(f, i) in comodo.fotos" :key="f.id" class="foto">
            <FotoProtegida :orcamento-id="orcamentoId" :foto-id="f.id" :alt="`Foto ${i + 1} do cômodo ${numero}`" />
            <button class="btn bg bs bi foto-remover" type="button" :aria-label="`Remover foto ${i + 1}`" @click="emit('remover-foto', f)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </figure>
          <button class="btn bg foto-nova" type="button" :disabled="enviando" @click="entradaFotos.click()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>
            {{ enviando ? 'Enviando…' : 'Adicionar fotos' }}
          </button>
          <input ref="entradaFotos" class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" multiple tabindex="-1" @change="escolherFotos" />
        </div>
      </section>

      <section class="comodo-secao" :aria-labelledby="`${prefixo}-medidas`">
        <div class="secao-titulo">
          <h3 :id="`${prefixo}-medidas`">Medidas</h3>
          <span class="nota">em {{ unidade }}</span>
        </div>
        <div v-for="(m, i) in comodo.medidas" :key="i" class="medida">
          <label class="campo">Onde<input v-model="m.onde" class="in" maxlength="80" placeholder="Ex.: parede da pia" /></label>
          <label class="campo">Largura<input v-model="m.largura" class="in num" inputmode="decimal" /></label>
          <label class="campo">Altura<input v-model="m.altura" class="in num" inputmode="decimal" /></label>
          <label class="campo">Profund.<input v-model="m.profundidade" class="in num" inputmode="decimal" placeholder="–" /></label>
          <button class="btn bg bs bi" type="button" :aria-label="`Remover medida ${i + 1}`" @click="removerMedida(i)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <button class="btn bg bs tracejado" type="button" @click="adicionarMedida"><IconeMenu nome="adicionar" />Medida</button>
      </section>

      <section class="comodo-secao" :aria-labelledby="`${prefixo}-mat`">
        <div class="secao-titulo">
          <h3 :id="`${prefixo}-mat`">Materiais e cores</h3>
          <span :class="resumo.classe">{{ resumo.texto }}</span>
        </div>
        <div class="materiais">
          <div v-for="p in PARTES" :key="p.chave" class="campo">
            <label :for="`${prefixo}-${p.chave}`">{{ p.rotulo }}</label>
            <div class="material">
              <span class="amostra" :class="{ vazia: !amostra(p.chave) }" :style="amostra(p.chave) ? { background: amostra(p.chave) } : null" aria-hidden="true" />
              <SelectBusca :id="`${prefixo}-${p.chave}`" :model-value="comodo.materiais[p.chave] ?? ''" :opcoes="opcoesDaParte(p.chave)" @update:model-value="mudarMaterial(p.chave, $event)" />
            </div>
          </div>
        </div>
        <label class="campo">
          Combinação ou observação
          <input v-model="comodo.combinacao" class="in" maxlength="300" placeholder="Ex.: quer ver Freijó com Off-white e com Grafite antes de decidir" />
        </label>
        <span class="nota">As opções vêm dos cadastros da empresa.</span>
      </section>

      <section class="comodo-secao campo-largo" :aria-labelledby="`${prefixo}-planta`">
        <div class="secao-titulo">
          <h3 :id="`${prefixo}-planta`">Planta do cômodo</h3>
          <span class="nota">{{ planta ? resumoPlanta : 'Paredes, portas, janelas e pontos da obra, desenhados antes do 3D' }}</span>
        </div>
        <div v-if="planta" class="planta-mini">
          <DesenhoPlanta :planta="planta" :moveis="planta.moveis || []" :ver-pontos="false" :interativo="false" />
        </div>
        <RouterLink v-if="editavel && comodo.tipo" class="btn bg bs" :class="{ tracejado: !planta }" :to="montador({ planta: 1 })"><IconeMenu v-if="!planta" nome="adicionar" />{{ planta ? 'Editar a planta' : 'Desenhar a planta' }}</RouterLink>
      </section>

      <section class="comodo-secao campo-largo" :aria-labelledby="`${prefixo}-moveis`">
        <div class="secao-titulo">
          <h3 :id="`${prefixo}-moveis`">Móveis</h3>
          <span class="nota">{{ moveis.length ? `${moveis.length} ${moveis.length > 1 ? 'móveis' : 'móvel'} · ${moeda(moveis.reduce((t, m) => t + m.preco_total, 0))}` : 'Feitos no montador, com preço e lista de materiais' }}</span>
        </div>
        <div v-for="m in moveis" :key="m.item" class="movel">
          <img v-if="m.foto" :src="m.foto" class="movel-foto" alt="" />
          <span v-else class="movel-foto" aria-hidden="true" />
          <div class="cresce">
            <strong>{{ m.nome }}</strong>
            <span class="sub-linha bloco">{{ m.medidas }} · {{ m.quantidade }} un · versão {{ m.versao }}</span>
            <span v-if="m.abaixo_minima" class="tag wn">Margem abaixo da mínima: precisa do gerente</span>
          </div>
          <div class="movel-valor">
            <strong class="num">{{ moeda(m.preco_total) }}</strong>
            <span v-if="m.margem_final !== null" class="sub-linha bloco num">custo {{ moeda(m.custo_total) }} · {{ m.margem_final.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }}%</span>
          </div>
          <div v-if="editavel" class="movel-acoes">
            <RouterLink class="btn bg bs" :to="montador({ versao: m.id })">Editar no montador</RouterLink>
            <button class="btn bg bs bi" type="button" :aria-label="`Tirar ${m.nome} do orçamento`" @click="emit('remover-movel', m)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
        </div>
        <RouterLink v-if="editavel && comodo.tipo" class="btn bg bs tracejado" :to="montador()"><IconeMenu nome="adicionar" />Móvel no montador</RouterLink>
        <span v-else-if="editavel" class="nota">Escolha o cômodo para montar os móveis dele.</span>
      </section>

      <label class="campo campo-largo">
        O que o cliente pediu
        <textarea v-model="comodo.pedido" class="in" rows="4" maxlength="4000" placeholder="Ex.: armários do chão ao teto, torre quente para forno e micro-ondas, ilha com cooktop" />
      </label>
    </div>
  </article>
</template>

<style scoped>
.planta-mini { height: 220px; background: var(--superficie); border: 1px solid var(--linha); border-radius: var(--raio-cartao); padding: 8px; }
</style>
