// Protótipo navegável do montador "no jeito do SketchUp": monta só a tela do montador,
// sem API (as chamadas a /api respondem vazio) e com um móvel de exemplo aberto.
import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import '@/styles/tokens.css'
import '@/styles/base.css'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { useTemaStore } from '@/stores/tema'
import { useProjetoStore } from '@/modules/montador/stores/projeto.js'
import MontadorView from '@/modules/montador/views/MontadorView.vue'
import EXEMPLO from './exemplo.json'

// Visualizador sem localStorage: guarda só em memória (o protótipo não salva nada).
try {
  window.localStorage.getItem('teste')
} catch {
  const mem = new Map()
  Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) } })
}

const fetchOriginal = window.fetch.bind(window)
window.fetch = (url, opcoes) => {
  const caminho = String(url instanceof Request ? url.url : url)
  if (caminho.includes('/api/')) return Promise.resolve(new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  return fetchOriginal(url, opcoes)
}

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'montador', component: MontadorView },
    { path: '/:x(.*)*', redirect: '/' },
  ],
})

const app = createApp({ render: () => h(RouterView) })
const pinia = createPinia()
app.use(pinia)
const sessao = useSessaoStore()
sessao.usuario = { nome: 'Protótipo', perfil: 'gerente', acoes: ['usar_montador'] }
sessao.verificada = true
useTemaStore()
app.use(router)
router.isReady().then(() => {
  app.mount('#app')
  setTimeout(() => useProjetoStore().abrir(EXEMPLO), 50)
})
