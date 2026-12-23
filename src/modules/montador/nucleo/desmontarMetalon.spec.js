import { describe, expect, it } from 'vitest'
import { desmontarMetalon } from './desmontarMetalon.js'
import { custo } from './custo.js'
import { pecasNoAmbiente } from './geometria.js'
import { gerarAmbiente } from './gerador/index.js'
import CASOS_COZINHA from './motor/casos/cozinha.json'
import CASOS_HOME from './motor/casos/home_office.json'
import CASOS_INFANTIL from './motor/casos/infantil.json'
import CASOS_QUARTO from './motor/casos/quarto.json'
import CASOS_SALA from './motor/casos/sala.json'
import { gerarComMotor } from './motor/index.js'

const PISO = { id: 'e1', tipo: 'metalon', movel: 'm1', x: 100, y: 0, z: 0, rot: 0, L: 900, A: 1800, P: 350, e: 18, tubo: 30, matPrat: 'mdf', N: 3 }
/** A estante da foto do Pedro: suspensa, 3 prateleiras, 6 montantes. */
const SUSPENSA = { ...PISO, y: 1450, L: 1500, A: 1250, P: 300, suspenso: true, prats: 3, vaoPrat: 350 }
const projeto = (...elementos) => ({ moveis: [{ id: 'm1', nome: 'Estante' }], elementos, ov: {}, ocultas: {} })
const caixaDeTudo = (els) => els.flatMap((el) => pecasNoAmbiente(el)).reduce((m, p) => ({ x0: Math.min(m.x0, p.x0), x1: Math.max(m.x1, p.x1), y0: Math.min(m.y0, p.y0), y1: Math.max(m.y1, p.y1), z0: Math.min(m.z0, p.z0), z1: Math.max(m.z1, p.z1) }))
const conta = (els, tipo) => els.filter((o) => o.tipo === tipo).length
/** Volume de cada par de peças de elementos diferentes que se cruzam (mais de 1 mm em cada eixo). */
function cruzamentos(els) {
  const cx = els.map((el) => caixaDeTudo([el]))
  return cx.flatMap((a, i) => cx.slice(i + 1).filter((b) => ['x', 'y', 'z'].every((k) => Math.min(a[`${k}1`], b[`${k}1`]) - Math.max(a[`${k}0`], b[`${k}0`]) > 1)))
}

describe('estrutura de metalon em peças soltas', () => {
  it('a estante suspensa vira 6 montantes, travessas entre eles e 3 prateleiras', () => {
    const { elementos } = desmontarMetalon(projeto(SUSPENSA))
    expect(conta(elementos, 'metalon')).toBe(0)
    expect(elementos.filter((o) => o.orient === 'vertical')).toHaveLength(6)
    expect(elementos.filter((o) => o.tipo === 'barra' && o.orient === 'horizontal')).toHaveLength(6)
    expect(elementos.filter((o) => o.tipo === 'barra' && o.orient === 'profundidade')).toHaveLength(9)
    expect(conta(elementos, 'painel')).toBe(3)
    expect(new Set(elementos.map((o) => o.id)).size).toBe(elementos.length)
    expect(elementos[0].id).toBe('e1')
  })

  for (const [nome, el] of [['de piso', PISO], ['suspensa', SUSPENSA]]) for (const rot of [0, 90, 180, 270]) {
    it(`a ${nome} girada ${rot} ocupa o mesmo lugar e nenhuma peça entra na outra`, () => {
      const antes = { ...el, rot }, { elementos } = desmontarMetalon(projeto(antes))
      const a = caixaDeTudo([antes]), d = caixaDeTudo(elementos)
      for (const k of Object.keys(a)) expect(Math.abs(a[k] - d[k]), k).toBeLessThanOrEqual(1)
      expect(cruzamentos(elementos)).toEqual([])
    })
  }

  it('leva a textura e o oculto de cada peça e não deixa sobra da estrutura antiga', () => {
    const p = { ...projeto(PISO), ov: { 'e1/montante-1': { tex: 'aco-preto' }, 'e1/prat-met-2': { tex: 'freijo' }, 'e9/painel-1': { tex: 'linho' } }, ocultas: { 'e1/prat-met-2': true } }
    const r = desmontarMetalon(p), prateleira = r.elementos.filter((o) => o.tipo === 'painel')[1]
    expect(r.ov).toEqual({ 'e1/barra-met-1': { tex: 'aco-preto' }, [`${prateleira.id}/painel-1`]: { tex: 'freijo' }, 'e9/painel-1': { tex: 'linho' } })
    expect(r.ocultas).toEqual({ [`${prateleira.id}/painel-1`]: true })
  })

  it('portas de quadro viram portas de giro com dobradiça', () => {
    const portas = desmontarMetalon(projeto({ ...PISO, portasMet: 2 })).elementos.filter((o) => o.tipo === 'porta')
    expect(portas.map((o) => [o.cfgPortas[0].lado, o.cfgPortas[0].folha])).toEqual([['esquerda', 'vidro'], ['direita', 'vidro']])
  })

  it('cada barra conta 0,1 h na marcenaria, como uma peça, e o tubo entra no custo', () => {
    const p = desmontarMetalon(projeto(SUSPENSA)), r = custo(p, [], [])
    expect(r.preco.horas_marcenaria).toBe(3.6) // 21 barras × 0,1 + 3 prateleiras × 0,5
    expect(r.linhas.some((l) => l.grupo === 'Metalon')).toBe(true)
  })

  it('projeto sem estrutura volta o mesmo objeto; prateleira de vidro continua na estrutura', () => {
    const p = projeto({ ...PISO, matPrat: 'vidro' })
    expect(desmontarMetalon(p)).toBe(p)
  })
})

describe('o gerador nunca devolve móvel de metalon como elemento único', () => {
  const estilo = { id: 'industrial', nome: 'Industrial', metalon: true }
  // a sala vai na planta principal: na mínima não cabem estantes iguais dos dois lados e a parede da TV fica só com painel e rack
  for (const [tipo, planta] of [['quarto_casal', CASOS_QUARTO.plantas.p1], ['cozinha', CASOS_COZINHA.plantas.principal], ['home_office', CASOS_HOME.plantas.principal], ['quarto_solteiro', CASOS_INFANTIL.plantas.p2], ['sala', CASOS_SALA.plantas.principal]]) {
    it(`motor: ${tipo}`, () => {
      const { elementos, ov } = gerarComMotor({ planta, amb: {}, tipo, estilo }).projeto
      expect(conta(elementos, 'metalon')).toBe(0)
      const barras = elementos.filter((o) => o.tipo === 'barra')
      expect(barras.length).toBeGreaterThan(0)
      expect(barras.every((o) => ov[`${o.id}/barra-met-1`]?.tex === 'aco-preto')).toBe(true)
    }, 60_000)
  }

  it('gerador por regras', () => {
    const { elementos } = gerarAmbiente({ amb: { L: 5000, P: 4000, A: 2700 }, tipo: 'sala', estilo }).projeto
    expect(conta(elementos, 'metalon')).toBe(0)
    expect(conta(elementos, 'barra')).toBeGreaterThan(0)
  })
})
