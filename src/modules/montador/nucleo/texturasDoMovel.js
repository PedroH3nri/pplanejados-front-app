// Texturas do móvel em modal (protótipo aprovado pelo Pedro em 17/12): as peças da seleção viram partes por tipo
// (portas, frentes de gaveta, caixa, tampo, interno, rodapé e metalon), cada uma com a textura do seu material.
// Funções puras: o modal monta um rascunho e só no Aplicar as mudanças entram no projeto.
import { materialDaPeca, PINTURA_PADRAO, TEXTURAS_PADRAO } from './catalogo.js'
import { papelDaPeca } from './contraste.js'

/** Partes na ordem da tela; papeis vêm de papelDaPeca (contraste.js). */
export const PARTES = [
  { id: 'portas', nome: 'Portas', dica: 'portas de abrir, basculantes e de correr', material: 'chapa', papeis: ['porta'] },
  { id: 'gavetas', nome: 'Frentes de gaveta', dica: 'só as frentes', material: 'chapa', papeis: ['gaveta'] },
  { id: 'caixa', nome: 'Caixa por fora', dica: 'laterais e base', material: 'chapa', papeis: ['caixa', 'base'] },
  { id: 'tampo', nome: 'Tampo', dica: 'chapa de cima', material: 'chapa', papeis: ['tampo'] },
  { id: 'interno', nome: 'Interno', dica: 'prateleiras, divisórias, fundo e caixas das gavetas', material: 'chapa', papeis: ['interno', 'oculto'] },
  { id: 'rodape', nome: 'Rodapé', dica: 'rodapé e saia', material: 'chapa', papeis: ['rodape'] },
  { id: 'metalon', nome: 'Estrutura de metalon', dica: 'tubos e barras de metalon', material: 'metalon', papeis: [] },
]

/** Textura de quem não tem nenhuma escolhida: cinza padrão na chapa, aço cinza no metalon. */
export const texturaPadrao = (material) => (material === 'metalon' ? PINTURA_PADRAO : 'padrao')

/** Parte da peça (id de PARTES) ou null quando ela não leva textura. */
export function parteDaPeca(peca, el, pecasDoEl) {
  const material = materialDaPeca(peca, el)
  if (!material) return null
  if (material === 'metalon') return 'metalon'
  const papel = papelDaPeca(peca, el, pecasDoEl) || 'caixa'
  return PARTES.find((p) => p.papeis.includes(papel))?.id || 'caixa'
}

/** Textura que mais aparece na lista. */
function maisUsada(texs) {
  const conta = new Map()
  for (const t of texs) conta.set(t, (conta.get(t) || 0) + 1)
  return [...conta].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/** Partes das peças selecionadas, cada uma com as suas peças e a textura que mais aparece nelas. */
export function partesDaSelecao(pecas, elementos) {
  const porId = new Map(elementos.map((el) => [el.id, el]))
  const doEl = new Map()
  for (const p of pecas) doEl.set(p.el, [...(doEl.get(p.el) || []), p])
  const grupos = new Map()
  for (const p of pecas) {
    const id = parteDaPeca(p, porId.get(p.el), doEl.get(p.el))
    if (id) grupos.set(id, [...(grupos.get(id) || []), p])
  }
  return PARTES.filter((pt) => grupos.has(pt.id)).map((pt) => {
    const lista = grupos.get(pt.id)
    return { ...pt, pecas: lista, tex: maisUsada(lista.map((p) => p.tex || texturaPadrao(pt.material))) }
  })
}

/** Texturas que valem para o material da parte (chapa: as de chapa; metalon: só a pintura). */
export const texturasDaParte = (parte, lista = TEXTURAS_PADRAO) => lista.filter((t) => t.ativo !== false && (parte.material === 'metalon') === !!t.metal)

/** Mudanças do rascunho para o projeto: { chave da peça: textura, ou null para voltar ao padrão }. */
export function mudancasDoRascunho(partes, rascunho) {
  const mudancas = {}
  for (const pt of partes) {
    const tex = rascunho[pt.id]
    if (!tex || tex === pt.tex) continue
    for (const p of pt.pecas) mudancas[`${p.el}/${p.id}`] = tex === texturaPadrao(pt.material) ? null : tex
  }
  return mudancas
}
