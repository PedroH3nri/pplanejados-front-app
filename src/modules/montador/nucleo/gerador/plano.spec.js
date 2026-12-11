import { describe, expect, it } from 'vitest'
import { caixaDe, dimsEl } from '../edicao.js'
import { movelPorRegras } from './pecas.js'
import { dentro, normalizar } from '../planta.js'
import { paredesDoComodo } from './espaco.js'
import { alinharCamaNaParede, alinharTvNaCama, conflitosDoArranjo, liberarFrentes, ESTILOS_PADRAO, montarMoveisIa, NIVEIS_IA, OPCOES_PRECISA, PRIORIDADES_IA, resumoParaIa } from './index.js'

const [CLARO] = ESTILOS_PADRAO
const PORTA = { id: 'a1', tipo: 'porta', parede: 2, x: 300, largura: 800, altura: 2100 }
const JANELA = { id: 'a2', tipo: 'janela', parede: 1, x: 800, largura: 1200, altura: 1200, peitoril: 1000 }
const ret = (L, P) => normalizar({ cantos: [[0, 0], [L, 0], [L, P], [0, P]], pe_direito: 2700, aberturas: [PORTA, JANELA] })
const EM_L = normalizar({ cantos: [[0, 0], [4200, 0], [4200, 2900], [3300, 2900], [1550, 4650], [0, 4650]], pe_direito: 2700, aberturas: [] })
const movel = (m) => ({ altura_do_chao_mm: 0, profundidade_mm: 600, altura_mm: 2400, intencao: 'guardar', porque: 'teste', ...m })
const caixa = (x, L, A, extra = {}) => ({ id: 'x', tipo: 'caixa', x, y: 0, z: 0, L, A, P: 580, e: 18, D: 0, N: 1, n: 1, R: 0, fundo: true, cfgPortas: [{ lado: 'direita', dob: 2 }], cor: 'frente', ...extra })

/** Nada sai do cômodo e móveis diferentes não se cruzam. */
function conferir(planta, projeto) {
  const ps = projeto.elementos.map((el) => ({ movel: el.movel, ...caixaDe(el) }))
  for (const p of ps) for (const [x, z] of [[p.x0, p.z0], [p.x1, p.z1]]) expect(dentro(planta, x, z, 2)).toBe(true)
  const cruzam = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1 && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1
  for (const a of ps) for (const b of ps) if (a.movel !== b.movel) expect(cruzam(a, b)).toBe(false)
}

