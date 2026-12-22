---
created: 2026-12-22
updated: 2026-12-22
status: a-fazer
branch: codex/dt-carrinho
tags: [divida-tecnica, p1]
---

# Limite do carrinho e estados do Preview

## Objetivo

Manter a tela coerente quando não há itens e impedir ultrapassar 150 itens no mesmo ciclo.

**Arquivos e pontos de intervenção** — context/CarrinhoContext.tsx, app/aposta/preview.tsx, __tests__/context/CarrinhoContext.test.tsx, __tests__/app/preview.test.tsx.

## Passos e critérios de aceite

### 1. A39

- [ ] Sincronizar a referência usada pela validação nas operações de inclusão, remoção, restauração e limpeza. Manter atualizações de estado sem efeitos colaterais duplicáveis.
- [ ] **Aceite** — Partir de 149 itens e adicionar dois no mesmo act. O segundo falha, a tela trata o erro e a persistência contém 150. Repetir após remoção e troca de operador.

### 2. A30 · A38

- [ ] Separar registro em andamento de carga de datas e extrações. Preservar contexto instantâneo ao remover o último item ou mostrar estado vazio neutro. Ignorar resposta tardia do jogo anterior.
- [ ] **Aceite** — Abrir vazio por instantâneo e remover último item com rede lenta. Não mostrar extrações JB nem Registrando. Venda real bloqueia clique repetido e finaliza após erro.

## Verificação e encerramento

- [ ] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [ ] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [ ] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
