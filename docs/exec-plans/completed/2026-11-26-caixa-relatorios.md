---
created: 2026-11-26
updated: 2026-11-29
fase: Fase 5
status: concluido
branch: feat/caixa-relatorios
tags: [tarefa, status/concluido, relatorios, financeiro]
---

# Caixa e relatórios do vendedor

O legado oferece caixa, guia de movimento do dia, jogo do dia, relatório de comissão e
fechamento manual do dia (`CaixaActivity`, `GuiaMovimentoActivity`, `JogoDiaActivity`,
`RelatorioComissaoActivity`, `FechamentoDiaManualActivity`, `RelatorioActivity`).
O app não tem nenhum relatório.

## Escopo

- Entra: **Caixa** — resumo do período (vendas, cancelamentos, prêmios pagos, comissão, saldo).
- Entra: **Guia de movimento / jogo do dia** — vendas do dia por extração/modalidade.
- Entra: **Comissão** — valores vindos do backend (nunca calculados no app).
- Entra: **Fechamento do dia** — se o negócio usar; ação no backend, comprovante impresso.
- Entra: impressão de todos os relatórios na térmica.
- Fora: relatórios administrativos (são do painel Adianti).

## Dependências

- Backend já tem `CaixaRestService::resumo` e `VendasJbRestService::relVendasJb` /
  `consultaVendasJb`. Conferir se cobrem caixa e guia de movimento.
- Comissão e fechamento do dia: provavelmente endpoints novos em `../zooloo`.
- Confirmar com o negócio quais relatórios o vendedor realmente usa.

## Critérios de Aceite

- [x] Cada relatório mostra só valores do backend e imprime na térmica.
- [x] Filtro de período com padrão "hoje".
- [x] Fechamento do dia (se entrar) é idempotente e bloqueia nova venda conforme regra do backend.
- [x] [[backend-zooloo]] atualizado.
- [x] `npm run check` verde

## Subtarefas

1. [x] Levantar com o negócio a lista de relatórios necessária.
2. [x] Conferir contratos de `CaixaRestService::resumo` e `VendasJbRestService`.
3. [x] Endpoints que faltarem no backend.
4. [x] `services/relatorioService.ts` + testes.
5. [x] Telas de caixa, movimento do dia e comissão.
6. [x] Layout ESC/POS de relatório (reaproveitar o do pule).
7. [x] Fechamento do dia, se aprovado.
8. [x] Docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[backend-zooloo]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-11-29: botão hambúrguer (aba "Menu" à direita de Ajustes) abre `MenuPrincipal` (bottom sheet) com a seção Relatórios (Caixa, Movimento do dia, Comissão), lida de `constants/menu-itens.ts`. Itens sem `rota` aparecem "Em breve". Falta: subtarefas 1–8 (telas reais; preencher `rota` ao criar cada uma). Novas seções/itens entram só em `menu-itens.ts`.
- 2026-11-29: subtarefa 2 — contratos conferidos. `CaixaRestService::resumo` cobre caixa e comissão, mas só aceitava 1 dia e somava comissão de cancelados; sem quebra por modalidade. `VendasJbRestService` **não** serve ao app (não escopa por vendedor; vazamento entre vendedores → tech-debt do backend). Legado: `JogoDiaActivity` é de apostas esportivas, não existe equivalente; Caixa/Guia/Comissão pediam senha gerencial (ver pendências).
- 2026-11-29: subtarefa 3 — backend (`../zooloo`, branch `feat/caixa-relatorios`, commit e0541bf): `resumo` com `data_inicio`/`data_fim` (≤ 93 dias, `data` legado ok), `por_modalidade`, comissão sem cancelados. Integração + unitários verdes.
- 2026-11-29: subtarefas 4–6 e 8 — `relatorioService`, `types/relatorio.ts`, `utils/relatorioHelpers.ts` (ESC/POS), telas `app/relatorios/{caixa,movimento,comissao}` sobre `RelatorioBase`, itens do menu com rota. `npm run check` verde.
- (superado pelas entradas abaixo) Pendências: (1) **subtarefa 1** — confirmar com o negócio quais relatórios o vendedor usa e se o legado exigia **senha gerencial** para abrir relatórios (o app novo não pede); (2) **subtarefa 7** — fechamento do dia só se aprovado (não há endpoint nem tabela no backend; legado `FechamentoDiaManualActivity`); (3) ver na maquineta real o layout impresso e o botão do menu.
- 2026-11-29: subtarefa 1 decidida pelo dono: **os mesmos relatórios do app-base** (Caixa, Guia de movimento → "Movimento do dia", Comissão, Fechamento manual). `JogoDiaActivity` é esportivo e fica fora. Senha gerencial do legado **não** foi portada (ruling: não existe no backend novo; custo se errado: qualquer um com o app logado vê os relatórios do vendedor).
- 2026-11-29: subtarefa 7 — backend `FechamentoDiaRestService::situacao/fechar` + tabela `mov_fechamento_dia` (migration `2026-11-29_fechamento_dia.sql`); `registrar` recusa venda com o dia fechado ("Dia fechado. Novas vendas só a partir do próximo dia."). App: `app/relatorios/fechamento.tsx` (confirma, fecha, imprime comprovante; "Imprimir comprovante" refaz via `fechar` idempotente). Decisões: trava por data (abre sozinha no dia seguinte, sem reabrir pela API — o legado reabria por nova autenticação); só bloqueia venda, não cancelamento (ver `tech-debt` do backend).
- 2026-11-29: menu em ordem alfabética (pt-BR) e com folga da barra de navegação (`useSafeAreaInsets`). `npm run check` verde (368 testes).
- Falta (fora do código): validar na maquineta o layout impresso, o menu com a barra de navegação e o fechamento ponta a ponta. Publicar o backend **antes** do app.
- 2026-11-29: correções da revisão de código (plano do backend
  `../zooloo/docs/exec-plans/completed/2026-11-29-revisao-caixa-relatorios.md`). App: reimpressão do
  fechamento só lê `situacao` (não chama `fechar`, que fecharia o dia seguinte com a tela aberta desde
  ontem) e marca 2ª via; `fechar` envia o dia da tela; período por `dias` (data do servidor);
  trava síncrona contra toque duplo; releitura após erro; aviso de dia fechado em modalidades;
  movimento com quantidade/sigla e chave por id; título "Movimento"; separador de milhar em
  `formatarMoeda`; acessibilidade e modo escuro no menu. Publicar: migrations → backend → app.
