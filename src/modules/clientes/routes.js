export default [
  {
    path: '/clientes',
    name: 'clientes',
    component: () => import('./views/ClientesView.vue'),
    meta: { acao: 'ver_clientes', titulo: 'Clientes', menu: 'clientes' },
  },
  {
    path: '/clientes/:id',
    name: 'cliente',
    component: () => import('./views/ClienteView.vue'),
    props: true,
    meta: { acao: 'ver_clientes', titulo: 'Cliente', menu: 'clientes' },
  },
]
