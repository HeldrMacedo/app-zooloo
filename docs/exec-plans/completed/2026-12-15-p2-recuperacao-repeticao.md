---
created: 2026-12-15
updated: 2026-12-22
fase: revisao
status: concluido
branch: main
tags: [tarefa, revisao, p2]
---

# A3 — P2 • Pendência, repetição e validação (CR-07, 08, 09, 10, 13, 15)

## Objetivo

Recuperar a venda correta e informar perdas de fidelidade antes de repetir.

A interface persiste estimativas de identificação e consome as decisões do backend. Nunca substitui o valor oficial do bilhete.

Base do review de 15/12/2026 — [plano de origem](2026-11-26-recursos-venda.md) e [princípios do projeto](../../design-docs/golden-principles.md).
Expo 54, React Native 0.81 e TypeScript. REST via `apiCall`, sessão via `useAuth`, valores oficiais do servidor.

## Dependências e ordem de entrega

CR-08 segue A1. CR-07, 09, 10, 13 e 15 seguem B4. Verificar também a recusa de cartelas de B3. Preservar o fluxo de revelação instantânea em andamento.

- [B3 — P1 • Configurações de cartela e faixas de prêmio (CR-05)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p1-cartelas-premiacao.md)
- [B4 — P2 • Venda, descarte e repetição (CR-07, 09, 10, 13, 15)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p2-venda-reenvio-repeticao.md)
- [A1 — P1 • Carrinho e pendências por operador (CR-02, 03)](2026-12-15-p1-isolamento-operador.md)

Contratos descritos aqui são propostas. Para cada mudança, o backend define o contrato e os testes antes da adoção no app. Sincronizar `zooloo/docs/references/api-contract.md` e `app-zooloo/docs/references/backend-zooloo.md` no mesmo ciclo.

## Passos e testes

### 1. CR-07 e CR-08 • Recuperação

- [x] Em `__tests__/app/preview.test.tsx` e `__tests__/services/apostaService.test.ts`, testar R$ 10 em três extrações com e sem rateio, seleções em datas distintas, instantâneo, reinício e tentativa antiga sem total.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Em `app/aposta/preview.tsx` e `services/vendaPendente.ts`, persistir a estimativa do envio, rotulá-la como estimada e omitir quando desconhecida. Em `services/apostaService.ts`, consumir `resolverPendencia` de B4. Restaurar itens só após `descartada`, mostrar recibo em `confirmada`, manter pendência em erro, timeout ou servidor anterior.
- [x] Reexecutar os casos e conferir o critério 1 abaixo.

### 2. CR-09 e CR-10 • Repetição

- [x] Em `__tests__/utils/repeticao.test.ts`, `__tests__/services/bilheteService.test.ts` e `__tests__/app/bilhete-detalhe.test.tsx`, reproduzir os exemplos de B4 e o limite de 150 itens.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Ajustar `types/aposta.ts`, `services/bilheteService.ts`, `utils/repeticao.ts`, `app/bilhete/[id].tsx` e `app/aposta/preview.tsx` para conservar ocorrências retornadas e apresentar `avisos` de histórico antes de incluir itens. Não reconstruir prêmio ou compensar centavos localmente.
- [x] Reexecutar os casos e conferir o critério 2 abaixo.

### 3. CR-13 e CR-15 • Limites e mensagens

- [x] Cobrir em `__tests__/app/premios.test.tsx`, `palpites.test.tsx` e `preview.test.tsx` limites ausentes e nas fronteiras, erro por item e recusa final após pré-validação positiva.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Em `services/apostaService.ts` e `app/aposta/`, consumir apenas parâmetros definidos em B4. Exibir mensagens de B3/B4 preservando o carrinho. Separar 422 definitivo de falha de rede. Verificar a grade 1–10 e restrição no Preview.
- [x] Reexecutar os casos e conferir o critério 3 abaixo.

## Critérios de aceite

- [x] 1. Exibir R$ 30 sem rateio e R$ 10 com rateio para o exemplo. Nenhuma consulta nula apaga a chave. Confirmação tardia não duplica bilhete e não limpa outro carrinho.
- [x] 2. Mesma resposta produz o mesmo carrinho pelos dois atalhos. Ocorrências legítimas ficam preservadas. Recusar a revisão mantém o carrinho anterior e nenhuma inclusão é parcial.
- [x] 3. Parâmetro opcional ausente preserva clientes anteriores. Não há limites comerciais inventados no app. Venda recusada mostra a orientação do servidor sem emitir recibo.
- [x] Atualizar `docs/product-specs/fluxo-app.md`, `docs/product-specs/regras-jogo.md` e `docs/references/backend-zooloo.md` sobre recuperação, rateio e repetição.
- [x] `npm run check` verde. Registrar evidências no log, reconciliar `docs/exec-plans/tech-debt.md` e atualizar índices e roadmap ao mover para `completed/`. Atualizar também links dos planos relacionados.

