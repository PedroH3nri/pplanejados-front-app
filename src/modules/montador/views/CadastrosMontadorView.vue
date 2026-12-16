<script setup>
// Cadastros do montador (protótipo aprovado): tudo o que o montador usa para desenhar e calcular.
// Texturas, puxadores, molduras e pedras: gerente e marceneiro editam. Mão de obra e margem: só o gerente
// (vendas não vê). Regras e permissões: só leitura.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Paginacao from '@/components/global/tabelas/Paginacao.vue'
import LinhaVazia from '@/components/global/tabelas/LinhaVazia.vue'
import { reais } from '@/modules/orcamentos/services/proposta'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import CadastroModal from '../components/CadastroModal.vue'
import FotoCadastro from '../components/FotoCadastro.vue'
import ValoresModal from '../components/ValoresModal.vue'
import {
  VALORES,
  listarCadastro,
  listarPermissoes,
  listarRegras,
  medidasMoldura,
  medidasPuxador,
  obterValores,
  textoEspessuras,
  tipoMoldura,
  tipoPuxador,
} from '../services/cadastros'
import PreviaMoldura from '../components/PreviaMoldura.vue'

const sessao = useSessaoStore()
const rota = useRoute()
const router = useRouter()
const podeCadastros = sessao.pode('editar_cadastros')
const podeCustos = sessao.pode('editar_custos')
const veCustos = sessao.pode('ver_custos')

const ABAS = [
  { id: 'texturas', rotulo: 'Texturas', novo: 'Nova textura', nota: 'Textura não muda o preço base da chapa; o adicional cobre a diferença do fornecedor.' },
  { id: 'puxadores', rotulo: 'Modelos de puxador', novo: 'Novo modelo de puxador', nota: 'O 3D do puxador é gerado das medidas do modelo, sem mexer em código.' },
  { id: 'molduras', rotulo: 'Modelos de moldura', novo: 'Novo modelo de moldura', nota: 'O 3D da frente é gerado do desenho e das medidas do modelo: moldura nova da moda entra aqui, sem mexer em código.' },
  { id: 'pedras', rotulo: 'Pedras', novo: 'Nova pedra', nota: 'Pedra não entra no plano de corte: vira pedido para a marmoraria parceira, que tira o gabarito e instala.' },
  { id: 'regras', rotulo: 'Regras do montador', nota: 'Chapas, fitas, ferragens e iluminação ficam em Produtos, com o custo médio das notas. Aqui ficam as regras que o montador aplica.' },
  { id: 'valores', rotulo: 'Mão de obra e margem', custos: true, nota: 'Margem e desconto valem para o orçamento inteiro, não por móvel. Indicação sai do lucro.' },
  { id: 'permissoes', rotulo: 'Permissões', nota: 'Quem não tem permissão vê os cadastros, mas não altera. Toda alteração fica registrada com quem fez e quando.' },
].filter((a) => !a.custos || veCustos)
const CATALOGO = ['texturas', 'puxadores', 'molduras', 'pedras']

const aba = ref(ABAS.some((a) => a.id === rota.query.aba) ? rota.query.aba : 'texturas')
const dados = ref([])
const valores = ref(null)
const estado = ref('carregando')
const pagina = ref(0)
const editando = ref(null) // { item } para catálogo, ou 'valores'

const atual = computed(() => ABAS.find((a) => a.id === aba.value))
const ehCatalogo = computed(() => CATALOGO.includes(aba.value))
const podeEditar = computed(() => (aba.value === 'valores' ? podeCustos : ehCatalogo.value && podeCadastros))
const somenteLeitura = computed(() => {
  if (aba.value === 'regras' || aba.value === 'permissoes') return 'Somente leitura. Regras e permissões mudam com a equipe de sistema.'
  if (aba.value === 'valores') return podeCustos ? '' : 'Somente leitura. Mão de obra e margem só o gerente altera.'
  return podeCadastros ? '' : 'Somente leitura. Cadastros são editados pelo gerente e pelo marceneiro.'
})
const linhas = computed(() => (aba.value === 'valores' && valores.value ? VALORES.map((v) => ({ ...v, atual: valores.value[v.chave] })) : dados.value))
const visiveis = computed(() => linhas.value.slice(pagina.value * 10, pagina.value * 10 + 10))
const grupos = computed(() => (aba.value === 'texturas' ? [...new Set(dados.value.map((t) => t.grupo))] : []))

