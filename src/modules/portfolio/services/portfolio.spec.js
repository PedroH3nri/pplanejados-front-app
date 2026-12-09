import { describe, expect, it } from 'vitest'
import { alternarFoto, detalheProjeto } from './portfolio'

describe('portfólio', () => {
  it('escolhe fotos na ordem dos cliques e tira ao clicar de novo', () => {
    expect(alternarFoto([], 'a')).toEqual(['a'])
    expect(alternarFoto(['a'], 'b')).toEqual(['a', 'b'])
    expect(alternarFoto(['a', 'b'], 'a')).toEqual(['b'])
  })

  it('detalhe com estilo e quantidade de fotos', () => {
    expect(detalheProjeto({ estilo: 'Leve & essencial', fotos: ['a'] })).toBe('Leve & essencial · 1 foto')
    expect(detalheProjeto({ estilo: 'Urbano & marcante', fotos: [] })).toBe('Urbano & marcante · 0 fotos')
  })
})
