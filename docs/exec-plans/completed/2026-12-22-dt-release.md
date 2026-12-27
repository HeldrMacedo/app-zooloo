---
created: 2026-12-22
updated: 2026-12-26
status: concluido
branch: codex/dt-release
tags: [divida-tecnica, p3]
---

# Diagnóstico da assinatura Android

## Objetivo

Melhoria opcional da mensagem em tarefas abreviadas. Preservar validação do Android Gradle Plugin e builds de desenvolvimento.

**Arquivos e pontos de intervenção** — plugins/withReleaseSigning.js, __tests__/plugins/withReleaseSigning.test.ts.

## Passos e critérios de aceite

### 1. A49

- [x] Reproduzir assembleRelease e aR sem credenciais em ambiente isolado. Avaliar verificação pela tarefa efetiva de release no plugin gerador evitando inferência por substring e edição do build gerado.
- [x] **Aceite** — Sem credenciais ambas as formas falham com mensagem útil quando resolvidas pelo Gradle. Debug permanece funcional e o log nunca expõe propriedades de assinatura.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-26 — Concluído (executado por Claude Code; decisões abaixo sujeitas à revisão do dono do repo).

### Decisões (2026-12-26)

- **A checagem olha as tarefas resolvidas** (`gradle.taskGraph.whenReady`): `packageRelease` (APK) e `packageReleaseBundle`
  (AAB e APK universal). Falha antes de executar qualquer tarefa.
- **Exceção por nome exato:** sem assinatura o AGP nem cria `installRelease`, então ela não chega ao grafo; continua
  reconhecida pelo nome pedido, para não perder a mensagem que já existia.
- **`android/` já gerado:** o plugin troca o bloco da versão anterior, porque o `expo prebuild` sem `--clean` mantém o
  `build.gradle`. A nova checagem só vale depois do próximo `prebuild`.
- **Efeito colateral corrigido:** tarefas que só têm "release" no nome e não assinam nada deixam de ser barradas.

### Evidências

Cópia do app fora do repositório, sem as propriedades `ZOOLOO_*`, Gradle 8.14.3.

| Cenário | Antes | Depois |
|---|---|---|
| `assembleRelease` | mensagem útil | mensagem útil |
| `aR` | falha genérica do AGP após 2 min 59 s (`missing required property "storeFile"`) | mensagem útil, antes de compilar |
| `bundleR` | passava pela checagem (dry-run) | mensagem útil |
| `installRelease`, `assemble`, `build`, `packageReleaseUniversalApk` | não medido | mensagem útil |
| `aR` com só três das quatro propriedades | não medido | mensagem útil |
| `:zooloo-printer:testReleaseUnitTest` | barrada sem motivo | passa pela checagem (dry-run) |
| `aR` com keystore fictícia (build real, arm64) | não medido | APK assinado com a keystore fictícia |
| `assembleDebug` sem propriedades (build real, arm64) | passa pela checagem (dry-run) | APK assinado com a `debug.keystore` |

A senha fictícia não aparece em nenhum log. Regressão automatizada: `__tests__/plugins/withReleaseSigning.test.ts` (confere o
texto gerado; a execução no Gradle é manual). Sem ensaio em aparelho: nada muda no app em execução.
