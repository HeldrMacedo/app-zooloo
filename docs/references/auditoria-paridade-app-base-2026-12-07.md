# Auditoria de paridade: app-zooloo (+ backend zooloo) × app-base

**Data:** 2026-12-07
**Escopo:** regras de negócio e telas do app legado `../app-base` (APK decompilado, Cambista Mobile
8.13) comparadas com o app `app-zooloo` e, quando a regra é de servidor, com o backend `../zooloo`.
Áreas: venda (JB, Quininha, Seninha, Lotinha, instantâneo), pós-venda (bilhetes, cancelamento,
reimpressão, prêmio, relatórios, resultados, fechamento), sessão/terminal/impressão e Coleta.
**Fora de escopo:** esportes (Odin), rifa, bingo, show de prêmios, bolão, recarga, PIN, saque,
PIX avulso, promoções e propaganda. Nenhum desses módulos foi portado.
**Método:** leitura de código. O legado está ofuscado (JADX), por isso os nomes de classe curtos
(`a5/m4.java` etc.). Os itens com ✔ foram conferidos de novo direto no código ou no banco. O que
depende do servidor legado (que não está no APK) aparece como "não confirmado".

Abreviações de caminho:
- `AB/` = `app-base/sources/`
- `CM/` = `AB/cambista/sportingplay/info/cambistamobile/`
- `ZB/` = `zooloo/app/service/`
- `BRS` = `ZB/rest/BilheteRestService.php`

## Conclusão

- **No legado, o app calculava e validava quase tudo** a partir da configuração baixada (formato
  do palpite, limites, cotação, faixa de prêmios). Na reescrita, o cálculo de valor e de prêmio
  passou para o backend (`ApostaValorCalculator`, triggers). Já várias **validações da venda do JB
  comum ficaram só no app ou se perderam**: o backend aceita qualquer palpite e qualquer colocação
  até 10.
- **No pós-venda faltam barreiras de estado no backend:** o cancelamento não olha prêmio pago,
  apuração nem dia fechado, e o `pode_pagar` não é aplicado.
- **O pule imprime regra fixa no código** (prazo de reclamação, milhar brinde, nome da banca), mas
  o backend já tem esses parâmetros.
- **O que ficou melhor que o legado:** idempotência da venda e da coleta, venda pendente
  (ADR-001), trava contra pagamento duplo, fechamento do dia idempotente, rate limit no login e
  hora de encerramento conferida no servidor.
- **Correção para a auditoria do backend** (`zooloo/docs/references/auditoria-paridade-2026-12-06.md`):
  lá está escrito que "a venda limita a colocação por [`premiacao_maxima`] (`BilheteRestService.php:844`)".
  Isso vale só para o instantâneo. A linha 844 é um comentário dentro do ramo instantâneo. ✔

## ALTA: regra, dinheiro ou fiscal

