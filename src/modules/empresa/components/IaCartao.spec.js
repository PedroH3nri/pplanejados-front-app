import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import IaCartao from './IaCartao.vue'

vi.mock('@/components/global/feedback/confirmar', () => ({ confirmar: vi.fn(async () => true) }))

const CHAVE = 'sk-ant-api03-' + 'a'.repeat(40) + 'Q7xz'
const BASE = { origem: 'nenhuma', final: null, cadastrada_por: null, cadastrada_em: null, chave_ilegivel: false, cifra_pronta: true, modelo: null, modelo_padrao: 'claude-sonnet-5-5', limite_dia: null, limite_padrao: 30, usadas_hoje: 3, ultima_geracao: null }
const resposta = (corpo, status = 200) => ({ ok: status < 400, status, headers: new Headers({ 'content-type': 'application/json' }), json: async () => corpo, text: async () => JSON.stringify(corpo) })

function api(rotas) {
  const fetch = vi.fn(async (url, pedido = {}) => {
    const chave = `${pedido.method ?? 'GET'} ${String(url).replace(/^.*\/api/, '')}`
    const r = rotas[chave]
    return r?.headers instanceof Headers ? r : resposta(r ?? {})
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('IaCartao', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  it('testa e salva a chave nova sem mostrar a chave depois', async () => {
    const fetch = api({
      'GET /empresa/ia': BASE,
      'GET /empresa/ia/modelos': [{ id: 'claude-opus-5-5', nome: 'Claude Opus 5.5' }],
      'PUT /empresa/ia/chave': resposta({ ...BASE, origem: 'app', final: 'Q7xz', cadastrada_por: 'Pedro' }),
    })
    const w = mount(IaCartao, { attachTo: document.body })
    await flushPromises()
    expect(w.text()).toContain('Desligada, sem chave')
    await w.findAll('button').find((b) => b.text() === 'Cadastrar chave').trigger('click')
    await w.find('#ia-chave').setValue(CHAVE)
    await w.find('form').trigger('submit')
    await flushPromises()
    const put = fetch.mock.calls.find(([, p]) => p?.method === 'PUT')
    expect(JSON.parse(put[1].body)).toEqual({ chave: CHAVE })
    expect(w.text()).toContain('Ligada, chave do app')
    expect(w.text()).toContain('Q7xz')
    expect(w.html()).not.toContain('a'.repeat(40))
    expect(w.find('#ia-chave').exists()).toBe(false)
    w.unmount()
  })

  it('mostra a recusa da Anthropic e não fecha o formulário', async () => {
    api({
      'GET /empresa/ia': BASE,
      'GET /empresa/ia/modelos': [],
      'PUT /empresa/ia/chave': resposta({ detail: 'A Anthropic recusou essa chave. Nada foi salvo.' }, 400),
    })
    const w = mount(IaCartao, { attachTo: document.body })
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Cadastrar chave').trigger('click')
    await w.find('#ia-chave').setValue(CHAVE)
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('recusou')
    expect(w.find('#ia-chave').element.value).toBe('')
    w.unmount()
  })

  it('remove a chave depois de confirmar', async () => {
    const fetch = api({
      'GET /empresa/ia': { ...BASE, origem: 'app', final: 'Q7xz' },
      'GET /empresa/ia/modelos': [],
      'DELETE /empresa/ia/chave': { ...BASE, origem: 'servidor', final: 'Zz99' },
    })
    const w = mount(IaCartao, { attachTo: document.body })
    await flushPromises()
    await w.findAll('button').find((b) => b.text() === 'Remover chave').trigger('click')
    await flushPromises()
    expect(fetch.mock.calls.some(([, p]) => p?.method === 'DELETE')).toBe(true)
    expect(w.text()).toContain('Ligada, chave do servidor')
    w.unmount()
  })
})
