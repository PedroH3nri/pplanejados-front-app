export default [
  {
    path: '/orcamentos',
    name: 'orcamentos',
    component: () => import('./views/OrcamentosView.vue'),
    meta: { acao: 'ver_orcamentos', titulo: 'Orçamentos', menu: 'orcamentos' },
  },
  {
    path: '/orcamentos/:id',
    name: 'orcamento',
    component: () => import('./views/OrcamentoView.vue'),
    props: true,
    meta: { acao: 'ver_orcamentos', titulo: 'Orçamento', menu: 'orcamentos' },
  },
]
