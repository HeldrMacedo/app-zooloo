---
created: 2026-12-15
updated: 2026-12-22
fase: revisao
status: concluido
branch: main
tags: [tarefa, revisao, p2]
---

# A4 — P2 e P3 • Comissão, Resetar e cobertura (CR-06, 16, 17)

## Objetivo

Compatibilizar a visibilidade de comissão, cumprir o plano de Resetar e recuperar o gate de cobertura.

A visibilidade vem do servidor. Resetar atua somente no palpite em edição. A cobertura mede os arquivos já sujeitos a metas.

Base do review de 15/12/2026 — [plano de origem](btn-resetar-premios.md) e [princípios do projeto](../../design-docs/golden-principles.md).
Expo 54, React Native 0.81 e TypeScript. REST via `apiCall`, sessão via `useAuth`, valores oficiais do servidor.

## Dependências e ordem de entrega

CR-06 depende do contrato proposto em B5. Entregar suporte a nulos antes de ativar a alteração do servidor. CR-16 requer decisão de UX e coordenação com A3. CR-17 é independente.

- [B5 — P2 e P3 • Caixa, pós-venda e painel (CR-06, 11, 12, 14, 18)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p2-p3-caixa-painel.md)
- [A3 — P2 • Pendência, repetição e validação (CR-07, 08, 09, 10, 13, 15)](2026-12-15-p2-recuperacao-repeticao.md)

Contratos descritos aqui são propostas. Para cada mudança, o backend define o contrato e os testes antes da adoção no app. Sincronizar `zooloo/docs/references/api-contract.md` e `app-zooloo/docs/references/backend-zooloo.md` no mesmo ciclo.

## Passos e testes

### 1. CR-06 • Comissão (P2)

- [x] Em `__tests__/app/conta-perfil.test.tsx`, `relatorios.test.tsx`, `fechamento.test.tsx` e `__tests__/utils/relatorioHelpers.test.ts`, testar valor nulo, zero, perfil autorizado e mudança de permissão na segunda via.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Ajustar `types/conta.ts`, `app/conta/perfil.tsx`, `utils/relatorioHelpers.ts` e `app/relatorios/fechamento.tsx` para o contrato de B5. Validar com payload antigo e novo.
- [x] Reexecutar os casos e conferir o critério 1 abaixo.

### 2. CR-16 • Resetar (P3)

- [x] Em `__tests__/app/premios.test.tsx`, conferir estado inicial, dois intervalos, remoção do último e modalidade de janela fixa. O teste atual fixa retorno ao primeiro prêmio.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Registrar a decisão entre limpar o palpite conforme o plano e manter apenas o atalho de seleção. Proposta em `app/aposta/premios.tsx` para cumprir o plano original — mostrar Resetar com intervalos, remover os intervalos e valores, restaurar o seletor inicial válido e não alterar o carrinho.
- [x] Reexecutar os casos e conferir o critério 2 abaixo.

### 3. CR-17 • Cobertura (P3)

- [x] Reproduzir `npm run test:coverage -- --runInBand --ci` e registrar falta de `app/aposta/dezenas.tsx` e `utils/cartelaDezenas.ts`.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Adicionar ambos a `jest.collectCoverageFrom` no `package.json` preservando todas as metas. Executar a suíte inteira com a configuração versionada.
- [x] Reexecutar os casos e conferir o critério 3 abaixo.

## Critérios de aceite

- [x] 1. Sem permissão, percentual e total não aparecem em tela ou impressão. Zero autorizado continua visível. Resposta nula não causa erro ou recálculo.
- [x] 2. Sem intervalos a ação não aparece. Após limpar, total da composição é zero e não há intervalos residuais. Se o produto optar por outro comportamento, registrar a divergência no plano e ajustar teste e texto da ação.
- [x] 3. Comando termina com código zero, cobertura individual de 90% nas quatro métricas e metas globais preservadas. Não aceitar apenas execução focada.
- [x] Atualizar `docs/QUALITY_SCORE.md` sobre telas entregues e smoke CloudPOS, `docs/references/arquitetura-dados.md` sobre áreas e `docs/product-specs/fluxo-app.md` sobre Resetar e prazo local de 24 h da coleta. Identificar o planejamento antigo em `docs/design-docs/plano.md` como histórico.
- [x] `npm run check` verde. Registrar evidências no log, reconciliar `docs/exec-plans/tech-debt.md` e atualizar índices e roadmap ao mover para `completed/`. Atualizar também links dos planos relacionados.

