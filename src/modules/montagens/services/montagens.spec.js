import { describe, expect, it } from 'vitest'
import { diaDaSemana, textoConcluir, textoPendencia, textoProximo } from './montagens'

describe('textos da montagem', () => {
  it('dia da semana curto com dia e mês', () => {
    expect(diaDaSemana('2026-12-09')).toBe('qua, 09/12')
    expect(diaDaSemana('2026-12-13T10:00:00Z')).toBe('dom, 13/12')
  })

  it('próximo compromisso, a combinar e entregue', () => {
    const base = { etapa: 0, proximo_passo: 'Entrega', proximo_em: '2026-12-09', proximo_nota: 'às 08:00' }
    expect(textoProximo(base)).toBe('Entrega qua, 09/12 às 08:00')
    expect(textoProximo({ ...base, proximo_em: null })).toBe('Entrega: dia a combinar')
    expect(textoProximo({ etapa: 4, concluida_em: '2026-11-27T15:00:00Z' })).toBe('Entregue em sex, 27/11')
  })

  it('pendência e botão de concluir', () => {
    expect(textoPendencia({ etapa_nome: 'Gabarito na obra' })).toBe('Tampo de pedra: marmoraria em gabarito na obra')
    expect(textoConcluir({ etapa: 2 })).toBe('Concluir ajustes')
  })
})
