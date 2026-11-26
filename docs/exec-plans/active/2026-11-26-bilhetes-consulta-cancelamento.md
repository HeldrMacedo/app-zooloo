---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/bilhetes
tags: [tarefa, status/a-fazer, pos-venda]
---

# Bilhetes: listar, detalhe, reimpressão, cancelamento e últimas transações

Depois de vender, o vendedor não tem como consultar, reimprimir nem cancelar bilhetes no app.
O legado tem `ListarBilhetesActivity`, `FiltrarListagemBilhetesActivity`,
`DetalheBilheteActivity`, `UltimasTransacoesActivity`, `ConsultarCancelamentoBilheteActivity`,
`SolicitarCancelamentoActivity` e reimpressão (`reimpressaopule/`).

## Escopo

- Entra: lista de bilhetes do vendedor com filtro de período e situação
  (todos/ativos/cancelados/premiados) e paginação.
- Entra: detalhe do bilhete (sorteios, palpites, valores, situação) relido do backend.
- Entra: reimpressão (2ª via) marcada como tal no pule.
- Entra: cancelamento com motivo, respeitando as regras que o backend impõe (prazo, hora-limite).
- Entra: "Últimas transações" como atalho para os bilhetes do dia.
- Fora: consulta por QR/código de barras ([[2026-11-26-leitor-qrcode-pule]]), pagamento de
  prêmio ([[2026-11-26-pagamento-premio]]).

## Dependências

- Backend já tem `BilheteRestService::lista` (`data_inicio`, `data_fim`, `situacao`, `pagina`,
  `por_pagina`), `detalhe` (`bilhete_id`, `reimprimir=1`) e `cancelar` (`bilhete_id`,
  `data.motivo`). Conferir o formato da resposta antes de tipar.
- Decidir com o negócio se cancelamento é direto ou "solicitação" aprovada no admin (o legado
  tem os dois fluxos).

## Critérios de Aceite

- [ ] Lista paginada com filtros funcionando contra o backend real.
- [ ] Detalhe mostra só valores vindos do backend.
- [ ] Reimpressão imprime pule com indicação de 2ª via (térmica e compartilhamento por imagem).
- [ ] Cancelamento pede confirmação e motivo; erro do backend exibido sem cancelar localmente.
- [ ] Novas rotas acessíveis por um menu (aba ou drawer) — decisão de navegação registrada em [[fluxo-app]].
- [ ] [[backend-zooloo]] move `lista`, `detalhe` e `cancelar` para "Usado pelo app".
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Definir navegação para telas pós-venda (aba "Bilhetes" ou menu).
2. [ ] `services/bilheteService.ts` com `lista`, `detalhe`, `cancelar` via `apiCall` + testes.
3. [ ] Tela de lista com filtros e paginação.
4. [ ] Tela de detalhe com ações Reimprimir, Cancelar e Repetir (ação de [[2026-11-26-recursos-venda]]).
5. [ ] Marcar 2ª via no `utils/comprovante.ts`.
6. [ ] Atalho "Últimas transações" na home.
7. [ ] Testes + docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[backend-zooloo]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
