<script setup>
// Novo possível cliente: colando a mensagem do configurador 3D (CFG-XXXX) ou de um contato direto.
// O site não envia nada para o sistema: ele só monta a mensagem; aqui a equipe confere e cria.
import { computed, ref, watch } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { ORIGENS } from '@/modules/clientes/services/rotulos'
import { importarConfigurador, criarNegociacao, lerConfigurador } from '../services/negociacoes'

const props = defineProps({
  modoInicial: { type: String, default: 'configurador' },
  vendedores: { type: Array, default: () => [] },
  escolheVendedor: { type: Boolean, default: false },
})
const opcoesVendedor = computed(() => [{ valor: '', rotulo: 'Eu mesmo' }, ...props.vendedores.map((v) => ({ valor: v.id, rotulo: v.nome }))])
const emit = defineEmits(['fechar', 'criada', 'abrir'])

const modo = ref(props.modoInicial)
const mensagem = ref('')
const leitura = ref(null)
const lendo = ref(false)
const nome = ref('')
const telefone = ref('')
const origem = ref('indicacao')
const ambientes = ref('')
const valor = ref('')
const vendedorId = ref('')
const erro = ref('')
const campos = ref({})
const enviando = ref(false)
let espera = null

const titulo = computed(() => (modo.value === 'configurador' ? 'Novo possível cliente do configurador 3D' : 'Novo possível cliente'))
const jaImportada = computed(() => leitura.value?.negociacao_id)

watch(mensagem, () => {
  clearTimeout(espera)
  leitura.value = null
  if (mensagem.value.trim().length >= 10) espera = setTimeout(ler, 400)
})

async function ler() {
  lendo.value = true
  erro.value = ''
  try {
    leitura.value = await lerConfigurador(mensagem.value)
  } catch (e) {
    erro.value = e.message
  } finally {
    lendo.value = false
  }
}

function corpo() {
  const vendedor = props.escolheVendedor && vendedorId.value ? { vendedor_id: vendedorId.value } : {}
  if (modo.value === 'configurador') return { mensagem: mensagem.value, nome: nome.value, telefone: telefone.value, ...vendedor }
  return {
    cliente: { nome: nome.value, telefone: telefone.value, origem: origem.value },
    ambientes: ambientes.value,
    valor_estimado: valor.value === '' ? null : String(valor.value),
    ...vendedor,
  }
}

async function criar() {
  erro.value = ''
  campos.value = {}
  if (modo.value === 'configurador' && !leitura.value) {
    erro.value = 'Cole a mensagem inteira do WhatsApp, com o código CFG.'
    return
  }
  enviando.value = true
  try {
    const salvar = modo.value === 'configurador' ? importarConfigurador : criarNegociacao
    emit('criada', await salvar(corpo()))
  } catch (e) {
    erro.value = e.message
    campos.value = e.campos ?? {}
  } finally {
    enviando.value = false
  }
}

const erroDe = (...chaves) => chaves.map((c) => campos.value[c]).find(Boolean)
</script>

<template>
  <JanelaModal :titulo="titulo" larga @fechar="emit('fechar')">
    <div class="linha-acoes" role="group" aria-label="De onde veio">
      <button class="btn bs" :class="modo === 'configurador' ? 'bp' : 'bg'" type="button" :aria-pressed="modo === 'configurador'" @click="modo = 'configurador'">
        Mensagem do configurador
      </button>
      <button class="btn bs" :class="modo === 'direto' ? 'bp' : 'bg'" type="button" :aria-pressed="modo === 'direto'" @click="modo = 'direto'">
        Contato direto
      </button>
    </div>

    <template v-if="modo === 'configurador'">
      <label class="campo">
        Mensagem recebida no WhatsApp
        <textarea v-model="mensagem" class="in" rows="6" maxlength="2000" placeholder="Cole aqui a mensagem com o código CFG-XXXX" />
      </label>
      <p v-if="lendo" class="nota" aria-live="polite">Lendo a mensagem…</p>
      <div v-if="leitura" class="pilha">
        <span class="nota">Lido automaticamente pelo código {{ leitura.codigo }}</span>
        <div class="chips">
          <span v-for="item in leitura.itens" :key="item" class="tag ac">{{ item }}</span>
        </div>
        <p v-if="jaImportada" class="aviso-erro" role="alert">
          Este pedido já virou negociação.
          <button class="lk" type="button" @click="emit('abrir', leitura.negociacao_id)">Abrir negociação</button>
        </p>
      </div>
    </template>

    <div class="grade-campos">
      <label class="campo">
        Nome do cliente
        <input v-model="nome" class="in" maxlength="200" autocomplete="off" />
        <span v-if="erroDe('nome', 'cliente.nome')" class="erro-campo">{{ erroDe('nome', 'cliente.nome') }}</span>
      </label>
      <label class="campo">
        WhatsApp
        <input v-model="telefone" class="in" inputmode="tel" maxlength="20" placeholder="(45) 99999-9999" autocomplete="off" />
        <span v-if="erroDe('telefone', 'cliente.telefone')" class="erro-campo">{{ erroDe('telefone', 'cliente.telefone') }}</span>
      </label>
      <div v-if="escolheVendedor" class="campo">
        <label for="possivel-vendedor">Responsável</label>
        <SelectBusca id="possivel-vendedor" v-model="vendedorId" :opcoes="opcoesVendedor" />
      </div>
      <template v-if="modo === 'direto'">
        <div class="campo">
          <label for="possivel-origem">Origem</label>
          <SelectBusca id="possivel-origem" v-model="origem" :opcoes="ORIGENS" />
        </div>
        <label class="campo">
          Ambientes
          <input v-model="ambientes" class="in" maxlength="200" placeholder="Ex.: Cozinha + lavanderia" />
          <span v-if="erroDe('ambientes')" class="erro-campo">{{ erroDe('ambientes') }}</span>
        </label>
        <label class="campo">
          Valor estimado
          <input v-model="valor" class="in" type="number" min="0" step="100" inputmode="decimal" placeholder="Opcional, em R$" />
          <span v-if="erroDe('valor_estimado')" class="erro-campo">{{ erroDe('valor_estimado') }}</span>
        </label>
      </template>
    </div>

    <p v-if="erro && !jaImportada" class="aviso-erro" role="alert">{{ erro }}</p>
    <p v-if="modo === 'configurador'" class="nota">O site não envia nada para o sistema: ele só monta a mensagem. Aqui a equipe confere e cria o cliente.</p>

    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando || Boolean(jaImportada)" @click="criar">Criar cliente e negociação</button>
    </template>
  </JanelaModal>
</template>
