// Estilo da área de serviço como dado. Cores e puxadores vêm do estilo calibrado no quarto (mesma casa, mesma
// paleta); aqui entra o que é da lavanderia:
//   maquina: 'topo' | 'frontal' | 'torre' (na planta principal; as provas podem forçar pela hidráulica)
//   tanque: 'cuba' (inox embutida na pedra) | 'fazenda' (louça de frente aparente) | 'pedra' (tanque de pedra/concreto)
//   aereo: 'liso' | 'shaker' | 'ripado' | 'frisado' | 'destaque' (frentes na cor de acento)
//   personalidade: 'vidro' | 'ganchos' | 'metalon' | 'nicho' | 'prateleira' | 'arco' | 'tabua' (trecho sobre o tanque)
//   haste: 'inox' | 'metalon' | 'madeira'  ·  raio: cantos arredondados nas pontas expostas  ·  assinatura: o que o verificador cobra
import { acabamento } from '../comum/estilos.js'

export const BASE_LAVA = { maquina: 'topo', tanque: 'cuba', pedra: 'branco-dallas', aereo: 'liso', base: 'gavetas', personalidade: 'nicho', haste: 'inox', raio: 0, escuro: false, assinatura: [] }

export const ESTILOS_LAVA = {
  claro: { maquina: 'frontal', tanque: 'cuba', pedra: 'branco-dallas', aereo: 'liso', personalidade: 'vidro', assinatura: ['vidro'] },
  industrial: { maquina: 'torre', tanque: 'cuba', pedra: 'quartzo-cinza', aereo: 'liso', personalidade: 'metalon', haste: 'metalon', escuro: true, assinatura: ['metalon'] },
  americano: { maquina: 'topo', tanque: 'fazenda', pedra: 'carrara', aereo: 'shaker', personalidade: 'ganchos', assinatura: ['shaker', 'fazenda'] },
  japandi: { maquina: 'topo', tanque: 'cuba', pedra: 'quartzo', aereo: 'ripado', personalidade: 'nicho', haste: 'madeira', assinatura: ['ripado'] },
  organico: { maquina: 'topo', tanque: 'cuba', pedra: 'carrara', aereo: 'liso', personalidade: 'arco', raio: 150, assinatura: ['arco'] },
  midcentury: { maquina: 'topo', tanque: 'cuba', pedra: 'branco-dallas', aereo: 'destaque', personalidade: 'prateleira', haste: 'madeira', assinatura: ['destaque'] },
  rustico: { maquina: 'topo', tanque: 'pedra', pedra: 'sao-gabriel', aereo: 'shaker', personalidade: 'tabua', haste: 'madeira', assinatura: ['pedra'] },
}

// O que cada rodada de auto ajuste mudou no estilo (rodada 2 em diante, cumulativo).
export const PASSOS_LAVA = {}

/** Acabamento da lavanderia no estilo e na rodada n: cores e puxadores do quarto calibrado + a tabela da lavanderia. */
export function acabamentoLava(id, n = Infinity) {
  const q = acabamento(id)
  const passos = (PASSOS_LAVA[id] || []).slice(0, Math.max(0, n - 1))
  // r7 (Pedro): americano é todo branco; prateleira aberta, ganchos e haste na cor das frentes, nada de madeira solta
  const cores = n >= 7 && id === 'americano' ? { ...q.cores, madeira: q.cores.frente } : q.cores
  return Object.assign({ cores, pux: q.puxGav || q.pux, puxPorta: q.pux, mol: q.mol || null, testeiraCor: q.testeira || null, ripaL: q.ripaL, ripaV: q.ripaV }, BASE_LAVA, ESTILOS_LAVA[id] || {}, ...passos)
}
