---
created: 2026-12-22
updated: 2026-12-24
status: concluido
branch: codex/dt-produto-operacao
tags: [divida-tecnica, decisao]
---

# Políticas de prêmio, autorização, coleta e acesso

## Objetivo

Registrar decisão, responsável e condições por tópico. Somente itens aprovados avançam para contrato em ../zooloo e implementação posterior no app.

**Arquivos e pontos de intervenção** — docs/design-docs/pagamento-premio.md, docs/design-docs/autenticacao.md, docs/product-specs/fluxo-app.md, utils/cartelaDezenas.ts.

## Passos e critérios de aceite

### 1. A01

- [ ] _(só o parecer do jurídico falta; pendência em tech-debt.md, A01)_ Validar com jurídico e banca se há retenção, limite de isenção, finalidade, acesso e prazo de guarda de nome, CPF, telefone e chave Pix. Até decisão não coletar campos novos.
- [x] **Aceite** — Exemplificar isento, retido e pagamento recusado. Se aplicável, demonstrativo e retenção vêm do servidor sem dados pessoais em logs.

### 2. A14

- [x] Rastrear o possível retorno calculado na cartela. Propor remover o número local ou consumir estimativa oficial em endpoint do backend se a banca o mantiver.
- [x] **Aceite** — Com resposta ausente ocultar estimativa. Nenhum cálculo de prêmio no app ou confusão com prêmio confirmado.

### 3. A09 · A10

- [x] Mapear solicitação de cancelamento, motivos, estados, aprovação e senha gerencial, confirmação pelo coletor e lançamento por boletim. Alinhar perfis com dt-instantaneos e dt-coleta do backend.
- [x] **Aceite** — Desenhar transições de aprovação, recusa e repetição, incluindo instantâneo, gerente sem permissão e efeito no caixa.

### 4. A11

- [x] Levar localização de coletor e ponto ao ADR do [plano de observabilidade](../active/2026-11-26-observabilidade-atualizacao.md), distinguindo coordenada do ponto de rastreamento do aparelho.
- [x] **Aceite** — Registrar finalidade, precisão, retenção, recusa de permissão e bateria. Sem aprovação não pedir GPS.

### 5. A12

- [x] Decidir se login de oito dígitos e senha de quatro são necessários. Avaliar política de autenticação e privacidade em terminal compartilhado antes de lembrar identificador. Nunca persistir senha.
- [x] **Aceite** — Exemplificar zeros à esquerda, usuário alfanumérico existente, troca de operador e opção de apagar o último usuário.

### 6. Integração opcional com B54 do backend

- [x] _(não aprovadas aqui; seguem no plano do backend)_ Se forem aprovadas circulares em ../zooloo/docs/exec-plans/completed/2026-12-22-dt-circulares.md, coordenar exibição após login sem bloquear acesso por falha de rede.
- [ ] _(não se aplica enquanto as circulares não forem aprovadas)_ **Aceite** — Exibir aviso vigente apenas ao usuário autorizado e confirmar leitura idempotente. A entrega de circulares é independente do formato de login.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-24 — Decisões do dono do produto:
  - **A01:** não coletar dados do apostador. Exemplos em `design-docs/pagamento-premio.md`. O passo
    segue aberto só pelo parecer do jurídico, não informado.
  - **A14:** número removido da cartela, com a função `possivelRetorno`. Fica o multiplicador recebido
    do backend. ADR-004 e golden-principles atualizados.
  - **A09:** mantido o cancelamento direto, com motivo livre. Recusadas a solicitação com aprovação, a
    lista fixa de motivos e a senha gerencial. Transições em `design-docs/cancelamento.md`. O passo 3
    segue aberto pelo A10.
  - **Sem resposta:** A10 (boletim e confirmação pelo coletor), A11, A12 e B54.
- 2026-12-24 — A14 conferido no aparelho (SM-A715F, dev client) com vendedor de teste criado no banco de dev
  e apagado depois: cartela da Quininha sem "Possível retorno", valor em largura total, multiplicador visível
  e cartela no carrinho. Sem multiplicador, o seletor deixou de mostrar "paga 0x" (teste automático).
  `npm run check` verde. Codex: 2 achados baixos na 1ª rodada, corrigidos; nenhum na 2ª.
- 2026-12-24 — Restante decidido pelo dono do produto:
  - **A10:** recusados o lançamento por boletim e a confirmação de cancelamento pelo coletor.
  - **A11:** sem GPS ([ADR-006](../../design-docs/adr/ADR-006-sem-gps.md)).
  - **A12:** login de formato livre; o app não lembra o último usuário (`design-docs/autenticacao.md`).
  - **B54:** tratado só no plano do backend `2026-12-22-dt-circulares`.
  - Plano encerrado com uma pendência: parecer do jurídico sobre imposto (A01, `tech-debt.md`).
