# Nota de qualidade por área

Nota de A (sólido, testado, documentado) a D (frágil ou sem teste). Revise ao fechar um
exec-plan que mexe na área. Última revisão: 2026-10-05.

| Área | Nota | Por quê | Próximo passo |
|---|---|---|---|
| Autenticação / sessão | A- | Fluxo completo, testes, doc dedicada | Alinhar TTL do token (tech-debt) |
| Cliente REST (`apiClient`) | A | Refresh, retry e erros testados | Lint contra `fetch` cru |
| Aposta Jogo do Bicho | B+ | Fluxo completo com carrinho; venda antecipada com calendário; Preview, seletor de data, comprovante e `apostaService` com gate de 90% | Cobrir as demais telas de `app/aposta/*` |
| Lotinha / Quininha / Seninha | B | Cartela, surpresa, lote, carrinho por jogo e pule com testes | Sem amostra real de venda no legado (`../zooloo` tech-debt) |
| Impressão Bluetooth | B | Hardening feito; falta smoke no device | Task 9 do printer-hardening |
| Impressão interna (CloudPOS) | C | SDK oficial integrado, erros tratados e testados no JS; nunca rodou numa maquineta | Smoke na maquineta ([[2026-11-26-impressora-cloudpos]]) |
| Histórico / caixa / cancelamento | D | Endpoints existem no backend, sem tela | Exec-plan próprio |
| Design system | C | Tokens existem; hex ainda em componentes | Regra de lint + corrigir |
| Base de conhecimento | B | Reorganizada em 2026-10-05; `docs:check` | Agente de doc-gardening |
