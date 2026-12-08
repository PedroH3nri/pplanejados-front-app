export default [
  {
    path: '/clientes',
    name: 'clientes',
    component: () => import('./views/ClientesView.vue'),
    meta: { acao: 'ver_clientes', titulo: 'Clientes', menu: 'clientes' },
  },
]
