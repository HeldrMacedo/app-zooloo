---
created: 2026-12-22
updated: 2026-12-24
status: concluido
branch: codex/dt-produto-venda
tags: [divida-tecnica, decisao]
---

# Decisões da banca sobre venda e instantâneos

## Objetivo

Colher respostas por tópico com exemplos do legado. Preservar padrões atuais até decisão. Mudança de regra ou payload começa em ../zooloo, com testes e contrato antes da tela.

**Arquivos e pontos de intervenção** — docs/product-specs/regras-jogo.md, docs/product-specs/fluxo-app.md, utils/apostaHelpers.ts, app/aposta/preview.tsx.

## Decisões (Helder Macedo, 2026-12-24)

| Item | Decisão |
|---|---|
| A02 | Dois mínimos por modalidade no painel (por prêmio e por aposta). Vazio = sem mínimo; igual passa; o servidor valida. |
| A03 | Recusado. Mantida a regra: só `limite_venda`, sem senha nem autorização. |
| A04 | Recusado. Mantida a regra: "Por Cada" ou "Por Todos" livre em toda modalidade, padrão "Por Cada". |
| A05 | O app manda o valor digitado e as extrações; o servidor divide e põe o resto nas primeiras (3,34 + 3,33 + 3,33). |
| A06 | Recusado. Mantida a regra: dias da semana só por extração. |
| A07 | Já feito no backend (B18): janela por área, inicial incluída, final excluída, hora de Brasília. |
| B21 | Só o comprovante completo, sem pule reduzida. |
| A08 | Automático, só com a opção ligada no painel. O servidor sorteia; um por bilhete, na extração que corre primeiro, no 1º prêmio; só Jogo do Bicho. |
| A13 | Diálogo "Total estimado" com Cancelar e Enviar, depois da pré-validação. Se o valor oficial diferir, vale o do comprovante. |

### Exemplos

- **A02**, mínimo por aposta de R$ 5,00: R$ 4,99 recusado, R$ 5,00 e R$ 5,01 aceitos. No rateio, vale a parte de cada extração.
- **A05**, R$ 10,00: uma extração, 10,00; duas, 5,00 + 5,00; três, 3,34 + 3,33 + 3,33. "Por Todos" sem rateio cobra o valor inteiro em cada extração.
- **A06**: extração sem domingo não abre sorteio no domingo, para nenhuma modalidade.
- **A07**, janela 08:00 a 22:00: 07:59 recusa, 08:00 vende, 22:00 recusa. Janela 20:00 a 02:00 atravessa a meia-noite. Tela aberta às 21:59 e enviada às 22:00 é recusada no envio.

## Passos e critérios de aceite

### 1. A02 · A03

- [x] Definir mínimos por prêmio e pule, base do valor elevado, limiar inclusivo e quem autoriza. Separar de limite_venda e prever autorização no servidor.
- [x] **Aceite** — Registrar abaixo, igual e acima de cada limiar, autorização recusada e tratamento sem guardar senha.

### 2. A04 · A05

- [x] Definir por modalidade modos permitidos, padrão, múltiplas extrações e destino dos centavos. Rever divisão atual com dt-repeticao e definir quais dados brutos chegam ao servidor.
- [x] **Aceite** — Matriz Por Cada, Por Todos, modo obrigatório, uma e duas extrações e resto de centavo, com total oficial devolvido.

### 3. A06 · A07

- [x] Decidir dias por modalidade e janela local de instantâneos junto a ../zooloo/docs/exec-plans/completed/2026-12-22-dt-instantaneos.md. Incluir a decisão B21 do backend sobre pule reduzida e campos obrigatórios do comprovante.
- [x] **Aceite** — Exemplificar limites de horário, virada do dia e tela aberta antes do fechamento. Backend valida a venda no envio.

### 4. A08

- [x] Definir elegibilidade, mínimo, sugestão e aceite do brinde automático. Separar do texto de rodapé já retornado.
- [x] **Aceite** — Casos com e sem brinde, reenvio de chave e impressão mostram somente o concedido pelo servidor.

### 5. A13

- [x] Decidir se a venda exige diálogo de total e como tratar mudança de valor entre confirmação e registro.
- [x] **Aceite** — Simular cancelar, toque duplo e resposta perdida. No máximo uma chave por tentativa efetiva, sem afirmar que estimativa é oficial.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-24 — Decisões registradas. Backend: `ratear_sorteios`, mínimos, `MilharBrinde`, migration
  `2026-12-24_venda_minimos_milhar_brinde.sql`. App: diálogo do total, envio do rateio sem divisão e prêmio do brinde no pule.
- 2026-12-24 — Desvio: `components/aposta/confirmarRepeticao.ts` virou `confirmar.ts`, usado também pelo diálogo novo.
- 2026-12-24 — Testes: backend 231 + 539 e gate de cobertura; app 1175. Regressões: `dt-produto-venda.test.php` no backend;
  `preview.test.tsx`, `apostaHelpers.test.ts`, `validacaoBilhete.test.ts` e `comprovante.test.ts` no app (cancelar, toque duplo e resposta perdida).
- 2026-12-24 — Aparelho (SM-A715F) e painel, com registros de teste depois removidos: mínimo recusado com a mensagem por extração;
  Cancelar não grava; R$ 20,00 em três extrações gravou 6,67 + 6,67 + 6,66 no comprovante, no banco e nos relatórios; "Repetir" avisa do centavo.
- 2026-12-24 — **Não testado em aparelho:** milhar brinde (exige mudar o parâmetro único da banca) e impressão térmica. Ver A72.
- 2026-12-24 — Revisão do Codex em três rodadas. Corrigidos: parte rateada com base de prêmio zero, repetição de itens iguais
  com valores diferentes, prêmio do brinde ausente na reimpressão e ids malformados no rateio.
