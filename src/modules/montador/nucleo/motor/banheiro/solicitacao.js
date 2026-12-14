// Solicitação padrão das rodadas aprovadas (as perguntas da fase 8 vão montar esta a partir do cliente).
export const SOLICITACAO = {
 "comodo": "banheiro",
 "briefing": "Banheiro social de uma família de quatro: lavar o rosto e escovar os dentes com folga, guardar toalhas, papel e produtos de higiene e limpeza sem nada à mostra na bancada, espelho com luz boa, nicho no box para os frascos, toalha ao alcance de quem sai do banho e um ponto de personalidade do estilo. A hidráulica (esgoto da cuba e do vaso, ralo do box) já está na planta e não muda.",
 "funcoes": [
  {
   "id": "lavar",
   "peso": "obrigatoria",
   "cuba": true,
   "frente_livre": 600
  },
  {
   "id": "espelho",
   "peso": "obrigatoria",
   "luz": true
  },
  {
   "id": "guardar_higiene",
   "peso": "obrigatoria",
   "gavetas": true
  },
  {
   "id": "guardar_toalhas",
   "peso": "obrigatoria",
   "volume_l": 120
  },
  {
   "id": "nicho_box",
   "peso": "obrigatoria"
  },
  {
   "id": "toalha_box",
   "peso": "obrigatoria"
  },
  {
   "id": "personalidade",
   "peso": "desejavel"
  }
 ]
}
