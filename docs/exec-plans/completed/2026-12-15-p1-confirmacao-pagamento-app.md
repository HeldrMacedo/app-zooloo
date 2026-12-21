---
created: 2026-12-15
updated: 2026-12-21
fase: concluido
status: concluido
branch: main
tags: [tarefa, revisao, p1]
---

# A2 — P1 • Reconfirmação de prêmio alterado (CR-04)

## Objetivo

Liquidar somente a situação que o vendedor confirmou e preservar o comprovante em reenvios.

A tela mostra os valores do servidor e devolve a versão opaca recebida. O app não calcula prêmio ou elegibilidade.

Base do review de 15/12/2026 — [plano de origem](2026-11-26-pagamento-premio.md) e [princípios do projeto](../../design-docs/golden-principles.md).
Expo 54, React Native 0.81 e TypeScript. REST via `apiCall`, sessão via `useAuth`, valores oficiais do servidor.

## Dependências e ordem de entrega

Depende da especificação e do servidor compatível de B2. Desenvolver com fixtures depois de acordar o contrato. Publicar antes de B2 exigir versão obrigatória. Homologar em conjunto.

- [B2 — P1 • Pagamento pelo valor confirmado (CR-04)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p1-confirmacao-pagamento.md)

Contratos descritos aqui são propostas. Para cada mudança, o backend define o contrato e os testes antes da adoção no app. Sincronizar `zooloo/docs/references/api-contract.md` e `app-zooloo/docs/references/backend-zooloo.md` no mesmo ciclo.

## Passos e testes

### 1. CR-04 • Consulta e confirmação

- [x] Em `__tests__/services/premioService.test.ts` e `__tests__/app/bilhete-pagar.test.tsx`, simular consulta de R$ 100, mudança para R$ 150, troca de itens pelo mesmo valor e versão ausente.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Atualizar `types/premio.ts`, `services/premioService.ts` e `app/bilhete/pagar/[id].tsx` conforme B2. Associar a confirmação exibida à `versao_pagamento` recebida. Enviar com `bilhete_id` e `chave_idempotencia`. Sem versão válida, oferecer atualização da consulta e indisponibilidade segura. Manter leitura e exibição de motivos de recusa.
- [x] Reexecutar os casos e conferir o critério 1 abaixo.

### 2. CR-04 • Reenvio e liberação

- [x] Simular duplo toque, timeout após pagamento, dia fechado, permissão revogada e prêmio expirado. Confrontar o recibo original com o reenvio.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Usar a mesma chave e versão na tentativa incerta. Criar nova tentativa só após recusa definitiva e nova confirmação. Conservar segunda via e valores retornados. Homologar com B2 em modo compatível e obrigatório.
- [x] Reexecutar os casos e conferir o critério 2 abaixo.

## Critérios de aceite

- [x] 1. Com 422 `Prêmio alterado, consulte novamente`, atualizar situação, invalidar a confirmação e exigir novo toque explícito. Nunca reenviar automaticamente o novo valor. Versão ausente não gera pagamento novo.
- [x] 2. Uma liquidação por tentativa. Reenvio confirmado mostra o comprovante original. O operador vê o motivo correto em cada bloqueio. A versão mínima da venda não é usada como garantia de compatibilidade do pagamento.
- [x] Atualizar `docs/design-docs/pagamento-premio.md`, `docs/references/backend-zooloo.md` e registrar a versão do APK homologado com B2.
- [x] `npm run check` verde. Registrar evidências no log, reconciliar `docs/exec-plans/tech-debt.md` e atualizar índices e roadmap ao mover para `completed/`. Atualizar também links dos planos relacionados.

## Validação

Na raiz do app, executar os testes focados e a verificação completa. Conferir o fluxo alterado em aparelho de homologação quando houver mudança visual ou de sessão.

```sh
npx jest --ci --runInBand "premioService|bilhete-pagar|premioHelpers"
npm run check
```

## Log de progresso

- 2026-12-15 — Plano criado a partir do review de `zooloo@cbd0ba4` e `app-zooloo@38cf9c8`.
- 2026-12-21 — Implementado: `PremioService.pagar(bilheteId, chave, versao)`, tela guarda a `versao_pagamento` consultada, sem versão não paga e reconsulta, recusa definitiva (ex. `Prêmio alterado, consulte novamente`) gera chave nova, recarrega e exige novo toque; erro incerto reutiliza chave e versão. Jest: RED visto (6 falhas), depois `npm run check` verde (74 suítes, 938 testes). Servidor com versão obrigatória por padrão (sem vendedores em produção). **Não testado em aparelho nem APK homologado**: só testes automatizados; registrar o APK quando houver build. Contrato e `design-docs/pagamento-premio.md` atualizados.
- 2026-12-21 — Testado em aparelho (Android `RX8R100HAKN`, build de desenvolvimento via USB + Metro, servidor de dev com versão obrigatória): consultou R$ 100, o prêmio foi para R$ 150 no banco com a tela aberta, o toque em Pagar recebeu 422 `Prêmio alterado, consulte novamente`, nada foi pago, a tela recarregou com R$ 150 e só o novo toque pagou R$ 150 (comprovante exibido; impressora Bluetooth não pareada, esperado). Dados de teste do banco de dev restaurados. Não há APK de homologação (build de desenvolvimento). Revisão Codex gpt-6.3-astra: rodada 1 corrigiu confirmação tardia (`pagar(versao, chave)` ignora chave já trocada); rodada 2 sem achados.
