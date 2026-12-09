import { createRouter, createWebHistory } from 'vue-router'
import LayoutSistema from '@/layouts/LayoutSistema.vue'
import agenda from '@/modules/agenda/routes'
import ajustes from '@/modules/ajustes/routes'
import avaliacoes from '@/modules/avaliacoes/routes'
import catalogo from '@/modules/catalogo/routes'
import clientes from '@/modules/clientes/routes'
import compras from '@/modules/compras/routes'
import estoque from '@/modules/estoque/routes'
import fornecedores from '@/modules/fornecedores/routes'
import montador from '@/modules/montador/routes'
import montagens from '@/modules/montagens/routes'
import negociacoes from '@/modules/negociacoes/routes'
import orcamentos from '@/modules/orcamentos/routes'
import painel from '@/modules/painel/routes'
import portfolio from '@/modules/portfolio/routes'
import producao from '@/modules/producao/routes'
import relatorios from '@/modules/relatorios/routes'
import usuarios from '@/modules/usuarios/routes'
import vendas from '@/modules/vendas/routes'
import { useSessaoStore } from '@/modules/usuarios/stores/sessao'
import { MENU, telasDasAcoes } from './menu'

// Cada módulo exporta suas rotas em src/modules/<modulo>/routes.js e é registrado aqui.
// Tela cheia (montador) fica fora do layout, mas continua exigindo login e a ação da rota.
const modulos = [...usuarios, ...painel, ...agenda, ...negociacoes, ...orcamentos, ...clientes, ...montador, ...vendas, ...catalogo, ...fornecedores, ...estoque, ...compras, ...producao, ...montagens, ...avaliacoes, ...portfolio, ...relatorios, ...ajustes]
const publicas = modulos.filter((r) => r.meta?.publica)
const telaCheia = modulos.filter((r) => r.meta?.telaCheia)
const internas = modulos.filter((r) => !r.meta?.publica && !r.meta?.telaCheia)

export const routes = [
  ...publicas,
  ...telaCheia,
  {
    path: '/',
    component: LayoutSistema,
    children: [{ path: '', name: 'raiz', redirect: () => paginaInicial() }, ...internas],
  },
  { path: '/:caminho(.*)*', redirect: '/' },
]

export function paginaInicial() {
  const sessao = useSessaoStore()
  return telasDasAcoes(MENU, sessao.acoes)[0]?.rota ?? '/painel'
}

export async function guardaDeRota(destino) {
  const sessao = useSessaoStore()
  await sessao.restaurar()
  const deveTrocar = Boolean(sessao.usuario?.deve_trocar_senha)
  if (destino.meta.publica) return sessao.usuario && destino.name === 'entrar' && !deveTrocar ? paginaInicial() : true
  if (!sessao.usuario) return { name: 'entrar', query: destino.fullPath === '/' ? {} : { voltar: destino.fullPath } }
  if (deveTrocar) return { name: 'entrar', query: { voltar: destino.fullPath } }
  if (destino.meta.acao && !sessao.pode(destino.meta.acao)) return paginaInicial()
  if (destino.meta.acoes && !destino.meta.acoes.every((a) => sessao.pode(a))) return paginaInicial()
  return true
}

const router = createRouter({ history: createWebHistory(), routes })
router.beforeEach(guardaDeRota)
router.afterEach((destino) => {
  document.title = destino.meta.titulo ? `${destino.meta.titulo} · Real` : 'Real · Gestão interna'
})

export default router
