import { RELATORIOS } from './services/relatorios'

// Uma rota por relatório (o menu marca o item certo) e /relatorios abre o primeiro liberado.
export default [
  {
    path: '/relatorios',
    name: 'relatorios',
    component: () => import('./views/RelatoriosView.vue'),
    meta: { acao: 'ver_relatorios', titulo: 'Relatórios', menu: 'relatorios' },
  },
  ...RELATORIOS.map((r) => ({
    path: `/relatorios/${r.chave}`,
    name: `rel-${r.chave}`,
    component: () => import('./views/RelatoriosView.vue'),
    props: { chave: r.chave },
    meta: { acao: 'ver_relatorios', acoes: r.acoes, titulo: r.titulo, menu: `rel-${r.chave}` },
  })),
]
