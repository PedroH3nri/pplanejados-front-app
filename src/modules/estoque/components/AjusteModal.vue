<script setup>
// Ajuste de inventário (gerente e marceneiro): soma ou tira do saldo, sempre com motivo. Nunca deixa negativo.
import { computed, onMounted, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { todosOsProdutos } from '@/modules/catalogo/services/catalogo'
import { quantidade as qtd } from '@/modules/catalogo/services/unidades'
import { ajustarEstoque } from '../services/estoque'

const emit = defineEmits(['fechar', 'ajustado'])
const produtos = ref([])
const produtoId = ref(null)
const sentido = ref('tirar')
const quantidade = ref('')
const motivo = ref('')
const erro = ref('')
const enviando = ref(false)

const opcoes = computed(() => produtos.value.map((p) => ({ valor: p.id, rotulo: `${p.codigo} · ${p.nome}` })))
const produto = computed(() => produtos.value.find((p) => p.id === produtoId.value) ?? null)
const depois = computed(() => {
  if (!produto.value || !Number(quantidade.value)) return null
  return Number(produto.value.saldo) + (sentido.value === 'tirar' ? -1 : 1) * Number(quantidade.value)
})

async function ajustar() {
  erro.value = ''
  if (!produto.value || !(Number(quantidade.value) > 0) || motivo.value.trim().length < 3) {
    erro.value = 'Escolha o produto, a quantidade e escreva o motivo.'
    return
  }
  if (depois.value < 0) {
    erro.value = 'O saldo não pode ficar negativo.'
    return
  }
  enviando.value = true
  try {
    const q = sentido.value === 'tirar' ? -Number(quantidade.value) : Number(quantidade.value)
    emit('ajustado', await ajustarEstoque({ produto_id: produtoId.value, quantidade: q.toFixed(2), motivo: motivo.value.trim() }))
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  produtos.value = await todosOsProdutos().catch(() => [])
})
</script>

<template>
  <JanelaModal titulo="Ajuste de inventário" subtitulo="Contagem, perda ou avaria. Fica registrado com quem fez." @fechar="emit('fechar')">
    <div class="campo">
      <label for="aj-produto">Produto</label>
      <SelectBusca id="aj-produto" v-model="produtoId" :opcoes="opcoes" vazio="Escolha o produto" />
    </div>
    <div class="seg" role="group" aria-label="Somar ou tirar">
      <button type="button" :aria-pressed="sentido === 'tirar'" @click="sentido = 'tirar'">Tirar do saldo</button>
      <button type="button" :aria-pressed="sentido === 'somar'" @click="sentido = 'somar'">Somar ao saldo</button>
    </div>
    <div class="grade-campos">
      <label class="campo">Quantidade<input v-model="quantidade" class="in num" type="number" min="0.01" step="0.01" /></label>
      <div v-if="produto" class="campo">
        <span>Saldo</span>
        <strong class="num valor-campo">{{ qtd(produto.saldo, produto.unidade) }}<template v-if="depois !== null"> → <span :class="{ 'texto-erro': depois < 0 }">{{ qtd(depois, produto.unidade) }}</span></template></strong>
      </div>
    </div>
    <label class="campo">Motivo<input v-model="motivo" class="in" maxlength="300" placeholder="contagem mensal, chapa avariada…" /></label>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="ajustar">{{ enviando ? 'Ajustando…' : 'Ajustar saldo' }}</button>
    </template>
  </JanelaModal>
</template>
