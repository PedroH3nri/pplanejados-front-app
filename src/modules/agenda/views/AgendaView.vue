<script setup>
// Agenda da equipe (protótipo aprovado): vistas Dia (colunas = pessoas), Semana (seg a sáb) e Mês,
// navegação ‹ Hoje ›, filtro por pessoa. Horário livre abre "Agendar visita" já com dia, hora e pessoa;
// compromisso abre a janela da visita. Montagens aparecem no dia, sem hora.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import SelectBusca from '@/components/global/forms/SelectBusca.vue'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { hojeIso } from '@/services/formatos'
import AgendarVisitaModal from '../components/AgendarVisitaModal.vue'
import VisitaModal from '../components/VisitaModal.vue'
import { carregarAgenda, compromissos, corDe, grade, mes, mover, periodo, titulo } from '../services/agenda'

const router = useRouter()
const sessao = useSessaoStore()
const podeAgendar = computed(() => sessao.pode('agendar'))
const hoje = hojeIso()
const vista = ref('semana')
const base = ref(hoje)
const pessoa = ref(null)
const agenda = ref({ pessoas: [], visitas: [], montagens: [] })
const estado = ref('carregando')
const novo = ref(null)
const aberta = ref(null)

const VISTAS = [
  { valor: 'dia', rotulo: 'Dia' },
  { valor: 'semana', rotulo: 'Semana' },
  { valor: 'mes', rotulo: 'Mês' },
]
const opcoesPessoa = computed(() => [{ valor: null, rotulo: 'Toda a equipe' }, ...agenda.value.pessoas.map((p) => ({ valor: p.id, rotulo: p.nome }))])
const legenda = computed(() => {
  const cor = corDe(agenda.value.pessoas)
  return agenda.value.pessoas.map((p) => ({ id: p.id, nome: p.nome.split(' ')[0], dot: `ag-dot ${cor[p.id]}` }))
})
const eventos = computed(() => compromissos(agenda.value, pessoa.value ?? ''))
const intervalo = computed(() => periodo(vista.value, base.value))
const noPeriodo = computed(() => {
  if (vista.value === 'mes') return eventos.value.filter((e) => e.dia.slice(0, 7) === base.value.slice(0, 7))
  return eventos.value.filter((e) => e.dia >= intervalo.value.de && e.dia <= intervalo.value.ate)
})
const linha = computed(() => titulo(vista.value, base.value, noPeriodo.value.length))
const g = computed(() => (vista.value === 'mes' ? null : grade(vista.value, base.value, agenda.value, eventos.value, pessoa.value ?? '', hoje)))
const semanas = computed(() => (vista.value === 'mes' ? mes(base.value, eventos.value, hoje) : []))

async function carregar() {
  estado.value = 'carregando'
  try {
    const { de, ate } = intervalo.value
    agenda.value = await carregarAgenda(de, ate)
    estado.value = 'pronto'
  } catch {
    estado.value = 'erro'
  }
}

watch(intervalo, carregar)
onMounted(carregar)

const andar = (sinal) => (base.value = mover(vista.value, base.value, sinal))
const irHoje = () => (base.value = hoje)

function marcar(dia, hora, responsavel) {
  if (!podeAgendar.value) return
  const eu = sessao.usuario?.id
  const quem = sessao.pode('ver_todas_carteiras') ? (responsavel ?? pessoa.value ?? eu) : eu
  novo.value = { dia, hora: `${String(hora ?? 9).padStart(2, '0')}:00`, responsavel: quem }
}

function abrir(e) {
  if (e.visita) {
    if (!e.ocupado) aberta.value = e.id
  } else {
    router.push('/montagens')
  }
}

function abrirDia(dia) {
  base.value = dia
  vista.value = 'dia'
}

function salvo() {
  novo.value = null
  carregar()
}
</script>

