import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/api', async (original) => {
  const real = await original()
  return { ...real, api: { get: vi.fn(), post: vi.fn() } }
})

const { api } = await import('@/services/api')
const { arranjoIa, montarMovelIa, LIMITE_DA_IA } = await import('./ambientes.js')

describe('trabalhos da IA em segundo plano', () => {
  beforeEach(() => vi.clearAllMocks())

  it('começa o arranjo e pergunta até ficar pronto', async () => {
    api.post.mockResolvedValue({ geracao_id: 7 })
    const pronto = { geracao_id: 7, arranjo: { moveis: [] }, descartados: [] }
    api.get.mockResolvedValueOnce({ estado: 'pensando' }).mockResolvedValueOnce({ estado: 'pensando' }).mockResolvedValueOnce(pronto)
    const esperar = vi.fn().mockResolvedValue()
    const r = await arranjoIa({ tipo: 'sala' }, { esperar })
    expect(api.post).toHaveBeenCalledWith('/montador/ambientes/gerar-ia/arranjo/iniciar', { tipo: 'sala' })
    expect(api.get).toHaveBeenCalledWith('/montador/ambientes/gerar-ia/7/arranjo')
    expect(api.get).toHaveBeenCalledTimes(3)
    expect(r).toBe(pronto)
  })

  it('o móvel também começa e é acompanhado', async () => {
    api.post.mockResolvedValue({ estado: 'pensando' })
    const pronto = { elementos: [], problemas: [], avisos: [] }
    api.get.mockResolvedValueOnce({ estado: 'pensando' }).mockResolvedValueOnce(pronto)
    const r = await montarMovelIa(7, 2, { tipo: 'sala' }, { esperar: async () => {} })
    expect(api.post).toHaveBeenCalledWith('/montador/ambientes/gerar-ia/7/moveis/2/iniciar', { tipo: 'sala' })
    expect(api.get).toHaveBeenCalledWith('/montador/ambientes/gerar-ia/7/moveis/2')
    expect(r).toBe(pronto)
  })

  it('espera bem mais que os 5 min da IA antes de desistir', async () => {
    expect(LIMITE_DA_IA).toBeGreaterThanOrEqual(10 * 60 * 1000)
    api.post.mockResolvedValue({ geracao_id: 3 })
    api.get.mockResolvedValue({ estado: 'pensando' })
    let t = 0
    const agora = () => (t += 5 * 60 * 1000)
    await expect(arranjoIa({}, { esperar: async () => {}, agora })).rejects.toMatchObject({ status: 504 })
    expect(api.get.mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  it('a falha do servidor chega com o motivo', async () => {
    api.post.mockResolvedValue({ geracao_id: 3 })
    api.get.mockRejectedValue(Object.assign(new Error('A IA não respondeu um arranjo válido: tempo'), { status: 503 }))
    await expect(arranjoIa({}, { esperar: async () => {} })).rejects.toMatchObject({ status: 503 })
  })
})
