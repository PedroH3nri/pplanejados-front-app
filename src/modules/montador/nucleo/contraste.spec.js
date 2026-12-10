import { describe, expect, it } from 'vitest'
import { pecasNoAmbiente } from './geometria.js'
import { distribuir, papelDaPeca, proporcao } from './contraste.js'
import { montarMovel, pedidoInicial } from './montarMovel.js'

/** Peças do projeto como o store as entrega (posicionadas e marcadas com o elemento). */
const pecasDe = (projeto) => projeto.elementos.flatMap((el) => pecasNoAmbiente(el).map((p) => ({ ...p, el: el.id })))

/** Balcão de chapas: 2 vãos, portas no primeiro e um nicho aberto no segundo não dá; usa o montarMovel com portas e sem portas. */
function movel(texto) {
  const chapa = { id: 'e1', tipo: 'painel', orient: 'lateral', papel: 'lateral', x: 0, y: 0, z: 0, A: 820, P: 560, e: 18, L: 18, movel: 'm1', rot: 0 }
  const projeto = { elementos: [chapa], ov: {} }
  return montarMovel(projeto, 'e1', { ...pedidoInicial(chapa, 'balcao'), ...texto }).projeto
}

describe('textura com contraste', () => {
  it('chapa usa o papel dela; aparelho e ferragem ficam de fora', () => {
    expect(papelDaPeca({ g: 'painel' }, { tipo: 'painel', papel: 'rodape' })).toBe('rodape')
    expect(papelDaPeca({ g: 'painel' }, { tipo: 'painel', papel: 'prateleira' })).toBe('interno')
    expect(papelDaPeca({ g: 'ap-inox' }, { tipo: 'aparelho' })).toBeNull()
    expect(papelDaPeca({ g: 'dobradica' }, { tipo: 'caixa' })).toBeNull()
    expect(papelDaPeca({ g: 'gav-lateral' }, { tipo: 'gaveteiro' })).toBe('oculto')
  })

  it('na caixa pronta, a chapa de cima é o tampo e a de baixo a base', () => {
    const el = { tipo: 'caixa' }
    const base = { g: 'basetampo', y0: 0, y1: 18 }, tampo = { g: 'basetampo', y0: 800, y1: 818 }
    expect(papelDaPeca(tampo, el, [base, tampo])).toBe('tampo')
    expect(papelDaPeca(base, el, [base, tampo])).toBe('base')
  })

  it('prateleira atrás de porta fica na principal; sem porta vira nicho com contraste', () => {
    const comPortas = movel({ portas: 2, prateleiras: 1 })
    const semPortas = movel({ portas: 0, prateleiras: 1 })
    const lado = (proj) => distribuir(pecasDe(proj), proj.elementos, ['nichos']).filter((d) => d.papel === 'interno').map((d) => d.lado)
    expect(lado(comPortas).every((l) => l === 'principal')).toBe(true)
    expect(lado(semPortas)).toContain('contraste')
  })

  it('a principal fica com a maior parte do móvel nos pontos padrão', () => {
    const proj = movel({ portas: 2, prateleiras: 1, base: 'rodape' })
    const dist = distribuir(pecasDe(proj), proj.elementos, ['nichos', 'rodape'])
    expect(dist.find((d) => d.papel === 'rodape').lado).toBe('contraste')
    const p = proporcao(dist)
    expect(p.principal).toBeGreaterThan(80)
    expect(p.principal + p.contraste).toBe(100)
  })

  it('caixa por fora leva laterais, base e tampo; portas continuam na principal', () => {
    const proj = movel({ portas: 2 })
    const dist = distribuir(pecasDe(proj), proj.elementos, ['caixa'])
    for (const d of dist) {
      if (['caixa', 'base', 'tampo'].includes(d.papel)) expect(d.lado).toBe('contraste')
      if (d.papel === 'porta') expect(d.lado).toBe('principal')
    }
  })
})
