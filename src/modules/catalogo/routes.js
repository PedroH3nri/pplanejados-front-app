export default [
  {
    path: '/produtos',
    name: 'produtos',
    component: () => import('./views/ProdutosView.vue'),
    meta: { acao: 'ver_inventario', titulo: 'Produtos', menu: 'produtos' },
  },
  {
    path: '/categorias',
    name: 'categorias',
    component: () => import('./views/CategoriasView.vue'),
    meta: { acao: 'ver_inventario', titulo: 'Categorias', menu: 'categorias' },
  },
]
