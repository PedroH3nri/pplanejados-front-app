import { describe, expect, it } from 'vitest'
import CASOS_IRREGULARES from './casos/irregulares.json'
import CASOS_QUARTO from './casos/quarto.json'
import { gerarComMotor } from './index.js'
import { extrasDoPedido, lerPedidoLivre, pedidoDoTexto, soAsExclusoes } from './pedidoLivre.js'

describe('leitura do pedido livre', () => {
  it('tira a cama, a TV, o guarda-roupa e a mesa do texto', () => {
    const { respostas, detalhes } = lerPedidoLivre('Cama King, TV de 63 na frente da cama, guarda-roupa grande com sapateira e escrivaninha de 1,40.')
    expect(respostas).toEqual({ cama: 'king', tv: 65, guarda_roupa: 'grande', mesa_largura: 1400 })
    expect(detalhes.guarda_roupa).toContain('sapateira')
    expect(detalhes.mesa).toBe('1,40 m com monitor e cadeira')
  })

  it('acha os móveis novos e o que não entendeu', () => {
    const { detalhes, duvida } = lerPedidoLivre('Penteadeira com espelho, uma cômoda, estante para livros, uma cadeira perto da janela e um suporte para a bicicleta')
    expect(Object.keys(detalhes).sort()).toEqual(['comoda', 'estante', 'penteadeira', 'poltrona'])
    expect(detalhes.poltrona).toContain('janela')
    expect(duvida).toEqual(['um suporte para a bicicleta'])
  })

  it('"sem mesa" e mesa não citada deixam o quarto sem mesa', () => {
    expect(pedidoDoTexto('quarto_casal', 'Cama queen. Não precisa de mesa.').mesa).toBe(false)
    expect(pedidoDoTexto('quarto_casal', 'Cama queen e TV 50').mesa).toBe(false)
    expect(pedidoDoTexto('quarto_casal', 'Cama queen e mesa de trabalho').mesa).toBeUndefined()
  })

  it('guarda o texto e mantém a prioridade que o item já tinha', () => {
    const p = pedidoDoTexto('quarto_casal', 'Poltrona de leitura e cômoda', { itens: { poltrona: 'se_couber' } })
    expect(p.itens).toEqual({ poltrona: 'se_couber', comoda: 'obrigatoria' })
    expect(p.texto).toBe('Poltrona de leitura e cômoda')
    expect(pedidoDoTexto('quarto_casal', 'x'.repeat(900)).texto).toHaveLength(600)
    expect(extrasDoPedido(p)).toEqual(expect.arrayContaining([{ id: 'poltrona', peso: 'se_couber' }, { id: 'comoda', peso: 'obrigatoria' }]))
  })
})

describe('móveis do pedido livre no quarto', () => {
  const gerar = (planta, texto) => gerarComMotor({ planta, tipo: 'quarto_casal', estilo: { id: 'industrial' }, pedido: pedidoDoTexto('quarto_casal', texto) })

  it('na planta do Pedro a poltrona perto da janela entra, cedendo o guarda-roupa', () => {
    const r = gerar(CASOS_IRREGULARES.plantas.pedro, 'Cama queen, TV de 50 e uma poltrona perto da janela para leitura.')
    expect(r.projeto.moveis.map((m) => m.nome)).toContain('Poltrona de leitura')
    expect(r.motivos.join(' ')).toContain('Guarda-roupa de até 1,8 m')
    expect(r.avisos.join(' ')).not.toContain('Não coube')
  })

  it('o que não cabe vira aviso, sem quebrar o quarto', () => {
    const r = gerar(CASOS_IRREGULARES.plantas.pedro, 'Cama queen, penteadeira, cômoda e estante de livros.')
    expect(r.projeto.moveis.map((m) => m.nome)).toContain('Cama do casal com criados')
    expect(r.avisos.some((a) => a.startsWith('Não coube o que o cliente pediu'))).toBe(true)
  })

  it('na planta principal entra a penteadeira com o espelho e a banqueta', () => {
    const r = gerar(CASOS_QUARTO.plantas.principal, 'Cama queen, TV 55 e penteadeira.')
    const m = r.projeto.moveis.find((x) => x.nome === 'Penteadeira')
    expect(m).toBeTruthy()
    expect(r.projeto.elementos.filter((e) => e.movel === m.id).map((e) => e.ap).filter(Boolean).sort()).toEqual(['banqueta', 'espelhobanho'])
  })

  it('sem a mesa na lista o quarto sai sem mesa, mesmo sem texto', () => {
    const nomes = (pedido) => gerarComMotor({ planta: CASOS_QUARTO.plantas.principal, tipo: 'quarto_casal', estilo: { id: 'claro' }, pedido }).projeto.moveis.map((m) => m.nome)
    expect(nomes(undefined)).not.toContain('Escrivaninha')
    expect(nomes(pedidoDoTexto('quarto_casal', 'Cama queen e TV 55.'))).not.toContain('Escrivaninha')
    expect(nomes(pedidoDoTexto('quarto_casal', 'Cama queen, TV 55 e mesa de trabalho.'))).toContain('Escrivaninha')
  }, 90_000)

  it('com a cama sob a janela, a cabeceira encosta na parede e a cortina desce só até ela', () => {
    const r = gerar(CASOS_QUARTO.plantas.principal, 'Cama queen e TV 55.')
    const cama = r.projeto.moveis.find((m) => m.nome.startsWith('Cama')), ct = r.projeto.moveis.find((m) => m.nome === 'Cortina')
    expect(ct.parede).toBe(cama.parede)
    const cab = r.projeto.elementos.filter((e) => e.movel === cama.id && e.tipo === 'painel')
    const yCortina = Math.min(...r.projeto.elementos.filter((e) => e.movel === ct.id).map((e) => e.y))
    expect(yCortina).toBeGreaterThanOrEqual(Math.max(...cab.map((e) => e.y + e.A)) - 1)
  })
})

