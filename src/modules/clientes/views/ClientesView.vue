<script setup>
// Lista de clientes no padrão do decor (protótipo aprovado). 10 por página; o clique abre a página do cliente.
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaRelativo } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import NovoClienteModal from '../components/NovoClienteModal.vue'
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
  router.push({ name: 'cliente', params: { id } })
}

function criado(cliente) {
  novo.value = false
  avisos.mostrar(`${cliente.nome} cadastrado. Agora inclua um endereço para abrir orçamentos.`)
  abrir(cliente.id)
}

const filtrando = computed(() => Boolean(filtros.busca || filtros.tipo || filtros.situacao || filtros.vendedor_id))
const limparFiltros = () => Object.assign(filtros, { busca: '', tipo: '', situacao: '', vendedor_id: '' })

const opcoesSituacao = [{ valor: '', rotulo: 'Todas as situações' }, ...SITUACOES]
const opcoesVendedor = computed(() => [{ valor: '', rotulo: 'Todos os vendedores' }, ...vendedores.value.map((v) => ({ valor: v.id, rotulo: v.nome }))])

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
  // Link antigo da ficha em janela (?c=) leva para a página do cliente.
  if (route.query.c) return router.replace({ name: 'cliente', params: { id: String(route.query.c) } })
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
      <SelectBusca id="filtro-situacao" v-model="filtros.situacao" class="sel-filtro" :opcoes="opcoesSituacao" rotulo="Situação" />
      <SelectBusca v-if="veTodos" id="filtro-vendedor" v-model="filtros.vendedor_id" class="sel-filtro" :opcoes="opcoesVendedor" rotulo="Vendedor" />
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
              <button class="btn bg bs bi" type="button" :aria-label="`Abrir página de ${c.nome}`" @click.stop="abrir(c.id)">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" /></svg>
              </button>
            </td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="clientes"
            :titulo="filtrando ? 'Nenhum cliente encontrado' : 'Ainda não há clientes'"
            :texto="filtrando ? 'Nenhum cliente bate com a busca e os filtros. Tente outros termos.' : 'Cadastre o primeiro cliente. Depois inclua o endereço para abrir orçamentos.'"
          >
            <template #acoes>
              <button v-if="filtrando" class="btn bg" type="button" @click="limparFiltros">Limpar filtros</button>
              <button v-if="sessao.pode('negociar')" class="btn bp" type="button" @click="novo = true">Novo cliente</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>

    <NovoClienteModal v-if="novo" :vendedores="vendedores" :escolhe-vendedor="veTodos" @fechar="novo = false" @criado="criado" />
  </section>
</template>
