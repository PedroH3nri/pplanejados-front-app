<script setup>
// Cartão de um cômodo do rascunho: tipo, identificação, fotos, medidas, materiais e o que o cliente pediu.
import { computed, ref } from 'vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import FotoProtegida from './FotoProtegida.vue'
import { PARTES, resumoMateriais } from '../services/rotulos'

const comodo = defineModel({ type: Object, required: true })
const props = defineProps({
  numero: { type: Number, required: true },
  orcamentoId: { type: String, required: true },
  opcoes: { type: Object, required: true }, // { tipos_comodo, materiais }
  unidade: { type: String, default: 'mm' },
  enviando: { type: Boolean, default: false },
})
const emit = defineEmits(['remover', 'fotos', 'remover-foto'])

const entradaFotos = ref(null)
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
          <label class="campo">Profund.<input v-model="m.profundidade" class="in num" inputmode="decimal" placeholder="—" /></label>
          <button class="btn bg bs bi" type="button" :aria-label="`Remover medida ${i + 1}`" @click="removerMedida(i)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <button class="btn bg bs tracejado" type="button" @click="adicionarMedida">+ Medida</button>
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

      <label class="campo campo-largo">
        O que o cliente pediu
        <textarea v-model="comodo.pedido" class="in" rows="4" maxlength="4000" placeholder="Ex.: armários do chão ao teto, torre quente para forno e micro-ondas, ilha com cooktop" />
      </label>
    </div>
  </article>
</template>
