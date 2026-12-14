import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../services/ambientes.js', async (original) => ({
  ...(await original()),
  listarEstilos: vi.fn(),
  salvarAmbiente: vi.fn(),
  atualizarAmbiente: vi.fn(),
  abrirAmbiente: vi.fn(),
  arranjoIa: vi.fn(),
  montarMovelIa: vi.fn(),
  situacaoIa: vi.fn(),
}))
vi.mock('../nucleo/motor/segundoPlano.js', () => ({ gerarEmSegundoPlano: vi.fn(), pararMotor: vi.fn() }))
import { gerarEmSegundoPlano, pararMotor } from '../nucleo/motor/segundoPlano.js'
import { abrirAmbiente, arranjoIa, atualizarAmbiente, montarMovelIa, salvarAmbiente, situacaoIa } from '../services/ambientes.js'
import { useAmbientesStore } from './ambientes.js'
import { useProjetoStore } from './projeto.js'

const PLANTA = { cantos: [[0, 0], [4000, 0], [4000, 3500], [0, 3500]], pe_direito: 2700 }

/** Montador no Ambiente com a planta, o nome e o tipo. */
function preparar(amb = {}) {
  const p = useProjetoStore()
  p.entrarAmbiente()
  p.aplicarPlanta(PLANTA)
  p.atualizarAmbiente({ nome: 'Quarto do casal', tipo: 'quarto_casal', ...amb })
  return { p, a: useAmbientesStore() }
}

