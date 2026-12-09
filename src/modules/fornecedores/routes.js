export default [
  {
    path: '/fornecedores',
    name: 'fornecedores',
    component: () => import('./views/FornecedoresView.vue'),
    meta: { acao: 'ver_inventario', titulo: 'Fornecedores', menu: 'fornecedores' },
  },
  {
    path: '/fornecedores/:id',
    name: 'fornecedor',
    component: () => import('./views/FornecedorView.vue'),
    props: true,
    meta: { acao: 'ver_inventario', titulo: 'Fornecedor', menu: 'fornecedores' },
  },
]
