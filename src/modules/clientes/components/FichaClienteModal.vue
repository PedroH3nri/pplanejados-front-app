<script setup>
// Ficha do cliente em janela (protótipo aprovado: Clientes · lista, ficha e edição).
import { ref, watch } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { ETAPA } from '@/modules/negociacoes/services/rotulos'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { linkWhatsApp, moeda, quando } from '@/services/formatos'
import { historicoCliente, obterCliente } from '../services/clientes'
import { CLASSE_SITUACAO, ORIGEM, dataCompleta, enderecoEmLinha } from '../services/rotulos'

const props = defineProps({ clienteId: { type: String, required: true } })
const emit = defineEmits(['fechar', 'editar', 'nova-negociacao', 'abrir-negociacao'])
const sessao = useSessaoStore()

const cliente = ref(null)
const eventos = ref([])
const erro = ref('')

async function carregar() {
  erro.value = ''
  try {
    ;[cliente.value, eventos.value] = await Promise.all([obterCliente(props.clienteId), historicoCliente(props.clienteId)])
  } catch (e) {
    erro.value = e.message
  }
}

watch(() => props.clienteId, carregar, { immediate: true })
defineExpose({ carregar })
</script>

<template>
  <JanelaModal :titulo="cliente?.nome ?? 'Ficha do cliente'" :subtitulo="cliente ? `Vendedor: ${cliente.vendedor.nome} · cliente desde ${dataCompleta(cliente.criado_em)}` : ''" larga @fechar="emit('fechar')">
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template v-if="cliente">
      <div class="linha-acoes">
        <span class="rotulo-caps">Cliente · {{ cliente.tipo === 'PJ' ? 'Empresa' : 'Pessoa física' }}</span>
        <span :class="CLASSE_SITUACAO[cliente.situacao] ?? 'tag'">{{ cliente.situacao }}</span>
      </div>
      <div class="linha-acoes">
        <a class="btn bp bs" :href="linkWhatsApp(cliente.telefone)" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a>
        <button v-if="sessao.pode('editar_clientes')" class="btn bg bs" type="button" @click="emit('editar', cliente)">Editar</button>
        <button v-if="sessao.pode('negociar')" class="btn bg bs" type="button" @click="emit('nova-negociacao', cliente)">Nova negociação</button>
      </div>

      <section class="bloco-ficha" aria-labelledby="ficha-dados">
        <h3 id="ficha-dados">Dados do cliente</h3>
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
      </section>

      <section class="bloco-ficha" aria-labelledby="ficha-enderecos">
        <h3 id="ficha-enderecos">Endereços de obra</h3>
        <p v-if="!cliente.enderecos.length" class="nota">Nenhum endereço ainda. Inclua pelo botão Editar.</p>
        <div v-for="e in cliente.enderecos" :key="e.id">
          <strong>{{ e.apelido || 'Endereço' }}</strong>
          <span class="sub-linha bloco">{{ enderecoEmLinha(e) }}</span>
        </div>
      </section>

      <section class="bloco-ficha" aria-labelledby="ficha-negociacoes">
        <h3 id="ficha-negociacoes">Negociações</h3>
        <p v-if="!cliente.negociacoes.length" class="nota">Nenhuma negociação ainda.</p>
        <div v-for="n in cliente.negociacoes" :key="n.id" class="linha-acoes">
          <div class="cresce">
            <strong>{{ n.ambientes }}</strong>
            <span class="sub-linha bloco">{{ [n.codigo_configurador, n.valor_estimado ? `${moeda(n.valor_estimado)} estimado` : ''].filter(Boolean).join(' · ') || 'Sem valor estimado' }}</span>
          </div>
          <span class="etapa-ponto" :style="{ '--cor': `var(${ETAPA[n.etapa]?.cor})` }">{{ ETAPA[n.etapa]?.rotulo }}</span>
          <button v-if="sessao.pode('negociar')" class="lk" type="button" @click="emit('abrir-negociacao', n.id)">Abrir no funil</button>
        </div>
      </section>

      <section class="bloco-ficha" aria-labelledby="ficha-historico">
        <h3 id="ficha-historico">Histórico</h3>
        <ul class="tl">
          <li v-for="(h, i) in eventos" :key="i">
            {{ h.texto }}<span>{{ quando(h.quando) }}<template v-if="h.usuario_nome"> · {{ h.usuario_nome }}</template></span>
          </li>
        </ul>
      </section>
    </template>
  </JanelaModal>
</template>
