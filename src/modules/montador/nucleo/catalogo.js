// Catálogo do montador. Começa com o do protótipo (o mesmo da semente do back) e, ao abrir o
// montador, é trocado pelo dos Cadastros do montador (aplicarCadastros), sem mudar quem o usa.

/** Modelo de puxador com os padrões do protótipo. */
const M = (id, nome, forma, o) => ({ id, nome, forma, contorno: 'retangulo', C: 120, H: 12, Pj: 30, furos: 0, prof: 0, inteiro: false, onde: 'centro', recuo: 40, preco: 0, unidade: 'un', codigo: '', ...o })

export const PUXADORES_PADRAO = [
  M('alca-160', 'Alça barra 160', 'sobreposto', { contorno: 'barra', C: 184, H: 12, Pj: 36, furos: 160, preco: 18.9, codigo: 'AL-160' }),
  M('alca-128', 'Alça barra 128', 'sobreposto', { contorno: 'barra', C: 150, H: 12, Pj: 34, furos: 128, preco: 15.5, codigo: 'AL-128' }),
  M('botao-30', 'Botão redondo 30', 'sobreposto', { contorno: 'redondo', C: 30, H: 30, Pj: 28, preco: 8.9, codigo: 'BT-30' }),
  M('perfil-al', 'Perfil de alumínio', 'perfil', { H: 24, Pj: 20, inteiro: true, onde: 'borda', recuo: 0, preco: 42, unidade: 'm', codigo: 'PF-24' }),
  M('embutido-120', 'Embutido retangular', 'embutido', { contorno: 'retangulo', C: 120, H: 40, prof: 12, onde: 'borda', recuo: 25, preco: 24.5, codigo: 'EB-120' }),
  M('meia-lua', 'Recorte meia-lua', 'recorte', { contorno: 'meia-lua', C: 120, H: 45, prof: 18, onde: 'borda', recuo: 0, preco: 8, codigo: 'USI-ML' }),
  M('cava-reta', 'Cava reta usinada', 'recorte', { contorno: 'retangulo', H: 30, prof: 12, inteiro: true, onde: 'borda', recuo: 0, preco: 22, unidade: 'm', codigo: 'USI-CV' }),
  M('rasgo-fresado', 'Rasgo fresado na frente', 'recorte', { contorno: 'retangulo', H: 20, prof: 10, inteiro: true, onde: 'borda', recuo: 70, preco: 24, unidade: 'm', codigo: 'USI-RF' }),
  M('toque', 'Sem puxador (fecho toque)', 'toque', { preco: 12, codigo: 'FT-01' }),
]
export const PUXADOR_PADRAO = 'alca-160'

/** Modelo de puxador do elemento no catálogo (padrão: alça 160). */
export function modeloPuxador(el, catalogo = PUXADORES_PADRAO) {
  return catalogo.find((m) => m.id === (el.puxModelo || PUXADOR_PADRAO)) || catalogo[0] || { forma: 'toque' }
}

/** Modelo de moldura da frente com os padrões (desenho, medidas, custo); o 3D sai das medidas. */
const MD = (id, nome, desenho, o) => ({ id, nome, desenho, larg: 65, prof: 4, perfil: 'reto', cantos: 'retos', raio: 0, vao: 20, filete: 10, sentido: 'vertical', canal: 8, passo: 30, margem: 0, miolo: false, usinagem: 38, pintar: true, codigo: '', ...o })

export const MOLDURAS_PADRAO = [
  MD('shaker-65', 'Shaker 65', 'quadro', { miolo: true, codigo: 'MD-SH65' }),
  MD('shaker-fino', 'Shaker fino 35', 'quadro', { larg: 35, perfil: 'chanfrado', miolo: true, codigo: 'MD-SH35' }),
  MD('quadro-duplo', 'Quadro duplo com filete', 'duplo', { larg: 55, vao: 25, filete: 10, usinagem: 52, codigo: 'MD-QD' }),
  MD('cantos-redondos', 'Quadro de cantos redondos', 'quadro', { larg: 60, cantos: 'redondos', raio: 60, usinagem: 48, codigo: 'MD-CR' }),
  MD('arco', 'Moldura em arco', 'quadro', { larg: 60, cantos: 'arco', usinagem: 65, codigo: 'MD-ARC' }),
  MD('ripado-vertical', 'Ripado vertical', 'canais', { canal: 8, passo: 30, usinagem: 70, codigo: 'MD-RPV' }),
  MD('frisos-horizontais', 'Frisos horizontais', 'canais', { sentido: 'horizontal', canal: 6, passo: 120, prof: 3, usinagem: 45, codigo: 'MD-FRH' }),
]
export const MOLDURA_PADRAO = 'shaker-65'

