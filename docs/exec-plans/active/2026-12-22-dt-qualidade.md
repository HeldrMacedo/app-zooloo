---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-qualidade
tags: [divida-tecnica, p2]
---

# Regras de código, contratos e automação de PR

## Objetivo

Automatizar a verificação das convenções de código e do contrato REST em cada PR. Eliminar violações existentes antes de ativar as regras. Coordenar catálogo REST com ../zooloo/app/service/rest/RestEndpoints.php.

**Arquivos e pontos de intervenção** — eslint.config.js, components/themed-text.tsx, components/PuleTermica.tsx, package.json, scripts/check-rest.mjs (novo), .github/workflows/check.yml (novo).

## Passos e critérios de aceite

### 1. A19 · A20 · A21

- [ ] Migrar hexadecimais para tokens, restringir literais de cor em app e components, proibir fetch fora de services/apiClient.ts e imports por dois ou mais níveis ascendentes. Preservar testes que simulam rede.
- [ ] **Aceite** — Rodar npm run lint com amostras válidas e inválidas, incluindo alias @/, cor curta e longa, fetch em componente e no cliente autorizado.

### 2. A24

- [ ] Extrair classe e método de apiCall via AST. Comparar com a allowlist e métodos públicos do backend em revisão identificada. Sinalizar expressões dinâmicas e catálogo ausente. Prever catálogo exportado na CI sem acesso ao irmão.
- [ ] **Aceite** — Verificar método existente fora da lista, renomeado, público aceito e referência dinâmica. Diagnóstico aponta arquivo e linha.

### 3. A22 · A23

- [ ] Criar workflow para PR com npm ci e npm run check e hook versionado com instalação documentada. Medir timeouts de resultados e coleta em workers paralelos e calibrar concorrência com evidência.
- [ ] **Aceite** — Checkout limpo passa. Quebrar lint, teste e link em fixtures e observar falha local e na CI. PR externo não requer segredo de produção.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
