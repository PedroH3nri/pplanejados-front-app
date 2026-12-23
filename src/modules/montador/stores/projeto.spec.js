import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjetoStore } from './projeto.js'
import EXEMPLOS from '../nucleo/exemplos.json'

vi.mock('@/modules/orcamentos/services/orcamentos', () => ({ salvarMovel: vi.fn(), guardarFotoDaObra: vi.fn(), salvarPlantaDoComodo: vi.fn(), guardarRender: vi.fn(), removerRender: vi.fn(), rendersDoMovel: vi.fn() }))
import { guardarFotoDaObra, guardarRender, removerRender, rendersDoMovel, salvarMovel, salvarPlantaDoComodo } from '@/modules/orcamentos/services/orcamentos'

const chapa = { id: 'e1', tipo: 'painel', orient: 'horizontal', L: 800, A: 18, P: 550, e: 18, x: 0, y: 0, z: 0 }

describe('projeto do montador', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('começa vazio', () => {
    expect(useProjetoStore().pecas).toEqual([])
  })

  it('gera as peças dos elementos e desfaz/refaz mudanças', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push(chapa))
    expect(s.pecas).toHaveLength(1)
    expect(s.pecas[0].el).toBe('e1')
    s.mudar((p) => { p.elementos[0].x = 100 })
    expect(s.pecas[0].x0).toBe(100)
    s.desfazer()
    expect(s.pecas[0].x0).toBe(0)
    s.refazer()
    expect(s.pecas[0].x0).toBe(100)
    s.desfazer(); s.desfazer()
    expect(s.pecas).toEqual([])
    expect(s.podeDesfazer).toBe(false)
  })
})

