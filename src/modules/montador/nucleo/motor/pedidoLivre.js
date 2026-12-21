// Pedido livre do cliente: o texto do jeito que ele falou vira itens do motor (sem IA). Procura as
// palavras de cada item e as medidas ditas junto; o que não reconhece volta como "não entendi".

/** Itens que o pedido livre reconhece em cada tipo de cômodo, com o rótulo e se o motor já monta. */
export const ITENS_LIVRES = {
  quarto_casal: [
    { id: 'cama', rotulo: 'Cama', detalhe: 'Queen 1,58 m', sempre: true },
    { id: 'criados', rotulo: 'Criados-mudos', detalhe: 'um de cada lado da cama', sempre: true },
    { id: 'guarda_roupa', rotulo: 'Guarda-roupa', detalhe: 'médio, 2,4 a 3,2 m', sempre: true },
    { id: 'tv', rotulo: 'TV', detalhe: '55" vista da cama', sempre: true },
    { id: 'mesa', rotulo: 'Mesa de trabalho', detalhe: '1,20 m com monitor e cadeira' },
    { id: 'banco', rotulo: 'Banco nos pés da cama', detalhe: 'nos pés da cama' },
    { id: 'poltrona', rotulo: 'Poltrona de leitura', detalhe: 'com luminária de piso', novo: true },
    { id: 'penteadeira', rotulo: 'Penteadeira', detalhe: 'tampo de 1,0 m, espelho e banqueta', novo: true },
    { id: 'comoda', rotulo: 'Cômoda', detalhe: '4 gavetas, 1,0 m', novo: true },
    { id: 'estante', rotulo: 'Estante de livros', detalhe: 'até 2,2 m, prateleiras abertas', novo: true },
    { id: 'espelho', rotulo: 'Espelho de corpo', detalhe: 'na parede, 0,6 × 1,6 m', novo: true },
    { id: 'tijolinho', rotulo: 'Parede de tijolinho', detalhe: 'a parede da TV inteira, do chão ao teto', acabamento: true },
  ],
}

/**
 * Itens que o motor já monta nos cômodos sem texto livre: cada um com o ✕ para tirar (pedido.sem).
 * O id é o mesmo do contrato do back (ItemDoPedido).
 */
export const ITENS_PADRAO = {
  quarto_infantil: [
    { id: 'cama', rotulo: 'Cama', detalhe: 'solteiro, com bicama se couber', sempre: true },
    { id: 'criados', rotulo: 'Criado-mudo', detalhe: 'ao lado da cabeceira', sempre: true },
    { id: 'guarda_roupa', rotulo: 'Guarda-roupa', detalhe: 'portas de correr, 1,5 a 1,8 m', sempre: true },
    { id: 'mesa', rotulo: 'Mesa de estudo', detalhe: 'a partir de 1,0 m, com mural', sempre: true },
    { id: 'estante', rotulo: 'Estante de brinquedos', detalhe: 'baixa, 0,8 a 1,2 m', sempre: true },
    { id: 'brincar', rotulo: 'Área de brincar', detalhe: 'piso livre de 1,2 × 1,2 m com tapete', sempre: true },
  ],
}
ITENS_PADRAO.quarto_solteiro = ITENS_PADRAO.quarto_infantil
ITENS_PADRAO.cozinha = [
  { id: 'torre', rotulo: 'Torre quente', detalhe: 'forno e micro na altura dos olhos; sem ela, forno sob o cooktop e micro no alto', sempre: true },
  { id: 'despensa', rotulo: 'Despenseiro', detalhe: 'coluna de 600 com porta inteira', sempre: true },
  { id: 'lava_loucas', rotulo: 'Lava-louças', detalhe: '60 cm, ao lado da cuba', sempre: true },
  { id: 'comer', rotulo: 'Lugar para comer', detalhe: 'ilha, península ou mesa, pelo estilo', sempre: true },
  { id: 'personalidade', rotulo: 'Adega ou canto do café', detalhe: 'adega sobre a geladeira ou nicho do café, pelo estilo', sempre: true },
  { id: 'tijolinho', rotulo: 'Parede de tijolinho', detalhe: 'entre a bancada e os aéreos, no lugar do revestimento do estilo', acabamento: true },
]

const POLEGADAS = [43, 50, 55, 65, 75]
const CAMAS = { casal: 'Casal 1,38 m', queen: 'Queen 1,58 m', king: 'King 1,93 m' }
const GUARDAS = { compacto: 'compacto, 1,8 a 2,4 m', medio: 'médio, 2,4 a 3,2 m', grande: 'grande, 3,0 a 3,6 m' }

/** Texto em minúsculas e sem acento, para comparar palavras. */
export const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const PALAVRAS = /cama|king|queen|casal|\btv\b|televis|guarda|armario|mesa|escrivaninha|office|trabalh|criado|cabeceira|banco|recamier|calcadeira|penteadeira|maquiagem|espelho|comoda|poltrona|cadeira|leitura|ler\b|estante|livro|sapateira|gaveta|correr|polegada|tijol/

