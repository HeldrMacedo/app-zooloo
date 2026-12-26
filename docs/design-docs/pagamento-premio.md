---
created: 2026-12-04
status: implementado
tags: [design, pos-venda, financeiro]
---

# Pagamento de bilhete premiado

Design do plano [[2026-11-26-pagamento-premio]]. O vendedor consulta um bilhete (QR ou código
digitado), vê os prêmios **apurados pelo backend** e registra o pagamento em dinheiro ao apostador,
com comprovante impresso. No legado o fluxo é `BilhetesPremiadosActivity` →
`CentralPagamentoActivity` ([[app-base-legado]] §7.3). O painel web paga pela
mesma regra (`PremiacaoList::onConfirmPagar`).

## Decisões de negócio (2026-12-04)

- **Quem paga:** só o vendedor que vendeu o bilhete.
- **Prazo:** configurável em `cfg_parametros.dias_prazo_premio`, padrão 6 dias, contados da
  `mov_sorteio.data_sorteio` de cada item. Item vencido não é pago (o apostador perde o prêmio);
  o bilhete não é marcado como cancelado, porque cancelar tiraria a venda do caixa.
- **Sorteio encerrado (2026-12-26):** só paga item de sorteio encerrado; o de sorteio aberto aparece como
  `aguarda_encerramento`. Instantâneo é exceção.
- **Caixa:** o prêmio pago sai do caixa de quem pagou (a banca, no painel, não reduz o do vendedor) e conta no caixa e na coleta do dia do pagamento (`pago_em`; pagamentos
  antigos, sem data, pela venda). Com o dia fechado, `pagar` recusa (`Dia fechado. Pagamentos só a
  partir do próximo dia.`), como a venda.
