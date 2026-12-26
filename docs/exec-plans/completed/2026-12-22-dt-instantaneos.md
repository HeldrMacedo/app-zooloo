---
created: 2026-12-22
updated: 2026-12-26
status: concluido
branch: codex/dt-instantaneos
tags: [divida-tecnica, p1]
---

# Falha de resultado e acabamento da revelação

## Objetivo

Distinguir falha de entrega de resultado válido e concluir a apresentação em aparelho antigo. Complementa o [plano de cartas](../active/2026-12-08-revelacao-cartas-instantaneo.md). Executar o teste físico uma vez e registrar o resultado também na Task 11 dele.

**Arquivos e pontos de intervenção** — components/revelacao/RevelacaoInstantanea.tsx, components/revelacao/CartaResultado.tsx, components/revelacao/efeitos.ts, utils/revelacaoInstantanea.ts, assets/revelacao/LICENCAS.md.

## Passos e critérios de aceite

### 1. A29

- [x] Distinguir numeros_sorteados ausente ou inválido de resultado válido sem prêmio. Oferecer consulta do bilhete já registrado sem refazer a venda e sem inferir ganhador.
- [x] **Aceite** — Nos modos N, C e A testar resposta parcial, vazia e válida premiada ou não. Falha nunca anuncia derrota nem permite nova cobrança automática.

### 2. A31 · A32

- [x] Preparar 25 imagens originais, moldura, verso e fundo conforme a seção Arte do design. Registrar licenças e mapear requires estáticos em efeitos.ts. Prever alternativa textual para glifo ausente.
- [ ] **Aceite** — Conferir todos os grupos, inclusive pavão, na CloudPOS antiga sem quadrados, cortes ou travamento.
  **NÃO TESTADO na CloudPOS**: o dono vai testar depois (A32 na [dívida técnica](../tech-debt.md)). Conferido no A71.

### 3. A33 · A34

- [x] Ouvir trava, rufar e neutro. Ajustar cortes se necessário, implementar suspense do último dígito do primeiro prêmio e som por trava. Respeitar pular e desmontar.
- [x] **Aceite** — Testar com som ativado e desativado, repetição e saída no meio da animação. Conferir sincronismo, liberação do áudio e resultado idêntico ao recebido.

## Verificação e encerramento

- [x] Para cada alteração, reproduzir o cenário de aceite antes da correção, automatizar a regressão quando aplicável e repetir após a mudança. Registrar decisões com responsável e data. Se uma proposta for recusada, documentar a regra mantida.
- [x] Em Expo 54 e React Native 0.81, preservar o servidor como fonte dos valores oficiais. Usar `apiCall` e `useAuth()` onde aplicável. Atualizar a documentação afetada e rodar `npm run check`. Registrar modelo e versão para ensaios físicos.
- [x] Anexar evidências sem dados pessoais, remover somente itens resolvidos da [dívida técnica](../tech-debt.md) e arquivar em `completed/` quando todos tiverem desfecho. Atualizar referências no índice e no roadmap.

## Log de progresso

- 2026-12-22 — Escopo e critérios definidos a partir da dívida técnica. Execução pendente.
- 2026-12-26 — Decisões do dono: arte gerada por IA (Codex); falha é número ausente, vazio ou malformado, posição que não
  chega à `colocao_final` ou `premio_total` inválido; um item com falha basta para não revelar nada; "Consultar resultado"
  só relê por `detalhe`. Limite aceito: número faltando além da colocação apostada não é percebido (sem `qtd_premios` na resposta).
- 2026-12-26 — A29: `falhaResultado` em `utils/jogoInstantaneo.ts`, aviso no pule, na impressão e no detalhe. Durante a
  falha, o detalhe também esconde o selo de prêmio e o botão de pagar do item instantâneo.
- 2026-12-26 — A31/A32: 25 bichos, moldura, verso e fundo em WebP (1,1 MB no total), sem emoji. Se a imagem falhar, aparece o
  número do grupo.
- 2026-12-26 — A34: um som por dígito travado e suspense no último do 1º prêmio; os sons pendentes são cancelados ao
  acelerar, pular ou sair.
- 2026-12-26 — Ensaio no Samsung A71 (SM-A715F, Android 13, app debug 1.0.0), com a falha e os 25 grupos simulados por um
  proxy local. OK: falha em N, C e A sem anunciar derrota e sem nova venda; consulta com falha persistente e com sucesso;
  25 grupos sem corte (pavão incluído); modo C; acelerar, "Pular" e voltar no meio da animação; repetição. Os números do
  pule e do detalhe conferem com `mov_sorteio`. O ensaio achou e levou a corrigir: áudio preso depois de sair (`remove()`
  não libera o player nativo; faltava `release()`) e uma faixa clara nas cartas.
- 2026-12-26 — Revisão do Codex em três rodadas: 8 apontamentos, todos confirmados e corrigidos (validação do resultado,
  prêmio visível durante a falha, foco de áudio ao pular, selo sobre o grupo na carta pequena).
- 2026-12-26 — A33: o dono testou no A71 e aprovou os sons; nenhum corte precisou de ajuste.
- 2026-12-26 — Conferidos no A71 os dois últimos ajustes: o selo "PREMIADO" não cobre o grupo na carta pequena (prêmio
  simulado na 1ª e na 3ª) e "Pular" no meio de um som libera o foco de áudio em meio segundo, sem player vivo.
- 2026-12-26 — Plano fechado. Pendência: A32 na CloudPOS antiga, que o dono testa depois.
