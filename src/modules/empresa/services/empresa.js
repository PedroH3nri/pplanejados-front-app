// Dados fiscais da empresa (regime tributário).
import { api } from '@/services/api'

export const dadosFiscais = () => api.get('/empresa/fiscal')
export const salvarDadosFiscais = (dados) => api.put('/empresa/fiscal', dados)

export const REGIMES = [
  { valor: 'simples', rotulo: 'Simples Nacional', nota: 'ICMS, PIS e COFINS vão no DAS. ICMS por CSOSN.' },
  { valor: 'simples_excesso', rotulo: 'Simples Nacional com excesso de sublimite', nota: 'ICMS por CST, fora do DAS. PIS e COFINS no DAS.' },
  { valor: 'presumido', rotulo: 'Lucro Presumido', nota: 'ICMS por CST. PIS 0,65% e COFINS 3% destacados.' },
  { valor: 'real', rotulo: 'Lucro Real', nota: 'ICMS por CST. PIS 1,65% e COFINS 7,6% destacados, com crédito na compra.' },
]
export const regime = (valor) => REGIMES.find((r) => r.valor === valor) ?? REGIMES[0]

// Inteligência artificial (só gerente): a chave só entra; a API devolve apenas o final.
export const situacaoIa = () => api.get('/empresa/ia')
export const modelosIa = () => api.get('/empresa/ia/modelos')
export const trocarChaveIa = (chave) => api.put('/empresa/ia/chave', { chave })
export const removerChaveIa = () => api.delete('/empresa/ia/chave')
export const salvarParametrosIa = (dados) => api.put('/empresa/ia', dados)
export const CHAVE_API = /^sk-ant-[A-Za-z0-9_-]{20,250}$/