const linhaTextura = (t) => `${t.grupo}${t.tipo === 'madeira' ? ' · veio' : ''}`
const adicional = (t) => (t.adicional ? `+${String(t.adicional).replace('.', ',')}%` : '–')
const valorAtual = (v) => (v.tipo === 'reais' ? reais(v.atual) : `${v.chave === 'desconto_maximo' ? 'até ' : ''}${String(v.atual).replace('.', ',')}%`)

/** Busca o que a aba mostra. */
async function carregar() {
  estado.value = 'carregando'
  try {
    if (aba.value === 'valores') valores.value = await obterValores()
    else if (aba.value === 'regras') dados.value = await listarRegras()
    else if (aba.value === 'permissoes') dados.value = await listarPermissoes()
    else dados.value = await listarCadastro(aba.value)
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

function trocarAba(id) {
  aba.value = id
  pagina.value = 0
  dados.value = []
  router.replace({ query: { aba: id } })
  carregar()
}

function depoisDeSalvar() {
  editando.value = null
  carregar()
}

watch(linhas, () => {
  if (pagina.value * 10 >= linhas.value.length) pagina.value = 0
})
onMounted(carregar)
</script>

<template>
  <section class="tela">
    <div class="cab">
      <div>
        <h1>Cadastros do montador</h1>
        <p>Tudo o que o montador usa para desenhar e calcular. Mudar um preço vale para orçamentos novos; o que já foi salvo fica com o preço congelado.</p>
      </div>
      <div class="cab-acoes">
        <button v-if="ehCatalogo && podeEditar" class="btn bp" type="button" @click="editando = { item: null }">{{ atual.novo }}</button>
      </div>
    </div>
    <p v-if="somenteLeitura" class="card cad-leitura">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
      <span>{{ somenteLeitura }}</span>
    </p>
    <div class="seg rolagem-x" role="group" aria-label="Cadastro">
      <button v-for="a in ABAS" :key="a.id" type="button" :aria-pressed="aba === a.id" @click="trocarAba(a.id)">{{ a.rotulo }}</button>
    </div>
    <p class="nota">{{ atual.nota }}</p>
    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar o cadastro. Recarregue a página.</p>

    <div class="card rolagem-x">
      <table class="tbl" :aria-busy="estado === 'carregando'">
        <thead>
          <tr v-if="aba === 'texturas'"><th class="col-foto">Foto</th><th>Textura</th><th>Linha</th><th>Espessuras</th><th class="direita">Adicional</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
          <tr v-else-if="aba === 'puxadores'"><th class="col-foto">Foto</th><th>Modelo</th><th>Tipo</th><th>Medidas</th><th class="direita">Preço</th><th>Código</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
          <tr v-else-if="aba === 'molduras'"><th class="col-foto">Prévia</th><th>Modelo</th><th>Desenho</th><th>Medidas</th><th class="direita">Usinagem</th><th>Código</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
          <tr v-else-if="aba === 'pedras'"><th class="col-foto">Foto</th><th>Pedra</th><th>Espessuras</th><th class="direita">Preço</th><th class="direita">Recorte</th><th>Fornecedor</th><th>Situação</th><th><span class="sr-only">Ações</span></th></tr>
          <tr v-else-if="aba === 'regras'"><th>Regra</th><th>Valor</th><th>Usado em</th></tr>
          <tr v-else-if="aba === 'valores'"><th>Valor</th><th class="direita">Atual</th><th>Usado em</th><th><span class="sr-only">Ações</span></th></tr>
          <tr v-else><th>Pode</th><th>Gerente</th><th>Marceneiro</th><th>Vendas</th></tr>
        </thead>
        <tbody>
          <template v-if="ehCatalogo">
            <tr v-for="item in visiveis" :key="item.id">
              <td v-if="aba === 'molduras'"><span class="previa-moldura"><PreviaMoldura :modelo="item" :largura="400" :altura="560" /></span></td>
              <td v-else><FotoCadastro :tipo="aba" :item="item" /></td>
              <td><strong>{{ item.nome }}</strong></td>
              <template v-if="aba === 'texturas'">
                <td class="sub-linha">{{ linhaTextura(item) }}</td>
                <td class="sub-linha sem-quebra">{{ textoEspessuras(item.espessuras) }}</td>
                <td class="direita num sub-linha">{{ adicional(item) }}</td>
              </template>
              <template v-else-if="aba === 'puxadores'">
                <td class="sub-linha">{{ tipoPuxador(item) }}</td>
                <td class="sub-linha">{{ medidasPuxador(item) }}</td>
                <td class="direita num sem-quebra">{{ reais(item.preco) }}/{{ item.unidade }}</td>
                <td class="sub-linha">{{ item.codigo || '–' }}</td>
              </template>
              <template v-else-if="aba === 'molduras'">
                <td class="sub-linha">{{ tipoMoldura(item) }}</td>
                <td class="sub-linha">{{ medidasMoldura(item) }}</td>
                <td class="direita num sem-quebra">{{ reais(item.usinagem) }}/frente</td>
                <td class="sub-linha">{{ item.codigo || '–' }}</td>
              </template>
              <template v-else>
                <td class="sub-linha sem-quebra">{{ textoEspessuras(item.espessuras) }}</td>
                <td class="direita num sem-quebra">{{ reais(item.preco_m2) }}/m²</td>
                <td class="direita num sem-quebra">{{ reais(item.recorte) }}</td>
                <td class="sub-linha">{{ item.fornecedor }}</td>
              </template>
              <td><span :class="item.ativo ? 'tag ok' : 'tag'">{{ item.ativo ? 'Ativa' : 'Fora de linha' }}</span></td>
              <td class="direita"><button v-if="podeEditar" class="btn bg bs" type="button" @click="editando = { item }">Editar</button></td>
            </tr>
          </template>
          <template v-else-if="aba === 'regras'">
            <tr v-for="r in visiveis" :key="r.regra"><td><strong>{{ r.regra }}</strong></td><td class="sub-linha">{{ r.valor }}</td><td class="sub-linha">{{ r.usado_em }}</td></tr>
          </template>
          <template v-else-if="aba === 'valores'">
            <tr v-for="v in visiveis" :key="v.chave">
              <td><strong>{{ v.rotulo }}</strong></td>
              <td class="direita num sem-quebra">{{ valorAtual(v) }}</td>
              <td class="sub-linha">{{ v.uso }}</td>
              <td class="direita"><button v-if="podeEditar" class="btn bg bs" type="button" @click="editando = 'valores'">Editar</button></td>
            </tr>
          </template>
          <template v-else>
            <tr v-for="p in visiveis" :key="p.pode">
              <td><strong>{{ p.pode }}</strong></td>
              <td v-for="perfil in ['gerente', 'marceneiro', 'vendas']" :key="perfil"><span :class="p[perfil] ? 'tag ok' : 'tag'">{{ p[perfil] ? 'Sim' : 'Não' }}</span></td>
            </tr>
          </template>
          <LinhaVazia v-if="estado === 'pronto' && !linhas.length" :colunas="8" icone="cadastros" :titulo="`Ainda não há ${atual.rotulo.toLowerCase()}`" texto="O que for cadastrado aqui aparece no montador para desenhar e calcular.">
            <template v-if="ehCatalogo && podeEditar" #acoes><button class="btn bp" type="button" @click="editando = { item: null }">{{ atual.novo }}</button></template>
          </LinhaVazia>
        </tbody>
      </table>
      <Paginacao v-if="linhas.length > 10" v-model:pagina="pagina" :total="linhas.length" />
    </div>

    <CadastroModal
      v-if="editando && editando !== 'valores'"
      :tipo="aba"
      :item="editando.item"
      :existentes="dados.map((d) => d.id)"
      :grupos="grupos"
      @fechar="editando = null"
      @salvo="depoisDeSalvar"
    />
    <ValoresModal v-if="editando === 'valores'" :valores="valores" @fechar="editando = null" @salvo="depoisDeSalvar" />
  </section>
</template>

<style scoped>
.previa-moldura {
  display: block;
  width: 40px;
  height: 54px;
}
</style>