/** Modelo de moldura do elemento; móvel antigo (sem modelo) usa o shaker com as medidas guardadas nele. */
export function modeloMoldura(el, catalogo = MOLDURAS_PADRAO) {
  if (el.modeloMoldura) return el.modeloMoldura
  const m = el.molModelo && catalogo.find((x) => x.id === el.molModelo)
  return m || MD('', 'Shaker', 'quadro', { larg: el.molLarg || 65, prof: el.molProf || 4, perfil: el.molPerfil || 'reto', miolo: true })
}

/** A frente leva miolo (palhinha, vidro, perfurada) numa moldura de réguas? Só se o modelo aceita. */
export const temMiolo = (el) => el.frente === 'shaker' && !!el.molMiolo && el.molMiolo !== 'chapa' && modeloMoldura(el).miolo

/** Põe ou troca um modelo de moldura no catálogo (depois de salvar no cadastro). */
export function registrarMoldura(m) {
  const i = MOLDURAS_PADRAO.findIndex((x) => x.id === m.id)
  if (i >= 0) MOLDURAS_PADRAO.splice(i, 1, { ...MD(m.id, m.nome, m.desenho), ...m })
  else MOLDURAS_PADRAO.push({ ...MD(m.id, m.nome, m.desenho), ...m })
}

const T = (grupo, metal) => ([id, nome, g, tipo, base, veio]) => (metal ? { id, nome, grupo, tipo: g, base: tipo, veio: base, metal } : { id, nome, grupo: g, tipo, base, veio, metal: false })
export const TEXTURAS_PADRAO = [
  ['padrao', 'Cinza padrão', 'Sem textura', 'liso', '#cfcfcc', ''], ['branco-tx', 'Branco TX', 'Unicolor', 'liso', '#efeee9', ''], ['off-white', 'Off-white', 'Unicolor', 'liso', '#e9e3d6', ''],
  ['cinza-cristal', 'Cinza cristal', 'Unicolor', 'liso', '#b9bcbf', ''], ['cinza-fosco', 'Cinza fosco', 'Unicolor', 'liso', '#8e9196', ''], ['grafite', 'Grafite', 'Unicolor', 'liso', '#55585e', ''], ['preto-tx', 'Preto TX', 'Unicolor', 'liso', '#2b2b2d', ''],
  ['areia', 'Areia', 'Unicolor', 'liso', '#d6c6a8', ''], ['verde-salvia', 'Verde sálvia', 'Unicolor', 'liso', '#9fa98e', ''], ['azul-marinho', 'Azul-marinho', 'Unicolor', 'liso', '#2f3b50', ''], ['terracota', 'Terracota', 'Unicolor', 'liso', '#b26b4d', ''], ['mostarda', 'Mostarda', 'Unicolor', 'liso', '#c79a3b', ''],
  ['carvalho-claro', 'Carvalho claro', 'Madeirado', 'madeira', '#d8bf98', '#bf9f72'], ['carvalho-natural', 'Carvalho natural', 'Madeirado', 'madeira', '#c19a6b', '#a27a4c'],
  ['freijo', 'Freijó', 'Madeirado', 'madeira', '#b98a5a', '#976a3e'], ['teca', 'Teca', 'Madeirado', 'madeira', '#a8743f', '#87592c'], ['cumaru', 'Cumaru', 'Madeirado', 'madeira', '#8e5b36', '#6c4125'],
  ['nogueira', 'Nogueira', 'Madeirado', 'madeira', '#7a5538', '#5b3d27'], ['pinus', 'Pinus', 'Madeirado', 'madeira', '#e2c995', '#c9ab72'],
  ['linho', 'Linho', 'Tecido', 'linho', '#d9d2c3', '#bfb5a0'], ['tijolo-aparente', 'Tijolinho aparente', 'Revestimento', 'tijolo', '#9a5a40', '#d6cbbd'], ['cimento-queimado', 'Cimento queimado', 'Revestimento', 'concreto', '#8e8c88', '#7f7d79'], ['concreto', 'Concreto', 'Pedra e cimento', 'concreto', '#a9a7a2', '#8f8d88'],
  ['palhinha-natural', 'Palhinha natural', 'Miolo da moldura', 'palhinha', '#7d6646', '#eddcb6'], ['palhinha-clara', 'Palhinha clara', 'Miolo da moldura', 'palhinha', '#8d8677', '#f3eee2'], ['palhinha-preta', 'Palhinha preta', 'Miolo da moldura', 'palhinha', '#0f0f10', '#3a3836'], ['mdf-perfurado', 'Chapa perfurada', 'Miolo da moldura', 'perfurado', '#e8e5de', '#4d4a45'],
].map(T()).concat([
  ['aco-cinza', 'Aço cinza (padrão)', 'liso', '#8d8f93', ''], ['aco-preto', 'Aço preto fosco', 'liso', '#2a2b2e', ''], ['aco-branco', 'Aço branco', 'liso', '#e4e4e1', ''],
  ['aco-grafite', 'Aço grafite', 'liso', '#5d6168', ''], ['aco-escovado', 'Aço escovado', 'escovado', '#b5b8bc', '#9ea1a6'],
].map(T('Pintura do metalon', true)))

