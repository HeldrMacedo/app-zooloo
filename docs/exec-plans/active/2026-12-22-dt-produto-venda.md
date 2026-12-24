---
created: 2026-12-22
updated: 2026-12-22
status: aguardando-decisao
branch: codex/dt-produto-venda
tags: [divida-tecnica, decisao]
---

# Decisões da banca sobre venda e instantâneos

## Objetivo

Colher respostas por tópico com exemplos do legado. Preservar padrões atuais até decisão. Mudança de regra ou payload começa em ../zooloo, com testes e contrato antes da tela.

**Arquivos e pontos de intervenção** — docs/product-specs/regras-jogo.md, docs/product-specs/fluxo-app.md, utils/apostaHelpers.ts, app/aposta/preview.tsx.

## Passos e critérios de aceite

### 1. A02 · A03

- [ ] Definir mínimos por prêmio e pule, base do valor elevado, limiar inclusivo e quem autoriza. Separar de limite_venda e prever autorização no servidor.
- [ ] **Aceite** — Registrar abaixo, igual e acima de cada limiar, autorização recusada e tratamento sem guardar senha.

### 2. A04 · A05

- [ ] Definir por modalidade modos permitidos, padrão, múltiplas extrações e destino dos centavos. Rever divisão atual com dt-repeticao e definir quais dados brutos chegam ao servidor.
- [ ] **Aceite** — Matriz Por Cada, Por Todos, modo obrigatório, uma e duas extrações e resto de centavo, com total oficial devolvido.

### 3. A06 · A07

- [ ] Decidir dias por modalidade e janela local de instantâneos junto a ../zooloo/docs/exec-plans/completed/2026-12-22-dt-instantaneos.md. Incluir a decisão B21 do backend sobre pule reduzida e campos obrigatórios do comprovante.
- [ ] **Aceite** — Exemplificar limites de horário, virada do dia e tela aberta antes do fechamento. Backend valida a venda no envio.

### 4. A08

- [ ] Definir elegibilidade, mínimo, sugestão e aceite do brinde automático. Separar do texto de rodapé já retornado.
- [ ] **Aceite** — Casos com e sem brinde, reenvio de chave e impressão mostram somente o concedido pelo servidor.

### 5. A13

- [ ] Decidir se a venda exige diálogo de total e como tratar mudança de valor entre confirmação e registro.
- [ ] **Aceite** — Simular cancelar, toque duplo e resposta perdida. No máximo uma chave por tentativa efetiva, sem afirmar que estimativa é oficial.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
