import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { pecasNoAmbiente } from './geometria.js'
import { montarMovel, pedidoInicial } from './montarMovel.js'
import { PINTURA_PADRAO, TEXTURAS_PADRAO } from './catalogo.js'
import { mudancasDoRascunho, partesDaSelecao, texturasDaParte } from './texturasDoMovel.js'
import { useProjetoStore } from '../stores/projeto.js'

/** Balcão com 2 portas e 1 prateleira, montado como no montador. */
function balcao() {
  const chapa = { id: 'e1', tipo: 'painel', orient: 'lateral', papel: 'lateral', x: 0, y: 0, z: 0, A: 820, P: 560, e: 18, L: 18, movel: 'm1', rot: 0 }
  return montarMovel({ elementos: [chapa], ov: {} }, 'e1', { ...pedidoInicial(chapa, 'balcao'), portas: 2, prateleiras: 1 }).projeto
}
const pecasDe = (projeto) => projeto.elementos.flatMap((el) => pecasNoAmbiente(el).map((p) => ({ ...p, el: el.id })))
const metalon = { id: 'm', tipo: 'metalon', x: 2000, y: 0, z: 0, L: 900, A: 800, P: 400, e: 18, N: 0, tubo: 30 }

describe('texturas do móvel no modal', () => {
  it('separa o balcão em portas, caixa e interno, todas de chapa e no cinza padrão', () => {
    const proj = balcao()
    const partes = partesDaSelecao(pecasDe(proj), proj.elementos)
    const ids = partes.map((p) => p.id)
    expect(ids).toContain('portas')
    expect(ids).toContain('caixa')
    expect(ids).toContain('interno')
    expect(ids).not.toContain('metalon')
    expect(partes.every((p) => p.material === 'chapa' && p.tex === 'padrao')).toBe(true)
  })

  it('metalon vira parte própria e só mostra a pintura; chapa nunca mostra pintura', () => {
    const partes = partesDaSelecao(pecasDe({ elementos: [metalon] }), [metalon])
    const tubo = partes.find((p) => p.id === 'metalon')
    expect(tubo.tex).toBe(PINTURA_PADRAO)
    expect(texturasDaParte(tubo).every((t) => t.metal)).toBe(true)
    const deChapa = partes.find((p) => p.material === 'chapa')
    if (deChapa) expect(texturasDaParte(deChapa).some((t) => t.metal)).toBe(false)
  })

  it('o rascunho só muda as peças da parte trocada, e voltar ao padrão tira a textura', () => {
    const proj = balcao()
    const partes = partesDaSelecao(pecasDe(proj), proj.elementos)
    const portas = partes.find((p) => p.id === 'portas')
    const madeira = TEXTURAS_PADRAO.find((t) => !t.metal && t.id !== 'padrao').id
    const mud = mudancasDoRascunho(partes, { portas: madeira })
    expect(Object.keys(mud)).toHaveLength(portas.pecas.length)
    expect(Object.values(mud).every((t) => t === madeira)).toBe(true)
    const comMadeira = partes.map((p) => (p.id === 'portas' ? { ...p, tex: madeira } : p))
    expect(Object.values(mudancasDoRascunho(comMadeira, { portas: 'padrao' })).every((t) => t === null)).toBe(true)
    expect(mudancasDoRascunho(partes, { portas: 'padrao' })).toEqual({})
  })

  describe('no store', () => {
    beforeEach(() => setActivePinia(createPinia()))

    it('aplica tudo num passo só do desfazer', () => {
      const s = useProjetoStore()
      const proj = balcao()
      s.mudar((p) => p.elementos.push(...proj.elementos))
      s.selecao = proj.elementos.map((el) => el.id)
      const partes = partesDaSelecao(s.pecas.filter((p) => s.selecao.includes(p.el)), s.selecionados)
      const madeira = TEXTURAS_PADRAO.find((t) => !t.metal && t.id !== 'padrao').id
      const antes = s.passado.length
      const n = s.aplicarTexturasDasPartes(mudancasDoRascunho(partes, { portas: madeira, interno: madeira }))
      expect(n).toBeGreaterThan(0)
      expect(s.passado.length).toBe(antes + 1)
      const portas = partes.find((p) => p.id === 'portas').pecas
      expect(portas.every((p) => s.projeto.ov[`${p.el}/${p.id}`]?.tex === madeira)).toBe(true)
      s.desfazer()
      expect(portas.every((p) => !s.projeto.ov?.[`${p.el}/${p.id}`])).toBe(true)
    })
  })
})
