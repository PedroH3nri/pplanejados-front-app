<script setup>
// Lista de clientes com a ficha ao lado (protótipo, tela Clientes). 10 por página.
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import NovoPossivelClienteModal from '@/modules/negociacoes/components/NovoPossivelClienteModal.vue'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaRelativo } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import FichaCliente from '../components/FichaCliente.vue'
import { listarClientes } from '../services/clientes'
import { CLASSE_SITUACAO, ORIGEM } from '../services/rotulos'

const route = useRoute()
const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()

const pagina = ref(0)
const busca = ref(String(route.query.busca ?? ''))
const resultado = ref({ itens: [], total: 0 })
const estado = ref('carregando')
const selecionado = ref(route.query.c ?? null)
const novo = ref(false)
const vendedores = ref([])
let espera = null

async function carregar() {
  try {
    resultado.value = await listarClientes({ busca: busca.value, limite: 10, deslocamento: pagina.value * 10 })
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function limparBusca() {
  const { busca: _, ...resto } = route.query
  router.replace({ query: resto })
}

function selecionar(id) {
  selecionado.value = id
  router.replace({ query: { ...route.query, c: id ?? undefined } })
}

async function criada(negociacao) {
  novo.value = false
  avisos.mostrar(`${negociacao.cliente_nome} cadastrado e no funil como possível cliente.`)
  pagina.value = 0
  await carregar()
  selecionar(negociacao.cliente_id)
}

watch(pagina, carregar)
watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(() => {
    pagina.value === 0 ? carregar() : (pagina.value = 0)
  }, 300)
})
watch(
  () => route.query.busca,
  (valor) => {
    if ((valor ?? '') !== busca.value) busca.value = String(valor ?? '')
  },
)

onMounted(() => {
  carregar()
  if (sessao.pode('ver_todas_carteiras')) vendedoresAtivos().then((v) => (vendedores.value = v)).catch(() => {})
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Clientes</h1>
        <p>
          {{ resultado.total.toLocaleString('pt-BR') }} {{ resultado.total === 1 ? 'cliente' : 'clientes' }}
          <template v-if="busca">
            com “{{ busca }}” · <button class="lk lk-destaque" type="button" @click="limparBusca">limpar busca</button>
          </template>
          <template v-else> · use a busca no topo</template>
        </p>
      </div>
      <div class="cab-acoes">
        <button v-if="sessao.pode('negociar')" class="btn bp" type="button" @click="novo = true">Novo cliente</button>
      </div>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar os clientes. Recarregue a página.</p>

    <div class="lista-ficha">
      <div class="card">
        <table class="tbl" :aria-busy="estado === 'carregando'">
          <thead>
            <tr><th>Cliente</th><th>Bairro</th><th>Origem</th><th>Situação</th><th>Último contato</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in resultado.itens" :key="c.id" :class="{ selecionada: selecionado === c.id }">
              <td>
                <button class="lk" type="button" @click="selecionar(c.id)">{{ c.nome }}</button>
                <div class="sub-linha">{{ c.telefone }}</div>
              </td>
              <td>{{ c.bairro ?? '–' }}</td>
              <td><span class="tag">{{ ORIGEM[c.origem] }}</span></td>
              <td><span :class="CLASSE_SITUACAO[c.situacao] ?? 'tag'">{{ c.situacao }}</span></td>
              <td class="sub-linha">{{ diaRelativo(c.ultimo_contato) }}</td>
            </tr>
            <tr v-if="estado === 'pronto' && !resultado.itens.length">
              <td colspan="5" class="sub-linha">{{ busca ? 'Nenhum cliente com essa busca.' : 'Nenhum cliente ainda. Comece pelo botão Novo cliente.' }}</td>
            </tr>
          </tbody>
        </table>
        <Paginacao v-model:pagina="pagina" :total="resultado.total" />
      </div>
      <FichaCliente v-if="selecionado" :cliente-id="selecionado" @fechar="selecionar(null)" />
    </div>

    <NovoPossivelClienteModal
      v-if="novo"
      modo-inicial="direto"
      :vendedores="vendedores"
      :escolhe-vendedor="sessao.pode('ver_todas_carteiras')"
      @fechar="novo = false"
      @criada="criada"
      @abrir="(id) => router.push({ name: 'negociacoes', query: { n: id } })"
    />
  </section>
</template>