describe('ações de edição', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('elemento novo num projeto com texturas entra com a mais usada', () => {
    const s = useProjetoStore()
    s.adicionar('painel')
    s.aplicarTextura('freijo')
    s.adicionar('painel')
    expect(s.pecas.map((p) => p.tex)).toEqual(['freijo', 'freijo'])
  })

  it('adiciona, move com travadinha, copia, cola, desfaz e apaga', () => {
    const s = useProjetoStore()
    s.adicionar('painel')
    s.adicionar('painel')
    expect(s.selecao).toEqual(['e2'])
    expect(s.ativo.x).toBe(18)
    s.selecionar('e1')
    s.moverSelecao('x', 1, 10, 0)
    expect(s.ativo.x).toBe(10)
    s.moverSelecao('x', 1, 10, 1000)
    expect(s.ativo.x).toBe(18)
    expect(s.aviso).toContain('alinhou')
    s.moverSelecao('x', 1, 10, 1100)
    expect(s.ativo.x).toBe(18)
    s.copiarSelecao()
    s.colarClip()
    expect(s.projeto.elementos).toHaveLength(3)
    s.desfazer()
    expect(s.projeto.elementos).toHaveLength(2)
    s.selecionar('e2')
    s.apagarSelecao()
    expect(s.projeto.elementos.map((e) => e.id)).toEqual(['e1'])
  })

  it('entra no Ambiente com o móvel atual e confere as conexões', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push({ ...chapa, orient: 'lateral', L: 18, A: 700, P: 550, e: 18 }))
    s.entrarAmbiente()
    expect(s.projeto.moveis).toEqual([{ id: 'm1', nome: 'Novo móvel' }])
    expect(s.projeto.elementos[0].movel).toBe('m1')
    expect(s.conferencia.resumo).toBe('Tudo encaixado')
    s.adicionar('aparelho')
    expect(s.projeto.moveis.map((m) => m.nome)).toEqual(['Novo móvel', 'Geladeira'])
  })

  it('mantém as paredes ao editar um móvel do ambiente e põe a peça nova nele', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push(chapa))
    expect(s.comParedes).toBe(false)
    s.entrarAmbiente()
    s.adicionar('aparelho')
    const mid = s.movelSel
    s.sairAmbiente()
    expect(s.comParedes).toBe(true)
    s.selecionar(s.projeto.elementos.find((e) => e.movel === mid).id)
    s.adicionar('painel')
    expect(s.projeto.elementos.at(-1).movel).toBe(mid)
  })

  it('abre um projeto por cima, corrige um vão e volta ao projeto de antes', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push(chapa))
    s.guardarAntes()
    s.abrir(EXEMPLOS.referencia)
    s.modoAmbiente = true
    expect(s.conferencia.resumo).toBe('Tudo encaixado')
    const aereos = s.moveis.find((m) => m.nome === 'Aéreos').id
    s.moverMovel(aereos, 0, -100, 0)
    expect(s.conferencia.pontos_para_conferir).toBeGreaterThan(0)
    for (let i = 0; i < 3 && s.conferencia.pontos_para_conferir; i++) s.corrigir(s.conferencia.conexoes.find((c) => c.correcao))
    expect(s.conferencia.resumo).toBe('Tudo encaixado')
    s.voltarDoExemplo()
    expect(s.projeto.elementos).toEqual([chapa])
  })

  it('calcula produção e preço só com a janela aberta e reage aos parâmetros', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push(chapa))
    expect(s.calculo).toBeNull()
    s.mostrarProducao()
    expect(s.calculo.pecas).toHaveLength(1)
    const antes = s.calculo.preco.preco
    s.mudarParametro('margem', 50)
    expect(s.calculo.preco.preco).toBeCloseTo(s.calculo.preco.custo / 0.5)
    expect(s.calculo.preco.preco).toBeGreaterThan(antes)
    s.mudarParametro('margem', 10)
    expect(s.calculo.preco.abaixo_minima).toBe(true)
    s.producao.usarEstoque = false
    expect(s.calculo.plano[0].chapas[0].origem).toBe('comprar')
  })

  it('abre todas as portas com dobradiça e gavetas de uma vez e fecha tudo', () => {
    const s = useProjetoStore()
    s.abrir(EXEMPLOS.referencia)
    s.abrirFrentes(s.pecas)
    expect(s.abertas.e16).toEqual(['p1', 'p2'])
    expect(s.abertas.e11).toEqual(['g1', 'g2'])
    expect(s.pecas.filter((p) => p.porta && !p.semDob).every((p) => s.estaAberta(p))).toBe(true)
    s.abrirFrentes([{ el: 'x', porta: 1, semDob: true }])
    expect(s.abertas).toEqual({})
  })

  it('abrir com 1 clique não mostra aviso, só quando a porta não abre', () => {
    const s = useProjetoStore()
    s.alternarAbertura({ el: 'x', gaveta: 1 }, true)
    expect(s.aviso).toBe('')
    s.alternarAbertura({ el: 'x', porta: 1, semDob: true }, true)
    expect(s.aviso).not.toBe('')
  })

  it('plano de montagem: mostra até o passo atual, destaca o passo e abre as portas no passo das portas', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push({ id: 'e1', tipo: 'caixa', L: 800, A: 700, P: 500, e: 18, N: 1, n: 2, cfgPortas: [{ dob: 2 }, { dob: 2 }], x: 0, y: 0, z: 0 }))
    s.abrirMontagem()
    const passos = s.saida.montagem
    expect(passos.map((ps) => ps.k)).toEqual(['estrutura', 'prateleiras', 'fundo', 'portas', 'acabamento'])
    const vm = s.vistaMontagem
    expect(s.pecas.filter(vm.visivel).every((p) => passos[0].ids.includes(p.id))).toBe(true)
    expect(s.pecas.filter(vm.destaque)).toHaveLength(passos[0].ids.length)
    s.irPasso(3)
    expect(s.abertas).toEqual({ e1: ['p1', 'p2'] })
    s.focarPeca('porta-1')
    expect(s.pecas.filter(s.vistaMontagem.destaque).map((p) => p.id)).toEqual(['porta-1'])
    s.irPasso(99)
    expect(s.passoAtual).toBe(4)
    expect(s.abertas).toEqual({})
    expect(s.pecas.filter(s.vistaMontagem.visivel)).toHaveLength(s.pecas.length)
    s.mostrarProducao()
    expect(s.montagem.aberta).toBe(false)
    expect(s.abertas).toEqual({})
  })

  it('salvar no orçamento vai para o cômodo de onde o montador foi aberto', async () => {
    const s = useProjetoStore()
    s.adicionar('caixa')
    s.abrirSalvar('data:image/png;base64,AAAA')
    await s.confirmarSalvar({ nome: 'Aéreo', quantidade: 1, novaVersao: true })
    expect(s.salvar.erro).toMatch('Abra o montador pelo cômodo')
    expect(salvarMovel).not.toHaveBeenCalled()

    s.definirDestino({ orcamentoId: 'o1', codigo: 'ORC-2026-061', comodoId: 'c1', comodoNome: 'Cozinha', item: null, nome: null, quantidade: 1 })
    salvarMovel.mockResolvedValueOnce({ id: 7, item: 1, versao: 1, nome: 'Aéreo', quantidade: 2, preco_total: 1000 })
    await s.confirmarSalvar({ nome: 'Aéreo', quantidade: 2, novaVersao: true })
    expect(salvarMovel).toHaveBeenCalledWith('o1', 'c1', expect.objectContaining({ item: null, nome: 'Aéreo', quantidade: 2, foto: 'data:image/png;base64,AAAA' }))
    expect(s.destino.item).toBe(1)
    expect(s.salvar.retrato.orcamento).toBe('ORC-2026-061')

    salvarMovel.mockResolvedValueOnce({ id: 8, item: 1, versao: 2, nome: 'Aéreo', quantidade: 2 })
    await s.confirmarSalvar({ nome: 'Aéreo', quantidade: 2, novaVersao: true })
    expect(salvarMovel).toHaveBeenLastCalledWith('o1', 'c1', expect.objectContaining({ item: 1 }))
  })

  it('AR na obra: a foto da obra só vai para o item salvo no orçamento', async () => {
    const s = useProjetoStore()
    s.adicionar('caixa')
    s.abrirAR('data:image/jpeg;base64,AAAA')
    expect(s.ar.aberta).toBe(true)
    await expect(s.guardarFotoObra('data:image/jpeg;base64,AAAA')).rejects.toThrow('Salve o móvel')
    s.definirDestino({ orcamentoId: 'o1', codigo: 'ORC-2026-061', comodoId: 'c1', comodoNome: 'Cozinha', item: 1, nome: 'Aéreo', quantidade: 1 })
    guardarFotoDaObra.mockResolvedValueOnce({ orcamento: 'ORC-2026-061', item: 1, legenda: 'Parede da pia' })
    const f = await s.guardarFotoObra('data:image/jpeg;base64,AAAA', 'Parede da pia')
    expect(guardarFotoDaObra).toHaveBeenCalledWith('o1', 1, { foto: 'data:image/jpeg;base64,AAAA', legenda: 'Parede da pia' })
    expect([f.orcamento, f.item, f.legenda]).toEqual(['ORC-2026-061', 1, 'Parede da pia'])
    s.fecharAR()
    expect(s.ar).toEqual({ aberta: false, foto: null })
  })

  it('render: elementos ocupando o mesmo espaço bloqueiam o modo render e ficam selecionados', () => {
    const s = useProjetoStore()
    const a = s.adicionar('caixa')
    const b = s.adicionar('caixa')
    const ea = s.projeto.elementos.find((e) => e.id === a) || s.projeto.elementos[0]
    const eb = s.projeto.elementos.find((e) => e.id === b) || s.projeto.elementos[1]
    Object.assign(eb, { x: ea.x, y: ea.y, z: ea.z })
    expect(s.alternarRender(true)).toBe(false)
    expect(s.render.aberto).toBe(false)
    expect(s.aviso).toContain('O render não abre')
    expect(s.selecao.length).toBeGreaterThan(0)
    eb.x = ea.x + ea.L + 500
    expect(s.alternarRender(true)).toBe(true)
    expect(s.render.aberto).toBe(true)
  })

  it('render: vistas ficam no projeto e a imagem só vai para a proposta do item salvo', async () => {
    const s = useProjetoStore()
    s.vistasDoRender().push({ nome: 'Vista 1', pos: [1, 2, 3], alvo: [0, 0, 0] })
    expect(s.projeto.vistas).toHaveLength(1)
    await s.carregarRendersDaProposta()
    expect(s.render.naProposta).toEqual([])
    expect(rendersDoMovel).not.toHaveBeenCalled()
    await expect(s.porNaProposta('data:image/jpeg;base64,AAAA')).rejects.toThrow('Salve o móvel')
    s.definirDestino({ orcamentoId: 'o1', codigo: 'ORC-2026-061', comodoId: 'c1', comodoNome: 'Cozinha', item: 2, nome: 'Aéreo', quantidade: 1 })
    rendersDoMovel.mockResolvedValueOnce([{ id: 7, item: 2 }])
    await s.carregarRendersDaProposta()
    expect(rendersDoMovel).toHaveBeenCalledWith('o1', 2)
    s.render.luz = 'noite'
    guardarRender.mockResolvedValueOnce({ id: 8, orcamento: 'ORC-2026-061', item: 2 })
    await s.porNaProposta('data:image/jpeg;base64,AAAA', 'Cozinha · Vista 1')
    expect(guardarRender).toHaveBeenCalledWith('o1', 2, { imagem: 'data:image/jpeg;base64,AAAA', luz: 'noite', legenda: 'Cozinha · Vista 1' })
    expect(s.render.naProposta.map((r) => r.id)).toEqual([7, 8])
    await s.tirarDaProposta(7)
    expect(removerRender).toHaveBeenCalledWith('o1', 2, 7)
    expect(s.render.naProposta.map((r) => r.id)).toEqual([8])
  })
})

