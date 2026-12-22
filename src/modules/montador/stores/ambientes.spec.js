import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../services/ambientes.js', async (original) => ({
  ...(await original()),
  listarEstilos: vi.fn(),
  salvarAmbiente: vi.fn(),
  atualizarAmbiente: vi.fn(),
  abrirAmbiente: vi.fn(),
}))
vi.mock('../nucleo/motor/segundoPlano.js', () => ({ gerarEmSegundoPlano: vi.fn(), pararMotor: vi.fn() }))
import { gerarEmSegundoPlano, pararMotor } from '../nucleo/motor/segundoPlano.js'
import { abrirAmbiente, atualizarAmbiente, salvarAmbiente } from '../services/ambientes.js'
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

  // (Pedro, 18/12) o lavabo sem vaso e cuba marcados caía no gerador antigo, que respondia "Escolha o tipo do cômodo"
  it('lavabo sem vaso e cuba marcados na planta diz o que marcar', async () => {
    const { p, a } = preparar({ nome: 'Lavabo', tipo: 'lavabo' })
    await a.gerar()
    expect(p.aviso).toContain('Marque o vaso e a cuba')
    expect(gerarEmSegundoPlano).not.toHaveBeenCalled()
  })

  it('quando nada cabe, mostra o motivo do motor e não o do gerador antigo', async () => {
    const { p, a } = preparar({ nome: 'Lavabo', tipo: 'lavabo' })
    p.projeto.amb.planta.hidraulica = { cuba: { parede: 2, x: 2000 }, vaso: { parede: 3, x: 1000 } }
    gerarEmSegundoPlano.mockResolvedValue({ projeto: null, motivos: [], avisos: ['Nada coube neste cômodo, nem cedendo: nenhuma bancada cabe com a frente de 600.'], opcoes: 0 })
    await a.gerar()
    expect(p.aviso).toContain('nenhuma bancada cabe')
  })

  it('banheiro em que nada cabe no motor avisa o motivo e não cai no gerador antigo', async () => {
    const { p, a } = preparar({ nome: 'Banheiro', tipo: 'banheiro' })
    p.projeto.amb.planta.hidraulica = { cuba: { parede: 2, x: 1300 }, vaso: { parede: 2, x: 2300 }, box: { parede: 3, x: 0, largura: 1100, prof: 900 } }
    const antes = JSON.stringify(p.projeto.moveis)
    gerarEmSegundoPlano.mockResolvedValue({ projeto: null, motivos: [], avisos: ['Nada coube neste cômodo, nem cedendo: nenhuma bancada cabe com a frente de 600.'], opcoes: 0 })
    await a.gerar()
    expect(p.aviso).toContain('nenhuma bancada cabe')
    expect(JSON.stringify(p.projeto.moveis)).toBe(antes)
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
})
