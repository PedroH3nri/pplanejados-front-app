import { describe, expect, it } from 'vitest'
import CASOS_BANHEIRO from './casos/banheiro.json'
import CASOS_INFANTIL from './casos/infantil.json'
import CASOS_QUARTO from './casos/quarto.json'
import { SOLICITACAO as SOL_BANHEIRO } from './banheiro/solicitacao.js'
import { gerarComMotor } from './index.js'
import { PERGUNTAS_DO_MOTOR, plantaDoPedido, respostasValidas, solicitacaoDoPedido } from './pedido.js'
import { SOLICITACAO as SOL_QUARTO } from './quarto/solicitacao.js'
import { SOLICITACAO_ESTAR } from './sala/solicitacao.js'

const funcao = (sol, id) => sol.funcoes.find((f) => f.id === id)

describe('pedido do cliente → solicitação do motor', () => {
  it('sem resposta (ou com resposta fora das opções) devolve a solicitação padrão, sem copiar', () => {
    expect(solicitacaoDoPedido('quarto_casal', SOL_QUARTO, null)).toBe(SOL_QUARTO)
    expect(solicitacaoDoPedido('quarto_casal', SOL_QUARTO, { cama: 'solteiro', tv: 90, outra: 1 })).toBe(SOL_QUARTO)
    expect(respostasValidas('cozinha', { cama: 'king' })).toEqual({})
  })

  it('quarto de casal: cama, guarda-roupa, mesa e TV mudam as funções sem tocar na original', () => {
    const sol = solicitacaoDoPedido('quarto_casal', SOL_QUARTO, { cama: 'king', guarda_roupa: 'grande', mesa: false, tv: 65 })
    expect(funcao(sol, 'dormir').cama).toEqual({ tipo: 'king', largura: 1930, comprimento: 2030 })
    expect(funcao(sol, 'guardar_roupa')).toMatchObject({ largura_min: 3000, largura_desejada: 3600 })
    expect(funcao(sol, 'trabalhar')).toBeUndefined()
    expect(funcao(sol, 'ver_tv').polegadas).toBe(65)
    expect(funcao(SOL_QUARTO, 'dormir').cama.tipo).toBe('queen')
    expect(funcao(SOL_QUARTO, 'trabalhar')).toBeDefined()
  })

  it('sala de estar sem leitura, banheiro pelas pessoas, infantil e lavabo pela planta', () => {
    expect(funcao(solicitacaoDoPedido('sala_estar', SOLICITACAO_ESTAR, { leitura: false }), 'ler')).toBeUndefined()
    expect(funcao(solicitacaoDoPedido('banheiro', SOL_BANHEIRO, { pessoas: 6 }), 'guardar_toalhas').volume_l).toBe(180)
    expect(plantaDoPedido('quarto_infantil', {}, { pessoas: 2, bicama: false })).toEqual({ pessoas: 2, bicama: false })
    expect(plantaDoPedido('lavabo', { hidraulica: { box: {}, vaso: {} } }, null).hidraulica).toEqual({ vaso: {} })
  })

  it('toda pergunta tem o padrão entre as opções', () => {
    for (const ps of Object.values(PERGUNTAS_DO_MOTOR)) for (const q of ps) expect(q.opcoes.map(([v]) => v)).toContain(q.padrao)
  })
})

describe('pedido do cliente no gerador', () => {
  it('quarto king sem mesa: sem escrivaninha e sem contar a mesa como cessão', () => {
    const r = gerarComMotor({ planta: CASOS_QUARTO.plantas.p3, tipo: 'quarto_casal', estilo: { id: 'claro' }, pedido: { cama: 'king', mesa: false } })
    expect(r.projeto.moveis.map((m) => m.nome)).not.toContain('Escrivaninha')
    expect(r.motivos[0]).toBe('Para caber, o motor cedeu: cama queen, 1,58 m (pedido: king).')
  })

  it('infantil sem bicama: cama de solteiro sem dizer que cedeu', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro' }, pedido: { bicama: false } })
    expect(r.projeto.moveis.map((m) => m.nome)).toContain('Cama de solteiro')
    expect(r.motivos.join(' ')).not.toMatch(/bicama/)
  })

  it('pedido que não cabe nem cedendo: gera com o padrão e avisa', () => {
    const r = gerarComMotor({ planta: CASOS_INFANTIL.plantas.p1, tipo: 'quarto_solteiro', estilo: { id: 'claro' }, pedido: { pessoas: 2 } })
    expect(r.projeto).toBeTruthy()
    expect(r.motivos[0]).toMatch(/As duas camas não couberam nesta planta/)
  })

  it('lavabo: a planta com box gera sem o box', () => {
    const r = gerarComMotor({ planta: CASOS_BANHEIRO.plantas.p4, tipo: 'lavabo', estilo: { id: 'claro' } })
    expect(r.projeto.moveis.map((m) => m.nome)).not.toContain('Box')
  })
})

describe('itens padrão tirados (lista sem)', () => {
  it('tira a função do motor e, sem criados, a cama vai sozinha', () => {
    const sol = solicitacaoDoPedido('quarto_casal', SOL_QUARTO, { sem: ['tv', 'guarda_roupa', 'criados'] })
    expect(sol.funcoes.map((f) => f.id)).toEqual(['dormir', 'trabalhar'])
    expect(sol.funcoes[0].criados).toEqual({ quantidade: 0 })
    expect(SOL_QUARTO.funcoes).toHaveLength(4)
  })

  it('ignora item que o motor não conhece', () => {
    expect(solicitacaoDoPedido('quarto_casal', SOL_QUARTO, { sem: ['bicicleta'] })).toBe(SOL_QUARTO)
  })
})

describe('quarto infantil sem os itens que o cliente tirou', () => {
  const gerar = (sem) => gerarComMotor({ planta: CASOS_INFANTIL.plantas.principal, tipo: 'quarto_infantil', estilo: { id: 'claro' }, pedido: { sem } })
  const nomes = (r) => r.projeto.moveis.map((m) => m.nome)

  it('sem mesa, sem guarda-roupa ou sem estante e área de brincar, o motor gera sem eles e sem aviso', () => {
    for (const [sem, sai] of [[['mesa'], /^Mesa de estudo|^Sobre a mesa/], [['guarda_roupa'], /^Guarda-roupa/], [['estante', 'brincar'], /^Estante|^Área de brincar/]]) {
      const r = gerar(sem)
      expect(nomes(r).some((n) => sai.test(n))).toBe(false)
      expect(r.avisos).toEqual([])
    }
  })

  it('sem criado, a cama vai sozinha; sem cama, saem cama e painel', () => {
    const els = (sem) => gerarComMotor({ planta: CASOS_INFANTIL.plantas.p1, tipo: 'quarto_infantil', estilo: { id: 'claro' }, pedido: { sem } }).projeto.elementos.length
    expect(els(['criados'])).toBeLessThan(els([]))
    const semCama = nomes(gerar(['cama', 'criados']))
    expect(semCama.some((n) => /^Cama|ao longo da cama/.test(n))).toBe(false)
    expect(semCama).toContain('Guarda-roupa de correr')
  })

  it('tirar tudo deixa só a cortina, sem aviso de estilo', () => {
    const r = gerar(['cama', 'criados', 'mesa', 'guarda_roupa', 'estante', 'brincar'])
    expect(nomes(r)).toEqual(['Cortina'])
    expect(r.avisos).toEqual([])
  })
})
