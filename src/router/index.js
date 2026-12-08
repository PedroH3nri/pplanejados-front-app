import { createRouter, createWebHistory } from 'vue-router'
import montador from '@/modules/montador/routes.js'

// Cada módulo exporta suas rotas em src/modules/<modulo>/routes.js e é registrado aqui.
const routes = [...montador]

export default createRouter({ history: createWebHistory(), routes })
