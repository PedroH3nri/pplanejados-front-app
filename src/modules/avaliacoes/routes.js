export default [
  {
    path: '/avaliacoes',
    name: 'avaliacoes',
    component: () => import('./views/AvaliacoesView.vue'),
    meta: { acao: 'ver_site', titulo: 'Avaliações', menu: 'avaliacoes' },
  },
]