describe('itens padrão tirados do pedido (cama, criados, guarda-roupa, TV)', () => {
  it('"sem TV" e "não quer guarda-roupa" no texto vão para a lista sem; sem cama, saem os criados', () => {
    expect(pedidoDoTexto('quarto_casal', 'cama king, sem tv e não quer guarda-roupa').sem.sort()).toEqual(['guarda_roupa', 'tv'])
    expect(pedidoDoTexto('quarto_casal', 'sem cama, só a TV').sem.sort()).toEqual(['cama', 'criados'])
  })

  it('o que foi tirado na lista continua fora ao ler o texto de novo, a não ser que o texto peça', () => {
    expect(pedidoDoTexto('quarto_casal', 'cama queen', { sem: ['tv'] }).sem).toEqual(['tv'])
    expect(pedidoDoTexto('quarto_casal', 'cama queen e TV de 65', { sem: ['tv'] }).sem).toBeUndefined()
  })

  it('a lista sem vale mesmo quando o resto do pedido não cabe', () => {
    expect(soAsExclusoes({ cama: 'king', sem: ['tv'] })).toEqual({ sem: ['tv'] })
  })

  it('o motor gera o quarto sem os itens tirados', () => {
    const nomes = (sem) => gerarComMotor({ planta: CASOS_QUARTO.plantas.principal, tipo: 'quarto_casal', estilo: { id: 'claro' }, pedido: { sem, mesa: false } }).projeto.moveis.map((m) => m.nome)
    const semTvNemGuarda = nomes(['tv', 'guarda_roupa'])
    expect(semTvNemGuarda).toContain('Cama do casal com criados')
    expect(semTvNemGuarda.some((n) => /TV|Guarda-roupa/.test(n))).toBe(false)
    expect(nomes(['criados'])).toContain('Cama do casal')
    const semCama = nomes(['cama', 'criados'])
    expect(semCama.some((n) => n.startsWith('Cama'))).toBe(false)
    expect(semCama).toContain('Painel da TV')
  }, 120_000)
})

// (Pedro, 21/12) tijolinho só quando o cliente pede: o texto e a lista marcam o item
describe('tijolinho no pedido livre', () => {
  it('o texto que pede tijolinho marca o item; "sem tijolinho" não', () => {
    expect(pedidoDoTexto('quarto_casal', 'cama queen e parede de tijolinho atrás da TV').itens.tijolinho).toBe('obrigatoria')
    expect(lerPedidoLivre('quero tijolo aparente').duvida).toEqual([])
    expect(pedidoDoTexto('quarto_casal', 'cama queen, sem tijolinho').itens.tijolinho).toBeUndefined()
    expect(pedidoDoTexto('quarto_casal', 'nao quero parede de tijolinho').itens.tijolinho).toBeUndefined()
  })
})
