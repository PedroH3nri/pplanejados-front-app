<script setup>
// Relatórios (protótipo aprovado): grupo e título, período (30 dias, 90 dias, no ano), vendedor,
// resumo, gráficos de barras e colunas, tabelas e nota. Exporta CSV (das tabelas) e PDF (impressão).
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { hojeIso } from '@/services/formatos'
import BlocoRelatorio from '../components/BlocoRelatorio.vue'
import { PERIODOS, carregarRelatorio, csv, liberados, nomeDoArquivo } from '../services/relatorios'

const props = defineProps({ chave: { type: String, default: '' } })
const router = useRouter()
const sessao = useSessaoStore()
const lista = computed(() => liberados(sessao.acoes))
const periodo = ref('30')
const vendedor = ref(null)
const vendedores = ref([])
const rel = ref(null)
const estado = ref('carregando')

const opcoesVendedor = computed(() => [{ valor: null, rotulo: 'Todos' }, ...vendedores.value.map((v) => ({ valor: v.id, rotulo: v.nome }))])
const opcoesRelatorio = computed(() => lista.value.map((r) => ({ valor: r.chave, rotulo: `${r.grupo} · ${r.titulo}` })))
const escolhido = computed({
  get: () => props.chave || null,
  set: (chave) => chave && router.push(`/relatorios/${chave}`),
})
const nomeVendedor = computed(() => vendedores.value.find((v) => v.id === vendedor.value)?.nome.split(' ')[0])
const descricao = computed(() => {
  if (!rel.value) return ''
  return rel.value.usa_vendedor && nomeVendedor.value ? `${rel.value.periodo} · ${nomeVendedor.value}` : rel.value.periodo
})

async function carregar() {
  if (!props.chave) return
  estado.value = 'carregando'
  try {
    rel.value = await carregarRelatorio(props.chave, periodo.value, vendedor.value)
    estado.value = 'pronto'
  } catch (e) {
    rel.value = null
    estado.value = e.status === 404 ? 'indisponivel' : 'erro'
  }
}

watch(() => [props.chave, periodo.value, vendedor.value], carregar)

onMounted(async () => {
  if (!props.chave) {
    if (lista.value.length) router.replace(`/relatorios/${lista.value[0].chave}`)
    else estado.value = 'vazio'
    return
  }
  carregar()
  if (sessao.pode('ver_todas_carteiras')) vendedores.value = await vendedoresAtivos().catch(() => [])
})

function baixarCsv() {
  const blob = new Blob([csv(rel.value)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nomeDoArquivo(rel.value.chave, hojeIso())
  link.click()
  URL.revokeObjectURL(url)
}

const html = document.documentElement
let temaAntes = null
function imprimir() {
  temaAntes = html.dataset.theme
  html.dataset.theme = 'light'
  html.classList.add('imprimir-relatorio')
  window.print()
}
function terminar() {
  html.classList.remove('imprimir-relatorio')
  if (temaAntes) html.dataset.theme = temaAntes
  temaAntes = null
}
window.addEventListener('afterprint', terminar)
onBeforeUnmount(() => {
  window.removeEventListener('afterprint', terminar)
  terminar()
})
</script>

<template>
  <section class="tela rel">
    <p v-if="estado === 'vazio'" class="nota">Nenhum relatório liberado para o seu perfil.</p>
    <template v-else-if="chave">
      <div class="cab">
        <div>
          <span class="rel-grupo">Relatórios · {{ rel?.grupo ?? lista.find((r) => r.chave === chave)?.grupo }}</span>
          <h1>{{ rel?.titulo ?? lista.find((r) => r.chave === chave)?.titulo }}</h1>
          <p aria-live="polite">{{ estado === 'pronto' ? descricao : 'Carregando…' }}</p>
        </div>
        <div class="cab-acoes nao-imprimir">
          <button type="button" class="btn bg" :disabled="estado !== 'pronto'" @click="baixarCsv">Exportar CSV</button>
          <button type="button" class="btn bp" :disabled="estado !== 'pronto'" @click="imprimir">Exportar PDF</button>
        </div>
      </div>

      <div class="card rel-filtros nao-imprimir">
        <div v-if="opcoesRelatorio.length > 1" class="rel-escolha">
          <SelectBusca id="rel-escolha" v-model="escolhido" :opcoes="opcoesRelatorio" rotulo="Relatório" />
        </div>
        <span class="nota">Período</span>
        <div class="seg" role="group" aria-label="Período">
          <button v-for="p in PERIODOS" :key="p.valor" type="button" :aria-pressed="periodo === p.valor" :disabled="rel?.periodo === 'retrato de hoje'" @click="periodo = p.valor">
            {{ p.rotulo }}
          </button>
        </div>
        <div v-if="vendedores.length" class="rel-vendedor" :class="{ apagado: rel && !rel.usa_vendedor }">
          <span class="nota">Vendedor</span>
          <SelectBusca id="rel-vendedor" v-model="vendedor" :opcoes="opcoesVendedor" vazio="Todos" rotulo="Vendedor" />
        </div>
      </div>

      <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar o relatório. Tente de novo.</p>
      <p v-if="estado === 'indisponivel'" class="aviso-erro" role="alert">Este relatório não está liberado para o seu perfil.</p>

      <template v-if="rel && estado === 'pronto'">
        <section v-if="rel.indicadores.length" class="kpis" aria-label="Resumo">
          <div v-for="k in rel.indicadores" :key="k.rotulo" class="kpi">
            <span class="kpi-r">{{ k.rotulo }}</span>
            <strong class="kpi-v num">{{ k.valor }}</strong>
            <span class="kpi-d" :class="{ 'texto-alerta': k.alerta }">{{ k.detalhe }}</span>
          </div>
        </section>
        <div class="rel-blocos">
          <BlocoRelatorio v-for="b in rel.blocos" :key="b.titulo" :bloco="b" />
        </div>
        <p v-if="rel.nota" class="nota">{{ rel.nota }}</p>
      </template>
    </template>
  </section>
</template>
