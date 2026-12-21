import { describe, expect, it } from 'vitest'
import { conjuntoDe, ehArmarioEmL, ehPecaFechada, ehTampo, montarVao, vaoDe } from './vaos.js'
import CASOS from './motor/casos/cozinha.json'
import { projetoDoMotor } from './motor/comum/projeto.js'
import * as motor from './motor/cozinha/motor.js'
import { SOLICITACAO } from './motor/cozinha/solicitacao.js'
import CASOS_INFANTIL from './motor/casos/infantil.json'
import { gerarComMotor } from './motor/index.js'

/** Elementos da cozinha gerada na planta principal dos casos, estilo claro. */
function motorCozinha() {
  const planta = CASOS.plantas.principal
  const pl = { ...planta, pontos: (planta.pontos || []).map((q) => ({ ...q, altura: q.y })) }
  const r = motor.gerar(pl, { ...SOLICITACAO, estilo: 'claro' }, 'claro')
  return projetoDoMotor(motor.montar({ ...r.melhores[0] }, r.L, 'claro'), pl).elementos
}
import { montarMovel, MODELOS, previaDoVao, separarCaixa } from './montarMovel.js'
import { juntarMovel } from './edicao.js'

const ch = (id, orient, x, y, z, L, A, P, extra = {}) => ({ id, tipo: 'painel', orient, x, y, z, rot: 0, L, A, P, e: 18, mat: 'mdf', ...extra })
/** Armário de 800 × 700 × 350 montado chapa por chapa: 2 laterais, base e tampo. */
const armario = () => [
  ch('e1', 'lateral', 0, 0, 0, 600, 700, 350),
  ch('e2', 'lateral', 782, 0, 0, 600, 700, 350),
  ch('e3', 'horizontal', 18, 0, 0, 764, 18, 350),
  ch('e4', 'horizontal', 18, 682, 0, 764, 18, 350),
]
const proj = (elementos) => ({ versao_esquema: 1, nome: 't', moveis: [], elementos, ov: {}, ocultas: {} })

describe('vão das chapas', () => {
  it('acha o conjunto que se toca e o vão interno', () => {
    const els = [...armario(), ch('e9', 'lateral', 2000, 0, 0, 600, 700, 350)]
    expect(conjuntoDe(els, els[0]).map((o) => o.id)).toEqual(['e1', 'e3', 'e4', 'e2'])
    const v = vaoDe(els, els[0])
    expect(v.V).toEqual({ x0: 18, x1: 782, y0: 18, y1: 682, z0: 0, z1: 350 })
    expect(v.celulas).toHaveLength(1)
  })

  it('chapa solta não tem vão', () => {
    expect(vaoDe([ch('e1', 'lateral', 0, 0, 0, 1, 700, 350)], ch('e1', 'lateral', 0, 0, 0, 1, 700, 350))).toBeNull()
  })

  it('divide com divisória e prateleiras iguais e cria células', () => {
    const p = proj(armario())
    const r1 = montarVao(p, p.elementos[0], 'div', 1)
    const div = r1.projeto.elementos.find((o) => o.papel === 'divisoria')
    expect(div).toMatchObject({ orient: 'lateral', x: 391, y: 18, A: 664, P: 350 })
    const r2 = montarVao(r1.projeto, r1.projeto.elementos[0], 'prat', 1)
    const prats = r2.projeto.elementos.filter((o) => o.papel === 'prateleira')
    expect(prats.map((o) => [o.x, o.L, o.y, o.P])).toEqual([[19, 371, 341, 330], [410, 371, 341, 330]])
    expect(vaoDe(r2.projeto.elementos, r2.projeto.elementos[0]).celulas).toHaveLength(4)
    expect(r2.msg).toContain('1 prateleira em cada vão')
  })

  it('coloca 2 portas sobrepostas com dobradiças pela altura e o fundo no canal', () => {
    const p = proj(armario())
    const r = montarVao(p, p.elementos[0], 'porta', 2)
    const portas = r.projeto.elementos.filter((o) => o.tipo === 'porta')
    expect(portas.map((o) => [o.x, o.L, o.y, o.A, o.z, o.cfgPortas[0].lado, o.cfgPortas[0].dob])).toEqual([
      [2, 397, 2, 696, 350, 'esquerda', 2],
      [402, 397, 2, 696, 350, 'direita', 2],
    ])
    const f = montarVao(r.projeto, r.projeto.elementos[0], 'fundo', 1).projeto.elementos.find((o) => o.papel === 'fundo')
    expect(f).toMatchObject({ mat: 'hdf', e: 3, orient: 'vertical', x: 10, L: 780, A: 680, z: 10 })
  })

  it('gavetas num vão e juntar dois vãos tira a prateleira do meio', () => {
    let p = proj(armario())
    p = montarVao(p, p.elementos[0], 'prat', 1).projeto
    const r = montarVao(p, p.elementos[0], 'regiao', { modo: 'gav', G: 2 }, 0)
    const g = r.projeto.elementos.find((o) => o.tipo === 'gavetas')
    expect(g).toMatchObject({ x: 18, y: 18, L: 764, G: 2, fx0: -16, fx1: 780, fy0: -16 })
    const j = montarVao(p, p.elementos[0], 'regiao', { modo: 'pe', juntar: true }, [0, 1])
    expect(j.projeto.elementos.some((o) => o.papel === 'prateleira')).toBe(false)
    expect(j.projeto.elementos.filter((o) => o.tipo === 'porta')).toHaveLength(1)
    expect(j.msg).toContain('sem a prateleira do meio')
  })

  it('juntar vãos que não formam retângulo avisa', () => {
    let p = proj(armario())
    p = montarVao(p, p.elementos[0], 'div', 1).projeto
    p = montarVao(p, p.elementos[0], 'prat', 1).projeto
    expect(montarVao(p, p.elementos[0], 'regiao', { modo: 'pe', juntar: true }, [0, 3]).erro).toContain('retângulo')
  })
})

