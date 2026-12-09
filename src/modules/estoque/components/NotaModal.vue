<script setup>
// Detalhes da nota de compra lançada: itens com frete rateado e custo efetivo. Editor pode estornar com motivo.
import { onMounted, ref } from 'vue'
import JanelaModal from '@/components/global/feedback/JanelaModal.vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import { quantidade as qtd } from '@/modules/catalogo/services/unidades'
import { cnpjFormatado } from '@/modules/fornecedores/services/fornecedores'
import { reais } from '@/modules/orcamentos/services/proposta'
import { diaMes, quando } from '@/services/formatos'
import { estornarNota, obterNota } from '../services/estoque'

const props = defineProps({
  notaId: { type: String, required: true },
  podeEditar: { type: Boolean, default: false },
})
const emit = defineEmits(['fechar', 'estornada'])
const nota = ref(null)
const erro = ref('')
const estornando = ref(false)
const motivo = ref('')
const enviando = ref(false)

const numeroNota = (n) => `NF ${Number(n.numero).toLocaleString('pt-BR')}`

async function estornar() {
  erro.value = ''
  if (motivo.value.trim().length < 3) {
    erro.value = 'Escreva o motivo do estorno.'
    return
  }
  const ok = await confirmar({
    titulo: `Estornar a ${numeroNota(nota.value)}?`,
    texto: 'As quantidades saem do saldo e o custo médio volta ao de antes. Não dá para desfazer.',
    botao: 'Estornar nota',
    perigo: true,
  })
  if (!ok) return
  enviando.value = true
  try {
    nota.value = await estornarNota(props.notaId, motivo.value.trim())
    emit('estornada', nota.value)
    estornando.value = false
  } catch (e) {
    erro.value = e.message
  } finally {
    enviando.value = false
  }
}

onMounted(async () => {
  try {
    nota.value = await obterNota(props.notaId)
  } catch (e) {
    erro.value = e.message
  }
})
</script>

<template>
  <JanelaModal :titulo="nota ? `${numeroNota(nota)} · série ${nota.serie}` : 'Nota fiscal'" :subtitulo="nota ? `${nota.fornecedor.nome_fantasia} · ${cnpjFormatado(nota.fornecedor.cnpj)}` : ''" larga @fechar="emit('fechar')">
    <template v-if="nota">
      <p v-if="nota.estornada_em" class="aviso-erro">Estornada em {{ quando(nota.estornada_em) }}: {{ nota.motivo_estorno }}</p>
      <dl class="dl">
        <dt>Emissão</dt><dd>{{ diaMes(nota.emissao) }}/{{ nota.emissao.slice(0, 4) }}</dd>
        <dt>Lançada</dt><dd>{{ quando(nota.criado_em) }}<template v-if="nota.autor"> por {{ nota.autor.nome }}</template></dd>
        <dt v-if="nota.chave">Chave de acesso</dt><dd v-if="nota.chave" class="num quebra-tudo">{{ nota.chave }}</dd>
      </dl>
      <div class="rolagem-x">
        <table class="tbl tbl-compacta">
          <thead><tr><th>Produto</th><th class="direita">Quantidade</th><th class="direita">Custo unitário</th><th class="direita">Frete rateado</th><th class="direita">Custo efetivo</th></tr></thead>
          <tbody>
            <tr v-for="i in nota.itens" :key="i.produto.id">
              <td><strong>{{ i.produto.nome }}</strong><span class="sub-linha bloco">{{ i.produto.codigo }}</span></td>
              <td class="direita num sem-quebra">{{ qtd(i.quantidade, i.produto.unidade) }}</td>
              <td class="direita num sem-quebra">{{ reais(i.custo_unitario) }}</td>
              <td class="direita num sem-quebra">{{ reais(i.frete_rateado) }}</td>
              <td class="direita num sem-quebra">{{ reais(i.custo_efetivo) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="linha-total">
        <span>Produtos {{ reais(nota.total_produtos) }} · frete {{ reais(nota.frete) }}</span>
        <strong class="num">{{ reais(nota.total) }}</strong>
      </div>
      <label v-if="estornando" class="campo">Motivo do estorno<input v-model="motivo" class="in" maxlength="300" placeholder="nota lançada em duplicidade, devolução…" /></label>
    </template>
    <p v-if="erro" class="aviso-erro" role="alert">{{ erro }}</p>
    <template #rodape>
      <template v-if="podeEditar && nota && !nota.estornada_em">
        <button v-if="!estornando" class="btn bg" type="button" @click="estornando = true">Estornar nota</button>
        <button v-else class="btn bd" type="button" :disabled="enviando" @click="estornar">{{ enviando ? 'Estornando…' : 'Confirmar estorno' }}</button>
      </template>
      <button class="btn bg empurra" type="button" @click="emit('fechar')">Fechar</button>
    </template>
  </JanelaModal>
</template>
