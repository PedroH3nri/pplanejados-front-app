export default [
  {
    path: '/montagens',
    name: 'montagens',
    component: () => import('./views/MontagensView.vue'),
    meta: { acao: 'ver_montagens', titulo: 'Montagens', menu: 'obras' },
  },
]
