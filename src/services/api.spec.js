import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, definirToken, quandoSessaoExpirar } from './api'

const resposta = (status, corpo) => ({ ok: status < 400, status, json: async () => corpo })

afterEach(() => {
  vi.unstubAllGlobals()
  definirToken(null)
})

describe('api', () => {
  it('envia o token e renova a sessão uma vez quando recebe 401', async () => {
    definirToken('velho')
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(resposta(401, { detail: 'Sessão expirada.' }))
      .mockResolvedValueOnce(resposta(200, { access_token: 'novo', usuario: {} }))
      .mockResolvedValueOnce(resposta(200, { itens: [], total: 0 }))
    vi.stubGlobal('fetch', fetch)

    const dados = await api.get('/clientes', { busca: 'ana', tipo: null })

    expect(dados.total).toBe(0)
    expect(fetch.mock.calls[0][0].toString()).toContain('/api/clientes?busca=ana')
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer velho')
    expect(fetch.mock.calls[1][0]).toBe('/api/auth/refresh')
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer novo')
  })

  it('avisa quando a sessão não pode ser renovada', async () => {
    const expirou = vi.fn()
    quandoSessaoExpirar(expirou)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(resposta(401, {})).mockResolvedValueOnce(resposta(401, {})).mockResolvedValue(resposta(401, {})))
    await expect(api.get('/clientes')).rejects.toMatchObject({ status: 401 })
    expect(expirou).toHaveBeenCalled()
  })

  it('traduz erros de validação por campo', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(resposta(422, { detail: [{ loc: ['body', 'documento'], msg: 'Value error, CPF inválido' }] })),
    )
    await expect(api.post('/clientes', {})).rejects.toMatchObject({ status: 422, campos: { documento: 'CPF inválido' } })
  })
})
