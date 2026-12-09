// Agenda da equipe: chamadas à API e as contas da grade (dia, semana e mês) no horário de Brasília.
import { api } from '@/services/api'
import { hojeIso } from '@/services/formatos'

export const carregarAgenda = (de, ate) => api.get('/agenda', { de, ate })
export const obterVisita = (id) => api.get(`/agenda/visitas/${id}`)
export const marcarVisita = (dados) => api.post('/agenda/visitas', dados)
export const remarcarVisita = (id, dados) => api.patch(`/agenda/visitas/${id}`, dados)
export const confirmarVisita = (id) => api.post(`/agenda/visitas/${id}/confirmar`)
export const visitaFeita = (id, relato) => api.post(`/agenda/visitas/${id}/feita`, { relato })
export const visitaFaltou = (id) => api.post(`/agenda/visitas/${id}/faltou`)
export const cancelarVisita = (id) => api.post(`/agenda/visitas/${id}/cancelar`)
export const desligarOrcamento = (id, orcamentoId) => api.delete(`/agenda/visitas/${id}/orcamentos/${orcamentoId}`)

export const TIPOS = [
  { valor: 'medicao', rotulo: 'Medição' },
  { valor: 'visita', rotulo: 'Visita' },
  { valor: 'projeto', rotulo: 'Apresentar projeto' },
  { valor: 'montagem', rotulo: 'Montagem' },
  { valor: 'entrega', rotulo: 'Entrega' },
  { valor: 'outro', rotulo: 'Compromisso' },
]
export const ROTULO_TIPO = Object.fromEntries(TIPOS.map((t) => [t.valor, t.rotulo]))
export const DURACOES = [
  { valor: 30, rotulo: '30 minutos' },
  { valor: 60, rotulo: '1 hora' },
  { valor: 120, rotulo: '2 horas' },
  { valor: 240, rotulo: 'Meio período' },
  { valor: 540, rotulo: 'Dia todo' },
]
export const LEMBRETES = [
  { valor: 30, rotulo: '30 min antes' },
  { valor: 60, rotulo: '1 hora antes' },
  { valor: 90, rotulo: '1 hora e 30 min antes' },
  { valor: 0, rotulo: 'Sem lembrete' },
]
export const SITUACAO = {
  agendada: { texto: 'Agendada', classe: 'tag' },
  confirmada: { texto: 'Cliente confirmou', classe: 'tag ac' },
  feita: { texto: 'Feita', classe: 'tag ok' },
  faltou: { texto: 'Cliente não compareceu', classe: 'tag er' },
  cancelada: { texto: 'Cancelada', classe: 'tag' },
}
const SIT_CURTA = { confirmada: 'Confirmada', feita: '✓ Feita', faltou: 'Não compareceu' }
export const HORAS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const meioDia = (iso) => new Date(`${iso}T12:00:00Z`)
const dois = (n) => String(n).padStart(2, '0')
const dm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Soma n dias a uma data AAAA-MM-DD. */
export function somaDias(iso, n) {
  const d = meioDia(iso)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Dia da semana (0 = domingo). */
export const diaDaSemana = (iso) => meioDia(iso).getUTCDay()

/** Segunda-feira da semana do dia. */
export const segunda = (iso) => somaDias(iso, diaDaSemana(iso) === 0 ? -6 : 1 - diaDaSemana(iso))

/** Primeira segunda da grade do mês (pode ser do mês anterior). */
export function inicioDoMes(iso) {
  const primeiro = `${iso.slice(0, 8)}01`
  return somaDias(primeiro, -((diaDaSemana(primeiro) + 6) % 7))
}

/** Dia e hora de Brasília de um instante da API. */
export function noFuso(instante) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(instante))
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]))
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour), hT: `${p.hour}:${p.minute}` }
}

/** Instante com o fuso de Brasília (sem horário de verão desde 2019), para mandar à API. */
export const instanteDe = (dia, hora) => `${dia}T${hora}:00-03:00`

/** Período que a API precisa para a vista. */
export function periodo(vista, base) {
  if (vista === 'dia') return { de: base, ate: base }
  if (vista === 'semana') return { de: segunda(base), ate: somaDias(segunda(base), 5) }
  const de = inicioDoMes(base)
  return { de, ate: somaDias(de, 41) }
}

/** Anda um dia, uma semana ou um mês. */
export function mover(vista, base, sinal) {
  if (vista === 'dia') return somaDias(base, sinal)
  if (vista === 'semana') return somaDias(base, 7 * sinal)
  const [a, m] = base.split('-').map(Number)
  const total = a * 12 + (m - 1) + sinal
  return `${Math.floor(total / 12)}-${dois((total % 12) + 1)}-01`
}

/** Linha de baixo do título: período e quantos compromissos. */
export function titulo(vista, base, quantos) {
  const n = `${quantos} ${quantos === 1 ? 'compromisso' : 'compromissos'}`
  if (vista === 'dia') return `${SEMANA[diaDaSemana(base)]}, ${dm(base)} · ${n}`
  if (vista === 'semana') return `Semana de ${dm(segunda(base))} a ${dm(somaDias(segunda(base), 5))} · ${n}`
  return `${MESES[Number(base.slice(5, 7)) - 1]} de ${base.slice(0, 4)} · ${n}`
}

