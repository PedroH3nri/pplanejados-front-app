import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../services/ambientes.js', async (original) => ({
  ...(await original()),
  listarEstilos: vi.fn(),
  salvarAmbiente: vi.fn(),
  atualizarAmbiente: vi.fn(),
  abrirAmbiente: vi.fn(),
  gerarComIa: vi.fn(),
  situacaoIa: vi.fn(),
}))
import { abrirAmbiente, atualizarAmbiente, gerarComIa, salvarAmbiente, situacaoIa } from '../services/ambientes.js'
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
  })

  it('gera pelo tipo e estilo, mostra o porquê e desfaz para o projeto de antes', () => {
    const { p, a } = preparar()
    a.gerar()
    expect(p.moveis.map((m) => m.nome)).toEqual(['Guarda-roupa', 'Cama e criados'])
    expect(p.projeto.amb.planta.cantos).toHaveLength(4)
    expect(a.gerado.motivos[0]).toContain('Guarda-roupa')
    a.outraOpcao()
    expect(a.gerado.variante).toBe(1)
    a.desfazerGerado()
    expect(p.projeto.elementos).toHaveLength(0)
    expect(a.gerado).toBeNull()
  })

  it('sem tipo não gera', () => {
    const { p, a } = preparar({ tipo: undefined })
    a.gerar()
    expect(p.aviso).toContain('tipo do cômodo')
    expect(a.gerado).toBeNull()
  })

  it('salva a versão 1 e depois salva por cima; copiar guarda para colar', async () => {
    const { p, a } = preparar({ estilo: 'industrial' })
    a.gerar()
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
    const peca = (p) => ({ opcoes: {}, porque: 'Cabe bem.', ...p })
    const BOM = { resumo: 'Cama na parede da janela.', pecas: [peca({ peca: 'guarda_roupa', parede: 'A', inicio_mm: 0, largura_mm: 2400 }), peca({ peca: 'cama_casal', parede: 'D', inicio_mm: 300, largura_mm: 1800 })] }
    const RUIM = { resumo: 'r', pecas: [BOM.pecas[0], peca({ peca: 'cama_casal', parede: 'A', inicio_mm: 1000, largura_mm: 1800 })] }
    const resposta = (plano, extra = {}) => ({ plano, descartadas: [], modelo: 'claude-sonnet-5-5', restantes_hoje: 28, ...extra })

    it('manda a planta resumida sem dados do cliente e monta o plano com o selo da IA', async () => {
      const { p, a } = preparar()
      gerarComIa.mockResolvedValue(resposta(BOM))
      await a.gerarIa('cantinho do <b>café</b>')
      const enviado = gerarComIa.mock.calls[0][0]
      expect(Object.keys(enviado).sort()).toEqual(['ajuste', 'avisos', 'estilo', 'pedido', 'plano_anterior', 'planta', 'tipo'])
      expect(enviado.planta.paredes.map((w) => w.letra)).toEqual(['A', 'B', 'C', 'D'])
      expect(enviado.pedido).toBe('cantinho do  b café /b')
      expect(enviado.estilo).not.toHaveProperty('ativo')
      expect(a.gerado.origem).toBe('ia')
      expect(a.gerado.resumoIa).toBe('Cama na parede da janela.')
      expect(p.moveis.map((m) => m.nome)).toEqual(['Guarda-roupa', 'Cama e criados'])
      expect(a.ia.restantes).toBe(28)
      expect(a.ia.etapa).toBe('')
    })

    it('devolve os avisos da conferência para a IA corrigir e fica com o plano sem aviso', async () => {
      const { a } = preparar()
      gerarComIa.mockResolvedValueOnce(resposta(RUIM)).mockResolvedValueOnce(resposta(BOM, { restantes_hoje: 27 }))
      await a.gerarIa('')
      expect(gerarComIa).toHaveBeenCalledTimes(2)
      const segunda = gerarComIa.mock.calls[1][0]
      expect(segunda.plano_anterior).toEqual(RUIM)
      expect(segunda.avisos.length).toBeGreaterThan(0)
      expect(a.gerado.avisos).toEqual([])
      expect(a.ia.restantes).toBe(27)
    })

    it('tenta corrigir no máximo 2 vezes e fica com o melhor', async () => {
      const { a } = preparar()
      gerarComIa.mockResolvedValue(resposta(RUIM))
      await a.gerarIa('')
      expect(gerarComIa).toHaveBeenCalledTimes(3)
      expect(a.gerado.origem).toBe('ia')
      expect(a.gerado.avisos.length).toBeGreaterThan(0)
    })

    it('pedir ajuste leva o plano anterior e o texto do ajuste', async () => {
      const { a } = preparar()
      gerarComIa.mockResolvedValue(resposta(BOM))
      await a.gerarIa('mais gavetas')
      await a.gerarIa('mais gavetas', 'troca as portas para giro')
      const ajuste = gerarComIa.mock.calls[1][0]
      expect(ajuste.ajuste).toBe('troca as portas para giro')
      expect(ajuste.plano_anterior).toEqual(BOM)
    })

    it('falha da IA ou limite do dia caem no gerador por regras', async () => {
      const { p, a } = preparar()
      gerarComIa.mockRejectedValue(Object.assign(new Error('O servidor não respondeu.'), { status: 503 }))
      await a.gerarIa('')
      expect(a.gerado.origem).toBe('regras')
      expect(a.gerado.falhaIa).toContain('não conseguiu')
      expect(p.moveis.length).toBeGreaterThan(0)
      gerarComIa.mockRejectedValue(Object.assign(new Error('Limite de 30 gerações com IA por dia atingido.'), { status: 429 }))
      await a.gerarIa('')
      expect(a.gerado.falhaIa).toContain('Limite')
      expect(a.ia.restantes).toBe(0)
    }, 20000)

    it('cancelar ignora a resposta que chegar depois', async () => {
      const { p, a } = preparar()
      let responder
      const antes = p.moveis.length
      gerarComIa.mockReturnValue(new Promise((r) => { responder = r }))
      const geracao = a.gerarIa('')
      expect(a.ia.etapa).toBe('Pensando o arranjo')
      a.cancelarIa()
      responder(resposta(BOM))
      await geracao
      expect(a.gerado).toBeNull()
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
