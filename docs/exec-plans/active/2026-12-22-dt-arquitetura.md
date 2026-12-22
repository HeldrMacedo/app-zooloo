---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-arquitetura
tags: [divida-tecnica, p2]
---

# Responsabilidade pelos valores e decisões de navegação

## Objetivo

Documentar o limite da interface operacional. Preservar decisões já numeradas e usar o próximo número disponível.

**Arquivos e pontos de intervenção** — docs/design-docs/adr/, docs/design-docs/golden-principles.md, docs/design-docs/plano.md, .agents/skills/zooloo_regras_negocio/SKILL.md, README.md.

## Passos e critérios de aceite

### 1. A26 · A27

- [ ] Escrever ADR sobre estimativa visual, validação de entrada e valores oficiais. Alinhar skill e plano. Especificar que a tela orienta formato e exibe restrições recebidas, sem calcular prêmio, comissão, limite ou acerto.
- [ ] **Aceite** — Usar exemplo de divergência entre estimativa e resposta. Conferir que tela e comprovante usam resposta e que recusa do servidor é respeitada.

### 2. A28

- [ ] Verificar referências ao antigo ADR do Expo Router. Se a decisão continuar relevante, registrar contexto, alternativas e impacto em rotas públicas, abas e deep links. Caso contrário documentar a retirada da referência.
- [ ] **Aceite** — Rodar npm run docs:check e conferir índice de ADRs sem reutilizar ADR-001.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
