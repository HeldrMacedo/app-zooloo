# Nota de qualidade por área

Nota de A (sólido, testado, documentado) a D (frágil ou sem teste). Revise ao fechar um
exec-plan que mexe na área. Última revisão: 2026-12-29.

| Área | Nota | Por quê | Próximo passo |
|---|---|---|---|
| Autenticação / sessão | A- | Fluxo completo, credenciais em fila com geração de sessão, testes de concorrência e do `exp`, doc dedicada; logout revoga no servidor | Revogar par cuja resposta se perdeu (A57, backend) |
| Cliente REST (`apiClient`) | A | Refresh, retry e erros testados; `fetch` cru barrado no lint; classe e método conferidos contra o backend (`rest:check`) | Conferir também payload e resposta |
| Aposta Jogo do Bicho | B+ | Fluxo completo com carrinho; venda antecipada com calendário; Preview, modalidades, palpites, prêmios (com Resetar), seletor de data, comprovante, pule e `apostaService` com gate de 90%; jornada Maestro do login ao Preview (aparelho, 2026-12-26); venda sem resposta conciliada por vendedor (testado em aparelho em 2026-12-23); diálogo do total e rateio no servidor (aparelho, 2026-12-24); limite de 150 e estados do Preview (aparelho, 2026-12-25); "Repetir" fiel ao digitado (aparelho, 2026-12-25) | Repetir a queda de rede na maquineta (A40); milhar brinde no aparelho (A72) |
| Pix na venda | B- | Escolha do meio, espera, retomada e cancelamento com testes e gate de 90%; conferido em aparelho em 2026-12-26 com a InfinitePay simulada | Venda real com estorno e checkout na maquineta (A73) |
| Lotinha / Quininha / Seninha | B | Cartela, surpresa, lote, carrinho por jogo e pule com testes; `dezenas.tsx` e `cartelaDezenas.ts` no gate de 90% | Sem amostra real de venda no legado (`../zooloo` tech-debt) |
| Jogos instantâneos | B+ | Resultado validado antes de revelar, consulta sem nova venda, cartas com arte própria e sons, com testes; conferido em aparelho em 2026-12-26 | Ver a revelação na CloudPOS antiga (A32) |
| Impressão Bluetooth | B | Permissões e avisos conferidos em aparelho em 2026-12-26; queda da conexão coberta só por teste automatizado | Conferir no papel (A44, A76) |
| Impressão interna (CloudPOS) | C | SDK oficial integrado, erros tratados e testados no JS; nunca rodou numa maquineta (smoke CloudPOS pendente) | Smoke na maquineta ([[2026-11-26-impressora-cloudpos]]) |
| Bilhetes / cancelamento / prêmio | B | Lista, detalhe, 2ª via, cancelamento, leitor de QR e pagamento entregues com testes | Conferir a 2ª via do prêmio na térmica |
| Caixa / relatórios / fechamento | B+ | Caixa, movimento, comissão, resultados e fechamento entregues com testes; comissão segue a permissão devolvida pelo servidor na última consulta (tela conferida em aparelho em 2026-12-22) | Conferir a impressão na térmica |
| Coleta | B+ | Saldos, lançamento, lote e lançamentos do dia com testes; reenvio sem duplicar, inclusive com o app morto no meio, conferido em aparelho em 2026-12-26 | Conferir o recibo no papel (A55) |
| Conexão / diagnóstico / relatório de falhas | B | Sinal, diagnóstico e sanitização com testes; conferido em aparelho em 2026-12-26, com receptor local no lugar do Sentry | Ativar com o DSN real ([plano](exec-plans/active/2026-11-26-observabilidade-atualizacao.md)) e ver na CloudPOS (A77) |
| Design system | A- | Paleta clara e escura única, com lint de cor e de peso de fonte; todas as telas conferidas no A71 e em 360×640, com fonte até 1,3x (2026-12-29) | Teclado sobre o cancelamento e nome lido nos botões (A82, A83); conferências restantes (A84) |
| Automação de PR | B | `npm run check` em workflow e hook `pre-push`, conferidos em cópia limpa | Ver a CI no GitHub (A78) |
| Base de conhecimento | B | Reorganizada em 2026-10-05; `docs:check`; limite dos valores (ADR-004) e navegação (ADR-005) registrados | Agente de doc-gardening |
