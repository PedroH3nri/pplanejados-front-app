// Quarto de exemplo do protótipo das regras dos elementos: planta com porta e janela, guarda-roupa
// em 3 módulos (como a IA e o "Montar móvel" entregam agora), agrupado, e uma cômoda que bate na porta.
import { emModulos } from '@/modules/montador/nucleo/modulos.js'
import { ESTILOS_PADRAO, pintar } from '@/modules/montador/nucleo/gerador/index.js'

const planta = {
  versao: 1, pe_direito: 2700, espessura: 150,
  cantos: [[0, 0], [3600, 0], [3600, 3200], [0, 3200]],
  aberturas: [
    { id: 'a1', parede: 3, tipo: 'porta', x: 1750, largura: 800, altura: 2100, peitoril: 0, lado: 'dir', abre: 'dentro' },
    { id: 'a2', parede: 1, tipo: 'janela', x: 1000, largura: 1200, altura: 1000, peitoril: 1100, lado: 'esq', abre: 'dentro' },
  ],
  alturas: {}, pilares: [], pontos: [], detalhes: [], moveis: [], internas: [], colunas: [],
}

// O guarda-roupa vem como a IA mandava antes (uma caixa de 3 colunas com interno) e vira 3 módulos.
let n = 2
const guardaRoupa = emModulos({
  id: 'e1', tipo: 'caixa', movel: 'm1', x: 1200, y: 0, z: 0, rot: 0, L: 2400, A: 2600, P: 600, e: 18, D: 2, N: 1, n: 6, R: 100,
  fundo: true, matCaixa: 'mdf', matPortas: 'mdf', puxModelo: 'perfil-al',
  interno: [{ tipo: 'cabideiro_gaveteiro', gavetas: 3 }, { tipo: 'cabideiro_longo' }, { tipo: 'prateleiras', n: 5 }],
}, () => `e${n++}`).map((m) => ({ ...m, grupo: 'g1' }))

const comoda = { id: `e${n++}`, tipo: 'gaveteiro', movel: 'm2', x: 0, y: 0, z: 1300, rot: 0, L: 450, A: 800, P: 800, e: 18, R: 100, G: 4, trilho: 'telescopico', fundo: true, matCaixa: 'mdf', matFrentes: 'mdf', puxModelo: 'perfil-al' }

// Estante de 3 colunas para testar o mapa dos vãos (coluna inteira, prateleiras por módulo, larguras).
const estante = { id: `e${n++}`, tipo: 'caixa', movel: 'm3', nome: 'Estante', x: 50, y: 0, z: 0, rot: 0, L: 1100, A: 2100, P: 350, e: 18, D: 2, N: 2, n: 0, R: 100, fundo: true, matCaixa: 'mdf', matPortas: 'mdf', puxModelo: 'perfil-al' }

const elementos = [...guardaRoupa, comoda, estante]
const estilo = ESTILOS_PADRAO[0]

export const QUARTO = {
  versao_esquema: 1,
  nome: 'Quarto do casal',
  moveis: [{ id: 'm1', nome: 'Guarda-roupa' }, { id: 'm2', nome: 'Cômoda' }, { id: 'm3', nome: 'Estante' }],
  grupos: [{ id: 'g1', nome: 'Guarda-roupa', travado: false }],
  amb: { L: 3600, P: 3200, A: 2700, vaoMin: 600, vaoCook: 650, planta },
  elementos,
  ov: pintar(elementos, estilo),
  ocultas: {},
}
