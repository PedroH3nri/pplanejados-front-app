import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import CASOS from './casos/cozinha.json'
import { projetoDoMotor } from './comum/projeto.js'
import * as motor from './cozinha/motor.js'
import { SOLICITACAO } from './cozinha/solicitacao.js'
import { solicitacaoDoPedido } from './pedido.js'
import { ITENS_PADRAO } from './pedidoLivre.js'
import { useProjetoStore } from '../../stores/projeto.js'
import { pecasQueAparecem, sobreposicoes } from '../render/camadas.js'

const comAltura = (p) => ({ ...p, pontos: (p.pontos || []).map((q) => ({ ...q, altura: q.y })) })

/** O que a cozinha gerada tem de cada item que o cliente pode tirar. */
function itensDa(c, m) {
  const rs = motor.resumo(c), els = m.moveis.flat()
  return {
    torre: rs.colunas.some((x) => x.o_que === 'torre'),
    despensa: rs.colunas.some((x) => x.o_que === 'despensa'),
    lava_loucas: els.some((e) => e.ap === 'lavalouca'),
    comer: !!rs.meio,
    personalidade: els.some((e) => e.ap === 'vinhos'),
  }
}

it('a lista da cozinha tem os itens que o motor sabe tirar e o tijolinho para pôr', () => {
  expect(ITENS_PADRAO.cozinha.filter((i) => i.sempre).map((i) => i.id)).toEqual(['torre', 'despensa', 'lava_loucas', 'comer', 'personalidade'])
  expect(ITENS_PADRAO.cozinha.filter((i) => !i.sempre).map((i) => i.id)).toEqual(['tijolinho'])
})

it('sem pedido, a solicitação da cozinha não muda (as rodadas aprovadas continuam valendo)', () => {
  expect(motor.pedidoDaCozinha(SOLICITACAO)).toEqual({})
})

// (Pedro, 18/12) no cômodo cozinha não dava para tirar nada do que o motor monta
for (const id of ['torre', 'despensa', 'lava_loucas', 'comer', 'personalidade']) {
  it(`a cozinha gerada sem ${id} não tem o item e nada se sobrepõe`, () => {
    const sol = solicitacaoDoPedido('cozinha', SOLICITACAO, { sem: [id] })
    for (const [pid, planta] of Object.entries(CASOS.plantas)) for (const estilo of ['claro', 'americano', 'japandi']) {
      const pl = comAltura(planta), r = motor.gerar(pl, { ...sol, estilo }, estilo)
      expect(r.melhores.length, `${pid}/${estilo}`).toBeGreaterThan(0)
      const m = motor.montar({ ...r.melhores[0] }, r.L, estilo)
      expect(itensDa(r.melhores[0], m)[id], `${pid}/${estilo}`).toBe(false)
      expect(motor.resumo(r.melhores[0]).cessoes, `${pid}/${estilo}: tirar não é cessão`).not.toContain(id)
      setActivePinia(createPinia())
      const s = useProjetoStore()
      s.abrir(projetoDoMotor(m, pl))
      expect(sobreposicoes(pecasQueAparecem(s.pecas, s.projeto.elementos)), `${pid}/${estilo}`).toEqual([])
    }
  }, 120_000)
}

// (Pedro, 18/12) prioridade do cômodo decide o que vai acima da janela
describe('prioridade do cômodo na cozinha', () => {
  const PRI = { armazenamento: /jn\d+b\d+$/, comodidade: /jn\d+$/, minimalismo: null }
  for (const [pri, ids] of Object.entries(PRI)) it(`${pri}: acima da janela ${ids ? 'tem móvel' : 'fica livre'}, sem sobreposição`, () => {
    const sol = solicitacaoDoPedido('cozinha', SOLICITACAO, { prioridade: pri })
    for (const estilo of ['claro', 'americano']) {
      setActivePinia(createPinia())
      const s = useProjetoStore(), pl = comAltura(CASOS.plantas.principal)
      const r = motor.gerar(pl, { ...sol, estilo }, estilo)
      const els = motor.montar({ ...r.melhores[0] }, r.L, estilo).moveis.flat()
      const acima = els.filter((e) => /jn\d+(b\d+)?$/.test(e.id))
      if (!ids) expect(acima, estilo).toEqual([])
      else {
        expect(acima.length, estilo).toBeGreaterThan(0)
        expect(acima.every((e) => ids.test(e.id) && e.y >= 2100 && e.y + e.A <= 2550), estilo).toBe(true)
      }
      s.abrir(projetoDoMotor(motor.montar({ ...r.melhores[0] }, r.L, estilo), pl))
      expect(sobreposicoes(pecasQueAparecem(s.pecas, s.projeto.elementos)), estilo).toEqual([])
    }
  }, 60_000)
})

// (Pedro, 18/12) forno sob o cooktop sobrava num nicho de 900: o nicho tem a medida de embutir e o resto vira porta-temperos
it('sem torre, o forno fica num nicho de 600 e a sobra do módulo vira porta-temperos', () => {
  const sol = solicitacaoDoPedido('cozinha', SOLICITACAO, { sem: ['torre'] })
  for (const [id, planta] of Object.entries(CASOS.plantas)) {
    const r = motor.gerar(comAltura(planta), { ...sol, estilo: 'claro' }, 'claro')
    const els = motor.montar({ ...r.melhores[0] }, r.L, 'claro').moveis.flat()
    const forno = els.find((e) => e.ap === 'forno'), nicho = els.find((e) => e.id === forno.id.replace(/f$/, 'n'))
    expect(nicho.L, id).toBe(600)
    expect(nicho.L - 2 * nicho.e - forno.L, id).toBeLessThanOrEqual(10)
    const lados = els.filter((e) => e.id.startsWith(forno.id.replace(/f$/, 't')))
    expect(lados.reduce((s, e) => s + e.L, nicho.L), id).toBeGreaterThanOrEqual(800)
  }
}, 60_000)

// (Pedro, 18/12) janela perto do canto: o toco entre ela e o canto (curto para aéreo) entra no nicho, sem vão
// 18:19: janela a 1.450 deixava 100 mm entre o nicho e o armário sobre a coifa (a coifa entrava depois)
it('o nicho acima da janela emenda no vizinho, sem toco vazio na linha dos aéreos', () => {
  for (const jx of [300, 1450, 3200, 3300]) for (const estilo of ['claro', 'midcentury']) {
    const pl = comAltura(structuredClone(CASOS.plantas.principal)); pl.aberturas[0].x = jx
    const r = motor.gerar(pl, { ...SOLICITACAO, estilo }, estilo)
    for (const els of motor.montar({ ...r.melhores[0] }, r.L, estilo).moveis) {
      if (!els.some((e) => /jn\d+$/.test(e.id))) continue
      const linha = els.filter((e) => e.y >= 1499 && e.y < 2549 && e.A > 100).map((e) => [e.x, e.x + e.L]).sort((a, b) => a[0] - b[0])
      for (let i = 1; i < linha.length; i++) expect(linha[i][0] - linha[i - 1][1], `${jx}/${estilo}`).toBeLessThan(5)
      // janela a 150 da parede do fim: o nicho vai até a parede
      if (jx === 3200) expect(Math.max(...linha.map(([, f]) => f)), estilo).toBe(4400)
    }
  }
}, 120_000)
