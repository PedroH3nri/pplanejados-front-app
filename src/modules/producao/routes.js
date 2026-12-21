export default [
  {
    path: '/producao',
    name: 'producao',
    component: () => import('./views/ProducaoView.vue'),
    meta: { acao: 'ver_producao', titulo: 'Produção', menu: 'producao' },
  },
  {
    // (Pedro, 21/12) o QR da etiqueta abre aqui: a peça no móvel da ordem
    path: '/producao/peca/:ordem/:item/:peca',
    name: 'producao-peca',
    component: () => import('./views/PecaView.vue'),
    meta: { acao: 'ver_producao', titulo: 'Peça da ordem', menu: 'producao' },
  },
]
