---
created: 2026-12-22
updated: 2026-12-26
status: concluido
branch: codex/dt-cobertura
tags: [divida-tecnica, p2]
---

# Cobertura por arquivo e jornada Maestro

## Objetivo

Ampliar proteção gradualmente sem reduzir limites atuais. Usar terminal e operador exclusivos de homologação.

**Arquivos e pontos de intervenção** — package.json, __tests__/app/modalidades.test.tsx, __tests__/utils/apostaHelpers.test.ts, __tests__/components/PuleTermica.test.tsx, components/ui/, .maestro/venda.yaml (novo).

## Passos e critérios de aceite

### 1. A35

- [x] Medir npm run test:coverage e incluir modalidades, apostaHelpers, PuleTermica e inventário de components/ui. Cobrir escolhas, valores inválidos, falhas de impressão e estados de interação antes de ampliar coverageThreshold.
- [x] **Aceite** — Exigir 90% por arquivo de venda conforme ARCHITECTURE.md, registrar alvo dos componentes genéricos e preservar cobertura global e de branches.

### 2. A36

- [x] Preparar build Android e fixtures isoladas. Automatizar login, modalidade, palpite, valor e chegada ao Preview com IDs estáveis. Interromper antes de registrar a venda.
- [x] **Aceite** — Executar maestro test .maestro/venda.yaml duas vezes a partir de estado limpo. Conferir itens e valor estimado sem bilhete real e sem credenciais no repositório.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-26 — A35: `modalidades.tsx`, `apostaHelpers.ts` e `PuleTermica.tsx` no gate de 90% por arquivo;
  `components/ui/` com alvo próprio de 80% (70% branches) por arquivo. Só testes: nenhuma regra mudou.
- 2026-12-26 — A36: `.maestro/venda.yaml` e `testID` em login, palpites e prêmios. No build debug o aviso do
  React Native cobria "Próximo" e engolia o toque; o fluxo o fecha antes.
- 2026-12-26 — Desvios: a jornada rodou no build debug já instalado, com o Metro (a assinatura de release
  exigiria desinstalar o app). O operador foi exclusivo, mas o terminal foi o multiusuário já cadastrado para o
  aparelho, porque o serial é único; terminal exclusivo fica em A79.
- 2026-12-26 — Revisão do Codex em 2 rodadas: corrigidos o teste da trava de impressão, a cor do ícone por tema
  e o `testID` do carrinho. Recusado exigir extração aberta na jornada: dependeria da hora do dia.

## Evidências

| Critério | Resultado |
|---|---|
| 90% por arquivo de venda | OK. Menor valor: 92,59% de branches em `modalidades.tsx`; linhas em 100% nos três |
| Alvo dos componentes genéricos | OK. Registrado em `ARCHITECTURE.md`; os cinco arquivos em 100% |
| Cobertura global e de branches | OK. Linhas de 97,53% para 97,68%; branches de 92,28% para 92,52%; limites antigos intactos |
| Jornada duas vezes de estado limpo | OK. Maestro 2.14.0, SM-A715F, Android 13, app 1.0.0 (5) debug: 2 de 2, com o mesmo arquivo |
| Itens e valor estimado | OK. Milhar 1234, 1º ao 5º, R$ 2,00 por cada, total R$ 10,00 (sem extração aberta no horário) |
| Sem bilhete real | OK. `mov_jb` com 40 registros antes e depois; nenhum do operador de teste |
| Sem credenciais no repositório | OK. O fluxo lê `MAESTRO_E2E_LOGIN` e `MAESTRO_E2E_SENHA` do ambiente |
| `npm run check` | OK. 88 suítes, 1454 testes |

O operador de teste foi apagado do banco de dev.
