---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-cobertura
tags: [divida-tecnica, p2]
---

# Cobertura por arquivo e jornada Maestro

## Objetivo

Ampliar proteção gradualmente sem reduzir limites atuais. Usar terminal e operador exclusivos de homologação.

**Arquivos e pontos de intervenção** — package.json, __tests__/app/modalidades.test.tsx, __tests__/utils/apostaHelpers.test.ts, __tests__/components/PuleTermica.test.tsx, components/ui/, .maestro/venda.yaml (novo).

## Passos e critérios de aceite

### 1. A35

- [ ] Medir npm run test:coverage e incluir modalidades, apostaHelpers, PuleTermica e inventário de components/ui. Cobrir escolhas, valores inválidos, falhas de impressão e estados de interação antes de ampliar coverageThreshold.
- [ ] **Aceite** — Exigir 90% por arquivo de venda conforme ARCHITECTURE.md, registrar alvo dos componentes genéricos e preservar cobertura global e de branches.

### 2. A36

- [ ] Preparar build Android e fixtures isoladas. Automatizar login, modalidade, palpite, valor e chegada ao Preview com IDs estáveis. Interromper antes de registrar a venda.
- [ ] **Aceite** — Executar maestro test .maestro/venda.yaml duas vezes a partir de estado limpo. Conferir itens e valor estimado sem bilhete real e sem credenciais no repositório.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
