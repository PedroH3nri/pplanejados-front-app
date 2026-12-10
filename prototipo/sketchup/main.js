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
import { QUARTO } from './quarto.js'

// Visualizador sem localStorage: guarda só em memória (o protótipo não salva nada).
try {
  window.localStorage.getItem('teste')
} catch {
  const mem = new Map()
  Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) } })
}

// Cadastros salvos no protótipo ficam só em memória (o modelo de moldura novo volta igual ao que foi enviado).
const salvos = new Map()
const json = (corpo) => Promise.resolve(new Response(JSON.stringify(corpo), { status: 200, headers: { 'Content-Type': 'application/json' } }))
const fetchOriginal = window.fetch.bind(window)
window.fetch = (url, opcoes = {}) => {
  const caminho = String(url instanceof Request ? url.url : url)
  if (!caminho.includes('/api/')) return fetchOriginal(url, opcoes)
  const cadastro = caminho.match(/\/montador\/cadastros\/(\w+)\/([\w-]+)$/)
  if (cadastro && opcoes.method === 'PUT') {
    const item = JSON.parse(opcoes.body || '{}')
    salvos.set(`${cadastro[1]}/${cadastro[2]}`, item)
    return json(item)
  }
  // Modelos de móvel em memória, no formato da API (id numérico, autor e data).
  if (caminho.includes('/montador/modelos')) {
    const id = Number(caminho.split('/').pop())
    if (opcoes.method === 'POST') { const m = { ...JSON.parse(opcoes.body), id: modelos.length + 1, autor: 'Protótipo', criado_em: new Date().toISOString() }; modelos.push(m); return json(m) }
    if (opcoes.method === 'DELETE') { modelos.splice(modelos.findIndex((m) => m.id === id), 1); return Promise.resolve(new Response(null, { status: 204 })) }
    return json(modelos)
  }
  return json([])
}
const modelos = []

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'montador', component: MontadorView },
    { path: '/estilos', name: 'estilos-montador', component: MontadorView },
    { path: '/orcamento/:id?', name: 'orcamento', component: MontadorView },
    { path: '/:x(.*)*', redirect: '/' },
  ],
})

const app = createApp({ render: () => h(RouterView) })
const pinia = createPinia()
app.use(pinia)
const sessao = useSessaoStore()
sessao.usuario = { nome: 'Protótipo', perfil: 'gerente', acoes: ['usar_montador', 'editar_cadastros'] }
sessao.verificada = true
useTemaStore()
app.use(router)
router.isReady().then(() => {
  app.mount('#app')
  window.__store = useProjetoStore()
  setTimeout(() => window.__store.abrir(QUARTO), 50)
})