describe('móveis de chapas vizinhos e o módulo dividido', () => {
  const vazio = { elementos: [], ov: {} }
  const grande = () => montarMovel(vazio, null, { ...MODELOS.roupeiro, tipo: 'roupeiro', L: 2000 }).projeto
  const pequeno = () => montarMovel(vazio, null, { ...MODELOS.estante, tipo: 'estante', L: 300, A: 2400 }).projeto
  const prateleiraDe = (p, x0, x1) => p.elementos.find((o) => o.tipo === 'painel' && o.papel === 'prateleira' && o.x > x0 && o.x < x1)

  it('móvel salvo que entra ao lado ganha um bloco novo e tem o seu próprio mapa', () => {
    const p = juntarMovel(grande(), pequeno()).projeto
    expect(new Set(p.elementos.map((o) => o.bloco).filter(Boolean)).size).toBe(2)
    const v = vaoDe(p.elementos, prateleiraDe(p, 2000, 2400))
    expect(v.vaos.map(([a, b]) => b - a)).toEqual([264])
  })

  it('projeto antigo com o mesmo bloco: lateral encostada em lateral separa os móveis', () => {
    const g = grande(), q = pequeno()
    const p = { ...g, elementos: [...g.elementos, ...q.elementos.map((o, i) => ({ ...o, id: `q${i}`, x: o.x + 2000 }))] }
    const v = vaoDe(p.elementos, prateleiraDe(p, 2000, 2400))
    expect(v.vaos.map(([a, b]) => b - a)).toEqual([264])
    expect(conjuntoDe(p.elementos, prateleiraDe(p, 0, 2000)).every((o) => o.x < 2000)).toBe(true)
  })

  it('divisória do módulo para na frente da prateleira recuada', () => {
    const p = pequeno(), sh = prateleiraDe(p, 0, 400)
    const v = vaoDe(p.elementos, sh)
    const i = v.celulas.findIndex((r) => Math.abs(r.c - (sh.y + sh.e)) < 2)
    const r = montarVao(p, sh, 'regiao', { modo: 'col', N: 2 }, i).projeto
    const div = r.elementos.find((o) => o.papel === 'divisoria')
    expect(div.z + div.P).toBe(sh.z + sh.P)
  })

  it('cooktop e cuba só na chapa de cima do móvel, nunca numa prateleira', () => {
    const p = pequeno()
    expect(ehTampo(p.elementos, prateleiraDe(p, 0, 400))).toBe(false)
    expect(ehTampo(p.elementos, p.elementos.find((o) => o.papel === 'tampo'))).toBe(true)
    expect(ehTampo([{ id: 'e1', tipo: 'painel', orient: 'horizontal', x: 0, y: 800, z: 0, L: 1000, P: 600, e: 18 }], { id: 'e1', tipo: 'painel', orient: 'horizontal', x: 0, y: 800, z: 0, L: 1000, P: 600, e: 18 })).toBe(true)
  })

  it('prateleiras ao lado das gavetas ficam no bloco do móvel', () => {
    const p = montarMovel(vazio, null, { ...MODELOS.balcao, tipo: 'balcao', L: 1200, gavetas: 3, portas: 2, prateleiras: 1 }).projeto
    const blocos = new Set(p.elementos.filter((o) => o.tipo === 'painel').map((o) => o.bloco))
    expect([...blocos]).toEqual(['be1'])
  })
})