/** Polegada da lista mais perto do número dito. */
const polegadaPerto = (n) => POLEGADAS.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a))

/** O texto pede para não ter o item (sem mesa, não quer mesa, não precisa de mesa)? Regex fixa por item. */
const SEM = '(sem|nao (quer|quero|querem|precisa|vai)( de| ter)?)\\s+(\\w+\\s){0,2}'
const NEGA = {
  tv: new RegExp(`${SEM}(tv|televis)`),
  mesa: new RegExp(`${SEM}(mesa|escrivaninha)`),
  cama: new RegExp(`${SEM}cama`),
  criados: new RegExp(`${SEM}(criado|mesa de cabeceira)`),
  guarda_roupa: new RegExp(`${SEM}(guarda.?roupa|armario)`),
}
const nega = (t, item) => NEGA[item].test(t)

/**
 * Lê o texto do pedido. Devolve as respostas para o motor (cama, guarda_roupa, tv, mesa,
 * mesa_largura), os itens reconhecidos com a descrição e os trechos que não entendeu.
 */
export function lerPedidoLivre(texto) {
  const t = semAcento(texto), respostas = {}, detalhes = {}
  if (/\bking\b/.test(t)) respostas.cama = 'king'
  else if (/queen/.test(t)) respostas.cama = 'queen'
  else if (/cama (de )?casal|casal padrao/.test(t)) respostas.cama = 'casal'
  if ((respostas.cama || /\bcama\b/.test(t)) && !nega(t, 'cama')) detalhes.cama = CAMAS[respostas.cama || 'queen']
  const tv = t.match(/\b(tv|televis\w*)\b[^.,;]*?(\d{2})|(\d{2})\s*(pol|polegadas|")[^.,;]*?\b(tv|televis)/)
  if (tv || /\btv\b|televis/.test(t)) {
    if (nega(t, 'tv')) respostas.tv = null
    else {
      const n = tv && Number(tv[2] || tv[3])
      if (n) respostas.tv = polegadaPerto(n)
      detalhes.tv = `${respostas.tv || 55}" vista da cama`
    }
  }
  if (/guarda.?roupa|armario/.test(t) && !/no lugar do (guarda.?roupa|armario)/.test(t) && !nega(t, 'guarda_roupa')) {
    respostas.guarda_roupa = /grande|enorme/.test(t) ? 'grande' : /pequen|compact/.test(t) ? 'compacto' : /medio/.test(t) ? 'medio' : undefined
    const extra = [/correr/.test(t) && 'portas de correr', /sapateira/.test(t) && 'sapateira', /gaveta/.test(t) && 'gaveteiro'].filter(Boolean)
    detalhes.guarda_roupa = GUARDAS[respostas.guarda_roupa || 'medio'] + (extra.length ? ` · ${extra.join(', ')}` : '')
  }
  if (/mesa (de trabalho|para trabalhar|de estudo|do computador)|escrivaninha|home office|trabalh/.test(t) && !nega(t, 'mesa')) {
    const m = t.match(/(?:mesa|escrivaninha|office)[^.;]*?(\d)[,.](\d{1,2})\s*m?\b/)
    if (m) respostas.mesa_largura = Math.min(1800, Math.max(1000, Math.round((Number(m[1]) + Number(`0.${m[2]}`)) * 10) * 100))
    detalhes.mesa = `${respostas.mesa_largura ? (respostas.mesa_largura / 1000).toFixed(2).replace('.', ',') : '1,20'} m com monitor e cadeira`
  }
  if (nega(t, 'mesa')) respostas.mesa = false
  if (/criado|mesa de cabeceira/.test(t) && !nega(t, 'criados')) detalhes.criados = 'um de cada lado da cama'
  if (/banco|recamier|calcadeira/.test(t)) detalhes.banco = 'nos pés da cama'
  if (/penteadeira|maquiagem/.test(t)) detalhes.penteadeira = 'tampo de 1,0 m, espelho e banqueta'
  if (/comoda/.test(t)) detalhes.comoda = '4 gavetas, 1,0 m'
  if (/poltrona|cadeira (de leitura|para ler|perto|proxim|na janela|junto)|leitura|\bler\b/.test(t)) detalhes.poltrona = /janela/.test(t) ? 'perto da janela, com luminária' : 'com luminária de piso'
  if (/tijol/.test(t) && !/sem (\w+ ){0,2}tijol|nao (quer|quero|querem)( \w+){0,2} tijol/.test(t)) detalhes.tijolinho = 'a parede da TV inteira, do chão ao teto'
  if (/estante|livro/.test(t)) detalhes.estante = 'até 2,2 m, prateleiras abertas'
  if (/espelho (de corpo|grande|inteiro)|espelho de chao/.test(t) || (/espelho/.test(t) && !detalhes.penteadeira)) detalhes.espelho = 'na parede, 0,6 × 1,6 m'
  const pedacos = String(texto || '').split(/[,.;\n]| e (?=uma? |o |a |um )/i).map((s) => s.trim()).filter((s) => s.length > 3)
  const duvida = pedacos.filter((s) => !PALAVRAS.test(semAcento(s)))
  const sem = ['cama', 'criados', 'guarda_roupa', 'tv'].filter((id) => nega(t, id))
  return { respostas, detalhes, duvida, sem }
}

/**
 * Pedido do motor a partir do texto lido: guarda o texto, os itens com prioridade (mantém a
 * prioridade que já tinham) e as respostas que o motor usa.
 */
export function pedidoDoTexto(tipo, texto, anterior = {}) {
  const { respostas, detalhes, sem: negados } = lerPedidoLivre(texto), validos = new Set((ITENS_LIVRES[tipo] || []).map((i) => i.id))
  const itens = Object.fromEntries(Object.keys(detalhes).filter((id) => validos.has(id)).map((id) => [id, anterior.itens?.[id] || 'obrigatoria']))
  const limpas = Object.fromEntries(Object.entries(respostas).filter(([, v]) => v !== undefined && v !== null))
  // com a mesa fora do texto, o pedido livre diz o que o quarto tem: sem mesa citada, sem mesa
  if (validos.has('mesa') && !itens.mesa) limpas.mesa = false
  // item padrão que o cliente tirou continua fora, a não ser que o texto volte a pedir; "sem TV" tira
  const sem = semDependentes([...(anterior.sem || []).filter((id) => !detalhes[id]), ...negados].filter((id) => validos.has(id)))
  for (const id of sem) { delete itens[id]; delete limpas[id] }
  return { texto: String(texto || '').slice(0, 600), itens, ...limpas, ...(sem.length ? { sem } : {}) }
}

/** Item que só existe com outro (criados e banco vêm com a cama). */
export const DEPENDE = { criados: 'cama', banco: 'cama' }

/** Lista "sem" sem repetição e com o que depende do item tirado (sem cama, sem criados). */
export function semDependentes(sem) {
  const s = new Set(sem)
  for (const [id, de] of Object.entries(DEPENDE)) if (s.has(de) && id !== 'banco') s.add(id)
  return [...s]
}

/** Itens do pedido que o motor põe depois do arranjo (poltrona, penteadeira...), com a prioridade. */
export function extrasDoPedido(pedido) {
  const extras = ['banco', 'poltrona', 'penteadeira', 'comoda', 'estante', 'espelho']
  return Object.entries(pedido?.itens || {}).filter(([id]) => extras.includes(id)).map(([id, peso]) => ({ id, peso }))
}

/** O cliente pediu parede de tijolinho? Sem o item, o estilo usa o revestimento dele (industrial: cimento queimado). */
export const pediuTijolinho = (pedido) => !!pedido?.itens?.tijolinho

/**
 * Pedido que o motor usa nos cômodos com pedido livre: a lista manda. Sem a mesa na lista, o
 * cômodo fica sem mesa, mesmo sem texto (a tela não mostra mesa nesse caso).
 */
export function pedidoEfetivo(tipo, pedido) {
  const ids = new Set((ITENS_LIVRES[tipo] || []).map((i) => i.id))
  if (!ids.has('mesa') || pedido?.itens?.mesa) return pedido
  const { mesa_largura: _, ...resto } = pedido || {}
  return { ...resto, mesa: false }
}

/** Só o que o cliente tirou do cômodo (sem mesa, sem os itens padrão da lista "sem"): vale mesmo quando o resto do pedido não cabe. */
export function soAsExclusoes(pedido) {
  const ex = { ...(pedido?.mesa === false ? { mesa: false } : {}), ...(pedido?.sem?.length ? { sem: [...pedido.sem] } : {}) }
  return Object.keys(ex).length ? ex : null
}

/** Resumo de uma linha do pedido para a barra lateral: quantos itens ficam e quantos o cliente tirou. */
export function resumoDoPedido(tipo, pedido) {
  const lista = ITENS_LIVRES[tipo] || ITENS_PADRAO[tipo] || []
  const sem = new Set(pedido?.sem || []), tirados = lista.filter((i) => i.sempre && sem.has(i.id)).length
  const ficam = lista.filter((i) => (i.sempre ? !sem.has(i.id) : pedido?.itens?.[i.id])).length
  const mexeu = tirados || Object.keys(pedido || {}).some((k) => k !== 'sem')
  if (!lista.length) return mexeu ? 'Com respostas do cliente' : 'Padrão do cômodo'
  if (!mexeu) return `Padrão do cômodo, ${ficam} ${ficam === 1 ? 'item' : 'itens'}`
  return `${ficam} ${ficam === 1 ? 'item' : 'itens'}${tirados ? ` · ${tirados} ${tirados === 1 ? 'tirado' : 'tirados'}` : ''}`
}
