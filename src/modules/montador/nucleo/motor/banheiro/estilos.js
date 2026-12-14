// Estilo do banheiro como dado. Cores e puxadores vêm do estilo calibrado no quarto (mesma casa, mesma paleta);
// aqui entra o que é do banheiro:
//   cuba: 'embutir' | 'semi' | 'apoio' (redonda: bacia redonda)  ·  torneiraParede: torneira saindo da parede
//   bancada: 'longa' (vai até o canto) | 'compacta' (só o gabinete, flutuante)  ·  tampo: 'pedra' | 'madeira'
//   gabinete: 'gavetas' | 'shaker' | 'ripado' | 'metalon' | 'aberto' | 'curvo' | 'frisado'
//   espelho: { tipo: 'espelheira' | 'espelho', formato, moldura: 'nenhuma' | 'preta' | 'madeira', led }
//   guardar: ordem de preferência da peça de toalhas: 'torre' | 'aereoVaso' | 'prateleiras' | 'nicho'
//   parede: revestimento atrás da bancada ('cimento' | 'tijolo' | null)  ·  ripado: ripado atrás do vaso
//   metal: 'inox' | 'preto'  ·  assinatura: o que o verificador cobra do estilo
import { acabamento } from '../comum/estilos.js'

export const BASE_BANHO = { cuba: 'embutir', torneiraParede: false, bancada: 'longa', tampo: 'pedra', pedra: 'branco-dallas', gabinete: 'gavetas', espelho: { tipo: 'espelheira', formato: 'ret', moldura: 'nenhuma', led: true }, guardar: ['torre', 'aereoVaso', 'nicho'], parede: null, ripado: false, metal: 'inox', assinatura: [] }

export const ESTILOS_BANHO = {
  claro: { cubaModelo: 'retangular', cuba: 'embutir', bancada: 'longa', pedra: 'branco-dallas', gabinete: 'gavetas', espelho: { tipo: 'espelheira', formato: 'ret', moldura: 'nenhuma', led: true }, guardar: ['torre', 'aereoVaso'], assinatura: ['espelheira'] },
  industrial: { cubaModelo: 'quadrada', cuba: 'apoio', bancada: 'longa', pedra: 'quartzo-cinza', gabinete: 'metalon', espelho: { tipo: 'espelho', formato: 'redondo', moldura: 'preta', led: false }, guardar: ['prateleiras', 'torre'], parede: 'cimento', metal: 'preto', assinatura: ['metalon'] },
  americano: { cubaModelo: 'retangular', cuba: 'semi', cubaR4: 'embutir', bancada: 'longa', pedra: 'carrara', gabinete: 'shaker', espelho: { tipo: 'espelheira', formato: 'ret', moldura: 'madeira', led: false }, guardar: ['aereoVaso', 'torre'], assinatura: ['shaker'] },
  japandi: { cubaModelo: 'semiesfera', cuba: 'apoio', bancada: 'compacta', pedra: 'quartzo', tampo: 'madeira', gabinete: 'ripado', espelho: { tipo: 'espelho', formato: 'arredondado', moldura: 'nenhuma', led: true }, guardar: ['nicho', 'torre'], assinatura: ['ripado'] },
  organico: { cubaModelo: 'organica', cuba: 'apoio', cubaRedonda: true, bancada: 'longa', pedra: 'carrara', gabinete: 'curvo', espelho: { tipo: 'espelho', formato: 'organico', moldura: 'nenhuma', led: true }, guardar: ['nicho', 'torre'], ripado: true, assinatura: ['curvo'] },
  midcentury: { cubaModelo: 'retangular', cuba: 'embutir', bancada: 'longa', pedra: 'branco-dallas', gabinete: 'frisado', espelho: { tipo: 'espelho', formato: 'oval', moldura: 'madeira', led: false }, guardar: ['torre', 'aereoVaso'], assinatura: ['frisado'] },
  rustico: { cubaModelo: 'oval', cuba: 'apoio', bancada: 'longa', tampo: 'madeira', pedra: 'sao-gabriel', gabinete: 'aberto', espelho: { tipo: 'espelho', formato: 'arco', moldura: 'madeira', led: false }, guardar: ['prateleiras', 'torre'], torneiraParede: true, assinatura: ['madeira'] },
}

// O que cada rodada de auto ajuste mudou no estilo (rodada 2 em diante, cumulativo).
export const PASSOS_BANHO = {}

/** Acabamento do banheiro no estilo e na rodada n: cores e puxadores do quarto calibrado + a tabela do banheiro. */
export function acabamentoBanho(id, n = Infinity) {
  const q = acabamento(id)
  const passos = (PASSOS_BANHO[id] || []).slice(0, Math.max(0, n - 1))
  return Object.assign({ cores: q.cores, pux: q.puxGav || q.pux, puxPorta: q.pux, mol: q.mol || null, testeiraCor: q.testeira || null, ripaL: q.ripaL, ripaV: q.ripaV }, BASE_BANHO, ESTILOS_BANHO[id] || {}, ...passos)
}
