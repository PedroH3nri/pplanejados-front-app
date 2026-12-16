<script setup>
// Estoque (protótipo aprovado): saldo por categoria, movimentos e notas de entrada.
// Gerente e marceneiro registram entrada e ajustam; vendas só consulta. Retalhos vêm das sobras do corte.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import FotoProduto from '@/modules/catalogo/components/FotoProduto.vue'
import { listarCategorias, listarProdutos } from '@/modules/catalogo/services/catalogo'
import { compraPor, quantidade as qtd } from '@/modules/catalogo/services/unidades'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useAvisosStore } from '@/stores/avisos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaMes, quando } from '@/services/formatos'
import AjusteModal from '../components/AjusteModal.vue'
import NotaEntradaModal from '../components/NotaEntradaModal.vue'
import NotaModal from '../components/NotaModal.vue'
import { TEXTURAS_PADRAO } from '@/modules/montador/nucleo/catalogo'
import { SITUACOES_RETALHO, TIPOS_MOVIMENTO, listarMovimentos, listarNotas, listarRetalhos, resumoEstoque } from '../services/estoque'

const sessao = useSessaoStore()
const avisos = useAvisosStore()
const rota = useRoute()
const podeEditar = sessao.pode('editar_inventario')
const ABAS = [
  { id: 'saldo', rotulo: 'Saldo' },
  { id: 'retalhos', rotulo: 'Retalhos' },
  { id: 'movimentos', rotulo: 'Movimentos' },
  { id: 'notas', rotulo: 'Notas de entrada' },
]
const aba = ref(ABAS.some((a) => a.id === rota.query.aba) ? rota.query.aba : 'saldo')
const categorias = ref([])
const categoria = ref(rota.query.categoria ?? '')
const busca = ref('')
const pagina = ref(0)
const resultado = ref({ itens: [], total: 0 })
const resumo = ref(null)
const estado = ref('carregando')
const modal = ref(null)
const notaAberta = ref(null)
let espera = null

const abasCategoria = computed(() => [{ id: '', nome: 'Todas' }, ...categorias.value.map((c) => ({ id: c.id, nome: c.nome, n: c.produtos }))])
const indicadores = computed(() => {
  const r = resumo.value
  if (!r) return []
  return [
    { rotulo: 'Produtos com saldo', valor: String(r.produtos_com_saldo), detalhe: 'com alguma quantidade em estoque' },
    { rotulo: 'Abaixo do mínimo', valor: String(r.abaixo_do_minimo), detalhe: r.abaixo_do_minimo ? 'veja Sugestões de compra' : 'nada abaixo do mínimo', alerta: r.abaixo_do_minimo > 0 },
    { rotulo: 'Reservado em ordens', valor: String(r.com_reserva), detalhe: r.com_reserva === 1 ? 'produto separado para ordens de produção' : 'produtos separados para ordens de produção' },
    { rotulo: 'Valor em estoque', valor: reais(r.valor_em_estoque), detalhe: 'pelo custo médio' },
  ]
})
// Linha de categoria antes do primeiro produto de cada categoria na página.
const linhasSaldo = computed(() =>
  resultado.value.itens.map((p, n, todos) => ({ produto: p, cabecalho: n === 0 || todos[n - 1].categoria.id !== p.categoria.id })),
)
const NOME_TEXTURA = new Map(TEXTURAS_PADRAO.map((t) => [t.id, t.nome]))
const chapaDoRetalho = (r) => [r.material.toUpperCase(), `${Number(r.espessura).toLocaleString('pt-BR')} mm`, r.textura_id === 'padrao' ? '' : NOME_TEXTURA.get(r.textura_id) ?? r.textura_id].filter(Boolean).join(' ')
const placeholder = computed(() => ({ saldo: 'Produto ou código', retalhos: '', movimentos: 'Produto ou referência', notas: 'Número da nota ou fornecedor' })[aba.value])

