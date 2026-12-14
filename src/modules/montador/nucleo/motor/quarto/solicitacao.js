// Solicitação padrão do quarto de casal: a mesma das rodadas aprovadas.
export const SOLICITACAO = {
  "comodo": "quarto_casal",
  "briefing": "Casal; os dois trabalham em casa alguns dias por semana. Querem guardar toda a roupa atrás de portas, ver TV deitados e ter uma mesa de verdade para trabalhar.",
  "estilo": "claro",
  "funcoes": [
    { "id": "dormir", "peso": "obrigatoria", "cama": { "tipo": "queen", "largura": 1580, "comprimento": 1980 }, "criados": { "quantidade": 2, "largura_min": 400 } },
    { "id": "guardar_roupa", "peso": "obrigatoria", "largura_min": 2400, "largura_desejada": 3200, "portas": "correr" },
    { "id": "ver_tv", "peso": "obrigatoria", "polegadas": 55, "de_onde": "cama" },
    { "id": "trabalhar", "peso": "obrigatoria", "mesa": { "largura_min": 1200, "profundidade": 600 }, "monitor": true, "cadeira": true }
  ]
}
