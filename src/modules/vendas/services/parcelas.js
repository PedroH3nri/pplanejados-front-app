// Regras de tela de Fechar venda e Pagamentos. As parcelas oficiais são geradas pelo back;
// a prévia segue a mesma regra: mês a mês a partir do 1º vencimento, centavos que sobram na última.
import { reais } from '@/modules/orcamentos/services/proposta'

export const TAMANHO_MAXIMO_COMPROVANTE = 5 * 1024 * 1024
export const TIPOS_COMPROVANTE = 'application/pdf,image/jpeg,image/png,image/webp'

// Mesmo dia nos meses seguintes; 31 vira o último dia dos meses mais curtos.
export function somarMeses(iso, meses) {
  const [ano, mes, dia] = iso.split('-').map(Number)
  const total = mes - 1 + meses
  const a = ano + Math.floor(total / 12)
  const m = (total % 12) + 1
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return `${a}-${String(m).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`
}

// Prévia das parcelas de todas as linhas, em ordem de vencimento.
export function gerarParcelas(linhas, formas) {
  const nome = (id) => formas.find((f) => f.id === id)?.nome ?? 'Forma'
  const saida = []
  linhas.forEach((l, i) => {
    const n = Math.max(1, l.parcelas)
    const centavos = Math.round(Number(l.valor || 0) * 100)
    const base = Math.floor(centavos / n)
    for (let k = 1; k <= n; k++) {
      const valor = (k === n ? centavos - base * (n - 1) : base) / 100
      const descricao = n === 1 ? `${nome(l.forma_id)} · à vista` : `${nome(l.forma_id)} · ${k} de ${n}`
      saida.push({ ordem: saida.length, linha: i, descricao, vencimento: l.vencimento ? somarMeses(l.vencimento, k - 1) : '', valor })
    }
  })
  return saida.sort((a, b) => a.vencimento.localeCompare(b.vencimento) || a.ordem - b.ordem)
}

// Até 6 linhas: as 5 primeiras, "… mais N" e a última (como no protótipo).
export function resumirParcelas(parcelas) {
  if (parcelas.length <= 6) return parcelas
  return [...parcelas.slice(0, 5), { ordem: -1, descricao: `… mais ${parcelas.length - 6} pagamentos`, vencimento: '', valor: null }, parcelas.at(-1)]
}

export const SITUACAO_PARCELA = {
  recebida: { rotulo: 'Recebida', classe: 'tag ok' },
  atrasada: { rotulo: 'Atrasada', classe: 'tag wn' },
  vence_hoje: { rotulo: 'Vence hoje', classe: 'tag ac' },
  vence_logo: { rotulo: 'Vence esta semana', classe: 'tag ac' },
  a_vencer: { rotulo: 'A vencer', classe: 'tag' },
}

// "Atrasada 3 dias", "Vence em 5 dias": o rótulo ganha a contagem quando ela ajuda.
export function rotuloParcela(parcela, hoje) {
  const base = SITUACAO_PARCELA[parcela.situacao] ?? SITUACAO_PARCELA.a_vencer
  const dias = Math.round((Date.parse(parcela.vencimento) - Date.parse(hoje)) / 86_400_000)
  if (parcela.situacao === 'atrasada') return { ...base, rotulo: `Atrasada ${-dias} ${dias === -1 ? 'dia' : 'dias'}` }
  if (parcela.situacao === 'vence_logo') return { ...base, rotulo: `Vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}` }
  return base
}

export const SITUACAO_VENDA = {
  aguardando_entrada: { rotulo: 'Aguardando entrada', classe: 'tag wn' },
  em_dia: { rotulo: 'Em dia', classe: 'tag ac' },
  atrasada: { rotulo: 'Parcela atrasada', classe: 'tag wn' },
  quitada: { rotulo: 'Quitada', classe: 'tag ok' },
}

export const SITUACAO_INDICACAO = {
  sem: { rotulo: 'Sem indicação', classe: 'tag' },
  espera_entrada: { rotulo: 'Espera a entrada', classe: 'tag' },
  liberada: { rotulo: 'Liberada para pagar', classe: 'tag ac' },
  paga: { rotulo: 'Paga', classe: 'tag ok' },
}

// Texto da indicação no cartão da venda: "Carla · 5% · a pagar".
export function textoIndicacao(venda) {
  if (venda.indicacao_situacao === 'sem') return 'Sem indicação'
  const pct = `${String(venda.indicacao_pct).replace('.', ',')}%`
  const quem = venda.indicador || 'Indicação'
  return `${quem} · ${pct} · ${reais(venda.indicacao)} · ${venda.indicacao_situacao === 'paga' ? 'paga' : 'a pagar'}`
}

// Confere o arquivo antes de mandar: só PDF ou imagem até 5 MB (o back confere de novo pelos bytes).
export function problemaDoComprovante(arquivo) {
  if (!arquivo) return ''
  if (!TIPOS_COMPROVANTE.split(',').includes(arquivo.type)) return 'O comprovante precisa ser PDF, JPEG, PNG ou WebP.'
  if (arquivo.size > TAMANHO_MAXIMO_COMPROVANTE) return 'O comprovante passa de 5 MB.'
  return ''
}