| # | Problema | Legado | Zooloo | Correção |
|---|---|---|---|---|
| 1 ✔ | **Formato do palpite do JB comum só é validado no app.** O backend não confere tamanho, faixa (grupo de 01 a 25) nem repetição de dígitos. Só o instantâneo (`JogoInstantaneo::validarPalpites`) e a cartela (`CartelaDezenas::validar`) são validados. Isso viola a regra de ouro. | `AB/a5/m4.java:52-68,85-101,138-176` | App: `utils/palpiteRegras.ts:96,138-172`. Backend: nada em `BRS:795-860` | Criar um validador de palpite do JB no `prepararJogo`, como o do instantâneo. **Feito:** backend `PalpiteJb` (2026-12-14); `utils/palpiteRegras.ts` é o espelho (2026-12-15) |
| 2 ✔ | **Colocação × `premiacao_maxima` não é conferida na venda comum.** Dá para vender (e cobrar) do 6º ao 10º numa extração que apura até o 5º. A tela de prêmios usa uma grade fixa de 1 a 10. O legado também limitava a quantidade mínima e máxima de prêmios e os prêmios permitidos por extração. | `AB/a5/j3.java:338-389`; `AB/a5/j4.java:213-252` | `app/aposta/premios.tsx:26,72-93`; `BRS:842-853` | Recusar `colocacao_final > premiacao_maxima` no backend; o app limita a grade com o valor do `listar`. **Feito:** backend recusa (2026-12-14); o app desabilita a extração no Preview (2026-12-15), a grade segue de 1 a 10 |
| 3 ✔ | **Cancelamento sem barreira de estado.** `cancelar` não recusa bilhete com prêmio pago, com sorteio apurado nem com o dia fechado, e não trava a linha (`new MovJb` sem `FOR UPDATE`). A trigger `trg_mv_jb` não trata cancelamento. O resumo gravado no fechamento fica diferente do caixa. | servidor (não confirmado) | `BRS:420-497`; o `pagar` trava (`ZB/jb/PagamentoPremio.php:105-144`) | Recusar com item pago, sorteio encerrado ou dia fechado; `FOR UPDATE` |
| 4 ✔ | **`pode_pagar` / `pode_pagar_outro` não são aplicados.** Qualquer vendedor dono do bilhete paga o prêmio. | `bloquearPagamentoPremio` (`CM/activity/menu_lateral/pagamento_premio/BilhetesPremiadosActivity.java:199,215`) | Só aparecem no login e no `VendedorRestService`; `PremioRestService` e `PagamentoPremio` não leem | Conferir em `situacao` e em `pagar` |
| 5 ✔ | **O pule imprime regra fixa.** "ZOOLOO - COMPROVANTE", "Reclamações: 6 dia(s)" e a milhar brinde de 5,00/300,00 estão no código. O backend tem `nome_banca`, `mensagem_01..05`, `valor_milhar_brinde` e `dias_prazo_premio`, e usa o último no pagamento. Se a banca mudar o prazo, o pule passa a contradizer o pagamento. | `CM/w/jbmobile/helper/comprovante/d.java:1175-1218,1295` | `utils/comprovante.ts:139,182-187`; `components/PuleTermica.tsx:244-249` | O backend devolve os parâmetros no login ou na venda; o pule imprime a partir deles. **Feito em 2026-12-15:** bloco `pule` no `detalhe` |
| 6 | **Largura fixa de 47 colunas.** O legado tinha colunas por modelo de impressora, baixadas do servidor. Uma Bluetooth de 58 mm costuma ter 32 colunas e quebra o pule e o recibo. | `CM/entities/impressao/Impressora.java:7-15`; `AB/p1/n.java:448-459` | `utils/comprovante.ts:9` ✔ | Colunas por impressora (configuração no app ou detectada). **Feito em 2026-12-15:** interna 47, Bluetooth de 24 a 80 em Ajustes |
| 7 | **Imposto e dados do apostador no prêmio** ficaram fora por decisão. O legado pedia nome, CPF validado, telefone e chave PIX acima de um limite de isenção configurável. | `BilhetesPremiadosActivity.java:407-412,520-535`; `SolicitacaoDadosUsuarioImpostoActivity.java:109-185` | `docs/design-docs/pagamento-premio.md:24,136` | Validar com o negócio/jurídico o IR sobre prêmio |

## MÉDIA: validação faltando ou configuração da banca perdida

### Venda
- **Valor mínimo** por prêmio e por pule (`numValorMinimoAposta`, mínimo por localidade): o
  backend só exige `> 0` (`BRS:807,874-877`). Legado: `AB/d3/o.java:132-140,175-177`.
- **Limite por extração** (`ValorLimiteTipoJogoExtracao`): `validarLimitePalpite` recebe o
  `sorteio_id`, mas olha só modalidade e área e ignora `cad_extracao.limite_palpite`
  (`BRS:1008-1027`). Legado: `AB/a5/j4.java:286-322`.
- **Teto de "valor elevado" com senha do operador**: o backend só tem `limite_venda`
  (`BRS:1038-1045`). Legado: `AB/a5/w.java:59-79,1232-1236`.
