// Grupos de elementos: juntam peças para selecionar, copiar e travar juntas. Diferente do componente
// (cópias ligadas), a cópia de um grupo é independente. Grupo travado se move inteiro, mas nada dentro
// dele muda até destravar.

/** Grupo do elemento (ou null). */
export function grupoDe(projeto, id) {
  const gid = projeto.elementos.find((o) => o.id === id)?.grupo
  return gid ? (projeto.grupos || []).find((g) => g.id === gid) || null : null
}

/** Ids dos elementos do grupo. */
export const idsDoGrupo = (projeto, gid) => projeto.elementos.filter((o) => o.grupo === gid).map((o) => o.id)

/** Próximo id livre de grupo (g1, g2...). */
export function novoIdGrupo(projeto) {
  const n = (projeto.grupos || []).reduce((m, g) => Math.max(m, Number(/^g(\d+)$/.exec(g.id)?.[1] || 0)), 0)
  return `g${n + 1}`
}

/** Junta os elementos num grupo novo (saem do grupo antigo, que some se ficar vazio). */
export function agrupar(projeto, ids, nome) {
  const gid = novoIdGrupo(projeto)
  projeto.grupos = [...(projeto.grupos || []), { id: gid, nome: nome || `Grupo ${gid.slice(1)}`, travado: false }]
  for (const o of projeto.elementos) if (ids.includes(o.id)) o.grupo = gid
  limparVazios(projeto)
  return gid
}

/** Desfaz o grupo: os elementos ficam soltos. */
export function desagrupar(projeto, gid) {
  for (const o of projeto.elementos) if (o.grupo === gid) delete o.grupo
  limparVazios(projeto)
}

/** Tira da lista os grupos sem nenhum elemento. */
export function limparVazios(projeto) {
  const usados = new Set(projeto.elementos.map((o) => o.grupo).filter(Boolean))
  projeto.grupos = (projeto.grupos || []).filter((g) => usados.has(g.id))
}

/** Algum dos elementos está num grupo travado? Devolve esse grupo. */
export function travadoEntre(projeto, ids) {
  for (const id of ids) {
    const g = grupoDe(projeto, id)
    if (g?.travado) return g
  }
  return null
}
