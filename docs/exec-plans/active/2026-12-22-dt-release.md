---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-release
tags: [divida-tecnica, p3]
---

# Diagnóstico da assinatura Android

## Objetivo

Melhoria opcional da mensagem em tarefas abreviadas. Preservar validação do Android Gradle Plugin e builds de desenvolvimento.

**Arquivos e pontos de intervenção** — plugins/withReleaseSigning.js, __tests__/plugins/withReleaseSigning.test.ts.

## Passos e critérios de aceite

### 1. A49

- [ ] Reproduzir assembleRelease e aR sem credenciais em ambiente isolado. Avaliar verificação pela tarefa efetiva de release no plugin gerador evitando inferência por substring e edição do build gerado.
- [ ] **Aceite** — Sem credenciais ambas as formas falham com mensagem útil quando resolvidas pelo Gradle. Debug permanece funcional e o log nunca expõe propriedades de assinatura.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
