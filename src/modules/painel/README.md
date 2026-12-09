# Módulo painel

**Para que serve:** primeira tela do app interno (`/painel`, item Painel da barra lateral), para qualquer usuário logado. Mostra os números do mês, vendas por mês, funil de conversão, financeiro, produção e montagem, origens das vendas, vendedores, o que pede atenção e a agenda da semana.

**Milestone:** App interno, fase 8 (Painel, relatórios, agenda e ajustes).

## Telas

- `views/PainelView.vue`: blocos que aparecem conforme o que o back mandou (`GET /painel` já filtra pelas ações). Cada indicador, alerta e compromisso leva à tela que resolve.

## Serviços

- `services/painel.js`: carrega o painel e transforma em textos (variação contra o período anterior, escala do gráfico, funil, semanas, dia da agenda).

## Regras

- Vendedor vê só a própria carteira; margem só para quem vê custos; tabela de vendedores só para o gerente.
- O mês atual aparece mais claro no gráfico porque ainda não terminou.
- Sem `v-html`; textos da API só por interpolação.

## Dependências

`clientes` (rótulos de origem), `usuarios` (sessão).
