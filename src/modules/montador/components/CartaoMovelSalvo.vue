<script setup>
// Card de um móvel salvo (protótipo: Móveis salvos). A foto vem à parte, só quando existe.
import { onMounted, ref } from 'vue'
import { reais } from '@/modules/orcamentos/services/proposta'
import { diaMes } from '@/services/formatos'
import { fotoMovelSalvo } from '../services/moveisSalvos.js'

const props = defineProps({ movel: { type: Object, required: true } })
defineEmits(['abrir', 'usar'])
const foto = ref(null)

const usos = (n) => (n ? `Usado ${n} ${n === 1 ? 'vez' : 'vezes'}` : 'Ainda não usado')
const elementos = (n) => `${n} ${n === 1 ? 'elemento' : 'elementos'}`

onMounted(async () => {
  if (!props.movel.tem_foto) return
  try {
    const { foto: f } = await fotoMovelSalvo(props.movel.id)
    if (typeof f === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(f)) foto.value = f
  } catch {
    foto.value = null
  }
})
</script>

<template>
  <article class="card ms-card">
    <div class="ms-foto">
      <img v-if="foto" :src="foto" :alt="`Vista do ${movel.nome}`" />
      <svg v-else width="96" height="74" viewBox="0 0 72 56" aria-hidden="true">
        <path d="M14 10h44v38H14z" fill="var(--cartao)" stroke="var(--texto-suave)" stroke-width="1.3" />
        <path d="M36 10v38M14 29h44" fill="none" stroke="var(--texto-suave)" />
      </svg>
    </div>
    <div class="ms-corpo">
      <strong>{{ movel.nome }}</strong>
      <span class="nota">{{ movel.medidas || '—' }} mm · {{ elementos(movel.elementos) }}</span>
      <span v-if="movel.orcamento" class="nota">Salvo do {{ movel.orcamento }}</span>
      <div class="ms-tags"><span class="tag">{{ movel.ambiente }}</span><span class="tag">{{ usos(movel.usos) }}</span></div>
      <div class="ms-pe">
        <strong class="num">{{ movel.preco == null ? 'Sem preço' : reais(movel.preco) }}</strong>
        <span class="nota">{{ movel.autor }} · {{ diaMes(movel.criado_em) }}</span>
      </div>
      <div class="ms-acoes">
        <button class="btn bg bs" type="button" @click="$emit('abrir', movel)">Abrir no montador</button>
        <button class="btn bg bs" type="button" @click="$emit('usar', movel)">Usar no orçamento</button>
      </div>
    </div>
  </article>
</template>
