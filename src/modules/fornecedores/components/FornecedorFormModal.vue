<script setup>
// Cadastro e edição de fornecedor (gerente e marceneiro). CNPJ validado no back e único.
// Quem vende produtos marca as categorias; serviço sob medida (marmoraria, vidraçaria) dispensa.
import { computed, reactive, ref } from 'vue'
import CampoDinheiro from '@/components/global/forms/CampoDinheiro.vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { atualizarFornecedor, criarFornecedor } from '../services/fornecedores'

const props = defineProps({
  fornecedor: { type: Object, default: null },
  categorias: { type: Array, required: true },
})
const emit = defineEmits(['fechar', 'salvo'])

const CAMPOS = ['razao_social', 'nome_fantasia', 'cnpj', 'inscricao_estadual', 'contato', 'telefone', 'email', 'endereco', 'prazo_entrega_dias', 'pagamento', 'pedido_minimo', 'observacoes', 'servico', 'categorias']
const editando = Boolean(props.fornecedor)
const f = reactive(Object.fromEntries(CAMPOS.map((c) => [c, props.fornecedor?.[c] ?? null])))
f.servico = Boolean(f.servico)
f.categorias = [...(f.categorias ?? [])]
f.pedido_minimo = Number(f.pedido_minimo || 0)
const original = JSON.parse(JSON.stringify(f))
const erro = ref('')
const erros = ref({})
const enviando = ref(false)
const ativas = computed(() => props.categorias.filter((c) => c.ativo !== false))

function alternar(chave) {
  f.categorias = f.categorias.includes(chave) ? f.categorias.filter((c) => c !== chave) : [...f.categorias, chave]
}

async function salvar() {
  erro.value = ''
  erros.value = {}
  if (!f.servico && !f.categorias.length) {
    erro.value = 'Marque pelo menos uma categoria que o fornecedor vende, ou marque como serviço sob medida.'
    return
  }
  const dados = {}
  for (const campo of CAMPOS) {
    const valor = f[campo] === '' || (campo === 'pedido_minimo' && !f[campo]) ? null : f[campo]
    const antes = campo === 'pedido_minimo' && !original[campo] ? null : original[campo]
    const mudou = JSON.stringify(valor ?? null) !== JSON.stringify(antes ?? null)
    if (editando ? mudou : valor !== null) dados[campo] = valor
  }
  if (dados.telefone) dados.telefone = String(dados.telefone).replace(/\D/g, '')
  enviando.value = true
  try {
    emit('salvo', editando ? await atualizarFornecedor(props.fornecedor.id, dados) : await criarFornecedor(dados))
  } catch (e) {
    erro.value = e.message
    erros.value = e.campos ?? {}
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal :titulo="editando ? `Editar ${fornecedor.nome_fantasia}` : 'Novo fornecedor'" subtitulo="Toda entrada de estoque aponta para um fornecedor e uma nota fiscal." larga @fechar="emit('fechar')">
    <div class="grade-campos">
      <label class="campo">Nome fantasia<input v-model.trim="f.nome_fantasia" class="in" maxlength="100" required /></label>
      <label class="campo">Razão social<input v-model.trim="f.razao_social" class="in" maxlength="150" required /></label>
      <label class="campo">CNPJ<input v-model.trim="f.cnpj" class="in num" maxlength="18" placeholder="00.000.000/0000-00" required /><span v-if="erros.cnpj" class="erro-campo">{{ erros.cnpj }}</span></label>
      <label class="campo">Inscrição estadual<input v-model.trim="f.inscricao_estadual" class="in num" maxlength="20" /></label>
      <label class="campo">Contato<input v-model.trim="f.contato" class="in" maxlength="100" /></label>
      <label class="campo">Telefone<input v-model.trim="f.telefone" class="in num" type="tel" maxlength="15" placeholder="(45) 3025-1180" /><span v-if="erros.telefone" class="erro-campo">{{ erros.telefone }}</span></label>
      <label class="campo">E-mail<input v-model.trim="f.email" class="in" type="email" maxlength="254" /><span v-if="erros.email" class="erro-campo">{{ erros.email }}</span></label>
      <label class="campo campo-largo">Endereço<input v-model.trim="f.endereco" class="in" maxlength="250" /></label>
      <label class="campo">Prazo de entrega (dias)<input v-model.number="f.prazo_entrega_dias" class="in num" type="number" min="0" max="365" /></label>
      <label class="campo">Pagamento<input v-model.trim="f.pagamento" class="in" maxlength="80" placeholder="Boleto 28 dias" /></label>
      <div class="campo">
        <label for="forn-minimo">Pedido mínimo</label>
        <CampoDinheiro id="forn-minimo" v-model="f.pedido_minimo" />
      </div>
      <label class="campo campo-largo">Observações<textarea v-model.trim="f.observacoes" class="in" maxlength="1000" rows="2" /></label>
    </div>
    <label class="caixa-marcar">
      <input v-model="f.servico" type="checkbox" />
      <span><strong>Serviço sob medida</strong><span class="sub-linha bloco">Marmoraria, vidraçaria: os pedidos saem do projeto e são acompanhados em Produção, sem categorias.</span></span>
    </label>
    <fieldset v-if="!f.servico" class="sem-borda">
      <legend class="rotulo-campo">Fornece</legend>
      <div class="chips">
        <button v-for="c in ativas" :key="c.chave" type="button" class="btn bs" :class="f.categorias.includes(c.chave) ? 'bp' : 'bg'" :aria-pressed="f.categorias.includes(c.chave)" @click="alternar(c.chave)">{{ c.nome }}</button>
      </div>
    </fieldset>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="salvar">{{ enviando ? 'Salvando…' : editando ? 'Salvar' : 'Cadastrar fornecedor' }}</button>
    </template>
  </JanelaModal>
</template>
