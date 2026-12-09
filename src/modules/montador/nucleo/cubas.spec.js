import { describe, expect, it } from 'vitest'
import { cubaNoTampo, ligarCubas, migrarCubas, tampoDaCuba } from './cubas.js'
import { MEDIDAS_PADRAO } from './aparelhos.js'
import { pecasDoElemento } from './geometria.js'
import { deitar, dimsEl } from './edicao.js'
import { calcular } from './custo.js'

const tampo = { id: 'e1', tipo: 'painel', orient: 'horizontal', x: 100, y: 850, z: 0, rot: 0, L: 1200, A: 20, P: 600, e: 20, mat: 'mdf' }
const cuba = (extra = {}) => ({ id: 'e2', tipo: 'aparelho', ap: 'cuba', ...MEDIDAS_PADRAO.cuba, x: 300, y: 870, z: 40, rot: 0, ...extra })
const projeto = (els) => ({ versao_esquema: 1, nome: 'P', moveis: [], ov: {}, ocultas: {}, elementos: els })

describe('cuba da pia como eletrodoméstico', () => {
  it('a cuba apoiada no tampo abre o recorte no centro da bacia', () => {
    const p = ligarCubas(projeto([tampo, cuba()]))
    const t = p.elementos[0]
    expect(t.cuba).toBe('simples')
    expect(t.cubaX).toBe(300 + 250 - 100)
    expect(t.cubaZ).toBe(40 + 70 + 200)
  })

  it('a cuba fora da altura do tampo não abre recorte e o tampo perde o antigo', () => {
    const p = ligarCubas(projeto([{ ...tampo, cuba: 'simples', cubaX: 300 }, cuba({ y: 0 })]))
    expect(p.elementos[0].cuba).toBe('nenhum')
    expect(p.elementos[0].cubaX).toBeUndefined()
  })

  it('não muda o projeto quando nada mudou', () => {
    const p = ligarCubas(projeto([tampo, cuba()]))
    expect(ligarCubas(p)).toBe(p)
  })

  it('projeto antigo com cuba no tampo ganha a cuba de eletrodoméstico no mesmo lugar', () => {
    const antigo = projeto([{ ...tampo, cuba: 'dupla', cubaX: 600, cubaZ: 300, movel: 'm2' }])
    const p = ligarCubas(migrarCubas(antigo))
    const nova = p.elementos.find((e) => e.tipo === 'aparelho')
    expect(nova).toMatchObject({ ap: 'cubadupla', movel: 'm2', y: 870 })
    expect(tampoDaCuba(p.elementos, nova).id).toBe('e1')
    expect(p.elementos[0]).toMatchObject({ cuba: 'dupla', cubaX: 600, cubaZ: 300 })
    expect(migrarCubas(p)).toBe(p)
  })

  it('cuba nova vai para cima do tampo', () => {
    expect(cubaNoTampo([tampo], 'cuba')).toMatchObject({ y: 870, x: 100 + 300 - 250 })
    expect(cubaNoTampo([], 'cuba')).toBeNull()
  })
})

describe('barra de metalon', () => {
  const barra = { id: 'e1', tipo: 'barra', x: 0, y: 0, z: 0, rot: 0, L: 800, tubo: 30, orient: 'vertical' }

  it('é um tubo oco no eixo da orientação', () => {
    const [p] = pecasDoElemento(barra)
    expect(p.g).toBe('barra-met')
    expect([p.x1 - p.x0, p.y1 - p.y0, p.z1 - p.z0]).toEqual([30, 800, 30])
    expect(p.solidos).toHaveLength(4)
    expect(dimsEl(barra)).toEqual([30, 800, 30])
  })

  it('a tecla D passa pelas três direções', () => {
    expect(deitar(barra).orient).toBe('profundidade')
    expect(deitar(deitar(barra)).orient).toBe('horizontal')
  })

  it('entra no custo em barras de 6 m por bitola e fica fora do plano de corte', () => {
    const els = [1, 2, 3, 4].map((i) => ({ ...barra, id: `e${i}`, L: 2000 }))
    const c = calcular(projeto(els), { estoque: [], usarEstoque: false })
    expect(c.pecas).toEqual([])
    expect(c.linhas.find((l) => l.grupo === 'Metalon')).toMatchObject({ qtd: 2, un: 'barra' })
  })
})

describe('dobradiças detalhadas', () => {
  const caixa = { id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, rot: 0, L: 900, A: 800, P: 400, e: 18, D: 0, N: 0, n: 1, R: 0, raio: 150, cfgPortas: [{ lado: 'esquerda', dob: 2, angulo: 165 }] }

  it('ficam depois da curva, têm calço e braço e o caneco vai na porta', () => {
    const pecas = pecasDoElemento(caixa)
    const dob = pecas.filter((p) => p.g === 'dobradica')
    expect(dob.map((p) => (p.y0 + p.y1) / 2).sort((a, b) => a - b)[0]).toBeGreaterThanOrEqual(200)
    expect(dob[0].solidos.length).toBeGreaterThanOrEqual(4)
    const porta = pecas.find((p) => p.g === 'porta')
    expect(porta.metal).toHaveLength(4)
    expect(porta.abre.ang).toBe(-165)
  })
})
