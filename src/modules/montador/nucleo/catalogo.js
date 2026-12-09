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

const T = (grupo, metal) => ([id, nome, g, tipo, base, veio]) => (metal ? { id, nome, grupo, tipo: g, base: tipo, veio: base, metal } : { id, nome, grupo: g, tipo, base, veio, metal: false })
export const TEXTURAS_PADRAO = [
  ['padrao', 'Cinza padrão', 'Sem textura', 'liso', '#cfcfcc', ''], ['branco-tx', 'Branco TX', 'Unicolor', 'liso', '#efeee9', ''], ['off-white', 'Off-white', 'Unicolor', 'liso', '#e9e3d6', ''],
  ['cinza-cristal', 'Cinza cristal', 'Unicolor', 'liso', '#b9bcbf', ''], ['cinza-fosco', 'Cinza fosco', 'Unicolor', 'liso', '#8e9196', ''], ['grafite', 'Grafite', 'Unicolor', 'liso', '#55585e', ''], ['preto-tx', 'Preto TX', 'Unicolor', 'liso', '#2b2b2d', ''],
  ['carvalho-claro', 'Carvalho claro', 'Madeirado', 'madeira', '#d8bf98', '#bf9f72'], ['carvalho-natural', 'Carvalho natural', 'Madeirado', 'madeira', '#c19a6b', '#a27a4c'],
  ['freijo', 'Freijó', 'Madeirado', 'madeira', '#b98a5a', '#976a3e'], ['teca', 'Teca', 'Madeirado', 'madeira', '#a8743f', '#87592c'], ['cumaru', 'Cumaru', 'Madeirado', 'madeira', '#8e5b36', '#6c4125'],
  ['nogueira', 'Nogueira', 'Madeirado', 'madeira', '#7a5538', '#5b3d27'], ['pinus', 'Pinus', 'Madeirado', 'madeira', '#e2c995', '#c9ab72'],
  ['linho', 'Linho', 'Tecido', 'linho', '#d9d2c3', '#bfb5a0'], ['tijolo-aparente', 'Tijolinho aparente', 'Revestimento', 'tijolo', '#9a5a40', '#d6cbbd'], ['cimento-queimado', 'Cimento queimado', 'Revestimento', 'concreto', '#8e8c88', '#7f7d79'], ['concreto', 'Concreto', 'Pedra e cimento', 'concreto', '#a9a7a2', '#8f8d88'],
  ['palhinha-natural', 'Palhinha natural', 'Miolo da moldura', 'palhinha', '#7d6646', '#eddcb6'], ['palhinha-clara', 'Palhinha clara', 'Miolo da moldura', 'palhinha', '#8d8677', '#f3eee2'], ['palhinha-preta', 'Palhinha preta', 'Miolo da moldura', 'palhinha', '#0f0f10', '#3a3836'], ['mdf-perfurado', 'Chapa perfurada', 'Miolo da moldura', 'perfurado', '#e8e5de', '#4d4a45'],
].map(T()).concat([
  ['aco-cinza', 'Aço cinza (padrão)', 'liso', '#8d8f93', ''], ['aco-preto', 'Aço preto fosco', 'liso', '#2a2b2e', ''], ['aco-branco', 'Aço branco', 'liso', '#e4e4e1', ''],
  ['aco-grafite', 'Aço grafite', 'liso', '#5d6168', ''], ['aco-escovado', 'Aço escovado', 'escovado', '#b5b8bc', '#9ea1a6'],
].map(T('Pintura do metalon', true)))

/** Peças de ferragem e acessório: não recebem textura de chapa. */
export const SEM_TEXTURA = new Set(['dobradica', 'trilho', 'trilho-correr', 'puxador', 'recorte', 'led', 'pistao'])

/** Pedras do tampo (marmoraria parceira); preço por m² de exemplo, vem do cadastro na fase 6. */
export const PEDRAS = [
  { id: 'sao-gabriel', nome: 'Granito preto São Gabriel', base: '#2b2c2f', m2: 650 },
  { id: 'branco-dallas', nome: 'Granito branco Dallas', base: '#e6e2db', m2: 520 },
  { id: 'quartzo-cinza', nome: 'Quartzo cinza concreto', base: '#8c8a86', m2: 1650 },
  { id: 'carrara', nome: 'Mármore Carrara', base: '#eeeeec', m2: 1400 },
  { id: 'quartzo', nome: 'Quartzo branco', base: '#f6f5f1', m2: 1800 },
]

/** Troca, no lugar, o catálogo pelo dos cadastros; itens fora de linha ficam para abrir móveis antigos. */
export function aplicarCadastros({ texturas, puxadores, pedras } = {}) {
  if (texturas?.length) {
    const novas = texturas.map(({ id, nome, grupo, tipo, base, veio, metal, adicional, ativo }) => ({ id, nome, grupo, tipo, base, veio, metal, adicional, ativo }))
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
  'ap-garrafa': '#2e4535', 'ap-lacre': '#7d2230', 'ap-papel': '#f3f1ec', 'ap-couro': '#9a6238', 'ap-tapete': '#4a4744', 'ap-tapete2': '#5b5753', 'rev-tijolo': '#9a5a40', 'rev-cimento': '#8e8c88',
}

/** Aparelho em acabamento escuro (inox preto): corpo, porta e inox escurecidos. */
export const CORES_APARELHO_ESCURO = { 'ap-corpo': '#2e3035', 'ap-porta': '#35383d', 'ap-inox': '#45484e', 'ap-pe': '#141416' }

/** Cor de uma peça que não usa textura: parte de aparelho ou pedra do tampo. */
export function corFixa(p, el) {
  if (el.escuro && CORES_APARELHO_ESCURO[p.g]) return CORES_APARELHO_ESCURO[p.g]
  if (CORES_APARELHO[p.g]) return CORES_APARELHO[p.g]
  const pedra = p.g === 'rodabanca' || p.g === 'saia' || (p.g === 'painel' && el.mat === 'pedra')
  return pedra ? (PEDRAS.find((x) => x.id === el.pedra) || PEDRAS[3]).base : undefined
}
