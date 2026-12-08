<script setup>
// Editar cliente (protótipo aprovado): dados, contato autorizado e endereços.
// Endereços gravam na hora (incluir, editar, remover); os dados gravam no "Salvar alterações".
import { computed, reactive, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { confirmar } from '@/components/global/feedback/confirmar'
import { adicionarEndereco, atualizarCliente, atualizarEndereco, removerEndereco } from '../services/clientes'
import { ORIGENS, dataCompleta, enderecoEmLinha } from '../services/rotulos'

const props = defineProps({
  cliente: { type: Object, required: true },
  vendedores: { type: Array, default: () => [] },
})
const emit = defineEmits(['fechar', 'salvo', 'enderecos'])
const sessao = useSessaoStore()
const escolheVendedor = computed(() => sessao.pode('ver_todas_carteiras'))
const opcoesVendedor = computed(() => {
  const lista = props.vendedores.map((v) => ({ valor: v.id, rotulo: v.nome }))
  const atual = props.cliente.vendedor
  return lista.some((o) => o.valor === atual.id) ? lista : [{ valor: atual.id, rotulo: atual.nome }, ...lista]
})

const form = reactive({
  tipo: props.cliente.tipo,
  nome: props.cliente.nome,
  documento: props.cliente.documento ?? '',
  telefone: props.cliente.telefone ?? '',
  email: props.cliente.email ?? '',
  origem: props.cliente.origem,
  vendedor_id: props.cliente.vendedor.id,
  consentimento: Boolean(props.cliente.consentimento_contato_em),
})
const erros = ref({})
const enviando = ref(false)

const enderecos = ref([...props.cliente.enderecos])
const VAZIO = { apelido: '', cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' }
const editando = ref(null) // null, 'novo' ou id do endereço
const rascunho = reactive({ ...VAZIO })
const errosEndereco = ref({})

const pj = computed(() => form.tipo === 'PJ')
const mudou = (campo, original) => String(form[campo] ?? '').trim() !== String(original ?? '')

function dadosAlterados() {
  const c = props.cliente
  const dados = {}
  for (const campo of ['tipo', 'nome', 'origem']) if (mudou(campo, c[campo])) dados[campo] = form[campo].trim?.() ?? form[campo]
  for (const campo of ['documento', 'telefone', 'email']) if (form[campo].trim() && mudou(campo, c[campo])) dados[campo] = form[campo].trim()
  if (escolheVendedor.value && form.vendedor_id !== c.vendedor.id) dados.vendedor_id = form.vendedor_id
  if (form.consentimento !== Boolean(c.consentimento_contato_em)) dados.consentimento_contato = form.consentimento
  return dados
}

async function salvar() {
  const dados = dadosAlterados()
  if (!Object.keys(dados).length) return emit('fechar')
  erros.value = {}
  enviando.value = true
  try {
    emit('salvo', await atualizarCliente(props.cliente.id, dados))
  } catch (e) {
    erros.value = { ...e.campos, _: e.message }
  } finally {
    enviando.value = false
  }
}

function abrirEndereco(endereco) {
  Object.assign(rascunho, VAZIO, endereco ? Object.fromEntries(Object.keys(VAZIO).map((k) => [k, endereco[k] ?? ''])) : {})
  errosEndereco.value = {}
  editando.value = endereco?.id ?? 'novo'
}

async function gravarEndereco() {
  const dados = Object.fromEntries(Object.entries(rascunho).map(([k, v]) => [k, v.trim() || null]))
  errosEndereco.value = {}
  try {
    if (editando.value === 'novo') {
      enderecos.value.push(await adicionarEndereco(props.cliente.id, dados))
    } else {
      const salvo = await atualizarEndereco(props.cliente.id, editando.value, dados)
      enderecos.value = enderecos.value.map((e) => (e.id === salvo.id ? salvo : e))
    }
    editando.value = null
    emit('enderecos')
  } catch (e) {
    errosEndereco.value = { ...e.campos, _: e.message }
  }
}

async function remover(endereco) {
  const sim = await confirmar({
    titulo: 'Remover este endereço?',
    texto: `${endereco.apelido || 'Endereço'}: ${enderecoEmLinha(endereco)}. Orçamentos já feitos para ele continuam guardados.`,
    botao: 'Remover endereço',
    perigo: true,
  })
  if (!sim) return
  try {
    await removerEndereco(props.cliente.id, endereco.id)
    enderecos.value = enderecos.value.filter((e) => e.id !== endereco.id)
    emit('enderecos')
  } catch (e) {
    errosEndereco.value = { _: e.message }
  }
}
</script>

<template>
  <JanelaModal titulo="Editar cliente" :subtitulo="`${cliente.nome} · vendedor ${cliente.vendedor.nome}`" larga @fechar="emit('fechar')">
    <div class="linha-acoes" role="group" aria-label="Tipo de cliente">
      <button class="btn bs" :class="!pj ? 'bp' : 'bg'" type="button" :aria-pressed="!pj" @click="form.tipo = 'PF'">Pessoa física</button>
      <button class="btn bs" :class="pj ? 'bp' : 'bg'" type="button" :aria-pressed="pj" @click="form.tipo = 'PJ'">Empresa</button>
    </div>

    <div class="grade-campos">
      <label class="campo">
        {{ pj ? 'Razão social ou nome da empresa' : 'Nome completo' }}
        <input v-model="form.nome" class="in" maxlength="200" autocomplete="off" />
        <span v-if="erros.nome" class="erro-campo">{{ erros.nome }}</span>
      </label>
      <label class="campo">
        {{ pj ? 'CNPJ' : 'CPF' }}
        <input v-model="form.documento" class="in" inputmode="numeric" maxlength="18" :placeholder="pj ? '00.000.000/0000-00' : '000.000.000-00'" autocomplete="off" />
        <span v-if="erros.documento" class="erro-campo">{{ erros.documento }}</span>
        <span v-else class="nota">Opcional até fechar a venda; conferido pelos dígitos.</span>
      </label>
      <label class="campo">
        WhatsApp
        <input v-model="form.telefone" class="in" inputmode="tel" maxlength="20" autocomplete="off" />
        <span v-if="erros.telefone" class="erro-campo">{{ erros.telefone }}</span>
      </label>
      <label class="campo">
        E-mail
        <input v-model="form.email" class="in" type="email" maxlength="254" placeholder="opcional" autocomplete="off" />
        <span v-if="erros.email" class="erro-campo">{{ erros.email }}</span>
      </label>
      <div class="campo">
        <label for="editar-origem">Origem</label>
        <SelectBusca id="editar-origem" v-model="form.origem" :opcoes="ORIGENS" />
      </div>
      <div v-if="escolheVendedor" class="campo">
        <label for="editar-vendedor">Vendedor</label>
        <SelectBusca id="editar-vendedor" v-model="form.vendedor_id" :opcoes="opcoesVendedor" />
        <span v-if="erros.vendedor_id" class="erro-campo">{{ erros.vendedor_id }}</span>
      </div>
    </div>

    <label class="caixa-marcar">
      <input v-model="form.consentimento" type="checkbox" />
      <span>
        Cliente autorizou receber contato por WhatsApp e e-mail
        <span v-if="cliente.consentimento_contato_em" class="nota bloco">Registrado em {{ dataCompleta(cliente.consentimento_contato_em) }}</span>
      </span>
    </label>

    <section class="secao" aria-labelledby="ed-enderecos">
      <div class="linha-acoes">
        <h3 id="ed-enderecos">Endereços</h3>
        <span class="tag">{{ enderecos.length }}</span>
        <button v-if="editando !== 'novo'" class="btn bg bs empurra" type="button" @click="abrirEndereco(null)">Adicionar endereço</button>
      </div>
      <p v-if="!enderecos.length && editando !== 'novo'" class="nota">Nenhum endereço ainda.</p>
      <template v-for="e in enderecos" :key="e.id">
        <div class="item-endereco" :class="{ selecionada: editando === e.id }">
          <div class="cresce">
            <strong>{{ e.apelido || 'Endereço' }}</strong>
            <span class="sub-linha bloco">{{ enderecoEmLinha(e) }}</span>
          </div>
          <button class="lk" type="button" @click="abrirEndereco(e)">Editar</button>
          <button class="lk lk-suave" type="button" @click="remover(e)">Remover</button>
        </div>
      </template>
      <div v-if="editando" class="form-endereco" role="group" :aria-label="editando === 'novo' ? 'Novo endereço' : 'Editar endereço'">
        <div class="grade-endereco">
          <label class="campo">CEP<input v-model="rascunho.cep" class="in" inputmode="numeric" maxlength="9" /><span v-if="errosEndereco.cep" class="erro-campo">{{ errosEndereco.cep }}</span></label>
          <label class="campo">Apelido<input v-model="rascunho.apelido" class="in" maxlength="60" placeholder="Opcional, ex.: Casa, Loja" /></label>
          <label class="campo">Rua<input v-model="rascunho.logradouro" class="in" maxlength="200" /><span v-if="errosEndereco.logradouro" class="erro-campo">{{ errosEndereco.logradouro }}</span></label>
          <label class="campo">Número<input v-model="rascunho.numero" class="in" maxlength="20" /><span v-if="errosEndereco.numero" class="erro-campo">{{ errosEndereco.numero }}</span></label>
          <label class="campo">Complemento<input v-model="rascunho.complemento" class="in" maxlength="100" placeholder="Opcional" /></label>
          <label class="campo">Bairro<input v-model="rascunho.bairro" class="in" maxlength="100" /><span v-if="errosEndereco.bairro" class="erro-campo">{{ errosEndereco.bairro }}</span></label>
          <label class="campo">Cidade<input v-model="rascunho.cidade" class="in" maxlength="100" /><span v-if="errosEndereco.cidade" class="erro-campo">{{ errosEndereco.cidade }}</span></label>
          <label class="campo">UF<input v-model="rascunho.uf" class="in" maxlength="2" /><span v-if="errosEndereco.uf" class="erro-campo">{{ errosEndereco.uf }}</span></label>
        </div>
        <p v-if="errosEndereco._" class="aviso-erro" role="alert">{{ errosEndereco._ }}</p>
        <div class="linha-acoes linha-fim-direita">
          <button class="btn bg bs" type="button" @click="editando = null">Cancelar</button>
          <button class="btn bp bs" type="button" @click="gravarEndereco">{{ editando === 'novo' ? 'Incluir endereço' : 'Salvar endereço' }}</button>
        </div>
      </div>
    </section>

    <p class="nota">Salvar fica registrado na auditoria, com quem alterou e quando.</p>
    <p v-if="erros._" class="aviso-erro" role="alert">{{ erros._ }}</p>
    <template #rodape>
      <button class="btn bg" type="button" @click="emit('fechar')">Cancelar</button>
      <button class="btn bp" type="button" :disabled="enviando" @click="salvar">Salvar alterações</button>
    </template>
  </JanelaModal>
</template>
