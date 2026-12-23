<script setup>
// Lateral esquerda (presa na borda, padrão GitHub): configura o elemento selecionado em grupos recolhíveis
// (medidas, posição e movimento, montar no vão, portas e frentes, acabamento, aparelho).
import { computed, ref } from 'vue'
import { nomeElemento, useProjetoStore } from '../stores/projeto.js'
import { ORIENTACOES, TIPOS } from '../nucleo/edicao.js'
import { NOMES_APARELHOS } from '../nucleo/aparelhos.js'
import { ehArmarioEmL, ehPecaFechada, ehTampo, vaoDe } from '../nucleo/vaos.js'
import { podeSepararCaixa, previaDoVao } from '../nucleo/montarMovel.js'
import { viraModulos } from '../nucleo/modulos.js'
import { estadoDaMontagem } from '../nucleo/montagem.js'
import { confirmar } from '@/components/global/feedback/confirmar.js'
import { itemDaColuna, nomeDoItem } from '../nucleo/interno.js'
import { medida, unidade } from '@/services/medidas'
import CampoMedida from './CampoMedida.vue'
import BotaoMontador from './BotaoMontador.vue'
import GrupoPainel from './GrupoPainel.vue'
import PainelVao from './PainelVao.vue'
import PainelSelecao from './PainelSelecao.vue'
import PainelInterno from './PainelInterno.vue'
import PainelFrentes from './PainelFrentes.vue'
import PainelAparelho from './PainelAparelho.vue'
import OpcoesBotoes from './OpcoesBotoes.vue'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'

const store = useProjetoStore()
const aberto = ref(true)
const alvo = ref(null)
const opcoesAlvo = computed(() => outros.value.map((o) => ({ valor: o.id, rotulo: nomeElemento(store.projeto, o) })))
const el = computed(() => store.ativo)
const outros = computed(() => store.projeto.elementos.filter((o) => o.id !== el.value?.id))
const LADOS = [
  ['esq', 'À esquerda'], ['dir', 'À direita'], ['cima', 'Em cima'], ['baixo', 'Embaixo'],
  ['frente', 'Na frente'], ['tras', 'Atrás'], ['dentroB', 'Dentro, na base'], ['dentroT', 'Dentro, no topo'],
]
const MEDIDAS = [['L', 'Largura'], ['A', 'Altura'], ['P', 'Profund.']]
const POSICAO = [['x', 'Da esquerda', 'x'], ['y', 'Do chão', 'y'], ['z', 'Da parede', 'z']]
const EIXOS = [['x', 'Largura'], ['y', 'Altura'], ['z', 'Profund.']]
const INCLINACOES = [[-60, '60° desce'], [-45, '45° desce'], [-30, '30° desce'], [30, '30° sobe'], [45, '45° sobe'], [60, '60° sobe']]
const BITOLAS = [[20, '20 mm'], [25, '25 mm'], [30, '30 mm'], [40, '40 mm']]

/** Campos de medida que valem para o elemento (chapa usa espessura no lugar de um deles; barra tem comprimento). */
const medidas = computed(() => {
  if (el.value?.tipo === 'barra') return [['L', 'Comprimento']]
  if (el.value?.tipo === 'porta') return [['L', 'Largura'], ['A', 'Altura'], ['e', 'Espessura']]
  if (el.value?.tipo !== 'painel') return MEDIDAS
  if (el.value.orient === 'inclinada') return [['L', 'Comprimento'], ['P', 'Profundidade'], ['e', 'Espessura']]
  const sem = { lateral: 'L', horizontal: 'A', vertical: 'P' }[el.value.orient]
  return [...MEDIDAS.filter(([k]) => k !== sem), ['e', 'Espessura']]
})

