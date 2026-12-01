---
created: 2026-11-26
updated: 2026-12-01
fase: Fase 4
status: concluido
branch: feat/venda-idempotente
tags: [tarefa, status/concluido, venda, offline]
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

- [x] Reenviar o mesmo carrinho após timeout não cria bilhete duplicado (teste no backend e no app).
- [x] App sem rede mostra estado claro e não perde o carrinho.
- [x] ADR em `docs/design-docs/adr/` com a política offline.
- [x] [[backend-zooloo]] atualizado.
- [x] `npm run check` verde

## Subtarefas

1. [x] ADR: venda offline sim/não e o motivo.
2. [x] Backend: chave de idempotência no `registrar` + busca por chave.
3. [x] App: gerar chave por tentativa, guardar até confirmação, reconsultar em erro de rede.
4. [x] Persistir o carrinho entre reinícios do app (se a decisão exigir).
5. [x] Testes de `apostaService` cobrindo timeout, retry e duplicidade.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[autenticacao]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-01: concluído na branch `feat/venda-idempotente` dos dois repos.
  - Decisão em [ADR-001](../../design-docs/adr/ADR-001-venda-sem-offline.md): sem venda
    offline e sem fila. Chave por tentativa e reenvio com a mesma chave.
  - Backend: migration `2026-12-01_mov_jb_chave_idempotencia.sql` (coluna + índice único
    parcial por vendedor). `registrar` aceita `chave_idempotencia` e devolve `reenvio`. Novo
    `porChave`. Teste de integração cobre corrida real (2º processo segurando o INSERT).
  - App: `services/vendaPendente.ts` (AsyncStorage), `ApostaService.iniciarVenda` /
    `enviarVenda` / `resolverPendente` e cartão "Venda não confirmada" no Preview (Reenviar,
    Verificar e descartar). Nova venda fica bloqueada com pendência. Só a venda pendente é
    persistida; o carrinho comum continua em memória e os itens voltam a ele quando o
    servidor confirma que a venda não foi gravada.
  - `podeTerSidoGravado` saiu de `coletaChaves` para `apiClient` (coleta reexporta).
    `gerarChave` ganhou prefixo (`v` na venda).
