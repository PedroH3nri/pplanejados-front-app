export default [
  {
    path: '/portfolio',
    name: 'portfolio',
    component: () => import('./views/PortfolioView.vue'),
    meta: { acao: 'ver_site', titulo: 'Portfólio do site', menu: 'portfolio' },
  },
]
