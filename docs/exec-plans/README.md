# Planos de execução

Todo trabalho com mais de um passo tem um plano versionado aqui. O agente lê o plano antes
de codar e registra o progresso nele.

```
active/      em andamento (um arquivo por iniciativa: AAAA-MM-DD-assunto.md)
completed/   concluídos — histórico, não editar além de correções de link
tech-debt.md dívida técnica conhecida (fila para limpeza)
roadmap.md   quadro Kanban do Obsidian — visão resumida, aponta para os planos
```

## Ciclo

1. Crie `active/AAAA-MM-DD-assunto.md` a partir de `templates/nova-tarefa.md`.
2. Coloque no roadmap (coluna "Em Andamento") com link para o plano.
3. Atualize o **Log de progresso** no fim do plano a cada sessão.
4. Ao terminar: `npm run check` verde, `status: concluido`, `git mv` para `completed/`,
   mova o card no roadmap.

## Ativos

Review de 15/12 — A1, A2, A3 e A4 concluídos.

- [2026-08-04-printer-hardening](active/2026-08-04-printer-hardening.md) — Tasks 1–8 feitas;
  falta validar permissões, reconexão, falhas e larguras no Bluetooth (Task 9).
- [2026-12-08-revelacao-cartas-instantaneo](active/2026-12-08-revelacao-cartas-instantaneo.md) —
  resultado instantâneo em cartas (modos N/C/A da banca); backend primeiro

Lacunas em relação ao app legado (`../app-base`), levantadas em 2026-11-26. Planos restantes,
na ordem sugerida (venda primeiro, depois pós-venda, depois sistema):

- [2026-11-26-meio-pagamento-pix-infinitepay](active/2026-11-26-meio-pagamento-pix-infinitepay.md) — modal Pix (InfinitePay) ou dinheiro, meios ativados no backend
- [2026-11-26-cadastro-terminal](active/2026-11-26-cadastro-terminal.md) — bloqueado até definir solicitação pré-login no backend
- [2026-11-26-observabilidade-atualizacao](active/2026-11-26-observabilidade-atualizacao.md) — crash report, ping, atualização, GPS (ADR)
  - sub-projeto A concluído: [2026-12-02-atualizacao-app](completed/2026-12-02-atualizacao-app.md); próximo C+D (ping e diagnóstico, ADR do GPS)

Correções da [auditoria de paridade com o app-base de 2026-12-07](../references/auditoria-paridade-app-base-2026-12-07.md).
Os planos `2026-12-07-*` estão concluídos (lista abaixo). Itens que dependem de decisão do negócio
estão no `tech-debt.md`.

Fora do escopo por ora (existem no legado, sem plano): apostas esportivas, rifa, show de
prêmios, bingo, bolão, e-ticket, recarga de celular, venda de PIN, saque, PIX avulso,
promoções, propaganda e o módulo Mago.

## Concluídos

- [2026-12-15-p2-p3-comissao-premios-cobertura](completed/2026-12-15-p2-p3-comissao-premios-cobertura.md) — CR-06/16/17:
  comissão nula, Resetar limpa os intervalos e gate de cobertura de volta (testado em aparelho, sem impressão)
- [2026-12-15-p2-recuperacao-repeticao](completed/2026-12-15-p2-recuperacao-repeticao.md) — CR-07/08/09/10/13/15:
  estimativa da venda pendente, `resolverPendencia`, avisos antes de repetir (testado em parte no
  aparelho)
- [2026-12-15-p1-isolamento-operador](completed/2026-12-15-p1-isolamento-operador.md) — CR-02/03:
  carrinho e venda pendente por operador (ADR-003; não testado em aparelho)

- [2026-12-15-p1-confirmacao-pagamento-app](completed/2026-12-15-p1-confirmacao-pagamento-app.md) — CR-04: o app
  paga só a `versao_pagamento` consultada e reconfirma se o prêmio mudou (testado em aparelho em 2026-12-21)