describe('ambientes do montador', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.clearAllMocks()
    gerarEmSegundoPlano.mockResolvedValue(null)
  })

  it('gera pelo tipo e estilo, mostra o porquê e desfaz para o projeto de antes', async () => {
    const { p, a } = preparar()
    await a.gerar()
    expect(p.moveis.map((m) => m.nome)).toEqual(['Guarda-roupa', 'Cama e criados'])
    expect(p.projeto.amb.planta.cantos).toHaveLength(4)
    expect(a.gerado.motivos[0]).toContain('Guarda-roupa')
    await a.outraOpcao()
    expect(a.gerado.variante).toBe(1)
    a.desfazerGerado()
    expect(p.projeto.elementos).toHaveLength(0)
    expect(a.gerado).toBeNull()
  })

  it('sem tipo não gera', async () => {
    const { p, a } = preparar({ tipo: undefined })
    await a.gerar()
    expect(p.aviso).toContain('tipo do cômodo')
    expect(a.gerado).toBeNull()
  })

  it('salva a versão 1 e depois salva por cima; copiar guarda para colar', async () => {
    const { p, a } = preparar({ estilo: 'industrial' })
    await a.gerar()
    salvarAmbiente.mockResolvedValue({ id: 5, nome: 'Quarto do casal', versao: 1 })
    expect(await a.salvar()).toBe(true)
    const corpo = salvarAmbiente.mock.calls[0][0]
    expect(corpo).toMatchObject({ nome: 'Quarto do casal', tipo: 'quarto_casal', estilo: 'industrial' })
    expect(corpo.projeto.moveis.map((m) => m.nome)).toContain('Estante de metalon')
    expect(a.gerado).toBeNull()
    atualizarAmbiente.mockResolvedValue({ id: 5, nome: 'Quarto do casal', versao: 2 })
    await a.salvar()
    expect(atualizarAmbiente).toHaveBeenCalledWith(5, expect.any(Object))
    expect(a.salvo.versao).toBe(2)
    a.copiar()
    expect(JSON.parse(localStorage.getItem('montador.ambienteCopiado'))).toEqual({ id: 5, nome: 'Quarto do casal' })
    expect(p.aviso).toContain('copiado')
  })

  it('quarto de casal em planta retangular gera pelo motor das rodadas, em segundo plano', async () => {
    const { p, a } = preparar({ estilo: 'japandi' })
    const projeto = { moveis: [{ id: 'm1', nome: 'Cama do casal com criados' }], elementos: [{ id: 'e1', movel: 'm1', tipo: 'aparelho', ap: 'cama', x: 0, y: 0, z: 0, L: 1580, A: 550, P: 1980 }], ov: {}, cores: { 'ap-tapete': '#b3a791' } }
    gerarEmSegundoPlano.mockResolvedValue({ projeto, motivos: ['Arranjo das rodadas aprovadas do estilo japandi.'], avisos: [], opcoes: 1 })
    const geracao = a.gerar()
    expect(a.motor.gerando).toBe(true)
    await geracao
    expect(a.motor.gerando).toBe(false)
    const pedido = gerarEmSegundoPlano.mock.calls[0][0]
    expect(pedido).toMatchObject({ tipo: 'quarto_casal', estilo: { id: 'japandi' } })
    expect(pedido.planta.cantos).toHaveLength(4)
    expect(a.gerado.origem).toBe('motor')
    expect(p.moveis.map((m) => m.nome)).toEqual(['Cama do casal com criados'])
    expect(p.projeto.cores['ap-tapete']).toBe('#b3a791')
  })

  it('cômodo sem motor nem chama o motor; cancelar descarta o resultado que chegar', async () => {
    const { p, a } = preparar({ tipo: 'closet' })
    await a.gerar()
    expect(gerarEmSegundoPlano).not.toHaveBeenCalled()
    expect(a.gerado.origem).toBe('regras')
    p.atualizarAmbiente({ tipo: 'quarto_casal' })
    let chegar
    gerarEmSegundoPlano.mockReturnValue(new Promise((r) => { chegar = r }))
    const geracao = a.gerar()
    a.cancelarMotor()
    expect(pararMotor).toHaveBeenCalled()
    chegar({ projeto: { moveis: [], elementos: [], ov: {} }, motivos: [], avisos: [], opcoes: 1 })
    await geracao
    expect(a.gerado.origem).toBe('regras')
    expect(a.motor.gerando).toBe(false)
  })

  it('sem nome não salva', async () => {
    const { p, a } = preparar({ nome: undefined })
    expect(await a.salvar()).toBe(false)
    expect(salvarAmbiente).not.toHaveBeenCalled()
    expect(p.aviso).toContain('nome')
  })

  it('colar abre o ambiente copiado como um novo (sem o id do salvo)', async () => {
    const { p, a } = preparar()
    abrirAmbiente.mockResolvedValue({ ambiente: { id: 9, nome: 'Cozinha da Ana', tipo: 'cozinha', estilo: 'claro', versao: 3 }, projeto: { versao_esquema: 1, nome: 'Cozinha', amb: { L: 3000, P: 2500, A: 2700 }, moveis: [], elementos: [], ov: {}, ocultas: {} } })
    expect(await a.colar(9)).toBe(true)
    expect(a.salvo).toBeNull()
    expect(p.ambiente).toMatchObject({ nome: 'Cozinha da Ana', tipo: 'cozinha', estilo: 'claro' })
    expect(p.modoAmbiente).toBe(true)
  })

  describe('gerar com IA', () => {
    const RESP = { precisa: ['guarda-roupa', 'cama <b>casal</b>'], precisa_outros: '', prioridade: 'guardar', preferencias: 'portas de correr' }
    const movel = (m) => ({ altura_do_chao_mm: 0, profundidade_mm: 600, altura_mm: 2400, intencao: 'guardar', porque: 'Cabe bem.', ...m })
    const ARRANJO = { resumo: 'Roupeiro na parede sem janela.', moveis: [movel({ nome: 'Roupeiro', parede: 'A', inicio_mm: 0, largura_mm: 1200 }), movel({ nome: 'Estante', parede: 'D', inicio_mm: 300, largura_mm: 600 })] }
    const caixa = (x, L) => ({ id: 'x', tipo: 'caixa', x, y: 0, z: 0, L, A: 2400, P: 580, e: 18, D: 0, N: 1, n: 1, R: 0, fundo: true, cor: 'frente' })
    const arranjo = (extra = {}) => ({ geracao_id: 'g1', arranjo: ARRANJO, descartados: [], modelo: 'claude-sonnet-5-5', restantes_hoje: 28, ...extra })
    const composicao = (elementos, problemas = []) => ({ elementos, problemas, observacao: '', composicao: { elementos: [], observacao: '' } })

    it('manda planta, estilo e respostas sem dados do cliente e monta cada móvel com o selo da IA', async () => {
      const { p, a } = preparar()
      arranjoIa.mockResolvedValue(arranjo())
      montarMovelIa.mockImplementation(async (_, i) => composicao(i === 0 ? [caixa(0, 600), caixa(600, 600)] : [caixa(0, 600)]))
      await a.gerarIa(RESP)
      const enviado = arranjoIa.mock.calls[0][0]
      expect(Object.keys(enviado).sort()).toEqual(['ajuste', 'anterior', 'estilo', 'planta', 'respostas', 'tipo'])
      expect(enviado.planta.paredes.map((w) => w.letra)).toEqual(['A', 'B', 'C', 'D'])
      expect(enviado.respostas.precisa[1]).not.toContain('<')
      expect(enviado.estilo).not.toHaveProperty('ativo')
      expect(montarMovelIa.mock.calls.map((c) => c[1])).toEqual([0, 1])
      expect(montarMovelIa.mock.calls[0][0]).toBe('g1')
      expect(a.gerado.origem).toBe('ia')
      expect(a.gerado.resumoIa).toBe('Roupeiro na parede sem janela.')
      expect(p.moveis.slice(0, 2).map((m) => m.nome)).toEqual(['Roupeiro', 'Estante'])
      expect(p.moveis.slice(2).every((m) => / \(parede [A-D]\)$/.test(m.nome))).toBe(true)
      const daIa = new Set(p.moveis.slice(0, 2).map((m) => m.id))
      expect(p.projeto.elementos.filter((el) => daIa.has(el.movel))).toHaveLength(3)
      expect(p.ambiente.respostasIa.prioridade).toBe('guardar')
      expect(enviado.respostas.nivel).toBe('intermediario')
      expect(a.ia.moveis.map((m) => m.estado)).toEqual(['pronto', 'pronto'])
      expect(a.ia.restantes).toBe(28)
      expect(a.ia.etapa).toBe('')
    })

    it('manda a origem do cômodo do orçamento quando o projeto é de um orçamento', async () => {
      const { p, a } = preparar()
      p.destino = { orcamentoId: 'o1', comodoId: 'c1', codigo: 'ORC-1', comodoNome: 'Quarto', pedido: 'cama box' }
      arranjoIa.mockResolvedValue(arranjo())
      montarMovelIa.mockResolvedValue(composicao([caixa(0, 600)]))
      await a.gerarIa(RESP)
      expect(arranjoIa.mock.calls[0][0].origem).toEqual({ orcamento_id: 'o1', comodo_id: 'c1' })
    })

    it('a correção do arranjo é do back: o front pede uma vez e mostra o que sobrou', async () => {
      const { a } = preparar()
      arranjoIa.mockResolvedValue(arranjo({ descartados: ['Cama: passa da parede.'], avisos: ['Armário 1 e Armário 2 (parede D) têm topos com 50 mm de diferença.'] }))
      montarMovelIa.mockResolvedValue(composicao([caixa(0, 600)]))
      await a.gerarIa(RESP)
      expect(arranjoIa).toHaveBeenCalledTimes(1)
      expect(a.gerado.avisos).toContain('Cama: passa da parede.')
      expect(a.gerado.avisos.some((t) => t.includes('topos com 50 mm'))).toBe(true)
    })

    it('manda a geometria das paredes para o back conferir vizinhos', async () => {
      const { a } = preparar()
      arranjoIa.mockResolvedValue(arranjo())
      montarMovelIa.mockResolvedValue(composicao([caixa(0, 600)]))
      await a.gerarIa(RESP)
      const [A] = arranjoIa.mock.calls[0][0].planta.paredes
      expect(A.origem).toHaveLength(2)
      expect(Math.hypot(...A.direcao)).toBeCloseTo(1)
      expect(Math.hypot(...A.para_dentro)).toBeCloseTo(1)
      expect(A.direcao[0] * A.para_dentro[0] + A.direcao[1] * A.para_dentro[1]).toBeCloseTo(0)
    })

    it('móvel é pedido uma vez (o back corrige) e o problema que sobrou vira aviso', async () => {
      const { a } = preparar()
      arranjoIa.mockResolvedValue(arranjo())
      montarMovelIa.mockImplementation(async (_, i) => (i === 0 ? composicao([caixa(0, 600)], ['Elemento 2 (caixa): passa da largura do móvel.']) : composicao([caixa(0, 600)])))
      await a.gerarIa(RESP)
      expect(montarMovelIa.mock.calls.filter((c) => c[1] === 0)).toHaveLength(1)
      expect(montarMovelIa.mock.calls[0][2]).not.toHaveProperty('avisos')
      expect(a.gerado.origem).toBe('ia')
      expect(a.gerado.avisos.some((t) => t.startsWith('Roupeiro:') && t.includes('Ficou de fora'))).toBe(true)
    })

    it('móvel que falha vai pelo gerador de regras no mesmo lugar, com aviso', async () => {
      const { p, a } = preparar()
      arranjoIa.mockResolvedValue(arranjo())
      montarMovelIa.mockImplementation(async (_, i) => {
        if (i === 1) throw Object.assign(new Error('A IA não respondeu a montagem de Estante: a IA passou de 50 s sem responder.'), { status: 503 })
        return composicao([caixa(0, 600)])
      })
      await a.gerarIa(RESP)
      expect(p.moveis.slice(0, 2).map((m) => m.nome)).toEqual(['Roupeiro', 'Estante'])
      expect(a.ia.moveis[1].estado).toBe('falhou')
      expect(a.gerado.origem).toBe('ia')
      expect(a.gerado.avisos.some((t) => t.startsWith('Estante:') && t.includes('regras') && t.includes('passou de 50 s'))).toBe(true)
    })

    it('pedir ajuste leva o arranjo anterior e o texto do ajuste', async () => {
      const { a } = preparar()
      arranjoIa.mockResolvedValue(arranjo())
      montarMovelIa.mockResolvedValue(composicao([caixa(0, 600)]))
      await a.gerarIa(RESP)
      await a.gerarIa(RESP, 'troca as portas para giro')
      const ajuste = arranjoIa.mock.calls.map((c) => c[0]).find((c) => c.ajuste)
      expect(ajuste.ajuste).toBe('troca as portas para giro')
      expect(ajuste.anterior).toEqual(ARRANJO)
    })

    it('falha da IA ou limite do dia caem no gerador por regras', async () => {
      const { p, a } = preparar()
      arranjoIa.mockRejectedValue(Object.assign(new Error('A IA não respondeu um arranjo válido: a IA passou de 50 s sem responder.'), { status: 503 }))
      await a.gerarIa(RESP)
      expect(a.gerado.origem).toBe('regras')
      expect(a.gerado.falhaIa).toBe('A IA não respondeu um arranjo válido: a IA passou de 50 s sem responder.')
      expect(p.moveis.length).toBeGreaterThan(0)
      arranjoIa.mockRejectedValue(Object.assign(new Error('Limite de 30 gerações com IA por dia atingido.'), { status: 429 }))
      await a.gerarIa(RESP)
      expect(a.gerado.falhaIa).toContain('Limite')
      expect(a.ia.restantes).toBe(0)
      const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
      arranjoIa.mockRejectedValue(new TypeError('x is undefined'))
      await a.gerarIa(RESP)
      expect(a.gerado.falhaIa).toBe('A IA não conseguiu desta vez (erro no montador: x is undefined).')
      expect(erro).toHaveBeenCalled()
      erro.mockRestore()
    }, 20000)

    it('cancelar ignora a resposta que chegar depois', async () => {
      const { p, a } = preparar()
      let responder
      const antes = p.moveis.length
      arranjoIa.mockReturnValue(new Promise((r) => { responder = r }))
      const geracao = a.gerarIa(RESP)
      expect(a.ia.etapa).toBe('Pensando o arranjo')
      a.cancelarIa()
      responder(arranjo())
      await geracao
      expect(a.gerado).toBeNull()
      expect(montarMovelIa).not.toHaveBeenCalled()
      expect(p.moveis).toHaveLength(antes)
    })

    it('situação da IA: sem rede fica desligada', async () => {
      const { a } = preparar()
      situacaoIa.mockResolvedValue({ configurada: true, restantes_hoje: 30 })
      await a.carregarIa()
      expect(a.ia).toMatchObject({ configurada: true, restantes: 30 })
      situacaoIa.mockRejectedValue(new Error('sem rede'))
      await a.carregarIa()
      expect(a.ia.configurada).toBe(false)
    })
  })
})
