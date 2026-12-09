export default [
  {
    path: '/entrar',
    name: 'entrar',
    component: () => import('./views/LoginView.vue'),
    meta: { publica: true, titulo: 'Entrar' },
  },
]

