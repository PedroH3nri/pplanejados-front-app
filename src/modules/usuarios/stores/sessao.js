import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { definirToken, renovarSessao } from '@/services/api'
import { entrar, sair, trocarSenha as pedirTrocaDeSenha } from '../services/usuarios'

// Quem está logado e o que pode fazer (as ações vêm do back, a mesma matriz das rotas).
export const useSessaoStore = defineStore('sessao', () => {
  const usuario = ref(null)
  const verificada = ref(false)

  const perfil = computed(() => usuario.value?.perfil ?? null)
  const acoes = computed(() => usuario.value?.acoes ?? [])

  const pode = (acao) => acoes.value.includes(acao)

  async function login(email, senha) {
    const dados = await entrar(email, senha)
    definirToken(dados.access_token)
    usuario.value = dados.usuario
    verificada.value = true
  }

  async function trocarSenha(atual, nova) {
    await pedirTrocaDeSenha(atual, nova)
    if (usuario.value) usuario.value = { ...usuario.value, deve_trocar_senha: false }
  }

  async function restaurar() {
    if (verificada.value) return usuario.value
    const dados = await renovarSessao()
    usuario.value = dados?.usuario ?? null
    verificada.value = true
    return usuario.value
  }

  async function logout() {
    try {
      await sair()
    } finally {
      encerrarLocal()
    }
  }

  function encerrarLocal() {
    definirToken(null)
    usuario.value = null
  }

  return { usuario, perfil, acoes, verificada, pode, login, trocarSenha, restaurar, logout, encerrarLocal }
})
