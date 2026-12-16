import { describe, expect, it } from 'vitest'
import { conflitosDeCamada, pecasQueAparecem, polimentoDeFaces, sobreposicoes } from './camadas.js'

const caixa = (el, id, x0, x1, y0, y1, z0, z1, g = 'lateral') => ({ el, id, g, x0, x1, y0, y1, z0, z1 })

describe('verificação de camadas do render', () => {
  it('acha duas peças com a face no mesmo plano, do mesmo lado e com área em comum', () => {
    const fundo = caixa('e1', 'f', 0, 800, 100, 850, 2300, 2303, 'fundo')
    const painel = caixa('e2', 'p', 0, 2700, 0, 850, 2300, 2318, 'painel')
    const c = conflitosDeCamada([fundo, painel])
    expect(c).toHaveLength(1)
    expect(c[0].eixo).toBe('z0')
  })

  it('peças encostadas (faces opostas) ou lado a lado não contam', () => {
    const a = caixa('e1', 'a', 0, 18, 0, 700, 0, 500)
    const b = caixa('e1', 'b', 18, 782, 0, 18, 0, 500, 'base')
    const atras = caixa('e2', 'c', 0, 800, 0, 700, 500, 518)
    expect(conflitosDeCamada([a, b, atras])).toEqual([])
  })

  it('face de baixo no piso não conta; sólidos e LED ficam de fora', () => {
    const pe = caixa('e1', 'a', 100, 200, 0, 100, 100, 200)
    const tapete = caixa('e2', 'b', 0, 2000, 0, 10, 0, 2000, 'ap-tapete')
    const led = caixa('e3', 'l', 100, 200, 90, 100, 100, 200, 'led')
    expect(conflitosDeCamada([pe, tapete, { ...pe, id: 's', el: 'e4', solidos: [] }, led])).toEqual([])
  })

  it('a caixa oficial do item trocada pelo modelo detalhado não entra', () => {
    const elementos = [{ id: 'e9', tipo: 'aparelho', ap: 'geladeira' }]
    const ps = [{ ...caixa('e9', 'g', 0, 700, 0, 1800, 0, 700, 'ap-inox'), aparelho: true }, caixa('e1', 'a', 0, 18, 0, 700, 0, 500)]
    expect(pecasQueAparecem(ps, elementos).map((p) => p.id)).toEqual(['a'])
  })
  it('peças de elementos diferentes no mesmo espaço bloqueiam; encostar ou entrar até 4 mm não', () => {
    const a = caixa('e1', 'a', 0, 800, 0, 700, 0, 500)
    const b = caixa('e2', 'b', 600, 1400, 0, 700, 0, 500)
    const fundo = caixa('e3', 'f', 0, 800, 100, 600, 500 - 3, 500, 'fundo')
    const encostado = caixa('e4', 'c', 1400, 2000, 0, 700, 0, 500)
    expect(sobreposicoes([a, b]).map((s) => s.mm)).toEqual([[200, 700, 500]])
    expect(sobreposicoes([a, fundo, encostado])).toEqual([])
  })

  it('o polimento afasta a face da peça mais grossa naquele eixo', () => {
    const fundo = caixa('e1', 'f', 0, 800, 100, 850, 2300, 2303, 'fundo')
    const painel = caixa('e2', 'p', 0, 2700, 0, 850, 2300, 2318, 'painel')
    const mexer = polimentoDeFaces(conflitosDeCamada([fundo, painel]))
    expect([...mexer.keys()]).toEqual(['e2/p'])
    expect(mexer.get('e2/p')).toEqual([{ lado: 'z0', mm: 0.6 }])
  })
})
