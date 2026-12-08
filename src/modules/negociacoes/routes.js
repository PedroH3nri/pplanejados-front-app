export default [
  {
    path: '/negociacoes',
    name: 'negociacoes',
    component: () => import('./views/FunilView.vue'),
    meta: { acao: 'negociar', titulo: 'Negociação', menu: 'negociacoes' },
  },
]
