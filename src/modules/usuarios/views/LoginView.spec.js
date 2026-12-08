import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import LoginView from './LoginView.vue'

const resposta = (status, corpo, cabecalhos = {}) => ({ ok: status < 400, status, json: async () => corpo, headers: new Headers(cabecalhos) })

async function montar(caminho) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/entrar', component: LoginView },
      { path: '/:x(.*)*', component: { template: '<div />' } },
    ],
  })
  router.push(caminho)
  await router.isReady()
  return { w: mount(LoginView, { global: { plugins: [router] } }), router }
}

describe('LoginView', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('entra e nunca volta para fora do sistema', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(resposta(200, { access_token: 't', usuario: { nome: 'A', acoes: [] } })))
    const { w, router } = await montar('/entrar?voltar=//site-malicioso.com')
    await w.find('input[type=email]').setValue('a@b.com')
    await w.find('input[type=password]').setValue('senha-forte-123')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/')
    vi.unstubAllGlobals()
  })

  it('mostra o erro da API e limpa a senha', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(resposta(401, { detail: 'E-mail ou senha incorretos.' })))
    const { w } = await montar('/entrar')
    await w.find('input[type=email]').setValue('a@b.com')
    await w.find('input[type=password]').setValue('errada')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role=alert]').text()).toBe('E-mail ou senha incorretos.')
    expect(w.find('input[type=password]').element.value).toBe('')
    vi.unstubAllGlobals()
  })

  it('avisa quantas tentativas faltam e trava depois de 5 erros', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(resposta(401, { detail: 'E-mail ou senha incorretos.' }, { 'X-Tentativas-Restantes': '3' }))
      .mockResolvedValueOnce(resposta(429, { detail: 'Muitas tentativas.' }, { 'Retry-After': '600' }))
    vi.stubGlobal('fetch', fetch)
    const { w } = await montar('/entrar')
    await w.find('input[type=email]').setValue('a@b.com')
    await w.find('input[type=password]').setValue('errada')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role=alert]').text()).toContain('Mais 3 tentativas')
    await w.find('input[type=password]').setValue('errada')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role=alert]').text()).toContain('Acesso travado por 15 minutos.')
    expect(w.find('button[type=submit]').element.disabled).toBe(true)
    vi.unstubAllGlobals()
  })

  it('no primeiro acesso pede uma senha própria antes de entrar', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(resposta(200, { access_token: 't', usuario: { nome: 'Marcos Lima', acoes: [], deve_trocar_senha: true } }))
      .mockResolvedValueOnce(resposta(204, null))
    vi.stubGlobal('fetch', fetch)
    const { w, router } = await montar('/entrar')
    await w.find('input[type=email]').setValue('marcos@b.com')
    await w.find('input[type=password]').setValue('dada-pelo-gerente-1')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Crie sua senha')
    expect(w.text()).toContain('Marcos')
    expect(w.find('#senha-atual').exists()).toBe(false)
    await w.find('#nova-senha').setValue('minha-senha-2026')
    await w.find('#repetir-senha').setValue('minha-senha-2026')
    await w.find('form').trigger('submit')
    await flushPromises()
    const [, pedido] = fetch.mock.calls[1]
    expect(JSON.parse(pedido.body)).toEqual({ senha_atual: 'dada-pelo-gerente-1', nova_senha: 'minha-senha-2026' })
    expect(router.currentRoute.value.fullPath).toBe('/')
    vi.unstubAllGlobals()
  })
})