describe('montar os móveis que a IA compôs', () => {
  it('põe cada móvel na parede e no trecho do arranjo, elemento por elemento, com o porquê', () => {
    const planta = ret(4000, 3500)
    const arranjo = { resumo: 'r', moveis: [
      movel({ nome: 'Roupeiro', parede: 'A', inicio_mm: 0, largura_mm: 1200, porque: 'maior trecho fechado' }),
      movel({ nome: 'Aéreo', parede: 'D', inicio_mm: 300, largura_mm: 900, altura_mm: 500, altura_do_chao_mm: 1800 }),
    ] }
    const moveis = [[caixa(0, 600, 2400), caixa(600, 600, 2400)], [caixa(0, 900, 500, { cor: 'contraste' })]]
    const r = montarMoveisIa({ planta, estilo: CLARO, arranjo, moveis, completar: false })
    expect(r.avisos).toEqual([])
    expect(r.projeto.moveis.map((m) => m.nome)).toEqual(['Roupeiro', 'Aéreo'])
    expect(r.projeto.elementos).toHaveLength(3)
    expect(r.projeto.elementos[2].y).toBe(1800)
    expect(r.projeto.elementos.every((el) => !('cor' in el))).toBe(true)
    expect(r.motivos[0]).toBe('Roupeiro na parede A: maior trecho fechado')
    expect(r.resumo).toBe('r')
    conferir(planta, r.projeto)
  })

  it('móvel que a IA não montou vai pelo gerador de regras; parede diagonal e canto batido ficam de fora', () => {
    const arranjo = { moveis: [
      movel({ nome: 'Sem IA', parede: 'A', inicio_mm: 0, largura_mm: 1200 }),
      movel({ nome: 'Torto', parede: 'D', inicio_mm: 0, largura_mm: 600 }),
      movel({ nome: 'Canto 1', parede: 'A', inicio_mm: 3600, largura_mm: 600 }),
      movel({ nome: 'Canto 2', parede: 'B', inicio_mm: 0, largura_mm: 600 }),
    ] }
    const um = [caixa(0, 600, 2400)]
    const r = montarMoveisIa({ planta: EM_L, estilo: CLARO, arranjo, moveis: [[], um, um, um], completar: false })
    expect(r.avisos).toHaveLength(3)
    expect(r.avisos[0]).toContain('pelo gerador por regras')
    expect(r.avisos[1]).toContain('não serve')
    expect(r.avisos[2]).toContain('bate em Canto 1')
    expect(r.projeto.moveis.map((m) => m.nome)).toEqual(['Sem IA', 'Canto 1'])
    expect(r.motivos[0]).toContain('(pelas regras)')
    conferir(EM_L, r.projeto)
  })

  it('porta nenhuma começa acima de 1.900 mm: guarda-roupa com porta inteira e aéreo alto vira nicho', () => {
    const gr = movelPorRegras(CLARO, { largura_mm: 1800, altura_mm: 2600, profundidade_mm: 600 })
    const comPorta = gr.filter((el) => el.n > 0)
    expect(comPorta.length).toBeGreaterThan(0)
    for (const el of comPorta) expect(el.y + (el.R || 0)).toBeLessThanOrEqual(1900)
    expect(Math.max(...gr.map((el) => el.y + el.A))).toBeGreaterThan(2400)
    const alto = movelPorRegras(CLARO, { largura_mm: 1200, altura_mm: 400, profundidade_mm: 350, altura_do_chao_mm: 2100 })
    expect(alto.every((el) => el.tipo === 'nicho')).toBe(true)
  })

  it('o móvel pelas regras fica dentro do volume pedido: guarda-roupa, estante, aéreo e balcão', () => {
    const casos = [
      [{ largura_mm: 2000, altura_mm: 2600, profundidade_mm: 600 }, 'caixa'],
      [{ largura_mm: 900, altura_mm: 2000, profundidade_mm: 350 }, 'nicho'],
      [{ largura_mm: 1500, altura_mm: 400, profundidade_mm: 350, altura_do_chao_mm: 1800 }, 'caixa'],
      [{ largura_mm: 1800, altura_mm: 900, profundidade_mm: 580 }, 'gaveteiro'],
    ]
    for (const [vol, tipo] of casos) {
      const els = movelPorRegras(CLARO, vol)
      expect(els.some((el) => el.tipo === tipo)).toBe(true)
      for (const el of els) {
        const [L, A, P] = dimsEl(el)
        expect(el.x + L).toBeLessThanOrEqual(vol.largura_mm)
        expect(el.y + A).toBeLessThanOrEqual(vol.altura_mm)
        expect((el.z || 0) + P).toBeLessThanOrEqual(vol.profundidade_mm)
      }
    }
  })

  it('pelas regras, reconhece o móvel pelo nome: cama não vira balcão, painel não vira armário', () => {
    const casos = [
      [{ nome: 'Cama de casal com cabeceira', intencao: 'cabeceira estofada e criados', largura_mm: 2600, altura_mm: 1200, profundidade_mm: 2100 }, (els) => els.some((el) => el.ap === 'cama') && els.some((el) => el.tipo === 'gaveteiro')],
      [{ nome: 'Cabeceira', intencao: 'painel atrás da cama', largura_mm: 1800, altura_mm: 1100, profundidade_mm: 40 }, (els) => els.every((el) => el.tipo === 'painel')],
      [{ nome: 'Painel da TV', intencao: 'painel ripado', largura_mm: 2400, altura_mm: 2600, profundidade_mm: 500 }, (els) => els.some((el) => el.ap === 'tv')],
      [{ nome: 'Painel da TV', intencao: 'só o painel', largura_mm: 2400, altura_mm: 2600, profundidade_mm: 40 }, (els) => els.every((el) => el.tipo === 'painel')],
      [{ nome: 'Escrivaninha', intencao: 'tampo com gavetas', largura_mm: 1400, altura_mm: 1700, profundidade_mm: 600 }, (els) => els.some((el) => el.tipo === 'painel' && el.orient === 'horizontal')],
      [{ nome: 'Móvel X', intencao: 'baixo', largura_mm: 1800, altura_mm: 900, profundidade_mm: 580 }, (els) => els.some((el) => el.tipo === 'gaveteiro')],
    ]
    for (const [vol, confere] of casos) {
      const els = movelPorRegras(CLARO, vol)
      expect(confere(els), vol.nome).toBe(true)
      for (const el of els) {
        const [L, A, P] = dimsEl(el)
        expect(el.x + L).toBeLessThanOrEqual(vol.largura_mm + 1)
        expect((el.y || 0) + A).toBeLessThanOrEqual(vol.altura_mm + 1)
        expect((el.z || 0) + P).toBeLessThanOrEqual(vol.profundidade_mm + 1)
      }
    }
  })

  it('sem nenhum móvel que coube, não há projeto', () => {
    const r = montarMoveisIa({ planta: ret(4000, 3500), estilo: CLARO, arranjo: { moveis: [movel({ nome: 'X', parede: 'Z', inicio_mm: 0, largura_mm: 600 })] }, moveis: [[caixa(0, 600, 2400)]] })
    expect(r.projeto).toBeNull()
  })

  it('acha o móvel que bate em outro de outra parede no canto', () => {
    const arranjo = { moveis: [
      movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 3000, largura_mm: 1000 }),
      movel({ nome: 'Cama', parede: 'B', inicio_mm: 0, largura_mm: 1600, altura_mm: 1100 }),
      movel({ nome: 'Estante', parede: 'B', inicio_mm: 2000, largura_mm: 800 }),
    ] }
    const avisos = conflitosDoArranjo({ planta: ret(4000, 3500), arranjo, sobras: false })
    expect(avisos).toHaveLength(1)
    expect(avisos[0]).toContain('Cama (parede B) bate em Guarda-roupa (parede A) no canto')
  })

  it('avisa quando um móvel bloqueia a frente de outro e quando a TV não fica de frente para a cama', () => {
    const planta = ret(4000, 3500)
    const arranjo = { moveis: [
      movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 2400 }),
      movel({ nome: 'Cama de casal', parede: 'B', inicio_mm: 700, largura_mm: 1600, altura_mm: 1100, profundidade_mm: 2100 }),
      movel({ nome: 'Painel de TV', parede: 'A', inicio_mm: 2600, largura_mm: 1000, altura_mm: 1800, profundidade_mm: 150 }),
    ] }
    const avisos = conflitosDoArranjo({ planta, arranjo, sobras: false })
    expect(avisos).toHaveLength(2)
    expect(avisos[0]).toContain('Cama de casal (parede B) bloqueia a frente de Guarda-roupa (parede A)')
    expect(avisos[1]).toContain('Painel de TV (parede A) não fica de frente para Cama de casal (parede B): ponha a TV na parede D')
    const bom = { moveis: [
      movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 1800 }),
      movel({ nome: 'Cama de casal', parede: 'B', inicio_mm: 1200, largura_mm: 1600, altura_mm: 1100, profundidade_mm: 2100 }),
      movel({ nome: 'Painel de TV', parede: 'D', inicio_mm: 1200, largura_mm: 1000, altura_mm: 1800, profundidade_mm: 150 }),
    ] }
    expect(conflitosDoArranjo({ planta, arranjo: bom, sobras: false })).toEqual([])
  })

  it('avisa quando a TV está na parede de frente mas fora do eixo da cama', () => {
    const planta = ret(4000, 3500)
    const cama = movel({ nome: 'Cama de casal', parede: 'A', inicio_mm: 500, largura_mm: 1600, altura_mm: 1100, profundidade_mm: 2100 })
    const tv = (inicio) => movel({ nome: 'Painel de TV', parede: 'C', inicio_mm: inicio, largura_mm: 1600, altura_mm: 1800, profundidade_mm: 150 })
    expect(conflitosDoArranjo({ planta, arranjo: { moveis: [cama, tv(1900)] }, sobras: false })).toEqual([])
    const fora = conflitosDoArranjo({ planta, arranjo: { moveis: [cama, tv(300)] }, sobras: false })
    expect(fora[0]).toContain('1600 mm fora do eixo de Cama de casal')
  })

  it('desliza o painel na parede até a TV ficar no centro da cama, sem bater em outro móvel', () => {
    const ps = paredesDoComodo(ret(4000, 3500))
    const cama = movel({ nome: 'Cama de casal', parede: 'A', inicio_mm: 500, largura_mm: 1600, altura_mm: 1100, profundidade_mm: 2100 })
    const tv = movel({ nome: 'Painel de TV', parede: 'C', inicio_mm: 1200, largura_mm: 1600, altura_mm: 1800, profundidade_mm: 150 })
    const painel = [{ tipo: 'painel', x: 0, L: 1600 }, { tipo: 'aparelho', ap: 'tv', x: 100, L: 1000 }]
    const r = alinharTvNaCama(ps, { moveis: [cama, tv] }, [[], painel])
    expect(r.moveis[1].inicio_mm).toBe(2100)
    expect(conflitosDoArranjo({ planta: ret(4000, 3500), arranjo: r, sobras: false })).toEqual([])
    const armario = movel({ nome: 'Armário', parede: 'C', inicio_mm: 3000, largura_mm: 1000 })
    const preso = alinharTvNaCama(ps, { moveis: [cama, tv, armario] }, [[], painel, []])
    expect(preso.moveis[1].inicio_mm).toBe(1400)
  })

  it('centraliza a cama na janela da parede dela, ou no trecho livre entre os vizinhos', () => {
    const planta = ret(4000, 3500), ps = paredesDoComodo(planta)
    const cama = (parede, inicio) => movel({ nome: 'Cama de casal', parede, inicio_mm: inicio, largura_mm: 1600, altura_mm: 1100, profundidade_mm: 2100 })
    const naJanela = alinharCamaNaParede(planta, ps, { moveis: [cama('B', 0)] })
    expect(naJanela.moveis[0].inicio_mm).toBe(600)
    const roupeiro = movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 1800 })
    const semJanela = alinharCamaNaParede(planta, ps, { moveis: [roupeiro, cama('D', 2000)] })
    expect(semJanela.moveis[1].inicio_mm).toBe(650)
    const comCriados = [{ tipo: 'painel', x: 0, L: 2600 }, { tipo: 'aparelho', ap: 'cama', x: 500, L: 1600 }]
    const larga = alinharCamaNaParede(planta, ps, { moveis: [{ ...cama('B', 0), largura_mm: 2600 }] }, [comCriados])
    expect(larga.moveis[0].inicio_mm).toBe(100)
  })

  it('não acusa bloqueio no canto em L, onde a ponta do balcão já é morta', () => {
    const planta = ret(3200, 2800)
    const cozinha = { moveis: [
      movel({ nome: 'Balcão', parede: 'A', inicio_mm: 0, largura_mm: 3200, altura_mm: 900, profundidade_mm: 600 }),
      movel({ nome: 'Balcão do cooktop', parede: 'B', inicio_mm: 600, largura_mm: 1200, altura_mm: 900, profundidade_mm: 600 }),
    ] }
    expect(conflitosDoArranjo({ planta, arranjo: cozinha, sobras: false })).toEqual([])
    const torre = { moveis: [cozinha.moveis[0], movel({ nome: 'Torre quente', parede: 'B', inicio_mm: 1000, largura_mm: 700, altura_mm: 2450, profundidade_mm: 600 })] }
    expect(conflitosDoArranjo({ planta, arranjo: torre, sobras: false })[0]).toContain('Torre quente (parede B) bloqueia a frente de Balcão')
    const meio = { moveis: [cozinha.moveis[0], movel({ nome: 'Ilha', parede: 'C', inicio_mm: 1000, largura_mm: 1200, altura_mm: 900, profundidade_mm: 2100 })] }
    expect(conflitosDoArranjo({ planta, arranjo: meio, sobras: false })[0]).toContain('Ilha (parede C) bloqueia a frente de Balcão')
  })

  it('nada na frente das portas do guarda-roupa, nem nos cantos dos dois lados', () => {
    const planta = normalizar({ cantos: [[0, 0], [4000, 0], [4000, 3500], [0, 3500]], pe_direito: 2700, aberturas: [] })
    const arranjo = { moveis: [
      movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 4000 }),
      movel({ nome: 'Escrivaninha', parede: 'B', inicio_mm: 600, largura_mm: 1200, altura_mm: 750 }),
      movel({ nome: 'Estante de metalon', parede: 'D', inicio_mm: 2100, largura_mm: 800, altura_mm: 1800, profundidade_mm: 400 }),
    ] }
    const avisos = conflitosDoArranjo({ planta, arranjo, sobras: false })
    expect(avisos).toHaveLength(2)
    expect(avisos[0]).toContain('Escrivaninha (parede B) bloqueia a frente de Guarda-roupa (parede A)')
    expect(avisos[1]).toContain('Estante de metalon (parede D) bloqueia a frente de Guarda-roupa (parede A)')
    const r = liberarFrentes(planta, paredesDoComodo(planta), arranjo)
    expect(r.arranjo.moveis.map((m) => m.inicio_mm)).toEqual([0, 1300, 1400])
    expect(r.avisos[0]).toContain('Escrivaninha: andei 700 mm na parede B')
    expect(conflitosDoArranjo({ planta, arranjo: r.arranjo, sobras: false })).toEqual([])
    const m = montarMoveisIa({ planta, estilo: CLARO, arranjo, moveis: [[caixa(0, 4000, 2400)], [caixa(0, 1200, 750)], [caixa(0, 800, 1800)]], completar: false })
    expect(m.projeto.moveis.map((x) => x.nome)).toEqual(['Guarda-roupa', 'Escrivaninha', 'Estante de metalon'])
    conferir(planta, m.projeto)
  })

  it('móvel que não sai da frente das portas fica de fora', () => {
    const planta = normalizar({ cantos: [[0, 0], [4000, 0], [4000, 1500], [0, 1500]], pe_direito: 2700, aberturas: [] })
    const arranjo = { moveis: [
      movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 4000 }),
      movel({ nome: 'Estante', parede: 'B', inicio_mm: 600, largura_mm: 800, altura_mm: 1800, profundidade_mm: 400 }),
    ] }
    const r = liberarFrentes(planta, paredesDoComodo(planta), arranjo)
    expect([...r.fora]).toEqual([1])
    expect(r.avisos[0]).toContain('Estante ficou de fora: bloquearia as portas de Guarda-roupa')
  })

  it('avisa a IA dos trechos de parede que ficaram sem uso e o sistema completa o que sobrar', () => {
    const planta = ret(4000, 3500)
    const arranjo = { moveis: [
      movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 1800 }),
      movel({ nome: 'Cama de casal', parede: 'B', inicio_mm: 1200, largura_mm: 1600, altura_mm: 1100, profundidade_mm: 2100 }),
      movel({ nome: 'Painel de TV', parede: 'D', inicio_mm: 1200, largura_mm: 1000, altura_mm: 1800, profundidade_mm: 150 }),
    ] }
    const avisos = conflitosDoArranjo({ planta, arranjo })
    expect(avisos[0]).toBe('Parede A: 1800 a 4000 mm sem móvel. Estenda o vizinho ou ponha um de até 350 mm de fundo (estante ou armário até o teto).')
    expect(avisos.find((a) => a.startsWith('Parede B'))).toContain('balcão baixo sob a janela')
    expect(avisos.every((a) => a.length <= 200)).toBe(true)
    expect(avisos.some((a) => a.startsWith('Parede C: 0 '))).toBe(false)
    const r = montarMoveisIa({ planta, estilo: CLARO, arranjo, moveis: [[], [], []] })
    const nomes = r.projeto.moveis.map((m) => m.nome)
    expect(nomes).toEqual(expect.arrayContaining(['Estante (parede B)', 'Estante (parede C)']))
    expect(r.motivos.some((m) => m.startsWith('Cama de casal'))).toBe(true)
    expect(r.motivos.filter((m) => m.includes('(completado pelo sistema)'))).toHaveLength(nomes.length - 3)
    conferir(planta, r.projeto)
    const aParte = montarMoveisIa({ planta, estilo: CLARO, arranjo, moveis: [[], [], []], completar: false })
    expect(aParte.projeto.moveis).toHaveLength(3)
  })

  it('não avisa trecho com menos de 450 mm', () => {
    const arranjo = { moveis: [movel({ nome: 'Guarda-roupa', parede: 'A', inicio_mm: 0, largura_mm: 3600 })] }
    const avisos = conflitosDoArranjo({ planta: ret(4000, 3500), arranjo })
    expect(avisos.some((a) => a.startsWith('Parede A'))).toBe(false)
    expect(avisos.some((a) => a.startsWith('Parede D'))).toBe(true)
  })

  it('resume a planta para a IA: paredes, aberturas e trechos livres', () => {
    const s = resumoParaIa({ planta: ret(4000, 3500) })
    expect(s.paredes.map((p) => p.letra)).toEqual(['A', 'B', 'C', 'D'])
    expect(s.paredes[1].aberturas).toEqual([{ tipo: 'janela', inicio: 800, largura: 1200 }])
    expect(s.paredes[0].livre_alto[0][0]).toBe(0)
    expect(s.paredes[2].livre_baixo.every(([a, b]) => b <= 300 || a >= 1100)).toBe(true)
  })

  it('as perguntas têm opções por tipo de cômodo e quatro prioridades', () => {
    expect(OPCOES_PRECISA.quarto_casal.length).toBeGreaterThan(3)
    expect(PRIORIDADES_IA.map(([v]) => v)).toEqual(['guardar', 'circulacao', 'visual', 'custo'])
    expect(NIVEIS_IA.map(([v]) => v)).toEqual(['economico', 'intermediario', 'alto'])
  })
})
