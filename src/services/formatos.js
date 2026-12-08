// Formatação de texto para a interface.

export function iniciais(nome) {
  const partes = String(nome ?? '').trim().split(/\s+/).filter(Boolean)
  if (!partes.length) return '?'
  return (partes[0][0] + (partes.length > 1 ? partes.at(-1)[0] : '')).toUpperCase()
}

const MOEDA = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// R$ 22.400 (sem centavos, como nos cards do funil).
export const moeda = (valor) => (valor === null || valor === undefined || valor === '' ? '' : MOEDA.format(Number(valor)).replace(/ /g, ' '))

// R$ 32,2 mil (resumo do funil).
export function mil(valor) {
  if (!valor) return '–'
  const texto = (Number(valor) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return `R$ ${texto} mil`
}

// 2026-12-09 → 09/12.
export const diaMes = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '')

// Dia de hoje no fuso de Brasília, em AAAA-MM-DD.
export const hojeIso = (agora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)

// "Hoje", "Ontem" ou 05/12.
export function diaRelativo(iso, agora = new Date()) {
  if (!iso) return '–'
  const hoje = hojeIso(agora)
  const ontem = hojeIso(new Date(agora.getTime() - 864e5))
  if (iso.slice(0, 10) === hoje) return 'Hoje'
  if (iso.slice(0, 10) === ontem) return 'Ontem'
  return diaMes(iso)
}

// Instante da API (UTC) → 05/12 · 14:12 no horário de Brasília.
export function quando(instante) {
  if (!instante) return ''
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(instante))
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]))
  return `${p.day}/${p.month} · ${p.hour}:${p.minute}`
}

// Só os dígitos do telefone, com 55 na frente, para o link do WhatsApp.
export const linkWhatsApp = (telefone) => `https://wa.me/55${String(telefone ?? '').replace(/\D/g, '')}`