- ✔ (backend, 2026-12-14: "sem linha = todas", na venda e no `disponiveis`) **Modalidade bloqueada em certas extrações**: `cfg_extracao_modalidade` só é lida em
  `ModalidadeRestService::disponiveis` (`:278`). O app usa `listar` e o `registrar` não confere.
  Legado: `AB/a5/j4.java:132-160`.
- **Dias da semana por modalidade** (`TipoJogoDiaSemana`): não existe. Legado: `AB/a5/p4.java:13-30`.
- ✔ só a máxima (backend, 2026-12-14: `qtd_max_palpites` vale no JB comum; app limita na digitação, 2026-12-15) **Quantidade mínima e máxima de palpites** no JB comum (`intQtdMinPule/MaxPule`): só existe no
  instantâneo. Legado: `AB/b3/k.java:216-218,286-287`.
- ✔ (backend `PalpiteJb`, 2026-12-14) **Repetição de dígitos** (`tnyQtdRepPermitidas`): só no app, por uma lista fixa de siglas
  (`utils/palpiteRegras.ts:96,167`). Entra no validador do item 1.
- ✔ (backend recusa na venda, 2026-12-14; app recusa na digitação, 2026-12-15) **Cotação 0** ("Número X indisponível"): o legado bloqueava; o app só avisa
  (`utils/palpiteRegras.ts:200-226`) e não está confirmado se o backend bloqueia. Legado:
  `AB/a5/m4.java:62-79`.
- **Modo de rateio por modalidade** (`tnyTipoRateioPadrao`, `bitPermiteT`, `bitPermiteApenasT`): no
  app o switch é livre, com padrão "Por Cada" (`app/aposta/premios.tsx:67,277-295`). Legado:
  `AB/d3/o.java:216-231`.
