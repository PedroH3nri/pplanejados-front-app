import { describe, expect, it } from 'vitest'
import { ETAPAS, etiqueta, proxima } from './rotulos'

describe('rótulos do funil', () => {
  it('tem as 6 etapas do protótipo na ordem', () => {
    expect(ETAPAS.map((e) => e.rotulo)).toEqual(['Possível cliente', 'Medição', 'Projeto 3D', 'Proposta enviada', 'Ganho', 'Perdido'])
  })

  it('etiqueta de retorno e motivo da perda', () => {
    expect(etiqueta({ etapa: 'medicao', etiqueta: 'retorno_atrasado' }).texto).toBe('Retorno atrasado')
    expect(etiqueta({ etapa: 'medicao', etiqueta: 'retorno_hoje' }).classe).toBe('tag ac')
    expect(etiqueta({ etapa: 'perdido', motivo_perda: 'preco' }).texto).toBe('Preço')
    expect(etiqueta({ etapa: 'medicao', etiqueta: null })).toBeNull()
  })

  it('avança só até proposta enviada', () => {
    expect(proxima('possivel_cliente').rotulo).toBe('Medição')
    expect(proxima('projeto_3d').rotulo).toBe('Proposta enviada')
    expect(proxima('proposta_enviada')).toBeNull()
    expect(proxima('perdido')).toBeNull()
  })
})
