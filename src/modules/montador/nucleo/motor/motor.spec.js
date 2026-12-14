import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import CASOS_QUARTO from './casos/quarto.json'
import { paraOContrato, projetoDoMotor } from './comum/projeto.js'
import { familiaDoEstilo } from './comum/estilos.js'
import { atendeComMotor, gerarComMotor, plantaRetangular } from './index.js'
import * as quarto from './quarto/motor.js'
import { SOLICITACAO } from './quarto/solicitacao.js'

const ESTILOS = ['claro', 'industrial', 'americano', 'japandi', 'organico', 'midcentury', 'rustico']
const hash = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex')
const comAltura = (p) => ({ ...p, pontos: (p.pontos || []).map((q) => ({ ...q, altura: q.y })) })

describe('motor do quarto de casal: paridade com as rodadas aprovadas', () => {
  for (const [id, planta] of Object.entries(CASOS_QUARTO.plantas)) {
    it(`${id}: os 7 estilos geram o mesmo projeto da última rodada`, () => {
      const pl = comAltura(planta), r = quarto.gerar(pl, SOLICITACAO)
      expect(r.melhores.length).toBeGreaterThan(0)
      for (const estilo of ESTILOS) {
        const c = { ...r.melhores[0] }
        for (const k of ['cama', 'tv', 'guarda', 'mesa']) c[k] = { ...c[k] }
        const p = projetoDoMotor(quarto.montar(c, r.L, estilo), pl), esperado = CASOS_QUARTO.esperado[`${id}/${estilo}`]
        expect(p.moveis.map((m) => m.nome), `${id}/${estilo}`).toEqual(esperado.moveis)
        expect(p.elementos.length, `${id}/${estilo}`).toBe(esperado.elementos)
        expect(hash(p), `${id}/${estilo}`).toBe(esperado.hash)
      }
    }, 60_000)
  }
})

describe('gerarComMotor', () => {
  it('gera o quarto no formato do gerador antigo, com móveis numerados e cores', () => {
    const r = gerarComMotor({ planta: CASOS_QUARTO.plantas.principal, tipo: 'quarto_casal', estilo: { id: 'japandi', nome: 'Japandi' } })
    expect(r.opcoes).toBe(1)
    expect(r.projeto.moveis.at(-1).nome).toBe('Guarda-roupa do casal')
    expect(r.projeto.elementos.every((e) => /^e\d+$/.test(e.id) && /^m\d+$/.test(e.movel))).toBe(true)
    expect(Object.keys(r.projeto.ov).length).toBeGreaterThan(0)
    expect(r.motivos.join(' ')).toContain('japandi')
  }, 60_000)

  it('cai no gerador antigo para cômodo sem motor e planta fora do retângulo', () => {
    const L = { cantos: [[0, 0], [4000, 0], [4000, 3000], [2000, 4000], [0, 3000]] }
    expect(gerarComMotor({ planta: CASOS_QUARTO.plantas.principal, tipo: 'closet', estilo: {} })).toBeNull()
    expect(plantaRetangular(L)).toBe(false)
    expect(atendeComMotor('quarto_casal', L)).toBe(false)
    expect(atendeComMotor('quarto_casal', CASOS_QUARTO.plantas.principal)).toBe(true)
  })
})

describe('peças do motor no contrato', () => {
  it('tira os campos de outro tipo e as configurações de porta a mais', () => {
    expect(paraOContrato({ tipo: 'gaveteiro', n: 2, matPortas: 'mdf', G: 3 })).toEqual({ tipo: 'gaveteiro', G: 3 })
    expect(paraOContrato({ tipo: 'nicho', frente: 'lisa', molModelo: 'x', L: 1 })).toEqual({ tipo: 'nicho', L: 1 })
    expect(paraOContrato({ tipo: 'caixa', n: 1, cfgPortas: [{}, {}] }).cfgPortas).toHaveLength(1)
  })

  it('escolhe a família do motor pelo estilo do cadastro', () => {
    expect(familiaDoEstilo({ id: 'industrial' })).toBe('industrial')
    expect(familiaDoEstilo({ id: 'meu', familia: 'rustico' })).toBe('rustico')
    expect(familiaDoEstilo({ id: 'meu' })).toBe('claro')
  })
})
