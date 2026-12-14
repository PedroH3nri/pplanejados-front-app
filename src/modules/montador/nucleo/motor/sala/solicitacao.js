// Solicitações padrão da sala: com TV e de estar (sem TV), as mesmas das rodadas aprovadas.
export const SOLICITACAO = {
 "comodo": "sala_tv",
 "briefing": "Sala de TV de uma família de quatro que vê filme junta e recebe amigos: TV de 65 polegadas vista do sofá, lugar para 6 pessoas, mesa de centro e apoio para copo ao lado de quem senta, lugar para guardar livros, jogos e objetos, uma bancada comprida e baixa ao lado do sofá e um ponto de personalidade (bar ou livros). Sala de TV não tem canto de leitura (ele é da sala de estar).",
 "funcoes": [
  {
   "id": "ver_tv",
   "peso": "obrigatoria",
   "polegadas": 65
  },
  {
   "id": "sentar",
   "peso": "obrigatoria",
   "lugares": 6,
   "sofa": {
    "largura_min": 2200,
    "largura_boa": 2800
   }
  },
  {
   "id": "apoiar",
   "peso": "obrigatoria",
   "mesa_centro": true,
   "mesas_laterais": true
  },
  {
   "id": "guardar",
   "peso": "obrigatoria",
   "estante_min": 1200
  },
  {
   "id": "bancada_baixa",
   "peso": "desejavel"
  },
  {
   "id": "personalidade",
   "peso": "desejavel",
   "opcoes": [
    "bar",
    "livros"
   ]
  }
 ]
}
export const SOLICITACAO_ESTAR = {
 "comodo": "sala_estar",
 "briefing": "Sala de estar de uma família de quatro que recebe amigos: sem TV. O intuito é a conversa e acomodar as pessoas com conforto: 6 a 8 lugares frente a frente (sofá com poltronas ou em L com poltrona), ninguém a mais de 2,4 m de quem conversa, mesa de centro ao alcance de todos e apoio para copo ao lado de quem senta, pufes ou banco para visita, um canto de leitura perto da janela, um aparador ou bar para servir, guardar livros e objetos, luz indireta e uma parede de foco do estilo (painel e quadro) no lugar da TV.",
 "funcoes": [
  {
   "id": "sentar",
   "peso": "obrigatoria",
   "lugares": 6,
   "lugares_bom": 8,
   "conversa": "frente a frente, até 2,4 m",
   "sofa": {
    "largura_min": 2200,
    "largura_boa": 2800
   }
  },
  {
   "id": "apoiar",
   "peso": "obrigatoria",
   "mesa_centro": true,
   "mesas_laterais": true
  },
  {
   "id": "foco",
   "peso": "obrigatoria",
   "opcoes": ["painel do estilo", "quadro"]
  },
  {
   "id": "guardar",
   "peso": "desejavel",
   "estante_min": 1200
  },
  {
   "id": "bancada_baixa",
   "peso": "desejavel"
  },
  {
   "id": "ler",
   "peso": "desejavel",
   "poltrona": true,
   "luminaria": true
  },
  {
   "id": "personalidade",
   "peso": "desejavel",
   "opcoes": ["bar", "livros"]
  }
 ]
}
