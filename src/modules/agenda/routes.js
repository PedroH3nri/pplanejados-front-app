export default [
  {
    path: '/agenda',
    name: 'agenda',
    component: () => import('./views/AgendaView.vue'),
    meta: { acao: 'ver_agenda', titulo: 'Agenda da equipe', menu: 'agenda' },
  },
]
