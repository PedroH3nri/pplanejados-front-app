// Rotas do módulo montador: tela cheia, fora do layout do sistema.
export default [
  {
    path: '/montador',
    name: 'montador',
    component: () => import('./views/MontadorView.vue'),
    meta: { acao: 'usar_montador', titulo: 'Montador', telaCheia: true },
  },
]
