// Solicitação padrão das rodadas aprovadas (as perguntas da fase 8 vão montar esta a partir do cliente).
export const SOLICITACAO = {
 "comodo": "lavanderia",
 "briefing": "Área de serviço de uma família de quatro, com máquina de lavar de 12 kg: a roupa anda num fluxo só (cesto, máquina, tanque, varal, bancada de dobrar), sabão e amaciante ao alcance da máquina, produtos perigosos atrás de porta e no alto, uma coluna para vassoura, rodo, balde, aspirador, escada e tábua de passar, varal de teto perto da janela e um ponto de personalidade do estilo. Água e esgoto da máquina e do tanque e o aquecedor a gás já estão na planta e não mudam.",
 "funcoes": [
  {
   "id": "lavar",
   "peso": "obrigatoria",
   "maquina": "topo",
   "frente_livre": 600
  },
  {
   "id": "tanque",
   "peso": "obrigatoria",
   "frente_livre": 600,
   "borda": 900
  },
  {
   "id": "secar",
   "peso": "obrigatoria",
   "varal": "teto"
  },
  {
   "id": "dobrar",
   "peso": "obrigatoria",
   "bancada_livre": 600
  },
  {
   "id": "guardar_produtos",
   "peso": "obrigatoria",
   "alto_e_fechado": true
  },
  {
   "id": "guardar_limpeza",
   "peso": "obrigatoria",
   "coluna": true,
   "vao_inteiro": 1500
  },
  {
   "id": "roupa_suja",
   "peso": "obrigatoria",
   "cesto": true
  },
  {
   "id": "cabides",
   "peso": "desejavel"
  },
  {
   "id": "personalidade",
   "peso": "desejavel"
  }
 ]
}
