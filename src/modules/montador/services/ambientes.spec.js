import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/services/api', async (original) => {
  const real = await original()
  return { ...real, api: { get: vi.fn(), post: vi.fn() } }
})

const { api } = await import('@/services/api')
const { arranjoIa } = await import('./ambientes.js')

describe('arranjo da IA em segundo plano', () => {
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

  it('desiste depois do limite com o motivo', async () => {
    api.post.mockResolvedValue({ geracao_id: 3 })
    api.get.mockResolvedValue({ estado: 'pensando' })
    let t = 0
    const agora = () => (t += 60000)
    await expect(arranjoIa({}, { esperar: async () => {}, agora })).rejects.toMatchObject({ status: 504 })
  })

  it('a falha do servidor chega com o motivo', async () => {
    api.post.mockResolvedValue({ geracao_id: 3 })
    api.get.mockRejectedValue(Object.assign(new Error('A IA não respondeu um arranjo válido: tempo'), { status: 503 }))
    await expect(arranjoIa({}, { esperar: async () => {} })).rejects.toMatchObject({ status: 503 })
  })
})
