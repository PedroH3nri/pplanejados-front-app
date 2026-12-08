<script setup>
// Ficha ao lado da lista de clientes (protótipo, tela Clientes): contato, CPF mascarado e histórico.
import { computed, ref, watch } from 'vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { linkWhatsApp, quando } from '@/services/formatos'
import { dadosPessoais, historicoCliente, obterCliente } from '../services/clientes'
import { ORIGEM } from '../services/rotulos'

const props = defineProps({ clienteId: { type: String, required: true } })
const emit = defineEmits(['fechar'])
const sessao = useSessaoStore()

const cliente = ref(null)
const eventos = ref([])
const completos = ref(null)
const erro = ref('')

const desde = computed(() =>
  cliente.value ? new Date(cliente.value.criado_em).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' }).replace(' de ', '/').replace('.', '') : '',
)
const local = computed(() => [cliente.value?.bairro, cliente.value?.cidade].filter(Boolean).join(', ') || '–')
const enderecoCompleto = (e) => `${e.logradouro}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ''} · ${e.bairro} · ${e.cidade}/${e.uf}`

async function carregar() {
  erro.value = ''
  completos.value = null
  try {
    ;[cliente.value, eventos.value] = await Promise.all([obterCliente(props.clienteId), historicoCliente(props.clienteId)])
  } catch (e) {
    erro.value = e.message
  }
}

async function mostrar() {
  try {
    completos.value = await dadosPessoais(props.clienteId)
  } catch (e) {
    erro.value = e.message
  }
}

watch(() => props.clienteId, carregar, { immediate: true })
</script>

<template>
  <aside class="card ficha-cliente" aria-label="Ficha do cliente">
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template v-if="cliente">
      <div class="janela-cab">
        <div>
          <h2>{{ cliente.nome }}</h2>
          <span class="drawer-sub">Cliente desde {{ desde }}</span>
        </div>
        <button class="btn bg bs bi" type="button" aria-label="Fechar ficha" @click="emit('fechar')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <dl class="dl dl-estreita">
        <dt>WhatsApp</dt>
        <dd>{{ cliente.telefone }}</dd>
        <dt>Endereço</dt>
        <dd>
          <template v-if="completos?.enderecos.length">
            <span v-for="e in completos.enderecos" :key="e.id" class="bloco">{{ enderecoCompleto(e) }}</span>
          </template>
          <template v-else>{{ local }}</template>
        </dd>
        <dt>{{ cliente.tipo === 'PJ' ? 'CNPJ' : 'CPF' }}</dt>
        <dd>
          <template v-if="completos">{{ completos.documento ?? 'Não informado' }}</template>
          <template v-else>
            {{ cliente.documento_mascarado ?? 'Não informado' }}
            <button
              v-if="sessao.pode('ver_documento_cliente') && (cliente.documento_mascarado || cliente.enderecos)"
              class="lk lk-destaque"
              type="button"
              @click="mostrar"
            >
              mostrar
            </button>
          </template>
        </dd>
        <dt>Origem</dt>
        <dd>{{ ORIGEM[cliente.origem] }}</dd>
        <dt>Vendedor</dt>
        <dd>{{ cliente.vendedor.nome }}</dd>
      </dl>
      <div class="linha-acoes">
        <a class="btn bp bs" :href="linkWhatsApp(cliente.telefone)" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>
      </div>
      <h3 class="titulo-secao">Histórico</h3>
      <ul class="tl">
        <li v-for="(h, i) in eventos" :key="i">
          {{ h.texto }}<span>{{ quando(h.quando) }}<template v-if="h.usuario_nome"> · {{ h.usuario_nome }}</template></span>
        </li>
      </ul>
      <p class="nota">CPF e endereço completo só aparecem para quem tem permissão, e cada visualização fica registrada.</p>
    </template>
  </aside>
</template>
