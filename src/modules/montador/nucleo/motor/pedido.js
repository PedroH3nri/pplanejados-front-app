// Pedido do cliente: as perguntas de cada cômodo e como as respostas mudam a solicitação do motor.
// Resposta em branco fica no padrão das rodadas aprovadas (o que vem marcado como "padrão").

const CAMAS = { casal: { tipo: 'casal', largura: 1380, comprimento: 1880 }, queen: { tipo: 'queen', largura: 1580, comprimento: 1980 }, king: { tipo: 'king', largura: 1930, comprimento: 2030 } }
const GUARDA = { compacto: [1800, 2400], medio: [2400, 3200], grande: [3000, 3600] }
const TOALHAS = { 1: 40, 2: 60, 4: 120, 6: 180 }

const BANCADA_DA_SALA = { id: 'bancadaFormato', rotulo: 'Bancada baixa', opcoes: [['auto', 'Pela planta'], ['banco', 'Banco com gavetas'], ['canto', 'Banco em L no canto'], ['aparador', 'Aparador'], ['janela', 'Banco sob a janela'], ['corrida', 'Corrida na parede'], ['reta', 'Reta']], padrao: 'auto', dica: 'Pela planta, o motor escolhe entre assento, apoio e guardar conforme a parede. Um formato que não couber, ou que não combine com o estilo, volta para o que a planta escolhe.' }
const ESTANTE_DA_SALA = { id: 'estanteFormato', rotulo: 'Estante solta', opcoes: [['auto', 'Pela planta'], ['reta', 'Reta'], ['inteira', 'Na parede inteira'], ['canto', 'Em L no canto']], padrao: 'auto', dica: 'Um formato que não couber, ou que não combine com o estilo, volta para o que a planta escolhe.' }
const VINHOS_DA_SALA = { id: 'vinhosFormato', rotulo: 'Vinhos', opcoes: [['auto', 'Pelo estilo'], ['xis', 'Estante em X'], ['armario', 'Armário para vinhos']], padrao: 'auto' }
const TV = { id: 'tv', rotulo: 'TV', opcoes: [[43, '43"'], [50, '50"'], [55, '55"'], [65, '65"'], [75, '75"']] }

