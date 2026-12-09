export default [
  {
    path: '/producao',
    name: 'producao',
    component: () => import('./views/ProducaoView.vue'),
    meta: { acao: 'ver_producao', titulo: 'Produção', menu: 'producao' },
  },
]
