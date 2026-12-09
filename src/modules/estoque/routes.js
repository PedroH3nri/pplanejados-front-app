export default [
  {
    path: '/estoque',
    name: 'estoque',
    component: () => import('./views/EstoqueView.vue'),
    meta: { acao: 'ver_inventario', titulo: 'Estoque', menu: 'estoque' },
  },
]
