---
created: 2026-11-26
updated: 2026-11-29
fase: Fase 5
status: concluido
branch: feat/coleta
tags: [tarefa, status/concluido, financeiro]
---

# Coleta: saldo e lançamentos financeiros

O módulo Coleta do legado (`w/coleta`) permite consultar saldo e registrar lançamentos
(individual, em lote, por boletim) com recibo: `SaldoActivity`, `LancamentoActivity`,
`LancamentoLoteActivity`, `LancamentoBoletimActivity`, `ReciboActivity`. É usado pelo
coletor/gerente que recolhe o dinheiro do vendedor.

## Escopo

- Entra (se o negócio confirmar que o Zooloo usa coleta): saldo do vendedor, lançamento
  individual com recibo impresso, lançamento em lote.
- Fora: lançamento por boletim até entender o formato no legado.
- Fora: qualquer cálculo de saldo no app.

## Dependências

- **Decisão de negócio primeiro:** quem usa (vendedor ou coletor), com qual perfil de acesso.
- Backend: não há endpoints de coleta; precisa de modelo (`mov_*`) e services em `../zooloo`.
- Permissão por perfil no login (`permissoes`) — ver [[autenticacao]].

## Critérios de Aceite

- [x] Decisão registrada (implementar ou descartar), com o motivo, neste plano.
- [x] Se implementado: lançamento idempotente, recibo impresso, saldo relido do backend.
- [x] Tela visível só para o perfil autorizado.
- [x] [[backend-zooloo]] atualizado.
- [x] `npm run check` verde (ver último registro do log)

## Subtarefas

1. [x] Ler `w/coleta` no `../app-base` para mapear campos e fluxo de cada lançamento.
2. [x] Validar com o negócio uso, perfis e tipos de lançamento.
3. [x] Modelo e endpoints no backend.
4. [x] `services/coletaService.ts` + telas + recibo.
5. [x] Testes + docs.

## Referências