<template>
  <section class="tela ag">
    <div class="cab">
      <div>
        <h1>Agenda da equipe</h1>
        <p aria-live="polite">{{ estado === 'pronto' ? linha : 'Carregando…' }}</p>
      </div>
      <div v-if="podeAgendar" class="cab-acoes">
        <button type="button" class="btn bp" @click="marcar(base, 9, null)">Agendar visita</button>
      </div>
    </div>

    <div class="filtros">
      <button type="button" class="btn bg bs bi" aria-label="Anterior" @click="andar(-1)">‹</button>
      <button type="button" class="btn bg bs" @click="irHoje">Hoje</button>
      <button type="button" class="btn bg bs bi" aria-label="Próximo" @click="andar(1)">›</button>
      <div class="seg" role="group" aria-label="Visão">
        <button v-for="v in VISTAS" :key="v.valor" type="button" :aria-pressed="vista === v.valor" @click="vista = v.valor">{{ v.rotulo }}</button>
      </div>
      <div class="ag-pessoa">
        <SelectBusca id="ag-pessoa" v-model="pessoa" :opcoes="opcoesPessoa" vazio="Toda a equipe" rotulo="Pessoa" />
      </div>
      <span class="ag-legenda">
        <span v-for="l in legenda" :key="l.id"><i :class="l.dot" />{{ l.nome }}</span>
        <span><i class="ag-dot mt" />Montagem</span>
      </span>
    </div>

    <p v-if="estado === 'erro'" class="aviso-erro" role="alert">Não foi possível carregar a agenda. Recarregue a página.</p>

    <div v-if="g" class="card sem-padding rolagem-x">
      <div :class="g.classe">
        <div class="ag-h" />
        <div v-for="c in g.colunas" :key="c.chave" class="ag-h">
          <i v-if="c.dot" :class="c.dot" />{{ c.t }}<small v-if="c.sub">{{ c.sub }}</small>
        </div>
        <template v-if="g.temDiaTodo">
          <div class="ag-hr">Dia</div>
          <div v-for="(lista, i) in g.diaTodo" :key="`dt-${i}`" class="ag-slot">
            <button v-for="e in lista" :key="e.chave" type="button" :class="e.classe" @click="abrir(e)">
              <b>{{ e.titulo }}</b><span v-if="e.sub">{{ e.sub }}</span><span>{{ e.quem }}</span>
            </button>
          </div>
        </template>
        <template v-for="l in g.linhas" :key="l.h">
          <div class="ag-hr">{{ l.hT }}</div>
          <div v-for="cel in l.celulas" :key="`${l.h}-${cel.coluna.chave}`" class="ag-slot">
            <button v-for="e in cel.eventos" :key="e.chave" type="button" :class="e.classe" :disabled="e.ocupado" @click="abrir(e)">
              <b>{{ e.hT }} {{ e.titulo }}</b><span v-if="e.sub">{{ e.sub }}</span><span>{{ e.quem }} · {{ e.dur }}</span>
              <em v-if="e.sit" class="ag-sit">{{ e.sit }}</em>
            </button>
            <button
              v-if="podeAgendar && !cel.eventos.length && cel.coluna.dia >= hoje"
              type="button"
              class="ag-livre-b"
              :aria-label="`Marcar em ${cel.coluna.t} às ${l.hT}`"
              @click="marcar(cel.coluna.dia, l.h, cel.coluna.pessoa)"
            >
              + Marcar
            </button>
          </div>
        </template>
      </div>
    </div>

    <template v-else>
      <div class="card sem-padding rolagem-x">
        <div class="ag-mes">
          <div v-for="d in ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']" :key="d" class="ag-h">{{ d }}</div>
          <template v-for="w in semanas" :key="w.chave">
            <button
              v-for="d in w.dias"
              :key="d.dia"
              type="button"
              class="ag-dia"
              :class="{ fora: d.fora, hoje: d.hoje }"
              :aria-label="`Abrir o dia ${d.n}`"
              @click="abrirDia(d.dia)"
            >
              <span class="ag-n">{{ d.n }}</span>
              <span v-for="e in d.eventos" :key="e.chave" :class="e.classe" class="ag-mini">{{ e.hT }} {{ e.titulo }} · {{ e.quem }}</span>
              <span v-if="d.mais" class="ag-mais">+{{ d.mais }} mais</span>
            </button>
          </template>
        </div>
      </div>
      <p class="nota">Clique num dia para abrir a visão do dia e marcar num horário.</p>
    </template>

    <p class="nota">Tudo fica salvo no sistema. Visita de outra pessoa aparece só como horário ocupado.</p>

    <AgendarVisitaModal v-if="novo" :inicial="novo" :pessoas="agenda.pessoas" @fechar="novo = null" @salvo="salvo" />
    <VisitaModal v-if="aberta" :id="aberta" :pessoas="agenda.pessoas" @fechar="aberta = null" @mudou="carregar" />
  </section>
</template>
