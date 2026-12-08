// Formatação de texto para a interface.

export function iniciais(nome) {
  const partes = String(nome ?? '').trim().split(/\s+/).filter(Boolean)
  if (!partes.length) return '?'
  return (partes[0][0] + (partes.length > 1 ? partes.at(-1)[0] : '')).toUpperCase()
}