- **Janela de horário de venda do instantâneo** (`strHoraCobrancaInicial/FinalJI`, "Limite horario
  venda excedido"): não existe. Legado: `AB/a5/w.java:111-133`.
- **Milhar brinde automático** (sugestão, mínimo, `ValidaBrinde`): só o texto do rodapé (já está no
  `tech-debt.md`). Legado: `AB/m3/k2.java:1120-1129`.

### Pós-venda
- ✔ **Reimpressão:** `pode_reimprimir_tempo` e `pode_reimprimir_sort_*` vão no login, mas
  `processarReimpressao` não os aplica (`ZB/auth/ApplicationAuthenticationRestService.php:167-172`).
  Backend aplica desde 2026-12-14 (`ZB/jb/PosVenda.php`).
- **Cancelamento por solicitação/aprovação** e consulta de status: o legado tinha
  (`CM/activity/menu_lateral/cancelamento/*`, tela do Odin); o zooloo cancela direto. ✔ Mantido direto
  por decisão de 2026-12-24 (`docs/design-docs/cancelamento.md`).
- ✔ **Filtro de bilhetes:** `situacao=premiados` filtra no backend desde 2026-12-14; o app tem o chip
  "Premiados" e a faixa de datas livre desde 2026-12-15.
- ✔ **Resultados de Quininha/Seninha/Lotinha:** seletor de jogo na tela desde 2026-12-15.

### Sessão, menu e observabilidade
- **Menu e permissões:** o legado montava o menu por terminal, vindo do servidor
  (`CM/w/jbmobile/data/entities/Menu.java:21-34`). O app tem menu estático
  (`constants/menu-itens.ts`). ✔ Desde 2026-12-15 guarda `permissoes` e esconde Reimprimir, Cancelar e
  Pagar sem permissão.
- **GPS:** o legado exigia GPS no login (erro 102) e rastreava o coletor a cada N minutos
  (`AB/a5/e2.java:216-249`). Não existe na reescrita. ✔ Decidido sem GPS em 2026-12-24 (ADR-006).
- **Crash report / log de erros** (Sentry, `LogErroActivity`): implementado com o Sentry em 2026-12-26, desligado até
  haver DSN (`2026-11-26-observabilidade-atualizacao.md`).
- **Terminal:** o legado usava serial → IMEI → android_id e mandava o ICCID; a reescrita usa o
  Android ID (`services/deviceSerial.ts`), que muda com reset de fábrica e obriga a recadastrar.
  Documentar em `autenticacao.md`.

### Coleta
- **Lançamento por boletim** (guia anterior, créditos, comissões) e **confirmação de cancelamento
  de pule pelo coletor**: não existem (o boletim está fora de escopo em `2026-11-26-coleta-lancamentos.md`).
  ✔ Recusados em 2026-12-24 (A10).
- **Fórmula do saldo do ponto:** a do legado é do servidor (`numValorGuia + numValorAcertado`).
  Conferir os números do zooloo (`ZB/jb/Coleta.php:11-16,146-148`) com a banca.

## BAIXA: UX e diferenças aceitáveis

- Login: no legado, usuário numérico de 8 dígitos com zeros à esquerda, senha de 4 e lembrar o
  último usuário. No app, texto livre (`app/login.tsx:28-31`). ✔ Mantido em 2026-12-24 (A12).
- Troca de senha: no legado, 4 dígitos numéricos; no backend, de 4 a 72 caracteres.
- Motivo do cancelamento: no legado, lista fixa (erro de impressão, cliente recusou, outros) + observação.
  No app é texto obrigatório, mas o backend aceita vazio (`BRS:492`). ✔ Backend exige 3 a 200
  caracteres desde 2026-12-14.
- ✔ O comprovante de prêmio reimpresso sai com a marca de 2ª via desde 2026-12-15.
  Na reimpressão do pule, o legado tirava o QR e o Aut.
- ✔ O backend manda `total_comissao` mesmo com `exibe_comissao≠'S'`; quem esconde é o app. Desde
  2026-12-14 vem `null`.
- Não existe diálogo "Valor total: X. Deseja enviar?" antes da venda.
- Várias extrações e o rateio entre elas estão sempre disponíveis (no legado dependiam de
  `bitRateiaExtracao`); a divisão é feita no app (`utils/apostaHelpers.ts:280`).
- ✔ O "possível retorno" da cartela era calculado no app; removido em 2026-12-24 (A14).
- Ausentes sem impacto de regra: ping periódico, circulares (adiadas), mensagem do dia, relógio do
  terminal inválido, últimas transações locais, sequência "a.b", prêmio seco, repetir com outra
  modalidade, pré-datação por modalidade, código de barras, localização do ponto no mapa.
- Descartados de propósito: prêmio fixo, valor fixo e fator exponencial
  (`2026-11-26-recursos-venda.md`); chave de segurança diária (só no Mago).

## Em paridade ou melhor

Expansão de invertida/combinação e valor total (agora no backend), hora de encerramento, dia
fechado, extração do mesmo tipo do jogo, repetir bilhete, limite de 150 itens no carrinho,
idempotência e reenvio da venda, instantâneo sem reenvio, permissão/tempo/quantidade de
cancelamento, permissão e contador de reimpressão, trava contra pagamento duplo, prazo do prêmio,
fórmula do caixa, fechamento do dia, campos do pule, logoff e as regras da Coleta (quem pode,
tipos, tipo sugerido, exclusão, lote, recibo).

## Próximos passos sugeridos

1. Backend: validador de palpite do JB + colocação × `premiacao_maxima` + `cfg_extracao_modalidade`
   no `prepararJogo` (itens 1, 2 e o bloqueio de modalidade por extração).
2. Backend: barreiras do `cancelar` e `pode_pagar` (itens 3 e 4).
3. Backend + app: parâmetros do pule vindos de `cfg_parametros` (item 5) e colunas por impressora (item 6).
4. Negócio: decidir imposto/dados do apostador, valor mínimo e "valor elevado", janela do
   instantâneo, milhar brinde, GPS, boletim e cancelamento pelo coletor.
