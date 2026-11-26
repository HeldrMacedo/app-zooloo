---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 4
status: a-fazer
branch: feat/venda-idempotente
tags: [tarefa, status/a-fazer, venda, offline]
---

# Venda idempotente e política offline

O [[plano]] §5.5 e a Fase 4 preveem fila offline e confirmação idempotente. Hoje, se a rede
cai depois do `registrar`, o vendedor não sabe se o bilhete foi gravado e pode vender em dobro.

## Escopo

- Entra: chave de idempotência gerada no app por tentativa de venda e enviada no `registrar`;
  o backend devolve o mesmo bilhete se a chave já existir.
- Entra: ao falhar por rede/timeout, consultar o bilhete pela chave antes de permitir reenvio.
- Entra: decidir a política offline. Venda de aposta depende de `hora_limite` e limites
  calculados no servidor, então a recomendação é **não vender offline** — só bloquear com
  mensagem clara e recuperar o estado. Registrar a decisão em ADR.
- Fora: emitir bilhete sem resposta do servidor.

## Dependências

- Backend: coluna/índice de idempotência e lógica no `BilheteRestService::registrar` (`../zooloo`).
- [[autenticacao]] (comportamento offline da sessão).

## Critérios de Aceite

- [ ] Reenviar o mesmo carrinho após timeout não cria bilhete duplicado (teste no backend e no app).
- [ ] App sem rede mostra estado claro e não perde o carrinho.
- [ ] ADR em `docs/design-docs/adr/` com a política offline.
- [ ] [[backend-zooloo]] atualizado.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] ADR: venda offline sim/não e o motivo.
2. [ ] Backend: chave de idempotência no `registrar` + busca por chave.
3. [ ] App: gerar chave por tentativa, guardar até confirmação, reconsultar em erro de rede.
4. [ ] Persistir o carrinho entre reinícios do app (se a decisão exigir).
5. [ ] Testes de `apostaService` cobrindo timeout, retry e duplicidade.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[autenticacao]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
