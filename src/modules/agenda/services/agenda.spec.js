import { describe, expect, it } from 'vitest'
import { compromissos, comoChegar, duracaoTexto, grade, instanteDe, mes, mover, noFuso, periodo, segunda, titulo } from './agenda'

const pessoas = [
  { id: 'a', nome: 'Marcos Lima', perfil: 'vendas' },
  { id: 'b', nome: 'Airton Souza', perfil: 'gerente' },
]
const agenda = {
  pessoas,
  visitas: [
    { id: 'v1', responsavel_id: 'a', responsavel: 'Marcos Lima', inicio: '2026-12-10T12:00:00Z', duracao_min: 60, situacao: 'confirmada', ocupado: false, tipo: 'medicao', cliente: 'Ana Paula', bairro: 'Centro' },
    { id: 'v2', responsavel_id: 'b', responsavel: 'Airton Souza', inicio: '2026-12-10T19:30:00Z', duracao_min: 90, situacao: 'agendada', ocupado: true },
  ],
  montagens: [{ id: 'm1', dia: '2026-12-11', titulo: 'Montagem · Helena', nota: 'às 08:00', bairro: 'Jd. Panorama', pessoas: ['b'], equipe: 'Maicon' }],
}

describe('agenda', () => {
  it('datas da vista: semana de seg a sáb, mês em grade de 6 semanas, navegação', () => {
    expect(segunda('2026-12-13')).toBe('2026-12-07')
    expect(periodo('dia', '2026-12-09')).toEqual({ de: '2026-12-09', ate: '2026-12-09' })
    expect(periodo('semana', '2026-12-09')).toEqual({ de: '2026-12-07', ate: '2026-12-12' })
    expect(periodo('mes', '2026-12-09')).toEqual({ de: '2026-11-30', ate: '2027-01-10' })
    expect(mover('mes', '2026-12-20', 1)).toBe('2027-01-01')
    expect(mover('mes', '2026-01-20', -1)).toBe('2025-12-01')
    expect(mover('semana', '2026-12-09', -1)).toBe('2026-12-02')
    expect(titulo('semana', '2026-12-09', 1)).toBe('Semana de 07/12 a 12/12 · 1 compromisso')
    expect(titulo('mes', '2026-12-09', 3)).toBe('dezembro de 2026 · 3 compromissos')
  })

  it('horário de Brasília para a grade e para a API', () => {
    expect(noFuso('2026-12-10T12:00:00Z')).toEqual({ dia: '2026-12-10', hora: 9, hT: '09:00' })
    expect(noFuso('2026-12-11T01:30:00Z').dia).toBe('2026-12-10')
    expect(instanteDe('2026-12-10', '14:30')).toBe('2026-12-10T14:30:00-03:00')
    expect([duracaoTexto(30), duracaoTexto(60), duracaoTexto(90)]).toEqual(['30 min', '1 h', '1h30'])
  })

  it('compromissos: visita alheia só como ocupado, montagem no dia todo, filtro por pessoa', () => {
    const todos = compromissos(agenda)
    expect(todos.map((e) => e.titulo)).toEqual(['Medição', 'Ocupado', 'Montagem · Helena'])
    expect(todos[0]).toMatchObject({ hT: '09:00', sub: 'Ana Paula · Centro', sit: 'Confirmada', classe: 'ag-ev p0 s-confirmada' })
    expect(todos[1].classe).toContain('ocupado')
    expect(todos[2]).toMatchObject({ hora: null, classe: 'ag-ev mt' })
    expect(compromissos(agenda, 'a').map((e) => e.id)).toEqual(['v1'])
  })

  it('grade do dia por pessoa e da semana por dia', () => {
    const eventos = compromissos(agenda)
    const dia = grade('dia', '2026-12-10', agenda, eventos)
    expect(dia.colunas.map((c) => c.t)).toEqual(['Marcos', 'Airton'])
    expect(dia.linhas.find((l) => l.h === 9).celulas[0].eventos).toHaveLength(1)
    expect(dia.linhas.find((l) => l.h === 16).celulas[1].eventos[0].titulo).toBe('Ocupado')
    const semana = grade('semana', '2026-12-10', agenda, eventos, '', '2026-12-10')
    expect(semana.colunas).toHaveLength(6)
    expect(semana.colunas[3]).toMatchObject({ t: 'Qui 10/12', sub: 'hoje' })
    expect(semana.temDiaTodo).toBe(true)
    expect(semana.diaTodo[4][0].titulo).toBe('Montagem · Helena')
  })

  it('mês com até 3 compromissos por dia e o resto em "+N mais"', () => {
    const muitos = Array.from({ length: 5 }, (_, i) => ({ chave: `x${i}`, dia: '2026-12-10', hora: 8 + i, hT: '' }))
    const semanas = mes('2026-12-01', muitos, '2026-12-10')
    const dez = semanas.flatMap((s) => s.dias).find((d) => d.dia === '2026-12-10')
    expect(dez).toMatchObject({ hoje: true, mais: 2 })
    expect(dez.eventos).toHaveLength(3)
    expect(semanas[0].dias[0]).toMatchObject({ dia: '2026-11-30', fora: true })
  })

  it('Como chegar abre a rota no Google Maps', () => {
    expect(comoChegar('Rua A, 1 · Centro, Foz/PR')).toBe('https://www.google.com/maps/dir/?api=1&destination=Rua%20A%2C%201%2C%20Centro%2C%20Foz%2FPR')
  })
})