const titulo = computed(() => {
  if (!el.value) return ''
  if (el.value.tipo === 'aparelho') return NOMES_APARELHOS[el.value.ap] || 'Eletrodoméstico'
  return nomeElemento(store.projeto, el.value)
})
const orientacoes = computed(() => ORIENTACOES[el.value?.tipo] || null)
const embutido = computed(() => !!el.value?.embutido)
const temRaio = computed(() => !embutido.value && ['caixa', 'nicho'].includes(el.value?.tipo) || (el.value?.tipo === 'painel' && !['lateral', 'inclinada'].includes(el.value.orient)))
const temLed = computed(() => !embutido.value && ['caixa', 'nicho', 'gaveteiro'].includes(el.value?.tipo))
const temFrentes = computed(() => ['caixa', 'porta', 'gaveteiro', 'gavetas'].includes(el.value?.tipo))
const inclinada = computed(() => el.value?.tipo === 'painel' && el.value.orient === 'inclinada')
const temVao = computed(() => el.value?.tipo === 'painel' && !inclinada.value && !!vaoDe(store.projeto.elementos, el.value))
const armarioEmL = computed(() => !temVao.value && ehArmarioEmL(store.projeto.elementos, el.value))
const pecaFechada = computed(() => !temVao.value && !armarioEmL.value && ehPecaFechada(store.projeto.elementos, el.value))
const resumoInterno = computed(() => (el.value?.interno?.length ? Array.from({ length: (el.value.D || 0) + 1 }, (_, v) => nomeDoItem(itemDaColuna(el.value, v))).join(', ') : 'só prateleiras'))
const temColunas = computed(() => !embutido.value && ['caixa', 'nicho'].includes(el.value?.tipo))
const ATE_5 = [1, 2, 3, 4, 5].map((n) => [n, String(n)])
const DE_0_A_5 = [0, 1, 2, 3, 4, 5].map((n) => [n, n ? String(n) : 'Sem'])
const resumoColunas = computed(() => (temColunas.value ? `${(el.value.D || 0) + 1} col. · ${el.value.N || 0} prat.` : ''))
const motivoSeparar = computed(() => podeSepararCaixa(el.value))
// Caixa que pode virar chapas mostra direto o mapa dos vãos, igual ao do móvel de chapas.
const previaVao = computed(() => (temColunas.value && !motivoSeparar.value && !viraModulos(el.value) ? previaDoVao(store.projeto, el.value.id) : null))
const MODOS_DE_MONTAR = [['unico', 'Corpo único'], ['modulos', 'Em módulos']]
const montagem = computed(() => (el.value?.tipo === 'caixa' ? estadoDaMontagem(store.projeto.elementos, el.value.id) : null))

/** Troca entre corpo único e módulos, confirmando antes e avisando quando o fundo sai emendado. */
async function trocarMontagem(modo) {
  const est = montagem.value
  if (!est || modo === est.modo) return
  if (modo === 'modulos') {
    const ok = await confirmar({ titulo: `Separar em ${(el.value.D || 0) + 1} módulos?`, texto: 'Cada coluna vira um módulo, com o seu fundo, interno, portas e dobradiças. As medidas e as texturas continuam iguais. Dá para desfazer com Ctrl+Z.', botao: 'Separar' })
    if (ok) store.montarEmModulos(el.value.id)
    return
  }
  const emenda = est.partes > 1 ? ` O fundo não cabe numa chapa: ele sai em ${est.partes} partes, emendadas atrás de uma divisória.` : ''
  const ok = await confirmar({ titulo: `Juntar os ${est.ids.length} módulos num corpo único?`, texto: `${emenda} As medidas, as portas, o interno e as texturas continuam iguais. Dá para desfazer com Ctrl+Z.`.trim(), botao: 'Juntar' })
  if (ok) store.juntarEmCorpoUnico(el.value.id)
}

const temAparelho = computed(() => el.value?.tipo === 'aparelho' || ehTampo(store.projeto.elementos, el.value))
const resumoMedidas = computed(() => (el.value ? medidas.value.map(([k]) => el.value[k]).join(' × ') + ' mm' : ''))
const resumoPosicao = computed(() => (el.value ? `x ${el.value.x} · y ${el.value.y} · z ${el.value.z}` : ''))
const resumoAcabamento = computed(() => {
  const e = el.value
  if (!e) return ''
  const partes = []
  if (e.raio) partes.push(`cantos ${e.raio} mm`)
  if (e.led && e.led !== 'nenhum') partes.push('LED')
  return partes.join(' · ') || 'padrão'
})

/** Muda uma medida; para no vizinho em vez de atravessar. */
const medir = (k, v) => store.medir(el.value.id, k, v)

