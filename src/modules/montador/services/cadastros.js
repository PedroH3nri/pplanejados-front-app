// Cadastros do montador na API: texturas, puxadores, pedras, mão de obra e margem, regras e permissões.
import { api } from '@/services/api'

const BASE = '/montador/cadastros'

export const listarCadastro = (tipo) => api.get(`${BASE}/${tipo}`)
export const salvarCadastro = (tipo, item) => api.put(`${BASE}/${tipo}/${item.id}`, item)
export const fotoCadastro = (tipo, id) => api.get(`${BASE}/${tipo}/${id}/foto`)
export const trocarFotoCadastro = (tipo, id, foto) => api.put(`${BASE}/${tipo}/${id}/foto`, { foto })
export const obterValores = () => api.get(`${BASE}/valores`)
export const salvarValores = (valores) => api.put(`${BASE}/valores`, valores)
export const listarRegras = () => api.get(`${BASE}/regras`)
export const listarPermissoes = () => api.get(`${BASE}/permissoes`)

export const FORMAS_PUXADOR = [
  { valor: 'sobreposto', rotulo: 'Sobreposto' },
  { valor: 'perfil', rotulo: 'Perfil' },
  { valor: 'embutido', rotulo: 'Embutido' },
  { valor: 'recorte', rotulo: 'Recorte na frente' },
  { valor: 'toque', rotulo: 'Sem puxador (toque)' },
]
export const CONTORNOS = [
  { valor: 'barra', rotulo: 'Barra' },
  { valor: 'redondo', rotulo: 'Redondo' },
  { valor: 'retangulo', rotulo: 'Retangular' },
  { valor: 'oblongo', rotulo: 'Oblongo' },
  { valor: 'meia-lua', rotulo: 'Meia-lua' },
]
export const DESENHOS_MOLDURA = [
  { valor: 'quadro', rotulo: 'Quadro (shaker)' },
  { valor: 'duplo', rotulo: 'Quadro duplo' },
  { valor: 'canais', rotulo: 'Canais' },
]
export const CANTOS_MOLDURA = [
  { valor: 'retos', rotulo: 'Retos' },
  { valor: 'redondos', rotulo: 'Arredondados' },
  { valor: 'arco', rotulo: 'Arco no topo' },
]
export const PERFIS_MOLDURA = [
  { valor: 'reto', rotulo: 'Reto' },
  { valor: 'chanfrado', rotulo: 'Chanfrado' },
  { valor: 'boleado', rotulo: 'Boleado' },
]
/** Veio da madeira no render (mapas de relevo e brilho do Poly Haven, CC0). */
export const LAMINAS = [
  { valor: 'fina', rotulo: 'Lâmina fina (veio reto e discreto)' },
  { valor: 'marcada', rotulo: 'Veio marcado (catedral)' },
]

export const TIPOS_TEXTURA = [
  { valor: 'liso', rotulo: 'Lisa' },
  { valor: 'madeira', rotulo: 'Madeirada (veio)' },
  { valor: 'linho', rotulo: 'Linho' },
  { valor: 'tijolo', rotulo: 'Tijolo' },
  { valor: 'concreto', rotulo: 'Concreto' },
  { valor: 'palhinha', rotulo: 'Palhinha' },
  { valor: 'perfurado', rotulo: 'Perfurada' },
  { valor: 'escovado', rotulo: 'Escovada' },
]
export const VALORES = [
  { chave: 'hora_marcenaria', rotulo: 'Hora da marcenaria', tipo: 'reais', uso: 'Mão de obra do custo' },
  { chave: 'hora_instalacao', rotulo: 'Hora de instalação', tipo: 'reais', uso: 'Mão de obra na obra' },
  { chave: 'usinagem_recorte', rotulo: 'Usinagem por recorte', tipo: 'reais', uso: 'Recortes de cooktop e cuba no MDF' },
  { chave: 'frete', rotulo: 'Frete por obra', tipo: 'reais', uso: 'Custo do móvel' },
  { chave: 'margem_padrao', rotulo: 'Margem padrão', tipo: 'pct', uso: 'Preço sugerido do móvel' },
  { chave: 'margem_minima', rotulo: 'Margem mínima do orçamento', tipo: 'pct', uso: 'Abaixo disso, aprovação do gerente' },
  { chave: 'desconto_maximo', rotulo: 'Desconto sem aprovação', tipo: 'pct', uso: 'Acima disso, aprovação do gerente' },
]