## Validação

Na raiz do app, executar os testes focados e a verificação completa. Conferir o fluxo alterado em aparelho de homologação quando houver mudança visual ou de sessão.

```sh
npx jest --ci --runInBand "preview|apostaService|repeticao|bilheteService|bilhete-detalhe|premios|palpites"
npm run check
```

## Log de progresso

- 2026-12-15 — Plano criado a partir do review de `zooloo@cbd0ba4` e `app-zooloo@38cf9c8`. Implementação e validações deste plano ainda não iniciadas.
- 2026-12-21 — B4 entregue no backend. `resolverPendencia` e `repetir` com `avisos` estão em
  [backend-zooloo.md](../../references/backend-zooloo.md). CR-13: sem mínimo/máximo de colocações, sem
  parâmetro novo. Tratar também: 422 no reenvio não remove a pendência sem `resolverPendencia`;
  `valor_palpite` de `repetir` pode ter fração de centavo (não arredondar).
- 2026-12-22 — Implementado sobre a árvore com o A1 ainda sem commit.
  - Falha inicial: 32 testes novos vermelhos em preview, apostaService, repeticao, bilheteService e
    bilhete-detalhe. Os casos de limite em premios e palpites (CR-13) passaram de primeira: o
    comportamento (grade 1–10, sem limite próprio) já estava correto e não mudou.
  - Repetição: os `avisos` pedem confirmação (`components/aposta/confirmarRepeticao.ts`).
  - Registro antigo sem dono continua só com `porChave`: a decisão do `resolverPendencia` vale por
    vendedor e não encerra o registro (nota no ADR-003 e no tech-debt).
- 2026-12-22 — Aparelho (SM-A715F, build de desenvolvimento, backend local), com venda instantânea:
  rede cortada deixa pendente; "total estimado de R$ 1,00" no cartão e depois de reiniciar o app;
  pendência gravada pelo bundle antigo aparece sem valor; "Verificar e descartar" respondeu
  `descartada` (linha em `mov_jb_descarte`) e devolveu a aposta ao carrinho. Não testado em
  aparelho: diálogo de avisos do "Repetir" (sem bilhete com aviso no banco), estimativa com várias
  extrações (sem extração aberta), reenvio recusado com 422 e impressão.
- 2026-12-22 — Revisão do Codex (gpt-6.3-astra, somente leitura), rodada 1: 7 itens. Corrigidos com
  teste antes: conferir o operador depois da resposta do `resolverPendencia`; venda confirmada com
  carrinho mexido tira só o que foi vendido; sucesso sem `jb_id` mantém a pendência; um reenvio ou
  descarte por vez; uma repetição por vez no detalhe; aviso quando as apostas de um reenvio recusado
  não cabem. Sem mudança: atomicidade do limite de 150, já coberta em `CarrinhoContext.test.tsx`.
  `npm run check` verde (76 suítes, 1034 testes).
- 2026-12-22 — Codex, rodada 2 (4 itens) e rodada 3 (2 itens do A3), corrigidos com teste antes:
  venda confirmada tira do carrinho só os ids vendidos; resposta que chega com a tela fechada avisa
  que o bilhete está em Bilhetes; `adicionarItens`/`restaurarItens` conferem o carrinho atual;
  "Repetir" abandonado não mexe no carrinho; reenvio e descarte releem a pendência gravada. A
  rodada 3 era a última: essas duas correções não passaram por nova revisão. O item anterior ao A3
  (duas mutações do carrinho no mesmo ciclo) foi para o `tech-debt.md`.
- 2026-12-22 — Aparelho, com o código final: rede cortada deixou pendente; **Reenviar** foi recusado
  com 422 (`Jogos instantâneos não estão configurados.`, banco de dev), o app consultou
  `resolverPendencia`, recebeu `descartada`, mostrou a orientação, manteve a aposta no carrinho
  e não emitiu recibo. Continuam sem teste em aparelho: diálogo de avisos do "Repetir", estimativa
  com várias extrações, venda confirmada (recibo) e impressão.
  `npm run check` verde (76 suítes, 1043 testes).
- 2026-12-22 — Aparelho, segunda passada, o que faltava: venda confirmada em duas extrações
  (R$ 200,00) com recibo; diálogo de avisos do "Repetir" (limite reduzido no banco de dev), com
  "Voltar" e "Incluir"; estimativa de duas extrações no cartão de venda pendente. Continua sem
  teste: impressão (aparelho sem impressora interna nem Bluetooth pareada).