/** Encosta no alvo escolhido. */
const encostar = (lado) => alvo.value && store.encostarAtivo(alvo.value, lado)
</script>

<template>
  <aside v-if="!aberto" class="m-lateral painel painel--fechado" aria-label="Elemento selecionado">
    <BotaoMontador icone invisivel aria-label="Abrir o painel do elemento" title="Abrir o painel do elemento" @click="aberto = true">
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.751.751 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z" /></svg>
    </BotaoMontador>
  </aside>
  <aside v-else class="m-lateral painel" aria-label="Elemento selecionado">
    <header class="m-lateral__cab">
      <div class="painel__titulos">
        <h2>{{ el ? titulo : store.grupoSel ? store.grupoSel.nome : store.selecao.length > 1 ? `${store.selecao.length} elementos` : 'Elemento' }}</h2>
        <p v-if="el" class="m-nota">{{ embutido ? 'Máquina comprada pronta atrás da frente de MDF; a frente e o rodapé entram no corte, no custo e na produção' : TIPOS[el.tipo]?.desc }}</p>
      </div>
      <BotaoMontador v-if="store.selecao.length" icone invisivel pequeno aria-label="Tirar a seleção" title="Tirar a seleção (Esc)" @click="store.selecionar(null)">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z" /></svg>
      </BotaoMontador>
      <BotaoMontador icone invisivel pequeno aria-label="Recolher o painel" title="Recolher o painel" @click="aberto = false">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.78 12.78a.75.75 0 0 1-1.06 0L4.47 8.53a.75.75 0 0 1 0-1.06l4.25-4.25a.751.751 0 0 1 1.06 1.06L6.06 8l3.72 3.72a.75.75 0 0 1 0 1.06Z" /></svg>
      </BotaoMontador>
    </header>
    <div class="m-lateral__corpo">
      <PainelSelecao />
      <template v-if="el">
        <GrupoPainel chave="medidas" titulo="Medidas" :resumo="resumoMedidas" aberto>
          <div class="painel__campos">
            <CampoMedida v-for="[k, t] in medidas" :key="k" :rotulo="t" :model-value="el[k]" :minimo="1" @update:model-value="medir(k, $event)" @passo="(d, p) => medir(k, el[k] + d * p)" />
          </div>
          <p v-if="el.tipo === 'barra'" class="m-rotulo">Bitola do tubo</p>
          <OpcoesBotoes v-if="el.tipo === 'barra'" rotulo="Bitola do tubo" :opcoes="BITOLAS" :model-value="el.tubo || 30" @update:model-value="store.atualizar(el.id, { tubo: $event })" />
          <p v-if="el.tipo === 'barra'" class="m-nota">Tubo quadrado de metalon, comprado em barras de 6 m.</p>
        </GrupoPainel>

        <GrupoPainel chave="posicao" titulo="Posição e movimento" :resumo="resumoPosicao" aberto>
          <div v-if="orientacoes">
            <p class="m-rotulo painel__rotulo">{{ el.tipo === 'barra' ? 'Direção da barra' : 'Posição da chapa' }} <kbd class="m-tecla">D</kbd></p>
            <OpcoesBotoes :rotulo="el.tipo === 'barra' ? 'Direção da barra' : 'Posição da chapa'" :opcoes="orientacoes" :model-value="el.orient" @update:model-value="store.atualizar(el.id, { orient: $event })" />
          </div>
          <div v-if="inclinada">
            <p class="m-rotulo painel__rotulo">Inclinação</p>
            <OpcoesBotoes rotulo="Inclinação da chapa" :opcoes="INCLINACOES" :model-value="Math.round(el.ang ?? 45)" @update:model-value="store.atualizar(el.id, { ang: $event })" />
            <p v-if="el.xis" class="m-nota">Chapa do nicho em X: encaixa na outra a meia madeira, com um rasgo no meio de cada uma.</p>
          </div>
          <div class="painel__campos">
            <CampoMedida v-for="[k, t, eixo] in POSICAO" :key="k" :rotulo="t" :model-value="el[k]" :minimo="k === 'y' ? 0 : -50000" @update:model-value="store.atualizar(el.id, { [k]: $event })" @passo="(d, p) => store.moverSelecao(eixo, d, p)" />
          </div>
          <div>
            <p class="m-rotulo painel__rotulo">Setas do teclado movem em</p>
            <div class="painel__eixos" role="radiogroup" aria-label="Eixo das setas do teclado">
              <button v-for="[k, t] in EIXOS" :key="k" type="button" role="radio" :aria-checked="store.eixoTeclado === k" class="painel__eixo" :class="`painel__eixo--${k}`" @click="store.escolherEixo(store.eixoTeclado === k ? null : k)"><span class="painel__marca" aria-hidden="true" />{{ t }}</button>
            </div>
            <p class="m-nota">Ou arraste as setas da guia no 3D, na mesma cor.</p>
          </div>
          <div class="painel__acoes">
            <BotaoMontador @click="store.girarSelecao()">Girar 90° <kbd class="m-tecla">R</kbd></BotaoMontador>
          </div>
        </GrupoPainel>

        <GrupoPainel v-if="outros.length" chave="encostar" titulo="Encostar em outro elemento">
          <SelectBusca id="painel-encostar" v-model="alvo" rotulo="Elemento para encostar" vazio="Escolha o elemento" :opcoes="opcoesAlvo" />
          <div class="painel__opcoes">
            <button v-for="[v, t] in LADOS" :key="v" type="button" class="painel__opcao" :disabled="!alvo" @click="encostar(v)">{{ t }}</button>
          </div>
        </GrupoPainel>

        <GrupoPainel v-if="temColunas" chave="colunas" :titulo="previaVao ? 'Vãos (Montar no vão)' : 'Colunas e módulos'" :resumo="previaVao ? 'divisórias, prateleiras, portas' : resumoColunas" aberto>
          <div v-if="montagem" class="painel__montagem">
            <p class="m-rotulo">Como montar</p>
            <OpcoesBotoes rotulo="Como montar" :opcoes="MODOS_DE_MONTAR" :desabilitadas="montagem.motivo ? ['unico'] : []" :model-value="montagem.modo" @update:model-value="trocarMontagem" />
            <p v-if="montagem.motivo" class="m-nota">{{ montagem.motivo }}</p>
            <template v-else-if="montagem.auto">
              <span class="painel__selo painel__selo--ok">✓ Automático: o fundo {{ montagem.modo === 'unico' ? 'cabe' : 'não cabe' }} numa chapa</span>
              <p class="m-nota">{{ montagem.modo === 'unico' ? 'Uma caixa só, com divisória e um fundo inteiro.' : 'Cada módulo é um elemento, com o seu fundo, interno, portas e dobradiças.' }}</p>
            </template>
            <template v-else>
              <span class="painel__selo painel__selo--alerta">Escolha do vendedor{{ montagem.modo === 'unico' && montagem.partes > 1 ? ` · fundo em ${montagem.partes} partes` : '' }}</span>
              <BotaoMontador secundario @click="store.voltarAoAutomatico(el.id)">Voltar ao automático</BotaoMontador>
            </template>
          </div>
          <PainelVao v-if="previaVao" :previa="previaVao" />
          <template v-else>
          <p class="m-rotulo">Colunas</p>
          <OpcoesBotoes rotulo="Colunas" :opcoes="ATE_5" :model-value="(el.D || 0) + 1" @update:model-value="store.atualizar(el.id, { D: $event - 1 })" />
          <template v-if="!el.interno?.length">
          <p class="m-rotulo">Prateleiras em cada coluna</p>
          <OpcoesBotoes rotulo="Prateleiras em cada coluna" :opcoes="DE_0_A_5" :model-value="el.N || 0" @update:model-value="store.atualizar(el.id, { N: $event })" />
          </template>
          </template>
          <template v-if="viraModulos(el)">
            <p class="m-nota">Esta caixa tem {{ (el.D || 0) + 1 }} colunas com interno. Em módulos, cada coluna vira um elemento, com o seu interno, as suas portas e as suas dobradiças.</p>
          </template>
          <p v-else-if="motivoSeparar" class="m-nota">{{ motivoSeparar }}</p>
        </GrupoPainel>

        <GrupoPainel v-if="temColunas && el.tipo === 'caixa' && (motivoSeparar || viraModulos(el))" chave="interno" titulo="Interno" :resumo="resumoInterno" aberto>
          <PainelInterno />
        </GrupoPainel>

        <GrupoPainel v-if="temVao" chave="vao" titulo="Vãos (Montar no vão)" resumo="divisórias, prateleiras, portas" aberto>
          <PainelVao />
        </GrupoPainel>
        <GrupoPainel v-else-if="armarioEmL" chave="vao" titulo="Vãos (Montar no vão)" aberto>
          <p class="m-nota">Armário de canto em L: a base, o tampo e as prateleiras são peças em L, e o mapa dos vãos ainda não trabalha com elas. Para não criar prateleira fora do armário, o mapa fica desligado neste móvel.</p>
        </GrupoPainel>
        <GrupoPainel v-else-if="pecaFechada" chave="vao" titulo="Vãos (Montar no vão)" aberto>
          <p class="m-nota">Peça fechada (cama, bicama ou criado atrás da cabeceira): não tem vão para dividir em módulos, então o mapa fica desligado nela.</p>
        </GrupoPainel>

        <GrupoPainel v-if="embutido" chave="lavalouca" titulo="Lava-louças" aberto>
          <OpcoesBotoes rotulo="Frente da lava-louças" :opcoes="[['mdf', 'MDF dos armários'], ['inox', 'Inox aparente']]" model-value="mdf" @update:model-value="store.frenteDaLavaLoucas(el.id, $event)" />
          <p class="m-nota">Vão de {{ medida(el.L) }} × {{ medida(el.A - (el.R || 0)) }} {{ unidade }}, com rodapé de {{ medida(el.R || 0) }}. A maioria das máquinas de 14 serviços pede 600 mm de largura: confira o manual antes de cortar.</p>
        </GrupoPainel>

        <GrupoPainel v-if="temFrentes" chave="frentes" :titulo="el.tipo === 'gaveteiro' || el.tipo === 'gavetas' ? 'Gavetas e frentes' : 'Portas, dobradiças e frentes'">
          <PainelFrentes />
        </GrupoPainel>

        <GrupoPainel v-if="temAparelho" chave="aparelho" :titulo="el.tipo === 'aparelho' ? 'Eletrodoméstico' : 'Tampo'" aberto>
          <PainelAparelho />
        </GrupoPainel>

        <GrupoPainel v-if="temRaio || temLed" chave="acabamento" titulo="Cantos e iluminação" :resumo="resumoAcabamento">
          <template v-if="temRaio">
            <OpcoesBotoes rotulo="Raio dos cantos" :opcoes="[[0, 'Retos'], [50, '50 mm'], [100, '100 mm'], [150, '150 mm']]" :model-value="el.raio || 0" @update:model-value="store.atualizar(el.id, { raio: $event })" />
            <OpcoesBotoes v-if="el.tipo === 'painel' && el.raio" rotulo="Quais cantos" :opcoes="[['todos', 'Todos'], ['frente', el.orient === 'horizontal' ? 'Só os da frente' : 'Só os de cima']]" :model-value="el.cantos || 'todos'" @update:model-value="store.atualizar(el.id, { cantos: $event })" />
            <p v-if="el.raio && el.tipo !== 'painel'" class="m-nota">Laterais, base e tampo viram curva em MDF flexível; o fundo acompanha e as dobradiças passam para depois da curva.</p>
          </template>
          <template v-if="temLed">
            <p class="m-rotulo">Iluminação LED</p>
            <OpcoesBotoes rotulo="Onde vai o LED" :opcoes="[['nenhum', 'Sem LED'], ['prateleiras', 'Sob as prateleiras'], ['laterais', 'Nas laterais'], ['embaixo', 'Embaixo do móvel']]" :model-value="el.led || 'nenhum'" @update:model-value="store.atualizar(el.id, { led: $event })" />
            <template v-if="el.led && el.led !== 'nenhum'">
              <OpcoesBotoes rotulo="Cor da luz" :opcoes="[['quente', 'Quente 3000 K'], ['neutra', 'Neutra 4000 K']]" :model-value="el.ledCor || 'quente'" @update:model-value="store.atualizar(el.id, { ledCor: $event })" />
              <OpcoesBotoes rotulo="Acionamento" :opcoes="[['interruptor', 'Interruptor'], ['sensor', 'Sensor de porta'], ['toque', 'Toque']]" :model-value="el.ledAcion || 'interruptor'" @update:model-value="store.atualizar(el.id, { ledAcion: $event })" />
              <p class="m-nota">Fita 12 V em perfil com difusor; fonte atrás do fundo.{{ el.ledAcion === 'sensor' ? ' Com sensor, a luz acende quando uma porta abre (clique na porta).' : '' }}</p>
            </template>
          </template>
        </GrupoPainel>

      </template>
      <div v-else class="painel__vazio">
        <p v-if="store.selecao.length > 1" class="m-nota">Setas e a guia movem todos juntos. Botão direito para copiar, duplicar ou apagar.</p>
        <template v-else>
          <p class="painel__vazio-titulo">Nada selecionado</p>
          <p class="m-nota">Clique numa peça para configurar o elemento, ou comece por Adicionar.</p>
        </template>
      </div>
    </div>
    <footer v-if="store.selecao.length" class="m-lateral__pe">
      <BotaoMontador @click="store.duplicarSelecao()">Duplicar</BotaoMontador>
      <BotaoMontador perigo @click="store.apagarSelecao()">Apagar</BotaoMontador>
    </footer>
  </aside>
