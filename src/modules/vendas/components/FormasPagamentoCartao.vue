<script setup>
// Cartão "Formas de pagamento" dos Ajustes (protótipo aprovado): o gerente liga, desliga, remove e ajusta parcelas,
// taxa e prazo. Cada mudança grava na hora; só as formas ativas aparecem no orçamento e ao fechar a venda.
import IconeMenu from '@/components/global/sidebar/IconeMenu.vue'
import { onMounted, ref } from 'vue'
import { confirmar } from '@/components/global/feedback/confirmar'
import CampoPercentual from '@/components/global/forms/CampoPercentual.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useAvisosStore } from '@/stores/avisos'
import { atualizarForma, criarForma, listarFormas, removerForma } from '../services/formasPagamento'

const avisos = useAvisosStore()
const formas = ref([])
const carregando = ref(true)
const PARCELAS = [1, 2, 3, 4, 6, 10, 12, 18, 24].map((v) => ({ valor: v, rotulo: v === 1 ? 'Só à vista' : `${v}x` }))

async function carregar() {
  try {
    formas.value = await listarFormas(true)
  } catch (e) {
    avisos.erro(e.message)
  } finally {
    carregando.value = false
  }
}

async function gravar(forma, campos) {
  Object.assign(forma, campos)
  try {
    Object.assign(forma, await atualizarForma(forma.id, campos))
  } catch (e) {
    avisos.erro(e.message)
    await carregar()
  }
}

function trocarNome(forma, evento) {
  const nome = evento.target.value.trim()
  if (!nome || nome === forma.nome) {
    evento.target.value = forma.nome
    return
  }
  gravar(forma, { nome })
}

function trocarDias(forma, evento) {
  const dias = Number.parseInt(evento.target.value, 10)
  if (!Number.isInteger(dias) || dias < 0 || dias > 180) {
    evento.target.value = forma.dias
    avisos.erro('Informe de 0 a 180 dias.')
    return
  }
  gravar(forma, { dias })
}

async function nova() {
  const usados = new Set(formas.value.map((f) => f.nome.toLowerCase()))
  let n = 1
  while (usados.has(`nova forma ${n}`)) n += 1
  try {
    formas.value = [...formas.value, await criarForma({ nome: `Nova forma ${n}` })]
  } catch (e) {
    avisos.erro(e.message)
  }
}

async function remover(forma) {
  const ok = await confirmar({
    titulo: `Remover ${forma.nome}?`,
    texto: 'Ela some do orçamento e do fechamento de venda. Vendas já fechadas com ela continuam como estão.',
    botao: 'Remover',
    perigo: true,
  })
  if (!ok) return
  try {
    await removerForma(forma.id)
    formas.value = formas.value.filter((f) => f.id !== forma.id)
    avisos.mostrar(`${forma.nome} removida.`)
  } catch (e) {
    avisos.erro(e.message)
  }
}

onMounted(carregar)
</script>

<template>
  <div class="card cartao-ajuste">
    <div>
      <h2>Formas de pagamento</h2>
      <p class="nota">
        O que a empresa aceita. Só as formas ativas aparecem no orçamento e ao fechar a venda. A taxa do cartão sai do lucro e entra na margem; o prazo diz
        quando o dinheiro cai na conta, para a previsão em Pagamentos.
      </p>
    </div>
    <div class="rolagem-x">
      <table class="tbl" :aria-busy="carregando">
        <thead>
          <tr><th>Forma</th><th>Ativa</th><th>Parcelas até</th><th>Taxa (%)</th><th>Cai na conta em (dias)</th><th><span class="sr-only">Ações</span></th></tr>
        </thead>
        <tbody>
          <tr v-for="f in formas" :key="f.id">
            <td><input class="in" :value="f.nome" maxlength="40" aria-label="Nome da forma" @change="trocarNome(f, $event)" /></td>
            <td>
              <label class="chips">
                <input type="checkbox" :checked="f.ativa" @change="gravar(f, { ativa: $event.target.checked })" />
                {{ f.ativa ? 'Sim' : 'Não' }}
              </label>
            </td>
            <td class="col-parcelas"><SelectBusca :id="`parcelas-${f.id}`" :model-value="f.parcelas_max" :opcoes="PARCELAS" rotulo="Parcelas até" @update:model-value="gravar(f, { parcelas_max: $event })" /></td>
            <td class="col-pct"><CampoPercentual :id="`taxa-${f.id}`" :model-value="f.taxa" :maximo="30" aviso-teto="Taxa vai até 30%." @change="gravar(f, { taxa: f.taxa })" @update:model-value="f.taxa = $event" /></td>
            <td class="col-pct"><input class="in num" inputmode="numeric" :value="f.dias" aria-label="Dias até cair na conta" @change="trocarDias(f, $event)" /></td>
            <td class="direita">
              <button class="btn bd bs bi" type="button" :aria-label="`Remover ${f.nome}`" :title="`Remover ${f.nome}`" @click="remover(f)">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M4 6h12M8 6V4.5h4V6M5.5 6l.8 10h7.4l.8-10M8.5 9v4.5M11.5 9v4.5" /></svg>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div><button class="btn bg bs" type="button" @click="nova"><IconeMenu nome="adicionar" />Nova forma de pagamento</button></div>
  </div>
</template>
