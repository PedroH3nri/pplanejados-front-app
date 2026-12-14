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