- [2026-12-07-venda-paridade-app-base](completed/2026-12-07-venda-paridade-app-base.md) — extração incompatível com a colocação desabilitada no Preview, cotação 0 recusada, `qtd_max_palpites` no JB e `palpiteRegras` como espelho do backend (validar em aparelho)
- [2026-12-07-pule-parametrizado-colunas](completed/2026-12-07-pule-parametrizado-colunas.md) — textos do pule vindos da banca e largura por impressora (validar em aparelho)
- [2026-12-07-permissoes-filtros-pos-venda](completed/2026-12-07-permissoes-filtros-pos-venda.md) — permissões escondem Reimprimir/Cancelar/Pagar, filtro Premiados, faixa de datas, resultados por jogo e 2ª via do comprovante de prêmio (validar em aparelho)
- [2026-12-05-jogos-instantaneos](completed/2026-12-05-jogos-instantaneos.md) — Mod. Instantânea (Milhar, Centena, Dezena e Grupo) com resultado no pule (validar em aparelho)
- [2026-11-26-pagamento-premio](completed/2026-11-26-pagamento-premio.md) — consulta e pagamento de bilhete premiado (comprovante impresso)
- [2026-11-26-recursos-venda](completed/2026-11-26-recursos-venda.md) — repetir aposta, surpresinha e pré-validação do carrinho; prêmio/valor fixo descartado
- [2026-11-26-resultados](completed/2026-11-26-resultados.md) — resultados do JB por dia, impressão e imagem (validar em aparelho)
- [2026-11-26-impressora-cloudpos](completed/2026-11-26-impressora-cloudpos.md) — impressora interna da POS (SDK WizarPOS CloudPOS)
- [2026-12-02-atualizacao-app](completed/2026-12-02-atualizacao-app.md) — versão mínima e atualização do app por APK (aplicar a migration do backend antes de publicar)
- [2026-11-26-leitor-qrcode-pule](completed/2026-11-26-leitor-qrcode-pule.md) — QR no pule (térmica e imagem) e leitor por câmera
- [2026-11-26-jogos-quininha-seninha-lotinha](completed/2026-11-26-jogos-quininha-seninha-lotinha.md) — cartela de dezenas, surpresa, lote e Home com os 4 jogos (validar em aparelho)
- [2026-11-26-fila-offline-venda](completed/2026-11-26-fila-offline-venda.md) — venda idempotente; sem venda offline (ADR-001)
- [2026-11-26-conta-operador](completed/2026-11-26-conta-operador.md) — troca de senha e Meu perfil (circulares adiadas)
- [2026-11-26-coleta-lancamentos](completed/2026-11-26-coleta-lancamentos.md) — saldo e lançamentos do coletor (validar em aparelho e preencher `coleta_data_inicio` antes de publicar)
- [2026-11-26-caixa-relatorios](completed/2026-11-26-caixa-relatorios.md) — caixa, movimento do dia, comissão, fechamento do dia e menu hambúrguer
- [2026-11-26-bilhetes-consulta-cancelamento](completed/2026-11-26-bilhetes-consulta-cancelamento.md) — lista, detalhe, 2ª via e cancelamento de bilhetes
- [2026-11-26-bicho-demais-modalidades](completed/2026-11-26-bicho-demais-modalidades.md) — centena, dezena, grupo, combinadas e palpites cotados
- [2026-11-15-sorteios-futuros-calendario](completed/2026-11-15-sorteios-futuros-calendario.md) — venda antecipada com calendário (plano no backend)
- [fase-1-autenticacao](completed/fase-1-autenticacao.md)
- [fase-2-aposta-bicho](completed/fase-2-aposta-bicho.md)
- [logica-tela-premios](completed/logica-tela-premios.md)
- [btn-resetar-premios](completed/btn-resetar-premios.md)
- [BUG-001 — data de sorteio hardcoded](completed/BUG-001-aposta-service-data-hardcoded.md)
