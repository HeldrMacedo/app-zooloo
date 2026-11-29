# Backend zooloo — contrato consumido pelo app

O backend (`../zooloo`, PHP 8.2 / Adianti 8.1) é **dono do contrato**. Este arquivo registra
o que o app usa hoje, para o agente não precisar abrir o outro repo para cada pergunta.
Fonte da verdade: `app/service/rest/` e `app/service/auth/` no backend.

Roteamento: `rest.php` chama `Classe::metodo`. `login` e `refreshToken` são públicos; o resto
exige `Authorization: Bearer <jwt>`. Resposta sempre no envelope
`{ status: 'success'|'error', data }`.

## Usado pelo app

| Classe | Método | Chamado em |
|---|---|---|
| `ApplicationAuthenticationRestService` | `login`, `validateToken`, `refreshToken`, `logout` | `services/auth.ts` |
| `ModalidadeRestService` | `listar` | `services/apostaService.ts` |
| `BilheteRestService` | `registrar` | `services/apostaService.ts` |
| `BilheteRestService` | `lista`, `detalhe`, `cancelar` | `services/bilheteService.ts` |
| `SorteioRestService` | `abertos`, `datas` | `services/apostaService.ts` |

Tipos do lado do app: `types/aposta.ts` (escritos à mão — não há geração a partir do PHP).

### `SorteioRestService::datas` e `::abertos` (venda antecipada)

- `datas` (sem body) devolve `string[]` `AAAA-MM-DD` com sorteio vendável na área do vendedor —
  são os dias habilitados no calendário do Preview.
- `abertos` com `{ data_sorteio }` devolve as extrações vendáveis daquele dia. Data anterior a
  hoje (fuso São Paulo) → erro `Data do sorteio não pode ser anterior a hoje`; formato errado →
  `data_sorteio inválida`. Sorteio de hoje com hora limite vencida não aparece.
- O backend revalida na venda (`registrar`): data + hora limite. Detalhes:
  `../zooloo/docs/references/api-contract.md`.

### `BilheteRestService::lista`, `::detalhe` e `::cancelar` (pós-venda)

- `lista` com `data_inicio`, `data_fim` (`AAAA-MM-DD`), `situacao` (`todos|ativos|cancelados`),
  `pagina`, `por_pagina` (o backend limita a 10–50). Devolve `{ total, pagina, por_pagina, bilhetes[] }`;
  cada bilhete traz `jb_id`, `bilhete_numero`, `data_hora`, `total_bilhete`, `cancelado` (`'S'|'N'`),
  `string_autorizacao`, `nome_cliente`. **`situacao=premiados` o backend ainda ignora** (devolve tudo),
  por isso o app não oferece esse filtro — ver `tech-debt.md`.
- `detalhe` com `bilhete_id`. Mesmo formato do `registrar` mais `cancelado` e `reimpressao`. Com
  `reimprimir=1` o backend valida `pode_reimprimir`/limite, **incrementa** `reimpressao` e erra se
  recusar: o app só envia depois de o vendedor confirmar, e marca o pule como 2ª via.
- `cancelar` com `bilhete_id` e `data.motivo`. Backend valida `pode_cancelar`, dono do bilhete,
  tempo limite e quantidade diária; devolve `{ jb_id, cancelado, data_cancelamento }`. É cancelamento
  **direto** (não há fluxo de solicitação aprovada). O app nunca marca o bilhete como cancelado
  localmente: relê o `detalhe` depois do sucesso e exibe a mensagem do backend em caso de erro.

### `BilheteRestService::registrar`

Cada jogo leva `valor_palpite` (valor digitado por palpite) e `rateado` (`bitT_rateado` do
carrinho: `true` = valor dividido entre as colocações, `false` = "por cada"). Montado por
`montarJogosPayload` em `utils/apostaHelpers.ts`. O backend calcula `total_sorteio` e
`valor_palpites` (valor de uma aposta numa colocação, base da previsão e do pagamento) — regra
em `../zooloo/docs/product-specs/dominio.md` § "Valor do palpite". A resposta traz
`modalidade_sigla` (`int_jogo.abreviacao`) e os `palpites` brutos por item; na pule, o valor do
item é `total_sorteio`, não `valor_palpites`.