## Validação

Na raiz do app, executar os testes focados e a verificação completa. Conferir o fluxo alterado em aparelho de homologação quando houver mudança visual ou de sessão.

```sh
npx jest --ci --runInBand "conta-perfil|relatorios|fechamento|relatorioHelpers|premios|dezenas|cartelaDezenas"
npm run check
```

## Log de progresso

- 2026-12-15 — Plano criado a partir do review de `zooloo@cbd0ba4` e `app-zooloo@38cf9c8`. Implementação e validações deste plano ainda não iniciadas.
- 2026-12-22 — CR-06: o backend já estava pronto (B5) e os tipos anuláveis no app também (`5b6ee4d`).
  Casos novos: só "nulo com `exibe_comissao = S`" falhou no perfil, que mostrava "null%"; agora
  mostra "—". Relatórios e fechamento já estavam corretos com nulo, zero, payload antigo e novo e
  troca de permissão na 2ª via; por isso `relatorioHelpers.ts`, `fechamento.tsx` e `types/conta.ts`
  não mudaram.
- 2026-12-22 — CR-16, decisão do responsável: **limpar o palpite**, como no plano original. Resetar
  só aparece com intervalo adicionado (também na janela fixa), remove intervalos e valor digitado,
  volta o modo para "Por Cada" e a seleção ao inicial, sem tocar no carrinho. O atalho que só voltava
  ao 1º prêmio saiu. Três testes vermelhos antes, verdes depois.
- 2026-12-22 — CR-17: `dezenas.tsx` e `cartelaDezenas.ts` tinham meta mas não estavam em
  `collectCoverageFrom`; falha reproduzida e corrigida sem mexer nas metas. Suíte inteira com
  `--coverage --ci` (6 processos em vez de `--runInBand`): código zero, 76 suítes, 1056 testes, global
  96/91/97/96%; `dezenas.tsx` 98,9/92,1/100/100%; `cartelaDezenas.ts` 100%; `premios.tsx` acima de 94%.
- 2026-12-22 — Aparelho (SM-A715F, build de desenvolvimento, backend local, vendedor de teste). Resetar com
  dois intervalos e valor pendente, e com modo Rateado: tudo limpo, total R$ 0,00, carrinho com o
  item anterior intacto. Comissão: com permissão, 10% no perfil e R$ 1,00 numa venda de R$ 10,00
  (igual a `mov_jb.comissao_valor`); desligando "Exibe Comissão" no painel, o servidor devolveu nulo e
  percentual e total sumiram de perfil, caixa e comissão; 0% autorizado apareceu; religada a
  permissão, o total original voltou. **NÃO TESTADO** em aparelho: impressão (sem impressora
  pareada) e Resetar em janela fixa (sem duque/terno ativo no banco de dev); os dois têm teste automatizado.
- 2026-12-22 — Codex (gpt-6.3-astra, médio), rodada 1: um achado baixo (o teste não pegaria a volta do
  atalho antigo), corrigido procurando qualquer rótulo "Resetar".
- 2026-12-22 — Codex, rodada 2: dois achados. Lista de metas do `ARCHITECTURE.md` completada. Descartado
  como defeito: permissão retirada com o Caixa já aberto ainda imprime a comissão. O papel repete a
  última consulta, que já está na tela; reabrir ou trocar o período aplica a permissão nova (a 2ª via do
  fechamento sempre relê). O texto do `QUALITY_SCORE.md` ficou exato.
- 2026-12-22 — Verificação final do app: lint, typecheck, `docs:check` e Jest com cobertura verdes
  (76 suítes, 1056 testes), as mesmas etapas do `npm run check`, rodadas em paralelo.
