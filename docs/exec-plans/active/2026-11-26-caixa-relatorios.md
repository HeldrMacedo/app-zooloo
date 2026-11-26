---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/caixa-relatorios
tags: [tarefa, status/a-fazer, relatorios, financeiro]
---

# Caixa e relatórios do vendedor

O legado oferece caixa, guia de movimento do dia, jogo do dia, relatório de comissão e
fechamento manual do dia (`CaixaActivity`, `GuiaMovimentoActivity`, `JogoDiaActivity`,
`RelatorioComissaoActivity`, `FechamentoDiaManualActivity`, `RelatorioActivity`).
O app não tem nenhum relatório.

## Escopo

- Entra: **Caixa** — resumo do período (vendas, cancelamentos, prêmios pagos, comissão, saldo).
- Entra: **Guia de movimento / jogo do dia** — vendas do dia por extração/modalidade.
- Entra: **Comissão** — valores vindos do backend (nunca calculados no app).
- Entra: **Fechamento do dia** — se o negócio usar; ação no backend, comprovante impresso.
- Entra: impressão de todos os relatórios na térmica.
- Fora: relatórios administrativos (são do painel Adianti).

## Dependências

- Backend já tem `CaixaRestService::resumo` e `VendasJbRestService::relVendasJb` /
  `consultaVendasJb`. Conferir se cobrem caixa e guia de movimento.
- Comissão e fechamento do dia: provavelmente endpoints novos em `../zooloo`.
- Confirmar com o negócio quais relatórios o vendedor realmente usa.

## Critérios de Aceite

- [ ] Cada relatório mostra só valores do backend e imprime na térmica.
- [ ] Filtro de período com padrão "hoje".
- [ ] Fechamento do dia (se entrar) é idempotente e bloqueia nova venda conforme regra do backend.
- [ ] [[backend-zooloo]] atualizado.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Levantar com o negócio a lista de relatórios necessária.
2. [ ] Conferir contratos de `CaixaRestService::resumo` e `VendasJbRestService`.
3. [ ] Endpoints que faltarem no backend.
4. [ ] `services/relatorioService.ts` + testes.
5. [ ] Telas de caixa, movimento do dia e comissão.
6. [ ] Layout ESC/POS de relatório (reaproveitar o do pule).
7. [ ] Fechamento do dia, se aprovado.
8. [ ] Docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[backend-zooloo]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
