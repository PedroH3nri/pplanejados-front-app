<script setup>
// Página do cliente (protótipo aprovado): topo com ações, indicadores, dados, negociações, endereços e histórico.
// Orçamentos, vendas, pagamentos e montagem entram aqui nas fases em que esses módulos chegam.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import CartaoFaixa from '@/components/global/cards/CartaoFaixa.vue'
import AvatarPessoa from '@/components/global/cards/AvatarPessoa.vue'
import { ETAPA } from '@/modules/negociacoes/services/rotulos'
import { vendedoresAtivos } from '@/modules/usuarios/services/usuarios'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { diaRelativo, linkWhatsApp, moeda, quando } from '@/services/formatos'
import { useAvisosStore } from '@/stores/avisos'
import EditarClienteModal from '../components/EditarClienteModal.vue'
import NovaNegociacaoModal from '../components/NovaNegociacaoModal.vue'
import { historicoCliente, obterCliente } from '../services/clientes'
import { CLASSE_SITUACAO, ORIGEM, dataCompleta, enderecoEmLinha } from '../services/rotulos'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const sessao = useSessaoStore()
const avisos = useAvisosStore()

const cliente = ref(null)
const eventos = ref([])
const erro = ref('')
const editando = ref(false)
const negociando = ref(false)
const vendedores = ref([])

const ETAPAS_ABERTAS = ['possivel_cliente', 'medicao', 'projeto_3d', 'proposta_enviada']
const abertas = computed(() => (cliente.value?.negociacoes ?? []).filter((n) => ETAPAS_ABERTAS.includes(n.etapa)))
const indicadores = computed(() => {
  const c = cliente.value
  if (!c) return []
  const emAberto = abertas.value.reduce((soma, n) => soma + Number(n.valor_estimado ?? 0), 0)
  return [
    { rotulo: 'Em negociação', valor: moeda(emAberto), detalhe: `${abertas.value.length} ${abertas.value.length === 1 ? 'negociação aberta' : 'negociações abertas'}` },
    { rotulo: 'Negociações', valor: String(c.negociacoes.length), detalhe: 'desde o cadastro' },
    { rotulo: 'Último contato', valor: diaRelativo(c.ultimo_contato) || '–', detalhe: c.ultimo_contato ? dataCompleta(c.ultimo_contato) : 'nenhum registrado' },
    { rotulo: 'Cliente desde', valor: dataCompleta(c.criado_em), detalhe: ORIGEM[c.origem] },
  ]
})

async function carregar() {
  erro.value = ''
  try {
    ;[cliente.value, eventos.value] = await Promise.all([obterCliente(props.id), historicoCliente(props.id)])
  } catch (e) {
    erro.value = e.status === 404 ? 'Cliente não encontrado ou fora da sua carteira.' : e.message
  }
}

function salvo() {
  editando.value = false
  avisos.mostrar('Cliente atualizado.')
  carregar()
}

function negociacaoCriada(negociacao) {
  negociando.value = false
  avisos.mostrar('Negociação criada como possível cliente.')
  router.push({ name: 'negociacoes', query: { n: negociacao.id } })
}

watch(() => props.id, carregar)
onMounted(() => {
  carregar()
  if (sessao.pode('ver_todas_carteiras')) vendedoresAtivos().then((v) => (vendedores.value = v)).catch(() => {})
})
</script>

