---
created: 2026-12-22
updated: 2026-12-26
status: concluido
branch: codex/dt-qualidade
tags: [divida-tecnica, p2]
---

# Regras de código, contratos e automação de PR

## Objetivo

Automatizar a verificação das convenções de código e do contrato REST em cada PR. Eliminar violações existentes antes de ativar as regras. Coordenar catálogo REST com ../zooloo/app/service/rest/RestEndpoints.php.

**Arquivos e pontos de intervenção** — eslint.config.js, components/themed-text.tsx, components/PuleTermica.tsx, package.json, scripts/check-rest.mjs (novo), .github/workflows/check.yml (novo).

## Passos e critérios de aceite

### 1. A19 · A20 · A21

- [x] Migrar hexadecimais para tokens, restringir literais de cor em app e components, proibir fetch fora de services/apiClient.ts e imports por dois ou mais níveis ascendentes. Preservar testes que simulam rede.
- [x] **Aceite** — Rodar npm run lint com amostras válidas e inválidas, incluindo alias @/, cor curta e longa, fetch em componente e no cliente autorizado.

### 2. A24

- [x] Extrair classe e método de apiCall via AST. Comparar com a allowlist e métodos públicos do backend em revisão identificada. Sinalizar expressões dinâmicas e catálogo ausente. Prever catálogo exportado na CI sem acesso ao irmão.
- [x] **Aceite** — Verificar método existente fora da lista, renomeado, público aceito e referência dinâmica. Diagnóstico aponta arquivo e linha.

### 3. A22 · A23

- [x] Criar workflow para PR com npm ci e npm run check e hook versionado com instalação documentada. Medir timeouts de resultados e coleta em workers paralelos e calibrar concorrência com evidência.
- [x] **Aceite** — Checkout limpo passa. Quebrar lint, teste e link em fixtures e observar falha local e na CI. PR externo não requer segredo de produção.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-26 — Concluído (executado por Claude Code; decisões abaixo tomadas na execução, sujeitas à revisão do dono do repo).

### Decisões (2026-12-26)

- **Lint cobre o repositório todo.** `expo lint` sem argumento só olhava `app/` e `components/`; agora é `expo lint .`, senão
  `fetch` e `../../` em `services/` passariam. Nos testes, três regras incompatíveis com mocks ficam desligadas.
- **Cor literal** = hexadecimal, `rgb()` e `hsl()` em `app/` e `components/`. Cor por nome não é detectada.
- **Imports ascendentes:** 57 arquivos de teste migrados para `@/`; a regra cobre também `require`, `import()` e `jest.mock`.
- **Catálogo REST** (`docs/generated/rest-catalogo.json`) sai do HEAD de `../zooloo`, com o commit gravado. A CI usa só o
  arquivo. Com o backend ao lado, a chamada quebrada no HEAD dele é erro; diferença que não afeta o app é aviso.
- **Hook `pre-push`** em vez de `pre-commit`: o check leva cerca de 30 s e commit local continua livre.
- **Concorrência:** padrão do Jest mantido (CPUs - 1) e `testTimeout` de 20 s, pelas medições abaixo.

### Medição de tempos (cópia limpa, Node 24 em contêiner; "host" = Node 26, 12 CPUs)

| CPUs / workers | Cache | Falhas | Teste mais lento | Mais lento em resultados e coleta |
|---|---|---|---|---|
| host 12 / 11 | quente | 0 | 3,1 s | 0,9 s |
| 4 / 3 (padrão da CI) | quente | 0 | 3,1 s | 2,3 s |
| 4 / 8 | quente | 0 | 6,4 s | 6,4 s |
| 2 / 1 | quente | 0 | 3,1 s | 0,2 s |
| 2 / 4 | quente | 0 | 6,0 s | 6,0 s |
| 4 / 3, parcial | frio | 0 | 3,0 s | 3,0 s |
| 4 / 8, parcial | frio | 0 | 8,5 s | 8,5 s |
| 2 / 4, parcial | frio | 0 | 6,9 s | 6,9 s |

"Parcial" = suítes de resultados, coleta, relatórios, bilhetes e home. Mais workers que CPUs dobra ou triplica o pior caso e
estouraria o limite antigo de 5 s; o de 20 s tem folga de mais de duas vezes.

### Evidências

| Critério | Resultado |
|---|---|
| Regras de lint (amostras válidas e inválidas) | OK. `__tests__/scripts/regrasLint.test.ts` |
| Contrato: fora da lista, renomeado, público, dinâmico, arquivo e linha | OK. `__tests__/scripts/checkRest.test.ts`; 35 chamadas reais, 0 erro |
| Checkout limpo | OK. `npm ci` e `npm run check` em contêiner Node 24, sem o backend ao lado |
| Quebra local de lint, teste, link e contrato | OK. `git push` a um remoto falso recusado nos quatro casos; sem quebra, aceito |
| Quebra na CI | NÃO TESTADO. Depende de enviar a branch ao GitHub (A78). `actionlint` sem erros |
| PR externo sem segredo | OK por construção: o workflow não usa segredos e só lê o repositório |
| Telas com cor migrada (SM-A715F, Android 13) | OK. Menu, lote, pagamento, cupom, WhatsApp e período. O calendário do Preview não abriu (sem sorteio aberto); mesmo token |

O vendedor e o bilhete usados no aparelho foram apagados do banco de dev.
