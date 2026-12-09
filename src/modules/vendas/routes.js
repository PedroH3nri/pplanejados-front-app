export default [
  {
    path: '/pagamentos',
    name: 'pagamentos',
    component: () => import('./views/PagamentosView.vue'),
    meta: { acao: 'ver_pagamentos', titulo: 'Pagamentos', menu: 'pagamentos' },
  },
]
