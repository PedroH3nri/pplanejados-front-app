export default [
  {
    path: '/ajustes',
    name: 'ajustes',
    component: () => import('./views/AjustesView.vue'),
    meta: { acao: 'editar_formas_pagamento', titulo: 'Ajustes', menu: 'ajustes' },
  },
]
