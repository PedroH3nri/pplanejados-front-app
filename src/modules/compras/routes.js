export default [
  {
    path: '/compras',
    name: 'compras',
    component: () => import('./views/PedidosCompraView.vue'),
    meta: { acao: 'ver_inventario', titulo: 'Pedidos de compra', menu: 'compras' },
  },
  {
    path: '/compras/sugestoes',
    name: 'sugestoes',
    component: () => import('./views/SugestoesView.vue'),
    meta: { acao: 'ver_inventario', titulo: 'Sugestões de compra', menu: 'sugestoes' },
  },
]
