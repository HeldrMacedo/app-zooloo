---
created: 2026-12-22
updated: 2026-12-25
status: concluido
branch: codex/dt-carrinho
tags: [divida-tecnica, p1]
---

# Limite do carrinho e estados do Preview

## Objetivo

Manter a tela coerente quando não há itens e impedir ultrapassar 150 itens no mesmo ciclo.

**Arquivos e pontos de intervenção** — context/CarrinhoContext.tsx, app/aposta/preview.tsx, __tests__/context/CarrinhoContext.test.tsx, __tests__/app/preview.test.tsx.

## Passos e critérios de aceite

### 1. A39

- [x] Sincronizar a referência usada pela validação nas operações de inclusão, remoção, restauração e limpeza. Manter atualizações de estado sem efeitos colaterais duplicáveis.
- [x] **Aceite** — Partir de 149 itens e adicionar dois no mesmo act. O segundo falha, a tela trata o erro e a persistência contém 150. Repetir após remoção e troca de operador.

### 2. A30 · A38

- [x] Separar registro em andamento de carga de datas e extrações. Preservar contexto instantâneo ao remover o último item ou mostrar estado vazio neutro. Ignorar resposta tardia do jogo anterior.
- [x] **Aceite** — Abrir vazio por instantâneo e remover último item com rede lenta. Não mostrar extrações JB nem Registrando. Venda real bloqueia clique repetido e finaliza após erro.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-25 — A39: `CarrinhoContext` grava o carrinho numa referência junto com o estado, então a
  conferência vale já na chamada seguinte do mesmo ciclo. Callback de sessão encerrada não faz nada.
- 2026-12-25 — A30/A38: escolhido o **estado vazio neutro** (opção prevista no passo 2): carrinho vazio não
  mostra sorteios, aviso do instantâneo nem multiplicador, em nenhum jogo. `registrando` (venda) ficou
  separado da carga de datas e extrações, que bloqueia o Confirmar sem trocar o texto. Resposta ou erro
  atrasado de outro jogo é descartado, e trocar de jogo com a tela aberta zera data e seleção.
- 2026-12-25 — Divergências do plano:
  - "A persistência contém 150": o carrinho só existe em memória. Conferido no estado do provider.
  - O teste "carrinho vazio" esperava a lista de extrações do JB; passou a exigir o estado neutro.
  - Executado na `main`, sem criar a branch do cabeçalho.
  - Backend sem mudança; contrato REST igual.
- 2026-12-25 — Ensaio no aparelho (SM-A715F, Android 13, app 1.0.0, dev client), com operador, área e extração
  de teste no banco de dev, apagados depois. Lentidão simulada com trava temporária de tabela:
  - Vazio aberto pelo instantâneo e remoção do último item com a rede lenta: estado neutro, "Confirmar e Enviar".
  - JB com carga lenta: botão bloqueado, sem "Registrando...".
  - Recusa do servidor: "Registrando..." some. Venda lenta com toques repetidos: um bilhete só.
  - Quininha com 149: lote de 2 recusado ("Cabe só mais 1 aposta"); com 150: "Limite máximo de 150 apostas atingido."
  - As duas inclusões no mesmo ciclo e a troca de operador só têm teste automático: nenhum fluxo da tela as produz.
- 2026-12-25 — `npm run check` e gate de cobertura verdes. Codex, 3 rodadas: 3 achados corrigidos (seletor
  de data aberto com carrinho vazio; lista de extrações perdida quando a releitura falha, na recusa e no
  Repetir) e 1 descartado (seleção mantida após falha da releitura: já era assim e o servidor recusa).
