<script setup>
// Lista de orçamentos (protótipo aprovado): busca, situação e vendedor; 10 por página.
// O orçamento nasce do endereço do cliente, então "Novo orçamento" leva a Clientes.
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaRelativo, moeda } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import { listarOrcamentos } from '../services/orcamentos'
import { SITUACAO, SITUACOES } from '../services/rotulos'

const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()
const veTodos = sessao.pode('ver_todas_carteiras')

const filtros = reactive({ busca: '', situacao: '', vendedor_id: '' })
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const vendedores = ref([])
let espera = null

async function carregar() {
  estado.value = 'carregando'
  try {
    resultado.value = await listarOrcamentos({ ...filtros, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

const recomecar = () => (pagina.value === 0 ? carregar() : (pagina.value = 0))
const abrir = (id) => router.push({ name: 'orcamento', params: { id } })

function novo() {
  avisos.mostrar('Escolha o cliente. O orçamento abre pelo endereço dele.')
  router.push({ name: 'clientes' })
}

const filtrando = computed(() => Boolean(filtros.busca || filtros.situacao || filtros.vendedor_id))
const limparFiltros = () => Object.assign(filtros, { busca: '', situacao: '', vendedor_id: '' })

const opcoesSituacao = [{ valor: '', rotulo: 'Todas as situações' }, ...SITUACOES]
const opcoesVendedor = computed(() => [{ valor: '', rotulo: 'Todos os vendedores' }, ...vendedores.value.map((v) => ({ valor: v.id, rotulo: v.nome }))])
const comodos = (lista) => (lista.length ? lista.join(', ') : '–')

watch(pagina, carregar)
watch(() => [filtros.situacao, filtros.vendedor_id], recomecar)
watch(
  () => filtros.busca,
  () => {
    clearTimeout(espera)
    espera = setTimeout(recomecar, 300)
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
        <h1>Orçamentos</h1>
        <p>Propostas por cômodo, com versões e envio pelo WhatsApp.</p>
      </div>
      <div class="cab-acoes">
        <button v-if="sessao.pode('salvar_orcamento')" class="btn bp" type="button" @click="novo">Novo orçamento</button>
      </div>
    </div>

    <div class="filtros">
      <label class="busca campo-filtro">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5L14 14" /></svg>
        <input v-model="filtros.busca" class="in" type="search" placeholder="Número ou cliente" aria-label="Buscar orçamentos" maxlength="100" />
      </label>
      <SelectBusca id="filtro-situacao-orc" v-model="filtros.situacao" class="sel-filtro" :opcoes="opcoesSituacao" rotulo="Situação" />
      <SelectBusca v-if="veTodos" id="filtro-vendedor-orc" v-model="filtros.vendedor_id" class="sel-filtro" :opcoes="opcoesVendedor" rotulo="Vendedor" />
      <span class="nota empurra" aria-live="polite">{{ estado === 'pronto' ? `${resultado.total.toLocaleString('pt-BR')} ${resultado.total === 1 ? 'orçamento' : 'orçamentos'}` : '' }}</span>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os orçamentos. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table class="tbl tbl-clicavel" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Número</th><th>Cliente</th><th>Cômodos</th><th>Versão</th><th class="num">Valor</th><th>Situação</th><th>Atualizado</th></tr>
        </thead>
        <tbody>
          <tr v-for="o in resultado.itens" :key="o.id" tabindex="0" @click="abrir(o.id)" @keydown.enter="abrir(o.id)">
            <td class="num"><strong>{{ o.codigo }}</strong></td>
            <td>
              {{ o.cliente.nome }}
              <span class="sub-linha bloco">{{ o.endereco.apelido || o.endereco.bairro }} · {{ o.vendedor.nome }}</span>
            </td>
            <td class="sub-linha">{{ comodos(o.comodos) }}</td>
            <td class="num">v{{ o.versao }}</td>
            <td class="num">{{ o.total ? moeda(o.total) : '–' }}</td>
            <td>
              <span class="chips">
                <span :class="SITUACAO[o.situacao].classe">{{ SITUACAO[o.situacao].rotulo }}</span>
                <span v-if="o.aprovacao_pedida" class="tag wn">Aprovação pedida</span>
              </span>
            </td>
            <td class="sub-linha">{{ diaRelativo(o.atualizado_em) }}</td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="orcamentos"
            :titulo="filtrando ? 'Nenhum orçamento encontrado' : 'Ainda não há orçamentos'"
            :texto="filtrando ? 'Nenhum orçamento bate com a busca e os filtros. Tente outros termos.' : 'O orçamento nasce na página do cliente, no endereço da obra.'"
          >
            <template #acoes>
              <button v-if="filtrando" class="btn bg" type="button" @click="limparFiltros">Limpar filtros</button>
              <button v-if="sessao.pode('salvar_orcamento')" class="btn bp" type="button" @click="novo">Novo orçamento</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>
  </section>
</template>