/** Duração em texto curto: 1 h, 1h30, 30 min. */
export function duracaoTexto(min) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return min % 60 ? `${h}h${dois(min % 60)}` : `${h} h`
}

/** Cor de cada pessoa (p0..p3, repetindo) pela ordem da lista. */
export const corDe = (pessoas) => Object.fromEntries(pessoas.map((p, i) => [p.id, `p${i % 4}`]))

/** Compromissos da agenda (visitas com hora, montagens no dia todo) num formato só, já filtrados pela pessoa. */
export function compromissos(agenda, pessoa = '') {
  const cor = corDe(agenda.pessoas)
  const visitas = agenda.visitas
    .filter((v) => !pessoa || v.responsavel_id === pessoa)
    .map((v) => {
      const { dia, hora, hT } = noFuso(v.inicio)
      return {
        chave: `v-${v.id}`, id: v.id, visita: true, dia, hora, hT, pessoas: [v.responsavel_id],
        titulo: v.ocupado ? 'Ocupado' : ROTULO_TIPO[v.tipo],
        sub: v.ocupado ? '' : [v.cliente, v.bairro].filter(Boolean).join(' · '),
        quem: v.responsavel.split(' ')[0], dur: duracaoTexto(v.duracao_min), ocupado: v.ocupado,
        sit: SIT_CURTA[v.situacao] ?? '', classe: `ag-ev ${cor[v.responsavel_id] ?? 'p0'} s-${v.situacao}${v.ocupado ? ' ocupado' : ''}`,
      }
    })
  const montagens = agenda.montagens
    .filter((m) => !pessoa || m.pessoas.includes(pessoa))
    .map((m) => ({
      chave: `m-${m.id}`, id: m.id, visita: false, dia: m.dia, hora: null, hT: '', pessoas: m.pessoas,
      titulo: m.titulo, sub: [m.nota, m.bairro].filter(Boolean).join(' · '), quem: m.equipe, dur: 'dia', ocupado: false,
      sit: '', classe: 'ag-ev mt',
    }))
  return [...montagens, ...visitas].sort((a, b) => a.dia.localeCompare(b.dia) || (a.hora ?? -1) - (b.hora ?? -1) || a.hT.localeCompare(b.hT))
}

/** Hora da linha da grade: antes das 7 entra às 7, depois das 18 entra às 18. */
const linhaDa = (hora) => Math.min(18, Math.max(7, hora))

/** Grade das vistas dia (colunas = pessoas) e semana (colunas = seg a sáb). */
export function grade(vista, base, agenda, eventos, pessoa = '', hoje = hojeIso()) {
  const cor = corDe(agenda.pessoas)
  const doDia = vista === 'dia'
  const colunas = doDia
    ? agenda.pessoas.filter((p) => !pessoa || p.id === pessoa).map((p) => ({ chave: p.id, t: p.nome.split(' ')[0], sub: '', dot: `ag-dot ${cor[p.id]}`, dia: base, pessoa: p.id }))
    : [0, 1, 2, 3, 4, 5].map((k) => {
      const dia = somaDias(segunda(base), k)
      return { chave: dia, t: `${SEMANA[diaDaSemana(dia)]} ${dm(dia)}`, sub: dia === hoje ? 'hoje' : '', dot: '', dia, pessoa: pessoa || null }
    })
  const naColuna = (c) => (e) => e.dia === c.dia && (!doDia || e.pessoas.includes(c.pessoa))
  const diaTodo = colunas.map((c) => eventos.filter((e) => e.hora === null).filter(naColuna(c)))
  const linhas = HORAS.map((h) => ({
    h, hT: `${dois(h)}:00`,
    celulas: colunas.map((c) => ({ coluna: c, eventos: eventos.filter((e) => e.hora !== null && linhaDa(e.hora) === h).filter(naColuna(c)) })),
  }))
  return { colunas, diaTodo, temDiaTodo: diaTodo.some((l) => l.length), linhas, classe: `ag-tg n${Math.min(colunas.length, 6)}` }
}

/** Semanas da vista do mês: até 3 compromissos por dia e "+N mais". */
export function mes(base, eventos, hoje = hojeIso()) {
  const ini = inicioDoMes(base)
  const semanas = []
  for (let w = 0; w < 6; w++) {
    const dias = [0, 1, 2, 3, 4, 5, 6].map((k) => {
      const dia = somaDias(ini, w * 7 + k)
      const es = eventos.filter((e) => e.dia === dia)
      return { dia, n: Number(dia.slice(8, 10)), fora: dia.slice(5, 7) !== base.slice(5, 7), hoje: dia === hoje, eventos: es.slice(0, 3), mais: es.length > 3 ? es.length - 3 : 0 }
    })
    if (w < 5 || dias.some((d) => !d.fora)) semanas.push({ chave: dias[0].dia, dias })
  }
  return semanas
}

/** Link do "Como chegar" (rota no Google Maps até o endereço). */
export const comoChegar = (endereco) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(String(endereco ?? '').replaceAll(' · ', ', '))}`
