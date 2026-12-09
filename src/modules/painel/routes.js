export default [
  {
    path: '/painel',
    name: 'painel',
    component: () => import('./views/PainelView.vue'),
    meta: { titulo: 'Painel', menu: 'painel' },
  },
]