/** Perguntas por tipo de cômodo: id, rótulo, opções [valor, rótulo] e o valor padrão das rodadas. */
export const PERGUNTAS_DO_MOTOR = {
  cozinha: [
    { id: 'prioridade', rotulo: 'Prioridade do cômodo', opcoes: [['armazenamento', 'Armazenamento'], ['comodidade', 'Comodidade'], ['minimalismo', 'Minimalismo']], padrao: 'comodidade', dica: 'Armazenamento aproveita até acima da janela com armário. Comodidade usa nichos abertos. Minimalismo deixa a parede livre.' },
  ],
  quarto_casal: [
    { id: 'cama', rotulo: 'Cama', opcoes: [['casal', 'Casal 1,38'], ['queen', 'Queen 1,58'], ['king', 'King 1,93']], padrao: 'queen' },
    { id: 'camaFormato', rotulo: 'Cabeceira e criados', opcoes: [['auto', 'Pela planta'], ['reta', 'Dois criados'], ['inteira', 'Parede inteira'], ['comoda', 'Criado e cômoda'], ['ponte', 'Ponte com armário'], ['nicho', 'Cabeceira com nicho']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o que melhor aproveita a parede da cama. Um formato que não couber volta para o que a planta escolhe.' },
    { id: 'guarda_roupa', rotulo: 'Guarda-roupa', opcoes: [['compacto', 'Compacto'], ['medio', 'Médio'], ['grande', 'Grande']], padrao: 'medio', dica: 'Compacto a partir de 1,8 m, médio de 2,4 m, grande de 3,0 m.' },
    { id: 'guardaFormato', rotulo: 'Formato do guarda-roupa', opcoes: [['auto', 'Pela planta'], ['reta', 'Reto de correr'], ['inteira', 'Até a parede'], ['L', 'Em L no canto'], ['abrir', 'Portas de abrir'], ['tv', 'Com a TV no meio']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o formato que dá mais armário sem apertar a passagem. Um formato que não couber volta para o que a planta escolhe.' },
    { id: 'portaCanto', rotulo: 'Porta do canto', opcoes: [['igual', 'Igual às outras'], ['maior', 'Maior, 60 cm']], padrao: 'igual', dica: 'No guarda-roupa em L todas as portas têm a mesma largura. A do canto só fica maior quando o cliente pede.' },
    { id: 'mesa', rotulo: 'Mesa de trabalho', opcoes: [[true, 'Sim'], [false, 'Não']], padrao: true },
    { id: 'mesaFormato', rotulo: 'Formato da escrivaninha', opcoes: [['auto', 'Pela planta'], ['reta', 'Reta'], ['integrada', 'Junto do guarda-roupa'], ['corrida', 'Bancada corrida'], ['compacta', 'Compacta suspensa'], ['penteadeira', 'Penteadeira']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o formato que melhor aproveita a parede da mesa. Um formato que não couber volta para o que a planta escolhe.' },
    { id: 'estanteFormato', rotulo: 'Ao lado da escrivaninha', opcoes: [['auto', 'Pela planta'], ['reta', 'Estante de nichos'], ['torre', 'Estante até o teto'], ['prateleiras', 'Prateleiras sobre a mesa'], ['baixa', 'Banco baixo']], padrao: 'auto', dica: 'Fecha a sobra entre a escrivaninha e a parede. Um formato que não couber volta para o que a planta escolhe.' },
    { ...TV, padrao: 55 },
    { id: 'tvFormato', rotulo: 'Painel da TV', opcoes: [['auto', 'Pela planta'], ['compacta', 'Compacto'], ['parede', 'Parede inteira'], ['torre', 'Com torre'], ['rasa', 'Rack raso']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o formato que melhor aproveita a parede da TV. Um formato que não couber volta para o que a planta escolhe.' },
  ],
  sala: [
    { ...TV, padrao: 65 },
    { id: 'tvFormato', rotulo: 'Parede da TV', opcoes: [['auto', 'Pela planta'], ['parede', 'Estantes dos dois lados'], ['ponte', 'Armário em ponte sobre a TV'], ['lado', 'Estante de um lado só'], ['baixa', 'Rack corrido'], ['compacta', 'Só painel e rack']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o formato que melhor aproveita a parede da TV. Um formato que não couber, ou que não combine com o estilo, volta para o que a planta escolhe.' },
    BANCADA_DA_SALA,
    ESTANTE_DA_SALA,
    { ...VINHOS_DA_SALA, dica: 'Na sala de TV, o móvel dos vinhos só entra quando o cliente pede.' },
    { id: 'lugares', rotulo: 'Lugares', opcoes: [[4, '4'], [6, '6'], [8, '8']], padrao: 6 },
  ],
  sala_estar: [
    BANCADA_DA_SALA,
    { ...ESTANTE_DA_SALA, opcoes: [...ESTANTE_DA_SALA.opcoes, ['nicho', 'Com nicho de leitura']] },
    { ...VINHOS_DA_SALA, dica: 'Pelo estilo, o industrial leva a estante em X e o mid-century leva o armário, onde houver parede.' },
    { id: 'lugares', rotulo: 'Lugares', opcoes: [[4, '4'], [6, '6'], [8, '8']], padrao: 6 },
    { id: 'leitura', rotulo: 'Canto de leitura', opcoes: [[true, 'Sim'], [false, 'Não']], padrao: true },
  ],
  banheiro: [
    { id: 'pessoas', rotulo: 'Quem usa', opcoes: [[1, '1 pessoa'], [2, '2'], [4, '4'], [6, '6']], padrao: 4, dica: 'Muda quanto lugar fica para toalhas.' },
  ],
  home_office: [
    { id: 'pessoas', rotulo: 'Quem trabalha', opcoes: [[1, '1 pessoa'], [2, '2 pessoas']], padrao: 1 },
  ],
  quarto_infantil: [
    { id: 'pessoas', rotulo: 'Crianças', opcoes: [[1, '1'], [2, '2']], padrao: 1 },
    { id: 'bicama', rotulo: 'Bicama', opcoes: [[true, 'Sim'], [false, 'Não']], padrao: true, dica: 'Só com uma criança; com duas, são duas camas.' },
    { id: 'beliche', rotulo: 'Beliche', opcoes: [[false, 'Não'], [true, 'Sim']], padrao: false, dica: 'Beliche comprado pronto (madeira ou metal, não é marcenaria): as duas crianças dormem no lugar de uma cama e sobra espaço para o resto.' },
    { id: 'mesaFormato', rotulo: 'Formato da mesa', opcoes: [['auto', 'Pela planta'], ['reta', 'Reta'], ['L', 'Em L no canto'], ['corrida', 'Bancada corrida'], ['compacta', 'Compacta suspensa']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o formato que melhor aproveita o quarto. Um formato que não couber volta para a mesa reta.' },
    { id: 'guardaFormato', rotulo: 'Formato do guarda-roupa', opcoes: [['auto', 'Pela planta'], ['reta', 'De correr'], ['inteira', 'Até a parede'], ['mesa', 'Com a mesa embutida'], ['abrir', 'Portas de abrir']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o que melhor aproveita a parede. Um formato que não couber volta para o que a planta escolhe.' },
    { id: 'camaFormato', rotulo: 'Parede da cama', opcoes: [['auto', 'Pela planta'], ['reta', 'Painel e prateleira'], ['inteira', 'Painel na parede inteira'], ['canto', 'Prateleira em L no canto'], ['nichos', 'Nichos sobre a cama']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o que melhor aproveita a parede ao lado da cama. Um formato que não couber volta para o que a planta escolhe.' },
    { id: 'estanteFormato', rotulo: 'Estante de brinquedos', opcoes: [['auto', 'Pela planta'], ['reta', 'Com armário em cima'], ['banco', 'Com banco de leitura'], ['torre', 'Torre estreita'], ['baixa', 'Só a parte baixa']], padrao: 'auto', dica: 'Pela planta, o motor escolhe o que melhor aproveita a parede livre. Um formato que não couber volta para o que a planta escolhe.' },
    { id: 'altosFormato', rotulo: 'Armários altos', opcoes: [['auto', 'Pela planta'], ['reta', 'Separados'], ['ponte', 'Em ponte'], ['canto', 'Prateleiras em L']], padrao: 'auto', dica: 'Pela planta, o motor liga o armário sobre a bicama ao guarda-roupa ou à mesa, e dobra as prateleiras no canto da mesa em L. O que não couber avisa.' },
  ],
}
PERGUNTAS_DO_MOTOR.quarto_solteiro = PERGUNTAS_DO_MOTOR.quarto_infantil

/** O que o motor já decide sozinho em cada cômodo (o padrão aprovado nas rodadas). */
export const PADRAO_DO_MOTOR = {
  cozinha: 'Linha com cuba e cooktop, geladeira à mostra em vão com tampão, aéreos até o teto e vidro em sequência.',
  lavanderia: 'Máquina e tanque onde estão marcados na planta, coluna de limpeza, aéreos e varal de teto.',
  banheiro: 'Gabinete com gavetas sob a cuba, espelho com luz, nicho no box e toalheiro ao alcance.',
  lavabo: 'Bancada com cuba, espelho com luz e armário no canto ao lado da porta.',
}

const funcao = (sol, id) => sol.funcoes.find((f) => f.id === id)

/** Só as respostas conhecidas deste tipo (o resto fica de fora). */
export function respostasValidas(tipo, pedido) {
  const ps = PERGUNTAS_DO_MOTOR[tipo] || []
  return Object.fromEntries(ps.filter((q) => pedido && q.opcoes.some(([v]) => v === pedido[q.id])).map((q) => [q.id, pedido[q.id]]))
}

// item padrão que o cliente tirou (lista "sem" do pedido): a função do motor que some, por cômodo.
// "criados" não tira função: a cama fica sem criado.
const QUARTO = { cama: 'dormir', guarda_roupa: 'guardar_roupa' }
const FUNCAO_DO_ITEM = {
  quarto_casal: { ...QUARTO, tv: 'ver_tv' },
  quarto_infantil: { ...QUARTO, mesa: 'estudar', estante: 'brinquedos', brincar: 'brincar' },
}
FUNCAO_DO_ITEM.quarto_solteiro = FUNCAO_DO_ITEM.quarto_infantil
// cozinha: torre quente e lava-louças não são funções inteiras, são um ajuste dentro de "cozinhar" e de "lavar"
FUNCAO_DO_ITEM.cozinha = { torre: null, despensa: 'guardar', lava_loucas: null, comer: 'comer', personalidade: 'personalidade' }
const AJUSTE_DO_ITEM = {
  cozinha: {
    torre: (sol) => Object.assign(funcao(sol, 'cozinhar'), { torre: false }),
    lava_loucas: (sol) => Object.assign(funcao(sol, 'lavar'), { lava_loucas: 0 }),
  },
}

/** Itens padrão que o cliente tirou, só os que o motor deste cômodo conhece. */
export const itensTirados = (tipo, pedido) => {
  const f = FUNCAO_DO_ITEM[tipo] || {}
  return Array.isArray(pedido?.sem) ? pedido.sem.filter((id) => id in f || (id === 'criados' && 'cama' in f)) : []
}

/** Solicitação do motor com as respostas do pedido (sem resposta, a padrão; nunca muda a original). */
export function solicitacaoDoPedido(tipo, base, pedido) {
  const r = respostasValidas(tipo, pedido), ml = Number(pedido?.mesa_largura) || 0, sem = itensTirados(tipo, pedido)
  if (!Object.keys(r).length && !ml && !sem.length) return base
  const sol = structuredClone(base)
  for (const id of sem) {
    const dormir = funcao(sol, 'dormir')
    if (id === 'criados' && dormir) Object.assign(dormir, tipo === 'quarto_casal' ? { criados: { quantidade: 0 } } : { criado: false })
    else if (AJUSTE_DO_ITEM[tipo]?.[id]) AJUSTE_DO_ITEM[tipo][id](sol)
    else if (id !== 'criados') sol.funcoes = sol.funcoes.filter((f) => f.id !== FUNCAO_DO_ITEM[tipo][id])
  }
  // pedido livre: a largura da mesa dita pelo cliente vira o teto da busca (e o mínimo, se for menor)
  if (ml >= 1000 && ml <= 1800 && funcao(sol, 'trabalhar')) Object.assign(funcao(sol, 'trabalhar').mesa, { largura_max: ml, largura_min: Math.min(funcao(sol, 'trabalhar').mesa.largura_min, ml) })
  if (r.cama && funcao(sol, 'dormir')) funcao(sol, 'dormir').cama = { ...CAMAS[r.cama] }
  if (r.guarda_roupa && funcao(sol, 'guardar_roupa')) Object.assign(funcao(sol, 'guardar_roupa'), { largura_min: GUARDA[r.guarda_roupa][0], largura_desejada: GUARDA[r.guarda_roupa][1] })
  if (r.mesa === false) sol.funcoes = sol.funcoes.filter((f) => f.id !== 'trabalhar')
  if (r.tv && funcao(sol, 'ver_tv')) funcao(sol, 'ver_tv').polegadas = r.tv
  if (r.lugares && funcao(sol, 'sentar')) funcao(sol, 'sentar').lugares = r.lugares
  if (r.leitura === false) sol.funcoes = sol.funcoes.filter((f) => f.id !== 'ler')
  if (r.pessoas && tipo === 'banheiro') funcao(sol, 'guardar_toalhas').volume_l = TOALHAS[r.pessoas]
  if (r.prioridade) sol.prioridade = r.prioridade
  return sol
}

/** Planta do motor com o que o motor lê da planta (pessoas, bicama, beliche, formato da mesa, lavabo sem box). */
export function plantaDoPedido(tipo, planta, pedido) {
  const r = respostasValidas(tipo, pedido), pl = { ...planta }
  if (r.pessoas && tipo !== 'banheiro') pl.pessoas = r.pessoas
  if (r.bicama === false) pl.bicama = false
  if (r.beliche) pl.beliche = true
  if (r.mesaFormato && r.mesaFormato !== 'auto') pl.mesaFormato = r.mesaFormato
  if (r.tvFormato && r.tvFormato !== 'auto') pl.tvFormato = r.tvFormato
  if (r.bancadaFormato && r.bancadaFormato !== 'auto') pl.bancadaFormato = r.bancadaFormato
  if (r.guardaFormato && r.guardaFormato !== 'auto') pl.guardaFormato = r.guardaFormato
  if (r.camaFormato && r.camaFormato !== 'auto') pl.camaFormato = r.camaFormato
  if (r.estanteFormato && r.estanteFormato !== 'auto') pl.estanteFormato = r.estanteFormato
  if (r.vinhosFormato && r.vinhosFormato !== 'auto') pl.vinhosFormato = r.vinhosFormato
  if (r.altosFormato && r.altosFormato !== 'auto') pl.altosFormato = r.altosFormato
  if (r.guardaFormato === 'L' && r.portaCanto === 'maior') pl.portaCantoMaior = true
  if (tipo === 'quarto_casal' && r.guarda_roupa === 'compacto') pl.guardaCompacta = true
  if (tipo === 'lavabo' && pl.hidraulica?.box) {
    pl.hidraulica = { ...pl.hidraulica }
    delete pl.hidraulica.box
  }
  return pl
}
