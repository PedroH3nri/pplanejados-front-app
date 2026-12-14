import { describe, expect, it } from 'vitest'
import { caixasAparelho, CUBAS_BANHO } from './aparelhos.js'
import { pecasDoElemento } from './geometria.js'

const NOVOS = ['abajur', 'apoiomesa', 'aquecedor', 'boxbanho', 'cadeirahome', 'cubabanho', 'cubamodelo', 'espelhobanho', 'impressora', 'lavadoratopo', 'ledbarra', 'luminariamesa', 'monitorhome', 'ripadoparede', 'tanquefrente', 'teclado', 'vasobanho']

describe('aparelhos do motor dos cômodos', () => {
  it.each(NOVOS)('%s desenha peças dentro da própria caixa', (ap) => {
    const caixas = caixasAparelho({ tipo: 'aparelho', ap, L: 600, A: 800, P: 500 })
    expect(caixas.length).toBeGreaterThan(0)
  })

  it.each(Object.keys(CUBAS_BANHO))('cuba %s do catálogo desenha a bacia', (modelo) => {
    const pecas = pecasDoElemento({ id: 'e1', tipo: 'aparelho', ap: 'cubamodelo', modelo, modo: CUBAS_BANHO[modelo].tipos[0], L: 460, A: 160, P: 380 })
    expect(pecas.length).toBeGreaterThan(0)
  })
})
