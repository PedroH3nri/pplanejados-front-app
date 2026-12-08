import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import LoginView from './LoginView.vue'

const resposta = (status, corpo) => ({ ok: status < 400, status, json: async () => corpo })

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
})
