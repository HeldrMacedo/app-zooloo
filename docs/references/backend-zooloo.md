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

## Disponível no backend, ainda não usado pelo app

- `ModalidadeRestService::disponiveis`
- `BilheteRestService::cancelar`, `detalhe`, `lista` (é `lista`, não `listar`)
- `VendedorRestService::me`
- `TerminalRestService::registrar`
- `ResultadoRestService::recentes`
- `CaixaRestService::resumo`
- `VendasJbRestService` (relatórios de vendas JB)

## Como mudar o contrato

1. Mude no backend primeiro (com teste em `tests/` do backend).
2. Atualize esta tabela e `types/aposta.ts`.
3. Ajuste o service do app e os testes em `__tests__/services/`.

Última verificação contra o código do backend: 2026-11-29.