const rotulo = (lista, valor) => lista.find((o) => o.valor === valor)?.rotulo ?? valor
const mm = (n) => Number(n).toLocaleString('pt-BR')

/** Espessuras como texto ("15, 18 mm"). */
export const textoEspessuras = (lista) => (lista?.length ? `${lista.join(', ')} mm` : '–')

/** Espessuras digitadas ("15, 18") como lista de números. */
export function lerEspessuras(texto) {
  return [...new Set(String(texto).split(/[,;\s]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 100))].sort((a, b) => a - b)
}

/** Tipo do puxador para a tabela ("Sobreposto · barra", "Perfil · borda inteira"). */
export function tipoPuxador(p) {
  const detalhe = p.inteiro ? 'borda inteira' : rotulo(CONTORNOS, p.contorno).toLowerCase()
  return p.forma === 'toque' ? rotulo(FORMAS_PUXADOR, p.forma) : `${rotulo(FORMAS_PUXADOR, p.forma)} · ${detalhe}`
}

/** Desenho da moldura para a tabela ("Quadro (shaker) · arco no topo"). */
export function tipoMoldura(m) {
  const extra = m.desenho === 'canais' ? (m.sentido === 'horizontal' ? 'horizontais' : 'verticais') : m.cantos !== 'retos' ? rotulo(CANTOS_MOLDURA, m.cantos).toLowerCase() : ''
  return [rotulo(DESENHOS_MOLDURA, m.desenho), extra].filter(Boolean).join(' · ')
}

/** Medidas principais da moldura (quadro ou canal, rebaixo). */
export function medidasMoldura(m) {
  if (m.desenho === 'canais') return `canal ${mm(m.canal)} a cada ${mm(m.passo)} mm, rebaixo ${mm(m.prof)}`
  return `quadro ${mm(m.larg)} mm${m.desenho === 'duplo' ? `, filete ${mm(m.filete)}` : ''}, rebaixo ${mm(m.prof)}`
}

/** Medidas do puxador do jeito que o marceneiro fala (C, H, Pj, furos e prof, como no contrato). */
export function medidasPuxador(p) {
  if (p.forma === 'toque') return '–'
  if (p.forma === 'perfil') return `${mm(p.H)} × ${mm(p.Pj)} mm`
  if (p.forma === 'embutido') return `rebaixo ${mm(p.H)} mm`
  if (p.forma === 'recorte') return `${mm(p.H)} mm, ${mm(p.prof)} de fundo, a ${mm(p.recuo)} da borda`
  if (p.contorno === 'redondo') return `ø ${mm(p.C)} mm`
  return p.furos ? `${mm(p.furos)} entre furos, projeção ${mm(p.Pj)}` : `${mm(p.C)} × ${mm(p.H)} mm`
}

/** Id novo a partir do nome (minúsculas, sem acento), sem repetir os que existem. */
export function idDoNome(nome, existentes = []) {
  const base = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, '').slice(0, 34) || 'item'
  let id = base
  for (let n = 2; existentes.includes(id); n++) id = `${base}-${n}`
  return id
}

const CAMPOS_EMPRESA = { valorHora: 'hora_marcenaria', horaInstalacao: 'hora_instalacao', recorte: 'usinagem_recorte', frete: 'frete', margem: 'margem_padrao', minima: 'margem_minima' }

/** Valores da empresa no formato dos parâmetros de custo do montador (ignora os que faltam ou não são número). */
export function parametrosDaEmpresa(v) {
  const saida = {}
  for (const [chave, campo] of Object.entries(CAMPOS_EMPRESA)) {
    const n = v?.[campo] == null || v[campo] === '' ? NaN : Number(v[campo])
    if (Number.isFinite(n) && n >= 0) saida[chave] = n
  }
  return saida
}
