<script setup>
// Novo cliente (protótipo aprovado): só os dados da pessoa ou empresa. Endereços entram depois, na página do cliente.
import { computed, reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { criarCliente } from '../services/clientes'
import { ORIGENS } from '../services/rotulos'

const props = defineProps({
  vendedores: { type: Array, default: () => [] },
  escolheVendedor: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'criado'])

const form = reactive({ tipo: 'PF', nome: '', documento: '', telefone: '', email: '', origem: null, vendedor_id: null, consentimento: false })
const erros = ref({})
const enviando = ref(false)

const pj = computed(() => form.tipo === 'PJ')
const opcoesOrigem = ORIGENS.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))
const opcoesVendedor = computed(() => props.vendedores.map((v) => ({ valor: v.id, rotulo: v.nome })))

async function salvar() {
  erros.value = {}
  if (!form.origem) erros.value.origem = 'Escolha de onde o cliente veio.'
  if (Object.keys(erros.value).length) return
  enviando.value = true
  try {
    const dados = {
      tipo: form.tipo,
      nome: form.nome.trim(),
      telefone: form.telefone.trim(),
      origem: form.origem,
      consentimento_contato: form.consentimento,
    }
    if (form.documento.trim()) dados.documento = form.documento.trim()
    if (form.email.trim()) dados.email = form.email.trim()
    if (props.escolheVendedor && form.vendedor_id) dados.vendedor_id = form.vendedor_id
    emit('criado', await criarCliente(dados))
  } catch (e) {
    erros.value = { ...e.campos, _: e.message }
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <JanelaModal titulo="Novo cliente" subtitulo="Só os dados do cliente. Endereços e orçamentos entram depois, na página dele." larga @fechar="emit('fechar')">
    <form class="pilha" novalidate @submit.prevent="salvar">
      <div class="seg" role="group" aria-label="Tipo de cliente">
        <button type="button" :aria-pressed="!pj" @click="form.tipo = 'PF'">Pessoa física</button>
        <button type="button" :aria-pressed="pj" @click="form.tipo = 'PJ'">Empresa</button>
      </div>

      <div class="grade-campos">
        <label class="campo">
          {{ pj ? 'Razão social ou nome da empresa' : 'Nome completo' }}
          <input v-model="form.nome" class="in" maxlength="200" autocomplete="off" required />
          <span v-if="erros.nome" class="erro-campo">{{ erros.nome }}</span>
        </label>
        <label class="campo">
          {{ pj ? 'CNPJ' : 'CPF' }}
          <input v-model="form.documento" class="in" inputmode="numeric" maxlength="18" :placeholder="pj ? '00.000.000/0000-00' : '000.000.000-00'" autocomplete="off" />
          <span v-if="erros.documento" class="erro-campo">{{ erros.documento }}</span>
          <span v-else class="nota">Opcional até fechar a venda.</span>
        </label>
        <label class="campo">
          WhatsApp
          <input v-model="form.telefone" class="in" inputmode="tel" maxlength="20" placeholder="(45) 99999-9999" autocomplete="off" required />
          <span v-if="erros.telefone" class="erro-campo">{{ erros.telefone }}</span>
        </label>
        <label class="campo">
          E-mail
          <input v-model="form.email" class="in" type="email" maxlength="254" placeholder="opcional" autocomplete="off" />
          <span v-if="erros.email" class="erro-campo">{{ erros.email }}</span>
        </label>
        <div class="campo">
          <label for="novo-origem">Origem</label>
          <SelectBusca id="novo-origem" v-model="form.origem" :opcoes="opcoesOrigem" vazio="De onde veio?" />
          <span v-if="erros.origem" class="erro-campo">{{ erros.origem }}</span>
        </div>
        <div v-if="escolheVendedor" class="campo">
          <label for="novo-vendedor">Vendedor</label>
          <SelectBusca id="novo-vendedor" v-model="form.vendedor_id" :opcoes="opcoesVendedor" vazio="Eu mesmo" />
          <span v-if="erros.vendedor_id" class="erro-campo">{{ erros.vendedor_id }}</span>
        </div>
      </div>

      <label class="caixa-marcar">
        <input v-model="form.consentimento" type="checkbox" />
        <span>Cliente autorizou receber contato por WhatsApp e e-mail</span>
      </label>

      <p v-if="erros._" class="aviso-erro" role="alert">{{ erros._ }}</p>
      <div class="janela-pe">
        <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
        <button class="btn bp" type="submit" :disabled="enviando">{{ enviando ? 'Cadastrando…' : 'Cadastrar cliente' }}</button>
      </div>
    </form>
  </JanelaModal>
</template>
