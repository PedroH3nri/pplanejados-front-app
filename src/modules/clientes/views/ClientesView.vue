<script setup>
// Lista de clientes no padrão do decor, com a ficha em janela (protótipo aprovado). 10 por página.
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import NovoPossivelClienteModal from '@/modules/negociacoes/components/NovoPossivelClienteModal.vue'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaRelativo } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import EditarClienteModal from '../components/EditarClienteModal.vue'
import FichaClienteModal from '../components/FichaClienteModal.vue'
import NovaNegociacaoModal from '../components/NovaNegociacaoModal.vue'
import { listarClientes } from '../services/clientes'
import { CLASSE_SITUACAO, ORIGEM, SITUACOES, TIPOS } from '../services/rotulos'

const route = useRoute()
const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const veTodos = sessao.pode('ver_todas_carteiras')

const filtros = reactive({ busca: String(route.query.busca ?? ''), tipo: '', situacao: '', vendedor_id: '' })
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const aberto = ref(route.query.c ?? null)
const ficha = ref(null)
const editando = ref(null)
const negociando = ref(null)
const novo = ref(false)
const vendedores = ref([])
let espera = null

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarClientes({ ...filtros, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

const recomecar = () => (pagina.value === 0 ? carregar() : (pagina.value = 0))

function abrir(id) {
  aberto.value = id
  router.replace({ query: { ...route.query, c: id ?? undefined } })
}

function irParaNegociacao(id) {
  router.push({ name: 'negociacoes', query: { n: id } })
}

async function criado(negociacao) {
  novo.value = false
  avisos.mostrar(`${negociacao.cliente_nome} cadastrado e no funil como possível cliente.`)
  await recomecar()
  abrir(negociacao.cliente_id)
}

function salvo() {
  editando.value = null
  avisos.mostrar('Cliente atualizado.')
  ficha.value?.carregar()
  carregar()
}

function negociacaoCriada(negociacao) {
  negociando.value = null
  avisos.mostrar('Negociação criada como possível cliente.')
  irParaNegociacao(negociacao.id)
}

watch(pagina, carregar)
watch(() => [filtros.tipo, filtros.situacao, filtros.vendedor_id], recomecar)
watch(
  () => filtros.busca,
  () => {
    clearTimeout(espera)
    espera = setTimeout(recomecar, 300)
  },
)
// A busca do topo leva a /clientes?busca=...
watch(
  () => route.query.busca,
  (valor) => {
    if (valor !== undefined && valor !== filtros.busca) filtros.busca = String(valor)
  },
)

onMounted(() => {
  carregar()
  if (veTodos) vendedoresAtivos().then((v) => (vendedores.value = v)).catch(() => {})
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Clientes</h1>
        <p>Pessoas e empresas, de possíveis clientes a vendas fechadas.</p>
      </div>
      <div class="cab-acoes">
        <button v-if="sessao.pode('negociar')" class="btn bp" type="button" @click="novo = true">Novo cliente</button>
      </div>
    </div>

    <div class="filtros">
      <label class="busca campo-filtro">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>
        <input v-model="filtros.busca" class="in" type="search" placeholder="Nome, telefone ou bairro" aria-label="Buscar clientes" maxlength="100" />
      </label>
      <div class="seg" role="group" aria-label="Tipo de cliente">
        <button v-for="t in TIPOS" :key="t.valor" type="button" :aria-pressed="filtros.tipo === t.valor" @click="filtros.tipo = t.valor">{{ t.rotulo }}</button>
      </div>
      <select v-model="filtros.situacao" class="in auto" aria-label="Situação">
        <option value="">Todas as situações</option>
        <option v-for="s in SITUACOES" :key="s.valor" :value="s.valor">{{ s.rotulo }}</option>
      </select>
      <select v-if="veTodos" v-model="filtros.vendedor_id" class="in auto" aria-label="Vendedor">
        <option value="">Todos os vendedores</option>
        <option v-for="v in vendedores" :key="v.id" :value="v.id">{{ v.nome }}</option>
      </select>
      <span class="nota empurra" aria-live="polite">{{ estado === 'pronto' ? `${resultado.total.toLocaleString('pt-BR')} ${resultado.total === 1 ? 'cliente' : 'clientes'}` : '' }}</span>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os clientes. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table class="tbl tbl-clicavel" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Cliente</th><th>WhatsApp</th><th>Bairro</th><th>Origem</th><th>Situação</th><th>Último contato</th><th class="direita">Opções</th></tr>
        </thead>
        <tbody>
          <tr v-for="c in resultado.itens" :key="c.id" tabindex="0" @click="abrir(c.id)" @keydown.enter="abrir(c.id)">
            <td>
              <strong>{{ c.nome }}</strong>
              <span class="sub-linha bloco">{{ c.tipo === 'PJ' ? 'Empresa' : 'Pessoa física' }} · {{ c.vendedor.nome }}</span>
            </td>
            <td class="num sub-linha">{{ c.telefone }}</td>
            <td>{{ c.bairro ?? '–' }}</td>
            <td><span class="tag">{{ ORIGEM[c.origem] }}</span></td>
            <td><span :class="CLASSE_SITUACAO[c.situacao] ?? 'tag'">{{ c.situacao }}</span></td>
            <td class="sub-linha">{{ diaRelativo(c.ultimo_contato) }}</td>
            <td class="direita">
              <button class="btn bg bs bi" type="button" :aria-label="`Abrir ficha de ${c.nome}`" @click.stop="abrir(c.id)">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" /></svg>
              </button>
            </td>
          </tr>
          <tr v-if="estado === 'pronto' && !resultado.itens.length">
            <td colspan="7" class="sub-linha">
              {{ filtros.busca || filtros.tipo || filtros.situacao || filtros.vendedor_id ? 'Nenhum cliente com esses filtros.' : 'Nenhum cliente ainda. Comece pelo botão Novo cliente.' }}
            </td>
          </tr>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>

    <FichaClienteModal
      v-if="aberto"
      ref="ficha"
      :cliente-id="aberto"
      @fechar="abrir(null)"
      @editar="(c) => (editando = c)"
      @nova-negociacao="(c) => (negociando = c)"
      @abrir-negociacao="irParaNegociacao"
    />
    <EditarClienteModal v-if="editando" :cliente="editando" :vendedores="vendedores" @fechar="editando = null" @salvo="salvo" @enderecos="carregar" />
    <NovaNegociacaoModal v-if="negociando" :cliente="negociando" @fechar="negociando = null" @criada="negociacaoCriada" />
    <NovoPossivelClienteModal
      v-if="novo"
      modo-inicial="direto"
      :vendedores="vendedores"
      :escolhe-vendedor="veTodos"
      @fechar="novo = false"
      @criada="criado"
      @abrir="irParaNegociacao"
    />
  </section>
</template>