async function carregar() {
  estado.value = 'carregando'
  const pag = { busca: busca.value.trim() || undefined, limite: 10, deslocamento: pagina.value * 10 }
  try {
    if (aba.value === 'saldo') resultado.value = await listarProdutos({ ...pag, categoria_id: categoria.value || undefined })
    else if (aba.value === 'retalhos') resultado.value = await listarRetalhos({ limite: 10, deslocamento: pagina.value * 10 })
    else if (aba.value === 'movimentos') resultado.value = await listarMovimentos(pag)
    else resultado.value = await listarNotas(pag)
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function recarregarDoInicio() {
  if (pagina.value === 0) carregar()
  else pagina.value = 0
}

function trocarAba(id) {
  aba.value = id
  resultado.value = { itens: [], total: 0 }
  recarregarDoInicio()
}

function escolherCategoria(id) {
  categoria.value = id
  recarregarDoInicio()
}

function limparBusca() {
  categoria.value = ''
  if (busca.value) busca.value = ''
  else recarregarDoInicio()
}

const atualizarResumo = async () => (resumo.value = await resumoEstoque().catch(() => resumo.value))

function depoisDeMudar(texto) {
  modal.value = null
  avisos.mostrar(texto)
  atualizarResumo()
  carregar()
}

watch(busca, () => {
  clearTimeout(espera)
  espera = setTimeout(recarregarDoInicio, 250)
})
watch(pagina, carregar)

onMounted(async () => {
  carregar()
  atualizarResumo()
  categorias.value = await listarCategorias().catch(() => [])
})
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Estoque</h1>
        <p>O saldo só muda por movimento: entrada de nota, estorno, ajuste, ou reserva e baixa das ordens de produção. O plano de corte do montador usa primeiro o que está livre aqui.</p>
      </div>
      <div class="cab-acoes">
        <template v-if="podeEditar">
          <button class="btn bg" type="button" @click="modal = 'ajuste'">Ajuste de inventário</button>
          <button class="btn bp" type="button" @click="modal = 'nota'">Registrar entrada</button>
        </template>
        <span v-else class="tag">Somente leitura: estoque é do gerente e do marceneiro</span>
      </div>
    </div>

    <div class="kpis" aria-live="polite">
      <div v-for="k in indicadores" :key="k.rotulo" class="kpi">
        <span class="kpi-r">{{ k.rotulo }}</span>
        <strong class="kpi-v num">{{ k.valor }}</strong>
        <span class="kpi-d" :class="{ 'texto-alerta': k.alerta }">{{ k.detalhe }}</span>
      </div>
    </div>

    <div class="seg" role="group" aria-label="Ver">
      <button v-for="a in ABAS" :key="a.id" type="button" :aria-pressed="aba === a.id" @click="trocarAba(a.id)">{{ a.rotulo }}</button>
    </div>

    <div v-if="aba !== 'retalhos'" class="filtros">
      <label class="busca campo-filtro">
        <span class="sr-only">Buscar no estoque</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
        <input v-model="busca" class="in" type="search" :placeholder="placeholder" />
      </label>
      <div v-if="aba === 'saldo'" class="seg" role="group" aria-label="Categoria">
        <button v-for="c in abasCategoria" :key="c.id" type="button" :aria-pressed="categoria === c.id" @click="escolherCategoria(c.id)">{{ c.nome }} <span v-if="c.n != null" class="seg-n">{{ c.n }}</span></button>
      </div>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar o estoque. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table v-if="aba === 'saldo'" class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th class="col-foto"><span class="sr-only">Foto</span></th><th>Produto</th><th>Compra por</th><th class="direita">Em estoque</th><th class="direita">Reservado</th><th class="direita">Livre</th><th class="direita">Mínimo</th><th class="direita">Custo médio</th><th class="direita">Valor</th></tr>
        </thead>
        <tbody>
          <template v-for="{ produto: p, cabecalho } in linhasSaldo" :key="p.id">
            <tr v-if="cabecalho" class="est-cat"><td colspan="9"><strong>{{ p.categoria.nome }}</strong></td></tr>
            <tr>
              <td><FotoProduto :produto="p" /></td>
              <td><strong>{{ p.nome }}</strong><span class="sub-linha bloco">{{ p.codigo }}</span></td>
              <td class="sub-linha sem-quebra">{{ compraPor(p) }}</td>
              <td class="direita num sem-quebra">{{ qtd(p.saldo, p.unidade) }}</td>
              <td class="direita num sem-quebra">{{ Number(p.reservado) ? qtd(p.reservado, p.unidade) : '–' }}</td>
              <td class="direita num sem-quebra"><span :class="{ 'texto-alerta': p.abaixo_minimo }">{{ qtd(p.livre, p.unidade) }}</span></td>
              <td class="direita num sem-quebra sub-linha">{{ qtd(p.estoque_minimo, p.unidade) }}</td>
              <td class="direita num sem-quebra">{{ reais(p.custo_medio) }}</td>
              <td class="direita num sem-quebra">{{ reais(p.valor_estoque) }}</td>
            </tr>
          </template>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="9"
            icone="estoque"
            :titulo="busca || categoria ? 'Nenhum produto encontrado' : 'Ainda não há produtos no estoque'"
            :texto="busca || categoria ? 'Nada com essa busca ou categoria. Tente outros termos.' : 'Cadastre os produtos em Produtos. O saldo entra pelas notas de compra.'"
          >
            <template #acoes>
              <button v-if="busca || categoria" class="btn bg" type="button" @click="limparBusca">Limpar busca</button>
              <button v-else-if="podeEditar" class="btn bp" type="button" @click="modal = 'nota'">Registrar entrada</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>

      <table v-else-if="aba === 'retalhos'" class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Retalho</th><th>Medida</th><th>Origem</th><th>Local</th><th>Situação</th></tr>
        </thead>
        <tbody>
          <tr v-for="r in resultado.itens" :key="r.id">
            <td><strong>{{ r.codigo }}</strong><span class="sub-linha bloco">{{ chapaDoRetalho(r) }}</span></td>
            <td class="num sem-quebra">{{ r.largura.toLocaleString('pt-BR') }} × {{ r.altura.toLocaleString('pt-BR') }} mm</td>
            <td class="sub-linha">{{ r.origem }}</td>
            <td class="sub-linha">{{ r.local || '–' }}</td>
            <td><span :class="SITUACOES_RETALHO[r.situacao]?.classe ?? 'tag'">{{ SITUACOES_RETALHO[r.situacao]?.rotulo ?? r.situacao }}</span></td>
          </tr>
          <LinhaVazia v-if="estado === 'pronto' && !resultado.itens.length" :colunas="5" icone="producao" titulo="Ainda não há retalhos" texto="Eles nascem das sobras ao concluir o corte de uma ordem de produção." />
        </tbody>
      </table>

      <table v-else-if="aba === 'movimentos'" class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Data</th><th>Produto</th><th>Tipo</th><th class="direita">Quantidade</th><th class="direita">Saldo depois</th><th>Referência</th><th>Por</th></tr>
        </thead>
        <tbody>
          <tr v-for="m in resultado.itens" :key="m.id">
            <td class="sub-linha sem-quebra">{{ quando(m.criado_em) }}</td>
            <td><strong>{{ m.produto.nome }}</strong><span class="sub-linha bloco">{{ m.produto.codigo }}</span></td>
            <td><span :class="TIPOS_MOVIMENTO[m.tipo]?.classe ?? 'tag'">{{ TIPOS_MOVIMENTO[m.tipo]?.rotulo ?? m.tipo }}</span></td>
            <td class="direita num sem-quebra">{{ Number(m.quantidade) > 0 ? '+' : '' }}{{ qtd(m.quantidade, m.produto.unidade) }}</td>
            <td class="direita num sem-quebra">{{ qtd(m.saldo_depois, m.produto.unidade) }}</td>
            <td class="sub-linha">{{ m.referencia || '–' }}</td>
            <td class="sub-linha sem-quebra">{{ m.autor?.nome ?? 'sistema' }}</td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="relatorios"
            :titulo="busca ? 'Nenhum movimento encontrado' : 'Ainda não há movimentos'"
            :texto="busca ? 'Nada com essa busca. Tente o nome do produto ou a referência.' : 'Entradas de nota, ajustes, reservas e baixas das ordens aparecem aqui.'"
          >
            <template v-if="busca" #acoes><button class="btn bg" type="button" @click="limparBusca">Limpar busca</button></template>
          </LinhaVazia>
        </tbody>
      </table>

      <table v-else class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr><th>Nota fiscal</th><th>Fornecedor</th><th>Emissão</th><th>Itens</th><th class="direita">Total da nota</th><th>Lançada por</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="n in resultado.itens" :key="n.id">
            <td class="sem-quebra"><strong>NF {{ Number(n.numero).toLocaleString('pt-BR') }}</strong><span v-if="n.estornada_em" class="tag er">Estornada</span></td>
            <td>{{ n.fornecedor.nome_fantasia }}</td>
            <td class="sub-linha">{{ diaMes(n.emissao) }}</td>
            <td class="pequeno">{{ n.itens.slice(0, 2).map((i) => `${qtd(i.quantidade, i.produto.unidade)} ${i.produto.nome}`).join(' · ') }}<template v-if="n.itens.length > 2"> · +{{ n.itens.length - 2 }}</template></td>
            <td class="direita num sem-quebra">{{ reais(n.total) }}</td>
            <td class="sub-linha">{{ n.autor?.nome ?? '–' }}</td>
            <td class="direita"><button class="btn bg bs" type="button" @click="notaAberta = n.id">Detalhes</button></td>
          </tr>
          <LinhaVazia
            v-if="estado === 'pronto' && !resultado.itens.length"
            :colunas="7"
            icone="compras"
            :titulo="busca ? 'Nenhuma nota encontrada' : 'Ainda não há notas de entrada'"
            :texto="busca ? 'Nada com essa busca. Tente o número da nota ou o fornecedor.' : 'Cada nota de compra lançada soma ao saldo e atualiza o custo médio.'"
          >
            <template #acoes>
              <button v-if="busca" class="btn bg" type="button" @click="limparBusca">Limpar busca</button>
              <button v-else-if="podeEditar" class="btn bp" type="button" @click="modal = 'nota'">Registrar entrada</button>
            </template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-model:pagina="pagina" :total="resultado.total" />
    </div>
    <p v-if="aba === 'retalhos'" class="nota">Sobra de corte de 300 × 200 mm ou mais volta como retalho. O plano de corte procura retalho do mesmo material, espessura e textura antes de abrir chapa nova.</p>
    <p v-else class="nota">Livre é o saldo menos o reservado nas ordens de produção. Nota lançada não se edita: estorne e lance de novo.</p>

    <AjusteModal v-if="modal === 'ajuste'" @fechar="modal = null" @ajustado="depoisDeMudar('Saldo ajustado.')" />
    <NotaEntradaModal v-if="modal === 'nota'" @fechar="modal = null" @lancada="(n) => depoisDeMudar(`NF ${n.numero} lançada no estoque.`)" />
    <NotaModal v-if="notaAberta" :nota-id="notaAberta" :pode-editar="podeEditar" @fechar="notaAberta = null" @estornada="depoisDeMudar('Nota estornada.')" />
  </section>
</template>
