# Módulo agenda

**Para que serve:** a Agenda da equipe. Mostra as visitas marcadas (medição, visita, apresentar projeto, montagem, entrega, outro compromisso) e os passos das montagens, por pessoa, e deixa marcar, confirmar, remarcar, registrar o que foi feito e a falta do cliente.

**Milestone:** App interno, fase 8 (Painel, relatórios, agenda e ajustes). Protótipo aprovado: Main.dc.html, tela Agenda da equipe e janelas Agendar visita e Visita.

## Telas

- `/agenda` (`AgendaView`, ação `ver_agenda`, item "Agenda da equipe" logo depois de Clientes):
  - vistas Dia (colunas = pessoas), Semana (seg a sáb) e Mês (até 3 por dia e "+N mais"; clicar no dia abre a vista do dia);
  - navegação ‹ Hoje ›, filtro por pessoa, cor por pessoa e verde para montagem;
  - horas das 7 às 18; montagens (sem hora) numa linha "Dia" no topo;
  - horário livre de hoje em diante mostra "+ Marcar" para quem tem `agendar`.
- `AgendarVisitaModal`: cliente, o quê, responsável (só o gerente escolhe), dia, hora, duração, lembrete e endereço.
- `VisitaModal`: situação, Como chegar (Google Maps), pedir confirmação no WhatsApp, Remarcar, Cliente confirmou, o que foi feito (obrigatório para marcar como feita), Cliente não compareceu, Cancelar visita, "Feito nesta visita" com os orçamentos ligados ("Não é desta visita") e "Novo orçamento desta visita".
- No orçamento (`OrcamentoView`), linha "Aberto na visita: …" com "Não é desta visita".

## Rotas da API

`GET /agenda?de&ate`, `POST /agenda/visitas`, `GET|PATCH /agenda/visitas/{id}`, `POST /agenda/visitas/{id}/confirmar|feita|faltou|cancelar`, `DELETE /agenda/visitas/{id}/orcamentos/{orc}`.

## Regras

- Horário sempre no fuso de Brasília; a tela manda o instante com `-03:00`.
- Visita de outra pessoa (para quem não é gerente) aparece só como "Ocupado" e não abre.
- Feita grava o relato no histórico do cliente (feito pelo back).

## Pendências

Cópia no Google Agenda de cada pessoa (precisa das credenciais OAuth do Google), aviso do lembrete no sino e no celular, "+ Fotos" na visita.

## Dependências

`clientes` (lista e endereços), `orcamentos` (novo orçamento da visita), `usuarios` (sessão e ações).
