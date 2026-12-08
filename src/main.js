import { createApp } from 'vue'
import { createPinia } from 'pinia'
import '@fontsource-variable/manrope'
import './styles/tokens.css'
import './styles/base.css'
import App from './App.vue'
import router from './router'
import { quandoSessaoExpirar } from './services/api'
import { useSessaoStore } from './modules/usuarios/stores/sessao'
import { useTemaStore } from './stores/tema'

const app = createApp(App).use(createPinia())
useTemaStore()
app.use(router)

quandoSessaoExpirar(() => {
  useSessaoStore().encerrarLocal()
  const atual = router.currentRoute.value
  if (!atual.meta.publica) router.replace({ name: 'entrar', query: { voltar: atual.fullPath } })
})

app.mount('#app')
