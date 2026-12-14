import { describe, expect, it } from 'vitest'
import { CATEGORIAS_APARELHOS, MEDIDAS_PADRAO, NOMES_APARELHOS } from './aparelhos.js'

describe('categorias do menu Adicionar', () => {
  const todos = CATEGORIAS_APARELHOS.flatMap((c) => c.itens)

  it('põe cada item da casa em exatamente uma categoria', () => {
    expect(new Set(todos).size).toBe(todos.length)
    expect([...todos].sort()).toEqual(Object.keys(NOMES_APARELHOS).sort())
  })

  it('tem medidas padrão para todo item listado', () => {
    for (const ap of todos) expect(MEDIDAS_PADRAO[ap], ap).toBeTruthy()
  })

  it('não chama cuba de eletrodoméstico', () => {
    const eletro = CATEGORIAS_APARELHOS.find((c) => c.id === 'eletro').itens
    expect(eletro).not.toContain('cuba')
    expect(eletro).not.toContain('cubadupla')
  })
})
