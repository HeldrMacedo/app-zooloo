---
created: 2026-12-22
updated: 2026-12-25
status: concluido
branch: codex/dt-repeticao
tags: [divida-tecnica, p1]
---

# Repetição de Por Cada e rateio entre extrações

## Objetivo

Coordenar implantação com ../zooloo/docs/exec-plans/completed/2026-12-22-dt-repeticao.md. A estimativa correta do app precede a ativação da nova resposta.

**Arquivos e pontos de intervenção** — utils/repeticao.ts, utils/apostaHelpers.ts, services/bilheteService.ts, app/bilhete/[id].tsx, __tests__/utils/repeticao.test.ts.

## Passos e critérios de aceite

### 1. A46

- [x] Criar fixtures do contrato atual e do proposto, com valor digitado, modo e grupo de extrações. Preservar padrão legado quando metadados ausentes e avisar perdas sem adivinhar agrupamento.
- [x] **Aceite** — Conferir que bilhete antigo continua repetível. Itens iguais mas independentes não são fundidos.

### 2. A46

- [x] Adaptar transformação para o carrinho e estimativa visual de Por Cada e Por Todos. Revalidar extrações disponíveis antes de confirmar e usar o total retornado pelo servidor no comprovante.
- [x] **Aceite** — Comparar uma e várias colocações, cartela, duas extrações, divisão com centavo residual e mudança de limite. Exercitar cliente antigo e novo antes da ativação.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-24 — O rateio entre extrações passou a ser dividido no servidor (`ratear_sorteios`, plano `dt-produto-venda`). `repetir` junta as
  partes que diferem em um centavo, com aviso. Continua pendente guardar valor digitado, modo e agrupamento.
- 2026-12-25 — Decisões e ensaio no aparelho: registrados no plano do backend. O app pede `formato: 2` em
  `repetir`; `repeticaoParaCarrinho` decide entre o valor digitado com a chave "Ratear" ligada (carrinho vazio) e o
  valor de uma extração (carrinho com apostas). A chave saiu do Preview e foi para o `CarrinhoContext`.
- 2026-12-25 — Cliente antigo: sem `formato`, a resposta do backend não muda (teste no backend). Cliente novo com
  backend antigo: os campos ausentes caem na conversão de sempre. As duas situações têm só teste automático.
- 2026-12-25 — `npm run check` verde (1206 testes).