<template>
  <section class="tela">
    <RouterLink class="lk voltar" :to="{ name: 'clientes' }">← Clientes</RouterLink>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>

    <template v-if="cliente">
      <div class="cab cab-cliente">
        <AvatarPessoa :nome="cliente.nome" class="avatar-grande" />
        <div class="cresce">
          <h1>{{ cliente.nome }}</h1>
          <div class="chips">
            <span class="sub-linha">{{ cliente.tipo === 'PJ' ? 'Empresa' : 'Pessoa física' }} · vendedor {{ cliente.vendedor.nome }}</span>
            <span :class="CLASSE_SITUACAO[cliente.situacao] ?? 'tag'">{{ cliente.situacao }}</span>
          </div>
        </div>
        <div class="cab-acoes">
          <a class="btn bg" :href="linkWhatsApp(cliente.telefone)" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <button v-if="sessao.pode('editar_clientes')" class="btn bg" type="button" @click="editando = true">Editar</button>
          <button v-if="sessao.pode('negociar')" class="btn bp" type="button" @click="negociando = true">Nova negociação</button>
        </div>
      </div>

      <div class="kpis">
        <div v-for="k in indicadores" :key="k.rotulo" class="kpi">
          <span class="kpi-r">{{ k.rotulo }}</span>
          <strong class="kpi-v num">{{ k.valor }}</strong>
          <span class="kpi-d">{{ k.detalhe }}</span>
        </div>
      </div>

      <div class="duas-colunas">
        <div class="pilha-larga">
          <CartaoFaixa titulo="Dados do cliente">
            <dl class="grade-dados">
              <div><dt>{{ cliente.tipo === 'PJ' ? 'CNPJ' : 'CPF' }}</dt><dd class="num">{{ cliente.documento ?? 'não informado' }}</dd></div>
              <div><dt>WhatsApp</dt><dd class="num">{{ cliente.telefone }}</dd></div>
              <div><dt>E-mail</dt><dd>{{ cliente.email ?? 'não informado' }}</dd></div>
              <div><dt>Origem</dt><dd>{{ ORIGEM[cliente.origem] }}</dd></div>
              <div><dt>Vendedor</dt><dd>{{ cliente.vendedor.nome }}</dd></div>
              <div>
                <dt>Contato autorizado</dt>
                <dd>{{ cliente.consentimento_contato_em ? `WhatsApp e e-mail em ${dataCompleta(cliente.consentimento_contato_em)}` : 'Sem aceite registrado' }}</dd>
              </div>
            </dl>
          </CartaoFaixa>

          <CartaoFaixa titulo="Negociações" sem-padding>
            <template #acoes>
              <button v-if="sessao.pode('negociar')" class="btn bg bs" type="button" @click="negociando = true">+ Negociação</button>
            </template>
            <p v-if="!cliente.negociacoes.length" class="nota corpo-nota">Nenhuma negociação ainda.</p>
            <div v-else class="rolagem-x">
              <table class="tbl">
                <thead><tr><th>Ambientes</th><th>Etapa</th><th class="direita">Valor estimado</th><th class="direita">Opções</th></tr></thead>
                <tbody>
                  <tr v-for="n in cliente.negociacoes" :key="n.id">
                    <td><strong>{{ n.ambientes }}</strong><span v-if="n.codigo_configurador" class="sub-linha bloco">{{ n.codigo_configurador }}</span></td>
                    <td><span class="etapa-ponto" :style="{ '--cor': `var(${ETAPA[n.etapa]?.cor})` }">{{ ETAPA[n.etapa]?.rotulo }}</span></td>
                    <td class="direita num">{{ n.valor_estimado ? moeda(n.valor_estimado) : '–' }}</td>
                    <td class="direita">
                      <RouterLink v-if="sessao.pode('negociar')" class="lk" :to="{ name: 'negociacoes', query: { n: n.id } }">Abrir no funil</RouterLink>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </CartaoFaixa>
        </div>

        <div class="pilha-lateral">
          <CartaoFaixa titulo="Endereços" nivel="h2">
            <template #acoes>
              <button v-if="sessao.pode('editar_clientes')" class="btn bg bs" type="button" @click="editando = true">+ Endereço</button>
            </template>
            <p v-if="!cliente.enderecos.length" class="nota">Nenhum endereço ainda. Cada orçamento é aberto para um endereço do cliente.</p>
            <div v-for="e in cliente.enderecos" :key="e.id" class="item-endereco">
              <div class="cresce">
                <strong>{{ e.apelido || 'Endereço' }}</strong>
                <span class="sub-linha bloco">{{ enderecoEmLinha(e) }}</span>
              </div>
            </div>
          </CartaoFaixa>

          <CartaoFaixa titulo="Histórico">
            <p v-if="!eventos.length" class="nota">Nada registrado ainda.</p>
            <ul class="tl">
              <li v-for="(h, i) in eventos" :key="i">
                {{ h.texto }}<span>{{ quando(h.quando) }}<template v-if="h.usuario_nome"> · {{ h.usuario_nome }}</template></span>
              </li>
            </ul>
          </CartaoFaixa>
        </div>
      </div>
    </template>

    <EditarClienteModal v-if="editando && cliente" :cliente="cliente" :vendedores="vendedores" @fechar="editando = false" @salvo="salvo" @enderecos="carregar" />
    <NovaNegociacaoModal v-if="negociando && cliente" :cliente="cliente" @fechar="negociando = false" @criada="negociacaoCriada" />
  </section>
</template>