/** Tubos do metalon (estrutura e barra avulsa): recebem só a pintura do metalon, e nascem em aço cinza. */
export const PECAS_DE_METAL = new Set(['montante', 'travessa-fr', 'travessa-lat', 'quadro-met', 'barra-met'])
export const PINTURA_PADRAO = 'aco-cinza'

/** A textura é pintura do metalon? */
export const ehPintura = (tex) => !!TEXTURAS_PADRAO.find((t) => t.id === tex)?.metal

/** Peças de ferragem e acessório: não recebem textura de chapa. */
export const SEM_TEXTURA = new Set(['dobradica', 'tubo-cabide', 'suporte-cabide', 'trilho', 'trilho-correr', 'puxador', 'recorte', 'led', 'pistao'])

/** Elementos que não levam textura nenhuma (eletrodomésticos e itens da casa, como a cortina, e os pés). */
const SEM_MATERIAL = new Set(['aparelho', 'pes'])

/** Material da peça para a textura: 'metalon' (tubos), 'chapa' (MDF) ou null (item da casa, ferragem, pedra). */
export function materialDaPeca(p, el) {
  if (PECAS_DE_METAL.has(p.g)) return 'metalon'
  if (!el || SEM_MATERIAL.has(el.tipo) || el.mat === 'pedra' || SEM_TEXTURA.has(p.g) || p.aparelho) return null
  return /^(ap|rev)-/.test(p.g) || ['cuba', 'cooktop', 'queimador', 'rodabanca'].includes(p.g) ? null : 'chapa'
}

/** Material que a textura veste: pintura do metalon só no metalon, o resto só na chapa. */
export const materialDaTextura = (t) => (t?.metal ? 'metalon' : 'chapa')

/** Pedras do tampo (marmoraria parceira); preço por m² de exemplo, vem do cadastro na fase 6. */
export const PEDRAS = [
  { id: 'sao-gabriel', nome: 'Granito preto São Gabriel', base: '#2b2c2f', m2: 650 },
  { id: 'branco-dallas', nome: 'Granito branco Dallas', base: '#e6e2db', m2: 520 },
  { id: 'quartzo-cinza', nome: 'Quartzo cinza concreto', base: '#8c8a86', m2: 1650 },
  { id: 'carrara', nome: 'Mármore Carrara', base: '#eeeeec', m2: 1400 },
  { id: 'quartzo', nome: 'Quartzo branco', base: '#f6f5f1', m2: 1800 },
]