- **Imposto e dados do apostador:** fora. Basta o bilhete. Nada de dados pessoais no app. Reafirmado
  pelo dono do produto em 2026-12-24 (A01); ver [abaixo](#imposto-e-dados-do-apostador-a01).
- **Meio:** só dinheiro. PIX e outros meios ficam para um plano próprio.
- **Granularidade:** paga de uma vez todos os itens (`mov_jb_sorteio`) premiados, de sorteio encerrado e
  ainda não pagos do bilhete. Item premiado depois (sorteio posterior) pode ser pago numa nova consulta.
- **Escopo:** `mov_jb` (JB, Lotinha, Quininha, Seninha). Bilhetinho fora (venda não implementada).

## Backend (`../zooloo`)

### Migration `app/migrations/2026-12-04_pagamento_premio.sql`

- `mov_jb_sorteio`: `pago_em timestamp`, `pago_usuario_id int` (FK `system_users`, nulo em pagamentos
  antigos), `pagamento_chave varchar(64)`.
- `cfg_parametros`: `dias_prazo_premio int not null default 6`.
- Idempotente (`IF NOT EXISTS`), rodar em `applications` e `teste`, registrar em `schema-banco.md`.

A trigger `trg_mv_jb_sorteio` (AFTER UPDATE) só reprocessa palpites quando mudam modalidade,
valores, colocações, palpites ou chaves; as colunas de pagamento não a disparam.

### Serviço de domínio `app/service/jb/PagamentoPremio.php`

Regra única, usada pelo REST e pelo painel web.

Datas vêm do PHP em `America/Sao_Paulo` (`$hoje` `Y-m-d`, `$agora` `Y-m-d H:i:s`), nunca
`now()` do banco (UTC); assim os testes de prazo passam a data que quiserem.

- `situacao(PDO $conn, int $jb_id, int $vendedor_id, string $hoje): array` — bilhete, itens premiados com
  `jb_sorteio_id`, extração, data do sorteio, modalidade, palpites, colocação, `sorteado_valor`,
  `pago` (`S`/`N`), `pago_em`, `expirado` e `aguarda_encerramento` (bool), `prazo_ate`; mais `total_a_pagar` e
  `pode_pagar` + `motivo` quando não pode.
- `pagar(PDO $conn, int $jb_id, int $vendedor_id, int $usuario_id, $chave, string $agora, bool $pode_pagar, ?string $versao): array`
  1. `SELECT ... FROM mov_jb WHERE jb_id = :id FOR UPDATE` — serializa pagamentos do mesmo bilhete.
  2. Se já existe item desse bilhete com `pagamento_chave = :chave`: devolve o comprovante desse
     pagamento com `reenvio: true` (retry após resposta perdida), sem revalidar.
  3. Valida, nesta ordem, com `BusinessException`:
     - bilhete inexistente ou de outro vendedor: `Bilhete não encontrado` (não revela que existe);
     - cancelado: `Bilhete cancelado`;
     - nenhum item `sorteado = 'S'`: `Bilhete não premiado`;
     - todos os premiados já pagos: `Prêmio já pago em dd/mm/aaaa hh:mm`;
     - só falta pagar item de sorteio aberto: `Prêmio só pode ser pago depois do encerramento do sorteio`;
     - premiados não pagos todos fora do prazo: `Prazo de pagamento expirado em dd/mm/aaaa`;
     - `versao_pagamento` obrigatória (`versao_pagamento é obrigatória...`) e igual à atual; senão
       `Prêmio alterado, consulte novamente` (CR-04). Ver `api-contract.md`.
  4. `UPDATE mov_jb_sorteio SET sorteado_pago = 'S', sorteado_valor_pago = sorteado_valor,
     pago_em = :agora, pago_usuario_id = :u, pagamento_chave = :chave` nos itens premiados, não pagos
     de sorteio encerrado e dentro do prazo.
  5. Devolve o comprovante: bilhete (`jb_id`, `bilhete_numero`, `string_autorizacao`), itens pagos
     neste pagamento, `total_pago`, `pago_em`, vendedor, `reenvio: false`.

Itens expirados ficam fora do pagamento e aparecem como `expirado` na `situacao`.

O comprovante usa `sorteado_valor_pago` (valor gravado no momento do pagamento), não o
`sorteado_valor` atual do item — um reenvio ou uma consulta posterior ao comprovante relê o valor
pago, mesmo que o resultado tenha sido corrigido depois. Item com `sorteado_valor` zero é tratado
como não premiado (`sorteado = 'S' AND sorteado_valor > 0` em toda a regra).

### REST `app/service/rest/PremioRestService.php`

Mesmo padrão do `BilheteRestService` (`_auth`, `getVendedor`, `TTransaction::open('permission')`).

- `situacao({ bilhete_id })` → retorno de `PagamentoPremio::situacao`.
- `pagar({ bilhete_id, chave_idempotencia, versao_pagamento })` → comprovante. `chave_idempotencia` obrigatória,
  mesmo formato aceito por `BilheteRestService::lerChave`.

Erros de regra saem 422 com a mensagem acima (envelope atual). Documentar em `api-contract.md`.

### Painel web

`PremiacaoList::onConfirmPagar` passa a chamar `PagamentoPremio::pagar` com chave gerada no
servidor e o vendedor do próprio bilhete, gravando usuário e data. O painel paga o bilhete inteiro
(mesma granularidade do app); a ação continua por linha, mas paga todos os itens premiados já
liberados do bilhete e avisa quando sobra item de sorteio aberto.

### Testes (`tests/pagamento-premio.test.php` e `tests/integration/pagamento-premio.test.php`)

Dono errado, cancelado, não premiado, já pago, expirado, parcial (um item premiado e pago, outro
premiado depois e pago numa segunda chamada), reenvio com a mesma chave devolve o mesmo comprovante,
chave nova sobre bilhete já pago dá `já pago`, prazo lido de `cfg_parametros`.

## App (`app-zooloo`)

### `services/premioService.ts`

`situacao(bilheteId)` e `pagar(bilheteId, chave, versao)` via `apiCall`, tipos espelhando o contrato.
Nenhum cálculo: totais e flags vêm da resposta.

### Telas

- `app/bilhete/[id].tsx`: botão **Pagar prêmio** quando o detalhe tem item `sorteado = 'S'` não
  pago e o bilhete não está cancelado. O botão é só atalho de UX; quem decide é a `situacao`.
- `app/bilhete/pagar/[id].tsx` (nova):
  1. carrega `situacao`; se `pode_pagar` é falso, mostra `motivo` e não oferece pagamento;
  2. lista itens premiados (pagos, a pagar, expirados) e o `total_a_pagar`;
  3. gera a chave (UUID) ao abrir a tela e a reutiliza em todo retry até o sucesso;
  4. **Confirmar pagamento** → `pagar` com a `versao_pagamento` da consulta mostrada (sem versão,
     não paga e reconsulta); erro de rede mantém chave e versão e permite tentar de novo; recusa
     definitiva (ex.: 422 `Prêmio alterado, consulte novamente`) gera chave nova, recarrega a
     situação e exige novo toque, nunca reenvia sozinho;
  5. sucesso: tela de comprovante com os valores da resposta, imprime na térmica, compartilha
     imagem e permite reimprimir.

### Comprovante

Novo layout no `PrinterService` (mesmo padrão do comprovante de resultados/coleta): título
"PAGAMENTO DE PRÊMIO", bilhete/autorização, itens (extração, data, modalidade, palpite, colocação,
valor), total pago, data/hora do pagamento, vendedor. Valores só da resposta do backend.

### Testes

Jest do `premioService` (payload, chave, tratamento de erro) e da tela de pagamento (bloqueio com
motivo, retry reutiliza a mesma chave, comprovante usa valores da resposta).

## Documentação

- App: `docs/references/backend-zooloo.md`, este doc, plano movido para `completed/`.
- Backend: `api-contract.md`, `schema-banco.md`, `comparativo-allsystem-zooloo.md` (Premiação
  passa a gravar usuário e data).

## Imposto e dados do apostador (A01)

Decisão do dono do produto em 2026-12-24: não coletar nome, CPF, telefone nem chave Pix. Sem coleta,
não há finalidade, acesso nem prazo de guarda a definir. O parecer do jurídico sobre retenção e
limite de isenção não foi informado e segue como pendência no `tech-debt.md`.

| Caso | Regra atual | Se a retenção for exigida um dia |
|---|---|---|
| Isento | paga o `sorteado_valor` integral | igual, com o limite de isenção definido no servidor |
| Retido | não existe | bruto, retenção e líquido vêm prontos do servidor, no demonstrativo e no comprovante |
| Pagamento recusado | 422 com o motivo; nada é gravado nem retido | igual: recusa não gera retenção |

A terceira coluna é hipótese, não contrato: não há alíquota, limite nem base de cálculo aprovados.
Se mudar, a regra nasce no backend e nenhum dado pessoal vai para log.

## Fora de escopo

Imposto, dados do apostador, PIX/meios eletrônicos, pagamento por terceiros, Bilhetinho,
estorno de pagamento.