describe('planta do cômodo no ambiente', () => {
  beforeEach(() => setActivePinia(createPinia()))
  const L = { cantos: [[0, 0], [4200, 0], [4200, 1800], [2000, 1800], [2000, 3600], [0, 3600]], pe_direito: 2600, alturas: { 1: 2400 }, aberturas: [], pilares: [], pontos: [], detalhes: [], moveis: [] }

  it('aplicar a planta guarda no ambiente e a caixa vira largura, lateral e pé-direito', () => {
    const s = useProjetoStore()
    s.aplicarPlanta(L)
    expect(s.ambiente.planta.cantos).toEqual(L.cantos)
    expect(s.ambiente.planta.moveis).toBeUndefined()
    expect([s.ambiente.L, s.ambiente.P, s.ambiente.A]).toEqual([4200, 3600, 2600])
  })

  it('entrar no ambiente usa a planta do cômodo do orçamento', () => {
    const s = useProjetoStore()
    s.definirDestino({ orcamentoId: 'o1', codigo: 'ORC-1', comodoId: 'c1', comodoNome: 'Cozinha', planta: L })
    expect(s.plantaDoAmbiente()).toEqual(L)
    s.entrarAmbiente()
    expect(s.modoAmbiente).toBe(true)
    expect(s.ambiente.planta.cantos).toEqual(L.cantos)
  })

  it('guarda a planta no cômodo com o retrato dos móveis vistos de cima', async () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push({ ...chapa, x: 100, z: 50 }))
    s.definirDestino({ orcamentoId: 'o1', codigo: 'ORC-1', comodoId: 'c1', comodoNome: 'Cozinha', planta: null })
    s.aplicarPlanta(L)
    salvarPlantaDoComodo.mockResolvedValue({})
    expect(await s.guardarPlantaNoComodo()).toBe(true)
    const [orc, comodo, corpo] = salvarPlantaDoComodo.mock.calls[0]
    expect([orc, comodo]).toEqual(['o1', 'c1'])
    expect(corpo.moveis).toEqual([{ nome: expect.any(String), x0: 100, z0: 50, x1: 900, z1: 600 }])
    expect(s.destino.planta.moveis).toHaveLength(1)
  })

  it('sem orçamento a planta fica só no projeto', async () => {
    const s = useProjetoStore()
    s.aplicarPlanta(L)
    expect(await s.guardarPlantaNoComodo()).toBe(false)
  })

  // (Pedro, 21/12) o aviso "Cortina passa do peitoril da janela" era a própria cortina conferida como móvel
  it('a cortina na frente da janela não conta como móvel que passa do peitoril', () => {
    const s = useProjetoStore()
    s.aplicarPlanta({ ...L, aberturas: [{ tipo: 'janela', parede: 0, x: 1000, largura: 1200, altura: 1200, peitoril: 1000 }] })
    s.mudar((p) => p.elementos.push({ tipo: 'aparelho', ap: 'cortina', id: 'ct', movel: 'mc', x: 800, y: 0, z: 20, L: 1600, A: 2580, P: 100, rot: 0 }))
    // a cadeira do escritório anda: também não conta
    s.mudar((p) => p.elementos.push({ tipo: 'aparelho', ap: 'cadeiraescritorio', id: 'cd', movel: 'mb', x: 1200, y: 0, z: 20, L: 650, A: 1100, P: 650, rot: 0 }))
    expect(s.batidas).toEqual([])
    s.mudar((p) => p.elementos.push({ tipo: 'aparelho', ap: 'geladeira', id: 'alto', movel: 'ma', x: 1200, y: 0, z: 20, L: 700, A: 1900, P: 400, rot: 0 }))
    expect(s.batidas.map((b) => b.texto)).toEqual([expect.stringMatching(/passa do peitoril/)])
  })

  it('abrir a bicama puxa as peças dela 800 para o lado livre, em qualquer giro, e fechar devolve', () => {
    const s = useProjetoStore()
    const peca = (id, rot, bicama) => ({ tipo: 'painel', orient: 'lateral', id, movel: 'mb', x: 1000, y: 40, z: 1000, L: 18, A: 200, P: 1800, e: 18, rot, bicama })
    s.mudar((p) => p.elementos.push(peca('a', 0, 1), peca('b', 90, 1), peca('c', 180, -1), peca('d', 270, 1), { ...peca('cima', 0), bicama: undefined, y: 250 }))
    s.alternarBicama('mb')
    const pos = () => Object.fromEntries(s.projeto.elementos.map((e) => [e.id, [e.x, e.z, !!e.aberta]]))
    expect(pos()).toEqual({ a: [1800, 1000, true], b: [1000, 200, true], c: [1800, 1000, true], d: [1000, 1800, true], cima: [1000, 1000, false] })
    s.alternarBicama('mb')
    expect(pos()).toEqual({ a: [1000, 1000, false], b: [1000, 1000, false], c: [1000, 1000, false], d: [1000, 1000, false], cima: [1000, 1000, false] })
  })

  it('duplo clique abre e fecha a bicama: na bicama em qualquer modo, na cama só no modo Móvel', () => {
    const s = useProjetoStore()
    const peca = (id, bicama) => ({ tipo: 'painel', orient: 'lateral', id, movel: 'mb', x: 1000, y: 40, z: 1000, L: 18, A: 200, P: 1800, e: 18, rot: 0, bicama })
    s.mudar((p) => p.elementos.push(peca('aux', 1), peca('cama'), { ...peca('solta'), movel: 'outro' }))
    const aberta = () => !!s.projeto.elementos.find((e) => e.id === 'aux').aberta
    s.modoAmbiente = true
    expect(s.duploCliqueBicama({ el: 'cama' })).toBe(false)
    expect(s.duploCliqueBicama({ el: 'aux' })).toBe(true)
    expect(aberta()).toBe(true)
    s.modoAmbiente = false
    expect(s.duploCliqueBicama({ el: 'cama' })).toBe(true)
    expect(aberta()).toBe(false)
    expect(s.duploCliqueBicama({ el: 'cama', porta: 1 })).toBe(false)
    expect(s.duploCliqueBicama({ el: 'solta' })).toBe(false)
  })

  it('encostar o móvel usa a parede da planta mais perto', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push({ ...chapa, x: 300, z: 200 }))
    s.aplicarPlanta(L)
    s.encostarMovel('m1')
    expect(s.caixaMovel('m1').z0).toBe(0)
  })

  it('pintura do metalon vai só nos tubos e textura de chapa só nas chapas', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push({ id: 'e1', tipo: 'metalon', x: 0, y: 0, z: 0, L: 900, A: 800, P: 400, e: 18, N: 1, tubo: 30, matPrat: 'mdf' }))
    s.selecao = ['e1']
    s.selecionarEstrutura()
    const tubos = () => s.pecas.filter((p) => p.g === 'barra-met')
    const prats = () => s.pecas.filter((p) => p.g === 'painel')
    expect([tubos().length, prats().length]).toEqual([16, 3])
    expect(tubos()[0].cor).toBe('#8d8f93')
    s.aplicarTextura('freijo')
    expect(prats().every((p) => p.tex === 'freijo')).toBe(true)
    expect(tubos().every((p) => !p.tex)).toBe(true)
    s.aplicarTextura('aco-preto')
    expect(tubos().every((p) => p.tex === 'aco-preto')).toBe(true)
    expect(prats().every((p) => p.tex === 'freijo')).toBe(true)
  })

  it('móvel salvo com a estrutura antiga abre em peças soltas: mover, mudar e apagar uma não mexe nas outras', () => {
    const s = useProjetoStore()
    s.abrir({ nome: 'Antigo', moveis: [], ov: {}, ocultas: {}, elementos: [{ id: 'e1', tipo: 'metalon', x: 0, y: 0, z: 0, L: 900, A: 1800, P: 400, e: 18, N: 2, tubo: 30, matPrat: 'mdf' }] })
    const prat = s.projeto.elementos.filter((o) => o.tipo === 'painel')[1], total = s.projeto.elementos.length
    s.selecionar(prat.id)
    expect(s.selecao).toEqual([prat.id])
    s.atualizar(prat.id, { y: prat.y + 100 })
    expect(s.projeto.elementos.find((o) => o.id === prat.id).y).toBe(prat.y + 100)
    s.apagarSelecao()
    expect(s.projeto.elementos).toHaveLength(total - 1)
  })

  it('chapa, metalon e cortina só mostram e só recebem as texturas do próprio material', () => {
    const s = useProjetoStore()
    s.mudar((p) => p.elementos.push(chapa, { id: 'm', tipo: 'metalon', x: 1000, y: 0, z: 0, L: 900, A: 800, P: 400, e: 18, N: 0, tubo: 30 }, { id: 'b', tipo: 'barra', orient: 'x', x: 0, y: 900, z: 0, L: 1000, A: 30, P: 30, tubo: 30 }, { id: 'c', tipo: 'aparelho', ap: 'cortina', x: 0, y: 0, z: 0, L: 1500, A: 2400, P: 100 }))
    s.selecao = ['e1']
    expect([...s.materiaisDaSelecao]).toEqual(['chapa'])
    s.selecao = ['b']
    expect([...s.materiaisDaSelecao]).toEqual(['metalon'])
    s.selecao = ['m']
    expect(s.materiaisDaSelecao.has('metalon')).toBe(true)
    s.aplicarTextura('freijo')
    expect(s.pecas.filter((p) => p.el === 'm' && p.g === 'barra-met').every((p) => !p.tex)).toBe(true)
    s.selecao = ['c']
    expect(s.materiaisDaSelecao.size).toBe(0)
    s.aplicarTextura('freijo')
    s.aplicarTextura('aco-preto')
    expect(Object.keys(s.projeto.ov || {}).filter((k) => k.startsWith('c/'))).toEqual([])
  })
})