/** Troca, no lugar, o catálogo pelo dos cadastros; itens fora de linha ficam para abrir móveis antigos. */
export function aplicarCadastros({ texturas, puxadores, pedras, molduras } = {}) {
  if (molduras?.length) MOLDURAS_PADRAO.splice(0, MOLDURAS_PADRAO.length, ...molduras.map(({ tem_foto: _, ...m }) => ({ ...MD(m.id, m.nome, m.desenho), ...m })))
  if (texturas?.length) {
    const novas = texturas.map(({ id, nome, grupo, tipo, base, veio, metal, lamina, adicional, ativo }) => ({ id, nome, grupo, tipo, base, veio, metal, lamina: lamina || 'fina', adicional, ativo }))
    if (!novas.some((t) => t.id === 'padrao')) novas.unshift(TEXTURAS_PADRAO.find((t) => t.id === 'padrao'))
    TEXTURAS_PADRAO.splice(0, TEXTURAS_PADRAO.length, ...novas)
  }
  if (puxadores?.length) {
    const novos = puxadores.map(({ tem_foto: _, ...m }) => m)
    PUXADORES_PADRAO.splice(0, PUXADORES_PADRAO.length, ...novos)
  }
  if (pedras?.length) {
    const cor = Object.fromEntries(PEDRAS.map((p) => [p.id, p.base]))
    const novas = pedras.map((p) => ({ id: p.id, nome: p.nome, base: cor[p.id] || '#bdbab3', m2: p.preco_m2, recorte: p.recorte, ativo: p.ativo }))
    PEDRAS.splice(0, PEDRAS.length, ...novas)
  }
}

/** Só o que está em linha, para os seletores do montador. */
export const emLinha = (lista) => lista.filter((x) => x.ativo !== false)

/** Aparência das partes de aparelhos, cooktop e cuba (material, como a base das texturas). */
export const CORES_APARELHO = {
  cooktop: '#1c1d20', queimador: '#4a4c52', cuba: '#c9ced3', 'ap-corpo': '#c5c9ce', 'ap-porta': '#d6dadf', 'ap-escuro': '#26282c', 'ap-vidro': '#121316',
  'ap-inox': '#aeb3b9', 'ap-pe': '#1b1b1d', 'ap-madeira': '#9c7149', 'ap-luz': '#ffe2a6', 'ap-borracha': '#3b3d42', 'ap-visor': '#5ec8f2', 'ap-tecido': '#6d6a66',
  'ap-garrafa': '#2e4535', 'ap-lacre': '#7d2230', 'ap-papel': '#f3f1ec', 'ap-couro': '#9a6238', 'ap-tapete': '#4a4744', 'ap-tapete2': '#5b5753', 'ap-louca': '#f4f4f1', 'ap-concreto': '#a29d94', 'ap-cristal': '#dfe9ee', 'ap-espelho': '#cfd9df', 'ap-cortina': '#d8d0c2', 'ap-cesto': '#cdbfa6', 'ap-cesto2': '#b8a98e', 'rev-tijolo': '#9a5a40', 'rev-junta': '#cfc6b8', 'rev-cimento': '#8e8c88',
}

/** Tons do tijolinho (plaqueta): tijolo e junta próximos, como na parede de verdade (a junta não salta). */
export const TONS_TIJOLO = {
  claro: { nome: 'Claro (gesso)', tijolo: '#e6e1d8', junta: '#d3cdc2' },
  marrom: { nome: 'Marrom', tijolo: '#9a5a40', junta: '#86604e' },
  escuro: { nome: 'Escuro', tijolo: '#4a4441', junta: '#3a3533' },
}
export const TOM_TIJOLO_PADRAO = 'marrom'
const tomDoTijolo = (el) => TONS_TIJOLO[el?.tom] || TONS_TIJOLO[TOM_TIJOLO_PADRAO]

/** Aparelho em acabamento escuro (inox preto): corpo, porta e inox escurecidos. */
export const CORES_APARELHO_ESCURO = { 'ap-corpo': '#2e3035', 'ap-porta': '#35383d', 'ap-inox': '#45484e', 'ap-pe': '#141416' }

/** Cor de uma peça que não usa textura: parte de aparelho ou pedra do tampo. */
export function corFixa(p, el) {
  if (el.escuro && CORES_APARELHO_ESCURO[p.g]) return CORES_APARELHO_ESCURO[p.g]
  if (p.g === 'ap-cesto' && el.embutido) return CORES_APARELHO['ap-inox']
  if (p.g === 'rev-tijolo') return tomDoTijolo(el).tijolo
  if (p.g === 'rev-junta') return tomDoTijolo(el).junta
  if (CORES_APARELHO[p.g]) return CORES_APARELHO[p.g]
  const pedra = p.g === 'rodabanca' || p.g === 'saia' || (p.g === 'painel' && el.mat === 'pedra')
  return pedra ? (PEDRAS.find((x) => x.id === el.pedra) || PEDRAS[3]).base : undefined
}
