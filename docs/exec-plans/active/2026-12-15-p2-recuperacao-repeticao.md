---
created: 2026-12-15
updated: 2026-12-15
fase: revisao
status: a-fazer
branch: main
tags: [tarefa, revisao, p2]
---

# A3 — P2 • Pendência, repetição e validação (CR-07, 08, 09, 10, 13, 15)

## Objetivo

Recuperar a venda correta e informar perdas de fidelidade antes de repetir.

A interface persiste estimativas de identificação e consome as decisões do backend. Nunca substitui o valor oficial do bilhete.

Base do review de 15/12/2026 — [plano de origem](../completed/2026-11-26-recursos-venda.md) e [princípios do projeto](../../design-docs/golden-principles.md).
Expo 54, React Native 0.81 e TypeScript. REST via `apiCall`, sessão via `useAuth`, valores oficiais do servidor.

## Dependências e ordem de entrega

CR-08 segue A1. CR-07, 09, 10, 13 e 15 seguem B4. Verificar também a recusa de cartelas de B3. Preservar o fluxo de revelação instantânea em andamento.

- [B3 — P1 • Configurações de cartela e faixas de prêmio (CR-05)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p1-cartelas-premiacao.md)
- [B4 — P2 • Venda, descarte e repetição (CR-07, 09, 10, 13, 15)](../../../../zooloo/docs/exec-plans/active/2026-12-15-p2-venda-reenvio-repeticao.md)
- [A1 — P1 • Carrinho e pendências por operador (CR-02, 03)](2026-12-15-p1-isolamento-operador.md)

Contratos descritos aqui são propostas. Para cada mudança, o backend define o contrato e os testes antes da adoção no app. Sincronizar `zooloo/docs/references/api-contract.md` e `app-zooloo/docs/references/backend-zooloo.md` no mesmo ciclo.

## Passos e testes

### 1. CR-07 e CR-08 • Recuperação

- [ ] Em `__tests__/app/preview.test.tsx` e `__tests__/services/apostaService.test.ts`, testar R$ 10 em três extrações com e sem rateio, seleções em datas distintas, instantâneo, reinício e tentativa antiga sem total.
- [ ] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [ ] Em `app/aposta/preview.tsx` e `services/vendaPendente.ts`, persistir a estimativa do envio, rotulá-la como estimada e omitir quando desconhecida. Em `services/apostaService.ts`, consumir `resolverPendencia` de B4. Restaurar itens só após `descartada`, mostrar recibo em `confirmada`, manter pendência em erro, timeout ou servidor anterior.
- [ ] Reexecutar os casos e conferir o critério 1 abaixo.

### 2. CR-09 e CR-10 • Repetição

- [ ] Em `__tests__/utils/repeticao.test.ts`, `__tests__/services/bilheteService.test.ts` e `__tests__/app/bilhete-detalhe.test.tsx`, reproduzir os exemplos de B4 e o limite de 150 itens.
- [ ] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [ ] Ajustar `types/aposta.ts`, `services/bilheteService.ts`, `utils/repeticao.ts`, `app/bilhete/[id].tsx` e `app/aposta/preview.tsx` para conservar ocorrências retornadas e apresentar `avisos` de histórico antes de incluir itens. Não reconstruir prêmio ou compensar centavos localmente.
- [ ] Reexecutar os casos e conferir o critério 2 abaixo.

### 3. CR-13 e CR-15 • Limites e mensagens

- [ ] Cobrir em `__tests__/app/premios.test.tsx`, `palpites.test.tsx` e `preview.test.tsx` limites ausentes e nas fronteiras, erro por item e recusa final após pré-validação positiva.
- [ ] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [ ] Em `services/apostaService.ts` e `app/aposta/`, consumir apenas parâmetros definidos em B4. Exibir mensagens de B3/B4 preservando o carrinho. Separar 422 definitivo de falha de rede. Verificar a grade 1–10 e restrição no Preview.
- [ ] Reexecutar os casos e conferir o critério 3 abaixo.

## Critérios de aceite

- [ ] 1. Exibir R$ 30 sem rateio e R$ 10 com rateio para o exemplo. Nenhuma consulta nula apaga a chave. Confirmação tardia não duplica bilhete e não limpa outro carrinho.
- [ ] 2. Mesma resposta produz o mesmo carrinho pelos dois atalhos. Ocorrências legítimas ficam preservadas. Recusar a revisão mantém o carrinho anterior e nenhuma inclusão é parcial.
- [ ] 3. Parâmetro opcional ausente preserva clientes anteriores. Não há limites comerciais inventados no app. Venda recusada mostra a orientação do servidor sem emitir recibo.
- [ ] Atualizar `docs/product-specs/fluxo-app.md`, `docs/product-specs/regras-jogo.md` e `docs/references/backend-zooloo.md` sobre recuperação, rateio e repetição.
- [ ] `npm run check` verde. Registrar evidências no log, reconciliar `docs/exec-plans/tech-debt.md` e atualizar índices e roadmap ao mover para `completed/`. Atualizar também links dos planos relacionados.

## Validação

Na raiz do app, executar os testes focados e a verificação completa. Conferir o fluxo alterado em aparelho de homologação quando houver mudança visual ou de sessão.

```sh
npx jest --ci --runInBand "preview|apostaService|repeticao|bilheteService|bilhete-detalhe|premios|palpites"
npm run check
```

## Log de progresso

- 2026-12-15 — Plano criado a partir do review de `zooloo@cbd0ba4` e `app-zooloo@38cf9c8`. Implementação e validações deste plano ainda não iniciadas.