- [[AGENTS]]
- [[app-base-legado]]
- [[arquitetura-dados]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-11-29: branch `feat/coleta` criada. Subtarefa 1 feita (leitura de `../app-base/sources/.../w/coleta`).
  Mapa do legado (API `Cobranca.svc`, SOAP-like JSON; todo body leva `Cliente_ID`, `chrSerial`,
  `chrCodigoPonto`, `chrCodigoOperador`, `strToken`, `sdtDataHoraTerminal`):
  - `Saldo` (`sdtData`, `tnyTipoGuia`) -> `arrSaldo[]`: `chrCodigoPonto`, `vchNome`, `numValorGuia`,
    `numValorAcertado`, `numValorLancamento`, `sdtUltimaGuia`. Tela filtra D(eve)/H(aver)/T(odos), rodapé
    com totais (qtd pontos, acertado, saldo, falta) e botão imprimir (`ReciboSaldo`).
  - `SaldoBoletim` (mesmo formato) alimenta o lançamento por boletim.
  - `ResumoPonto` (`chrCodigoPonto`) -> `numSaldoAtual`, `numSaldoDia`, `numAcertadoDia`,
    `sdtDataUltimaGuia`, `vchMapJSON` (localização do ponto).
  - `LancamentosDia` (`sdtData`, `tnyTipoGuia`) -> `arrLancamentos[]` (`LancamentoColeta`:
    `Movimentacao_ID`, `chrCodigoPonto`, `vchNomePonto`, `numValor`, `numValorSaldo`,
    `sdtDataHoraLancamento`, `vchObservacao`, `vchTipoLancamento`, `bitPermiteExclusao`).
  - `InserirLancamento` (`arrLancamentos[]`) — aceita vários itens: individual e lote usam o mesmo
    endpoint. Tipo: `Pagamento`=0 (coletor paga ao ponto) / `Coleta`=1 (coletor recolhe do ponto).
    A tela avisa quando o tipo escolhido contraria o sinal do saldo (confirmação).
  - `ExcluirLancamento` (`Movimentacao_ID`), só se `bitPermiteExclusao`.
  - Extras fora de escopo: `ConsultaPule`, `ConsultarCancelamento`/`ConfirmarCancelamento` (cancelar
    pule no ato da coleta), `Localizacao`/`EnviarLocalizacao` (GPS do ponto/coletor).
  - `ReciboColeta`: `chrCodigoOperadorColetor`, `chrCodigoPontoColeta`, `vchNomePonto(Coletado)`,
    `numValorLancamento`, `sdtDataHoraLancamento`, `tipoLancamento`, `vchObservacao`.
  - Backend `../zooloo`: nada de coleta. Existem `mov_caixa`/`mov_caixa_lancamentos` (caixa do
    vendedor), `CaixaRestService` e `FechamentoDiaRestService`; avaliar se lançamento de coleta
    reaproveita `mov_caixa_lancamentos` antes de criar tabela nova.
  - **Bloqueio:** subtarefa 2 (decisão de negócio: quem usa, perfil, tipos) depende do dono do produto.
    Subtarefas 3-5 não iniciadas até a decisão. Sem idempotência no legado (sem chave de cliente no
    `InserirLancamento`): o critério "lançamento idempotente" exige chave nova no contrato.
- 2026-11-29: **Decisão (negócio):** o Zooloo usa coleta; quem coleta é o coletor/gerente (`cad_coletor`,
  perfil vindo do login como `coletor`); tipos de lançamento: Pagamento e Coleta (individual e lote).
  Fora de escopo mantido: boletim, cancelamento de pule, localização.
- 2026-11-29: backend (`../zooloo`, branch `feat/coleta`): migration `2026-11-29_coleta_lancamentos.sql`
  (reaproveita `mov_caixa_lancamentos`: `coletor_id`, `data_hora`, `chave_idempotencia` único; operações
  COLETA/PAGAMENTO COLETA; **corrige sinal de SAIDA nas triggers do caixa**), `Coleta` + `ColetaRestService`
  (`saldos`, `lancamentos`, `lancar`, `excluir`), login devolve `coletor`. `composer check` verde.
  Rulings: ponto = vendedor; carteira = `cad_vendedor.coletor_id` (+ `cfg_coletor_area` se `outras_areas='S'`);
  saldo a recolher = líquido − comissão − prêmios pagos (comissão fica com o ponto), acumulado de todo o
  histórico; coletor só exclui o próprio lançamento no mesmo dia; coletor entra em terminal `multi_usuario`.
- 2026-11-29: app: `types/coleta.ts`, `services/coletaService.ts`, `utils/coletaHelpers.ts`, perfil `coletor`
  em `secureStorage`/`auth`/`AuthContext`, menu "Coleta" (`secoesVisiveis`), telas `app/coleta/*`
  (saldos, lançamento + recibo, lote, lançamentos do dia). `npm run check` verde.
  **Falta:** validar em aparelho com impressora e com dados reais (saldo histórico: confirmar com o negócio
  se o acumulado deve começar numa data de corte); revisão final; mover para `completed/`.
- 2026-11-29: revisão final (2 revisores independentes). **Corrigido com teste:** `parseValor` aceitava
  `0.500` como 500 (agora o 1º grupo de milhar não começa com 0) e a tela mostra o valor lido embaixo do campo;
  chaves de idempotência agora em `chaveDaTentativa` (sobrevivem a remontar a tela e a mudar-e-voltar o valor;
  expiram em 10 min); confirmação do lote lista ponto/tipo/valor; filtro Deve/A receber usa `tipo_sugerido`.
  Backend: lock por ponto no lote + único `mov_caixa(data, vendedor_id)`; recibo de reenvio é o original;
  chave única por coletor; entradas não escalares viram 422; `_auth` do corpo descartado em `rest.php`;
  login escolhe o coletor de menor id. `npm run check` (454 testes) e `composer check` verdes.
  **Menores adiados (app):** alerta de confirmação empilhável com toque duplo (individual e excluir); tipo da
  linha do lote pode mudar com o refresh de foco; falha na recarga após excluir fica silenciosa; observação
  longa é cortada no recibo (sem quebra em linhas); `accessibilityLabel` do tipo no lote sem o valor atual;
  `login()` grava o perfil de coletor depois do token. Registrados em `docs/exec-plans/tech-debt.md` (Coleta).
  Backend: ver `tech-debt.md` do `../zooloo`.
- 2026-11-29: segunda revisão de código (app e backend), todas as pendências corrigidas com teste.
  **Decisão (corte do saldo):** data de início da coleta global, `cfg_parametros.coleta_data_inicio`
  (editável em Parâmetros do Sistema); o saldo soma vendas, prêmios e lançamentos a partir dela até o
  fim da data pedida; `saldos` devolve `saldo_desde` e a tela mostra "Saldo desde DD/MM/AAAA".
  Backend: chave de lançamento excluído fica consumida (`mov_coleta_chave_excluida`, reenvio = 422);
  reenvio de ponto que saiu da carteira devolve o original; `excluir` usa a mesma trava por ponto;
  somas em centavos; testes de `outras_areas`, prêmio pago, corte, dia passado, concorrência real e
  login de coletor em terminal `multi_usuario = 'N'`; plano próprio em
  `../zooloo/docs/exec-plans/completed/2026-11-29-coleta-backend.md`.
  App: rotas `/coleta/*` redirecionam quem não é coletor; chave por ponto + tipo + valor (sem
  observação, igual no individual e no lote) persistida no AsyncStorage por 24 h
  (`services/coletaChaves.ts`); recusa 4xx libera a chave, falha de conexão avisa que pode ter sido
  gravado; aviso de `repetido`; resposta sem recibo tratada; erro do lote cita o nome do ponto e a
  confirmação é numerada; teto de 100 itens avisado antes; reimpressão sai como original se o recibo
  não saiu no lançamento (`services/coletaRecibos.ts`); `AuthContext` usa a mesma condição do storage
  para o perfil. `npm run check` e `composer check` verdes.
  Concluído e integrado em `main`. **Antes de publicar:** preencher `coleta_data_inicio` em produção e validar em aparelho (registrado em `tech-debt.md`).
