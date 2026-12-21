// Estilos do motor dos cômodos como dado: cores (papéis frente, interno, madeira, destaque) e as
// escolhas de cada peça, no estado final das rodadas aprovadas. Um estilo novo é uma entrada nova.
// Chaves de peça (o que falta usa a BASE):
//   painel/tampo/nicho/caixa: papel de cor da peça ('frente' | 'madeira' | 'destaque' | undefined = interno)
//   pux, puxGuarda: puxador das gavetas/portas e das folhas do guarda-roupa
//   mol: moldura das frentes (id do catálogo) ou null
//   ripaL, ripaV: ripas da cabeceira e do painel da TV; cabRaio: raio no topo da cabeceira
//   criados: 'suspenso' | 'metalon' | 'pes' | 'chao'; rack: idem; mesa: 'chapa' | 'metalon' | 'pernas' | 'lateral'
//   comp: 'chapa' | 'metalon'; paredeTv: null | 'tijolo' | 'cimento' (tijolo só quando o pedido marca tijolinho); pendentes: bool
export const BASE = { painel: 'frente', tampo: 'frente', nicho: 'frente', caixa: 'frente', pux: 'cava-reta', puxGuarda: 'perfil-al', mol: null, ripaL: 40, ripaV: 20, cabRaio: 0, criados: 'suspenso', rack: 'suspenso', mesa: 'chapa', comp: 'chapa', paredeTv: null, pendentes: false, metalon: false }

/** Famílias de estilo que o motor conhece, no estado final das rodadas. */
export const ESTILOS_MOTOR = {
  claro: { nome: 'Claro', cores: { frente: 'carvalho-claro', interno: 'carvalho-claro', metalon: false } },
  industrial: { painel: undefined, tampo: undefined, nicho: undefined, caixa: undefined, pux: 'alca-128', puxGuarda: 'alca-160', criados: 'metalon', rack: 'metalon', mesa: 'metalon', comp: 'metalon', paredeTv: 'cimento', pendentes: true, metalon: true, nome: 'Industrial', cores: { frente: 'grafite', interno: 'freijo', metalon: true } },
  americano: { pux: 'botao-30', puxGuarda: 'alca-160', mol: 'shaker-65', criados: 'chao', rack: 'chao', mesa: 'pernas', nome: 'Americano moderno', cores: { frente: 'branco-tx', interno: 'branco-tx', madeira: 'carvalho-natural', destaque: 'azul-marinho', tecido: 'linho', metalon: false }, cab: 'estofadaQuadro', painelTv: 'batten', molGuarda: 'shaker-65', destaque: ['criados', 'rack'], fechaEstante: 2, puxGav: 'alca-128', luzPiso: false, guardaVidro: false, corCab: 'tecido', cabSoCama: true, abajur: true, testeira: 'azul-marinho', gavetaSaia: true, estanteClassica: true, mesaEmbutida: true, prateleirasMesa: 1, fundoBranco: true, semFundoMesa: true, bancoPe: 'estofado' },
  japandi: { painel: 'madeira', tampo: 'madeira', nicho: 'madeira', caixa: 'madeira', pux: 'toque', puxGuarda: 'cava-reta', ripaL: 20, ripaV: 12, rack: 'chao', mesa: 'lateral', pendentes: true, nome: 'Japandi', cores: { frente: 'carvalho-claro', interno: 'off-white', madeira: 'carvalho-claro', destaque: 'linho', metalon: false }, cab: 'ripado', rackA: 420, mioloGuarda: 'palhinha-clara', guardaVidro: false, painelTv: 'ripado', corTv: undefined, fechaEstante: 1, tampoE: 40, puxGav: 'cava-reta', luzPiso: false, camaPlataforma: true, lanterna: true, tecidos: { 'ap-tapete': '#b3a791', 'ap-tapete2': '#c9bea9', 'ap-tecido': '#a99f8e' }, estradoCriados: true, tvSemPainel: true, rackLongo: true, compBaixo: true },
  organico: { painel: 'madeira', tampo: 'madeira', nicho: 'madeira', caixa: 'madeira', pux: 'meia-lua', puxGuarda: 'embutido-120', mol: 'arco', cabRaio: 300, criados: 'chao', rack: 'chao', mesa: 'lateral', nome: 'Orgânico moderno', cores: { frente: 'areia', interno: 'off-white', madeira: 'carvalho-natural', destaque: 'terracota', tecido: 'linho', metalon: false }, cab: 'estofada', cabSoCama: true, painelTv: 'liso', tvRaio: 600, corCab: 'tecido', molGuarda: 'cantos-redondos', destaque: ['rack'], tampoE: 40, fechaEstante: 2, luzPiso: false, guardaVidro: false, tecidos: { 'ap-tapete': '#c4ae90', 'ap-tapete2': '#e3d8c6', 'ap-tecido': '#cdbba2' }, corTv: 'frente', testeira: 'areia', abajur: true, arcoMesa: true, compBaixo: true, bancoPe: 'curvo' },
  midcentury: { painel: 'madeira', tampo: 'madeira', nicho: 'madeira', caixa: 'madeira', pux: 'meia-lua', puxGuarda: 'embutido-120', ripaL: 60, ripaV: 10, criados: 'pes', rack: 'pes', mesa: 'pes', pendentes: true, nome: 'Mid-century moderno', cores: { frente: 'off-white', interno: 'nogueira', madeira: 'nogueira', destaque: 'mostarda', metalon: false }, cab: 'ripado', painelTv: 'ripado', destaque: ['criados', 'rack'], molGuarda: 'frisos-horizontais', cabSoCama: true, fechaEstante: 2, puxGav: 'meia-lua', guardaVidro: false, cone: true, tecidos: { 'ap-cone': '#c79a3b', 'ap-tapete': '#b9a98d', 'ap-tapete2': '#d8ccb4' }, compParede: true, aparadorLongo: true },
  rustico: { nicho: 'madeira', caixa: 'interno', pux: 'alca-128', puxGuarda: 'alca-160', mol: 'shaker-65', ripaL: 160, ripaV: 8, criados: 'chao', rack: 'chao', mesa: 'lateral', paredeTv: 'cimento', pendentes: true, nome: 'Rústico contemporâneo', cores: { frente: 'cumaru', interno: 'off-white', madeira: 'cumaru', destaque: 'verde-salvia', metalon: false }, cab: 'tabuas', painelTv: 'tabuas', tampoE: 40, mioloGuarda: 'palhinha-natural', guardaVidro: false, destaque: ['rack'], fechaEstante: 2, puxGav: 'alca-128', tecidos: { 'ap-tapete': '#a8916b', 'ap-tapete2': '#cdbf9f', 'ap-tecido': '#8a7f68', puxador: '#2a2b2e', 'barra-met': '#2a2b2e' }, bancoPe: 'madeira', compTabuas: true },
}

/** Família do motor para um estilo do cadastro (padrão: claro). */
export const familiaDoEstilo = (estilo) => (ESTILOS_MOTOR[estilo?.familia] ? estilo.familia : ESTILOS_MOTOR[estilo?.id] ? estilo.id : 'claro')

/** Acabamento completo da família: a tabela dela sobre a base. */
export function acabamento(id) {
  return { ...BASE, ...(ESTILOS_MOTOR[id] || ESTILOS_MOTOR.claro) }
}