### `ModalidadeRestService::listar`

Além dos campos de `cad_modalidade` e `int_jogo` (`sigla`/`abreviacao`, `digitos`/`tamanho_max`,
`qtd_colocacao_premio`), devolve `palpites_cotados` (`{ palpite, cotacao, componente }[]`) com os
registros ativos de `cfg_palpite_cotado` que a trigger aplica na modalidade, usados como aviso na
tela de palpites. Nos compostos (`MC`, `MCD`, `CD`, `MI`, `CI`, `MCI`) vêm os cotados da
Milhar/Centena/Dezena com `componente` `M`/`C`/`D`; cotado sem `componente` (backend antigo)
é ignorado nessas modalidades. `BilheteRestService::registrar` recusa `PS` sem sufixo e
`DDCOMB` (sem apuração no sorteio).

## Relatórios do vendedor (`CaixaRestService::resumo`)

Usado por Caixa, Movimento e Comissão (`services/relatorioService.ts`, tipos em
`types/relatorio.ts`). O app **não manda datas do aparelho**: "Hoje" vai sem parâmetro e
"7 dias"/"30 dias" vão como `dias: 7|30`; o backend resolve o período com a data dele e devolve
`data_inicio`/`data_fim` (é o que a tela e o cupom mostram). O backend também aceita
`data_inicio`/`data_fim` (`AAAA-MM-DD`, máx. 93 dias) e escopa pelo vendedor do token.
Devolve totais já calculados e arredondados (`total_vendido`, `total_cancelado`, `total_liquido`,
`total_comissao`, `total_premios_pagos`, `saldo_liquido` — o saldo **não** desconta a comissão),
`exibe_comissao` (`S`/`N`), `por_extracao[]` (com `extracao_id`) e `por_modalidade[]` (com
`modalidade_id`). Contrato completo no backend: `docs/references/api-contract.md`.

## Fechamento do dia (`FechamentoDiaRestService`)

- `situacao` — só leitura: `data`, `fechado`, `fechado_em`, `ja_fechado`; com o dia fechado traz
  `resumo` = **retrato gravado no fechamento**. A reimpressão do comprovante usa só isto (nunca
  `fechar`, que fecharia o dia seguinte se a tela ficou aberta desde ontem) e imprime `*** 2ª VIA ***`
  + "Reimpresso em".
- `fechar` — envia `data` (o dia mostrado na tela); se o servidor já estiver em outro dia, responde
  422 `O dia mudou...` sem fechar. Idempotente: `ja_fechado: true` quando outro aparelho já fechou
  (o app avisa e imprime como 2ª via). Sempre devolve `resumo`.

Usado em `app/relatorios/fechamento.tsx` (`RelatorioService.situacaoFechamento` / `fecharDia`, tipo
`FechamentoDiaResponse`) e no aviso de `app/aposta/modalidades.tsx`. Com o dia fechado,
`BilheteRestService::registrar` falha com 422 `Dia fechado. Novas vendas só a partir do próximo
dia.` — erros `BusinessException` chegam com a mensagem mesmo em produção (`debug='0'`); as demais
validações do backend ainda chegam como `Erro interno`. Contrato: `docs/references/api-contract.md`.

## Disponível no backend, ainda não usado pelo app

- `ModalidadeRestService::disponiveis`
- `VendedorRestService::me`
- `TerminalRestService::registrar`
- `ResultadoRestService::recentes`
- `VendasJbRestService` (relatórios de vendas JB) — **não usar no app**: não escopa por vendedor (ver `tech-debt` do backend)

## Como mudar o contrato

1. Mude no backend primeiro (com teste em `tests/` do backend).
2. Atualize esta tabela e `types/aposta.ts`.
3. Ajuste o service do app e os testes em `__tests__/services/`.

Última verificação contra o código do backend: 2026-11-29.
