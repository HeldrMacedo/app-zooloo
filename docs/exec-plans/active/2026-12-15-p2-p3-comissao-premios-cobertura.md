---
created: 2026-12-15
updated: 2026-12-15
fase: revisao
status: a-fazer
branch: main
tags: [tarefa, revisao, p2]
---

# A4 — P2 e P3 • Comissão, Resetar e cobertura (CR-06, 16, 17)

## Objetivo

Compatibilizar a visibilidade de comissão, cumprir o plano de Resetar e recuperar o gate de cobertura.

A visibilidade vem do servidor. Resetar atua somente no palpite em edição. A cobertura mede os arquivos já sujeitos a metas.

Base do review de 15/12/2026 — [plano de origem](../completed/btn-resetar-premios.md) e [princípios do projeto](../../design-docs/golden-principles.md).
Expo 54, React Native 0.81 e TypeScript. REST via `apiCall`, sessão via `useAuth`, valores oficiais do servidor.

## Dependências e ordem de entrega

CR-06 depende do contrato proposto em B5. Entregar suporte a nulos antes de ativar a alteração do servidor. CR-16 requer decisão de UX e coordenação com A3. CR-17 é independente.

- [B5 — P2 e P3 • Caixa, pós-venda e painel (CR-06, 11, 12, 14, 18)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p2-p3-caixa-painel.md)
- [A3 — P2 • Pendência, repetição e validação (CR-07, 08, 09, 10, 13, 15)](../completed/2026-12-15-p2-recuperacao-repeticao.md)

Contratos descritos aqui são propostas. Para cada mudança, o backend define o contrato e os testes antes da adoção no app. Sincronizar `zooloo/docs/references/api-contract.md` e `app-zooloo/docs/references/backend-zooloo.md` no mesmo ciclo.

## Passos e testes

### 1. CR-06 • Comissão (P2)

- [ ] Em `__tests__/app/conta-perfil.test.tsx`, `relatorios.test.tsx`, `fechamento.test.tsx` e `__tests__/utils/relatorioHelpers.test.ts`, testar valor nulo, zero, perfil autorizado e mudança de permissão na segunda via.
- [ ] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [ ] Ajustar `types/conta.ts`, `app/conta/perfil.tsx`, `utils/relatorioHelpers.ts` e `app/relatorios/fechamento.tsx` para o contrato de B5. Validar com payload antigo e novo.
- [ ] Reexecutar os casos e conferir o critério 1 abaixo.

### 2. CR-16 • Resetar (P3)

- [ ] Em `__tests__/app/premios.test.tsx`, conferir estado inicial, dois intervalos, remoção do último e modalidade de janela fixa. O teste atual fixa retorno ao primeiro prêmio.
- [ ] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [ ] Registrar a decisão entre limpar o palpite conforme o plano e manter apenas o atalho de seleção. Proposta em `app/aposta/premios.tsx` para cumprir o plano original — mostrar Resetar com intervalos, remover os intervalos e valores, restaurar o seletor inicial válido e não alterar o carrinho.
- [ ] Reexecutar os casos e conferir o critério 2 abaixo.

### 3. CR-17 • Cobertura (P3)

- [ ] Reproduzir `npm run test:coverage -- --runInBand --ci` e registrar falta de `app/aposta/dezenas.tsx` e `utils/cartelaDezenas.ts`.
- [ ] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [ ] Adicionar ambos a `jest.collectCoverageFrom` no `package.json` preservando todas as metas. Executar a suíte inteira com a configuração versionada.
- [ ] Reexecutar os casos e conferir o critério 3 abaixo.

## Critérios de aceite

- [ ] 1. Sem permissão, percentual e total não aparecem em tela ou impressão. Zero autorizado continua visível. Resposta nula não causa erro ou recálculo.
- [ ] 2. Sem intervalos a ação não aparece. Após limpar, total da composição é zero e não há intervalos residuais. Se o produto optar por outro comportamento, registrar a divergência no plano e ajustar teste e texto da ação.
- [ ] 3. Comando termina com código zero, cobertura individual de 90% nas quatro métricas e metas globais preservadas. Não aceitar apenas execução focada.
- [ ] Atualizar `docs/QUALITY_SCORE.md` sobre telas entregues e smoke CloudPOS, `docs/references/arquitetura-dados.md` sobre áreas e `docs/product-specs/fluxo-app.md` sobre Resetar e prazo local de 24 h da coleta. Identificar o planejamento antigo em `docs/design-docs/plano.md` como histórico.
- [ ] `npm run check` verde. Registrar evidências no log, reconciliar `docs/exec-plans/tech-debt.md` e atualizar índices e roadmap ao mover para `completed/`. Atualizar também links dos planos relacionados.

## Validação

Na raiz do app, executar os testes focados e a verificação completa. Conferir o fluxo alterado em aparelho de homologação quando houver mudança visual ou de sessão.

```sh
npx jest --ci --runInBand "conta-perfil|relatorios|fechamento|relatorioHelpers|premios|dezenas|cartelaDezenas"
npm run check
```

## Log de progresso

- 2026-12-15 — Plano criado a partir do review de `zooloo@cbd0ba4` e `app-zooloo@38cf9c8`. Implementação e validações deste plano ainda não iniciadas.