</template>

<style scoped>
.painel__montagem {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 10px;
  margin-bottom: 2px;
  border-bottom: 1px solid var(--linha);
}
.painel__selo {
  width: fit-content;
  padding: 3px 8px;
  font-size: 12px;
  line-height: 1.4;
  border-radius: var(--raio);
}
.painel__selo--ok {
  color: var(--ok);
  background: var(--ok-suave);
}
.painel__selo--alerta {
  color: var(--alerta);
  background: var(--alerta-suave);
}
.painel {
  width: var(--montador-lateral);
  flex: none;
  border-right: 1px solid var(--linha);
}
.painel--fechado {
  width: 48px;
  align-items: center;
  padding-top: 8px;
}
.painel__titulos {
  flex: 1;
  min-width: 0;
}
.painel__rotulo {
  margin-bottom: 4px;
}
.painel__campos {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.painel__eixos {
  display: flex;
  height: 32px;
  margin-bottom: 4px;
  background: var(--montador-sutil);
  border: 1px solid var(--linha);
  border-radius: var(--raio);
}
.painel__eixo {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: -1px 0;
  padding: 0 6px;
  font: inherit;
  font-size: 13px;
  color: var(--texto);
  background: transparent;
  border: 0;
  border-radius: var(--raio);
  cursor: pointer;
  transition: background-color var(--tempo) var(--curva), box-shadow var(--tempo) var(--curva);
}
.painel__eixo--x {
  --cor-eixo: var(--montador-eixo-x);
}
.painel__eixo--y {
  --cor-eixo: var(--montador-eixo-y);
}
.painel__eixo--z {
  --cor-eixo: var(--montador-eixo-z);
}
.painel__marca {
  width: 10px;
  height: 3px;
  border-radius: 2px;
  background: var(--cor-eixo);
}
.painel__eixo:hover:not([aria-checked='true']) {
  background: var(--montador-hover);
}
.painel__eixo:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.painel__eixo[aria-checked='true'] {
  font-weight: 600;
  background: var(--cartao);
  box-shadow: 0 0 0 1px var(--linha);
}
.painel__acoes,
.painel__opcoes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.painel__opcoes {
  gap: 4px;
}
.painel__opcao {
  height: 28px;
  font: inherit;
  font-size: 12px;
  color: var(--sobre-botao);
  background: var(--botao);
  border: 1px solid var(--borda-botao);
  border-radius: var(--raio);
  padding: 0 8px;
  cursor: pointer;
  transition: background-color var(--tempo) ease;
}
.painel__opcao:hover:not(:disabled) {
  background: var(--botao-hover);
}
.painel__opcao:focus-visible {
  outline: 2px solid var(--destaque);
  outline-offset: -2px;
}
.painel__opcao:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.painel__vazio {
  padding: 32px 24px;
  text-align: center;
}
.painel__vazio-titulo {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 600;
}
@media (prefers-reduced-motion: reduce) {
  .painel__eixo,
  .painel__opcao {
    transition: none;
  }
}
</style>
