import { createRouter, createWebHistory } from 'vue-router'

// Cada módulo exporta suas rotas em src/modules/<modulo>/routes.js e é registrado aqui.
const routes = []

export default createRouter({ history: createWebHistory(), routes })