describe('mapa dos vãos direto na caixa', () => {
  it('a prévia da caixa é o mesmo mapa que ela tem depois de virar chapas, e o projeto não muda', () => {
    const cx = { id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 1000, A: 840, P: 560, e: 18, D: 1, N: 1, n: 2, R: 100, rot: 0, fundo: true, matCaixa: 'mdf' }
    const projeto = { elementos: [cx], ov: {} }
    const antes = JSON.stringify(projeto)
    const pv = previaDoVao(projeto, 'e1')
    expect(JSON.stringify(projeto)).toBe(antes)
    const sep = separarCaixa(projeto, 'e1')
    const v = vaoDe(sep.projeto.elementos, sep.projeto.elementos.find((o) => o.id === sep.lateral))
    expect(pv.v.celulas.map((r) => [r.a, r.b, r.c, r.d])).toEqual(v.celulas.map((r) => [r.a, r.b, r.c, r.d]))
    expect(pv.v.vaos.length).toBe(2)
  })

  it('caixa com portas de correr não tem prévia (continua com as opções da caixa)', () => {
    const cx = { id: 'e1', tipo: 'caixa', x: 0, y: 0, z: 0, L: 1000, A: 840, P: 560, e: 18, abertura: 'correr' }
    expect(previaDoVao({ elementos: [cx], ov: {} }, 'e1')).toBeNull()
  })
})

describe('quarto infantil gerado: cama com bicama fora do mapa dos vãos', () => {
  it('o tampo do criado atrás da cabeceira e as chapas da cama não abrem mapa (peça fechada)', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro', nome: 'Claro' } })
    const els = r.projeto.elementos, cama = r.projeto.moveis.find((m) => m.nome === 'Cama com bicama')
    const chapas = els.filter((o) => o.movel === cama.id && o.tipo === 'painel')
    expect(chapas.length).toBeGreaterThan(10)
    for (const o of chapas) {
      expect(vaoDe(els, o)).toBeNull()
      expect(ehPecaFechada(els, o)).toBe(true)
    }
  })
})

describe('cozinha gerada: cada armário de chapas tem o seu mapa', () => {
  it('as chapas do armário em L ficam num bloco só delas e o mapa fica desligado (peça em L)', () => {
    const els = motorCozinha()
    const pecaL = els.find((o) => o.formaL)
    const grupo = conjuntoDe(els, pecaL)
    expect(new Set(grupo.map((o) => o.bloco)).size).toBe(1)
    expect(grupo.length).toBeLessThan(10)
    expect(vaoDe(els, pecaL)).toBeNull()
    expect(ehArmarioEmL(els, pecaL)).toBe(true)
  })

  it('nenhuma chapa gerada abre um mapa com coluna estreita demais ou maior que o próprio móvel', () => {
    const els = motorCozinha()
    for (const o of els.filter((q) => q.tipo === 'painel')) {
      const v = vaoDe(els, o)
      if (!v) continue
      for (const [a, b] of v.vaos) expect(b - a, o.id).toBeGreaterThan(50)
      expect(v.B.x1 - v.B.x0, o.id).toBeLessThan(3000)
    }
  })
})
