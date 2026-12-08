import { describe, expect, it } from 'vitest'
import { falta, guardarMedida, mostrarMedida, resumoMateriais } from './rotulos'

describe('rotulos do orçamento', () => {
  it('converte medidas entre mm e cm guardando sempre mm', () => {
    expect(guardarMedida('3200')).toBe(3200)
    expect(guardarMedida('320,5', 'cm')).toBe(3205)
    expect(guardarMedida('')).toBeNull()
    expect(guardarMedida('-4')).toBeNull()
    expect(mostrarMedida(3205, 'cm')).toBe('320,5')
    expect(mostrarMedida(null)).toBe('')
  })

  it('resume materiais e o que falta', () => {
    expect(resumoMateriais({}).texto).toBe('Cliente ainda não escolheu')
    expect(resumoMateriais({ caixa: 'textura:freijo' }).texto).toBe('1 de 4 escolhidos')
    expect(falta([])).toBe('Adicione pelo menos um cômodo.')
    expect(falta([{ tipo: 'Cozinha', fotos: [] }])).toBe('1 cômodo sem foto.')
    expect(falta([{ tipo: 'Cozinha', fotos: [{}] }])).toBe('')
  })
})
