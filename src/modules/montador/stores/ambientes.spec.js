import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('../services/ambientes.js', async (original) => ({
  ...(await original()),
  listarEstilos: vi.fn(),
  salvarAmbiente: vi.fn(),
  atualizarAmbiente: vi.fn(),
  abrirAmbiente: vi.fn(),
}))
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
})
