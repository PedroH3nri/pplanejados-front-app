export default [
  {
    path: '/entrar',
    name: 'entrar',
    component: () => import('./views/LoginView.vue'),
    meta: { publica: true, titulo: 'Entrar' },
  },
]

// Tela de chegada enquanto o perfil não tem nenhuma tela no menu.
export const rotaInicio = {
  path: '/inicio',
  name: 'inicio',
  component: () => import('./views/InicioView.vue'),
  meta: { titulo: 'Início' },
}
