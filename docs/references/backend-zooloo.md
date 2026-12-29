# Backend zooloo — contrato consumido pelo app

O backend (`../zooloo`, PHP 8.2 / Adianti 8.1) é **dono do contrato**. Este arquivo registra
o que o app usa hoje, para o agente não precisar abrir o outro repo para cada pergunta.
Fonte da verdade: `app/service/rest/` e `app/service/auth/` no backend.

Roteamento: `rest.php` chama `Classe::metodo`. `login`, `refreshToken` e
`AppVersaoRestService::info` são públicos; o resto exige `Authorization: Bearer <jwt>`.
Só os pares classe/método da allowlist do backend (`RestEndpoints::MAPA`) rodam; qualquer outro
responde 404 `Endpoint not found`. Endpoint novo no backend precisa entrar nessa lista. O app guarda uma
cópia dela, com o commit do backend, em `docs/generated/rest-catalogo.json`: depois do commit no backend,
rode `npm run rest:exportar` aqui; `npm run rest:check` confere as chamadas. Resposta
sempre no envelope
`{ status: 'success'|'error', data }`.

## Usado pelo app

| Classe | Método | Chamado em |
|---|---|---|
| `ApplicationAuthenticationRestService` | `login`, `validateToken`, `refreshToken`, `logout`, `trocarSenha` | `services/auth.ts` |
| `VendedorRestService` | `me` | `services/contaService.ts`, `services/vendedorAtual.ts` (só `vendedor_id`, em sessão anterior ao login que o grava) |
| `ModalidadeRestService` | `listar`, `jogos` | `services/apostaService.ts` |
| `BilheteRestService` | `registrar`, `validar`, `porChave`, `resolverPendencia` | `services/apostaService.ts` |
| `BilheteRestService` | `lista`, `detalhe`, `porAutorizacao`, `cancelar`, `repetir` | `services/bilheteService.ts` |
| `SorteioRestService` | `abertos`, `datas` | `services/apostaService.ts` |
| `ColetaRestService` | `saldos`, `lancamentos`, `lancar`, `excluir` | `services/coletaService.ts` |
| `AppVersaoRestService` | `info` (público, sem Bearer) | `services/appVersao.ts` |
| `ResultadoRestService` | `recentes` | `services/resultadoService.ts` |
| `PremioRestService` | `situacao`, `pagar` | `services/premioService.ts` |
| `PagamentoRestService` | `meios`, `status` | `services/pagamentoService.ts` |
| `CircularRestService` | `pendentes`, `marcarLida` | `services/circularService.ts` |

Tipos do lado do app: `types/aposta.ts` (escritos à mão — não há geração a partir do PHP).

### `ApplicationAuthenticationRestService::login` (login sem caixa)

Desde 2026-12-09 o login não diferencia maiúsculas: `Fulano` e `fulano` entram no mesmo usuário,
e o backend grava logins novos em minúsculas. O app não precisa mudar nada; só não deve tratar o
login digitado e o `user`/`login` devolvido como iguais byte a byte (o devolvido vem em minúsculas).

`permissoes` (`pode_cancelar`, `pode_reimprimir`, `pode_pagar`... em `S`/`N`; `null` para quem não é
vendedor) fica em `secureStorage` (`getPermissoes`) e `useAuth().permissoes` só esconde as ações; quem
recusa é o backend. O `refreshToken` não devolve `permissoes`: valem as do último login.

Access token vale 24 h (ADR-002 do backend); ler o `exp`. Desde 2026-12-23 o `refreshToken` responde
`success: false` se o terminal foi bloqueado, excluído, teve o serial trocado ou passou a outro
vendedor; `services/auth.ts` já trata como sessão encerrada e volta ao login.

### `SorteioRestService::datas` e `::abertos` (venda antecipada)

- Os dois aceitam `filtro_banca` (1 = JB, 2 = Quininha, 3 = Seninha, 4 = Lotinha; padrão 1) e
  devolvem só as extrações daquele jogo. O app manda o jogo do carrinho.

- `datas` (sem body) devolve `string[]` `AAAA-MM-DD` com sorteio vendável na área do vendedor —
  são os dias habilitados no calendário do Preview.
- `abertos` com `{ data_sorteio }` devolve as extrações vendáveis daquele dia. Data anterior a
  hoje (fuso São Paulo) → erro `Data do sorteio não pode ser anterior a hoje`; formato errado →
  `data_sorteio inválida`. Sorteio de hoje com hora limite vencida não aparece, nem sorteio com resultado
  já lançado (desde 2026-12-23, mesmo antes de encerrar). Cada sorteio traz
  `premiacao_maxima` (int, desde 2026-12-14): a colocação final máxima que o `registrar` aceita no
  JB comum naquela extração. O Preview desabilita a extração incompatível com o carrinho
  (`extracaoAceitaItens`, `utils/apostaHelpers.ts`); campo ausente (backend antigo) = sem restrição.
- O backend revalida na venda (`registrar`): data + hora limite. Detalhes:
  `../zooloo/docs/references/api-contract.md`.

### `BilheteRestService::lista`, `::detalhe` e `::cancelar` (pós-venda)

- `lista` com `data_inicio`, `data_fim` (`AAAA-MM-DD`), `situacao` (`todos|ativos|cancelados|premiados`),
  `pagina`, `por_pagina` (o backend limita a 10–50). Devolve `{ total, pagina, por_pagina, bilhetes[] }`;
  cada bilhete traz `jb_id`, `bilhete_numero`, `data_hora`, `total_bilhete`, `cancelado` (`'S'|'N'`),
  `string_autorizacao`, `nome_cliente`. `situacao=premiados` = não cancelado com algum item
  `sorteado = 'S'` (`total` e paginação contam só esses).
- `detalhe` com `bilhete_id`. Mesmo formato do `registrar` mais `cancelado` e `reimpressao`. Com
  `reimprimir=1` o backend valida `pode_reimprimir`, limite, tempo desde a venda
  (`pode_reimprimir_tempo`) e situação do prêmio (`pode_reimprimir_sort_pago` /
  `pode_reimprimir_sort_naopg`), **incrementa** `reimpressao` e erra se recusar (422: `Tempo limite
  para reimpressão esgotado`, `Sem permissão para reimprimir bilhete premiado pago`, `Sem permissão
  para reimprimir bilhete premiado`, além das antigas): o app só envia depois de o vendedor
  confirmar, e marca o pule como 2ª via.
- Desde 2026-12-14 o `detalhe` (e com ele `registrar`, `porChave`, `porAutorizacao` e a
  reimpressão) traz `pule: { nome_banca, dias_reclamacao, milhar_brinde }` lido de
  `cfg_parametros` na hora: substitui o "ZOOLOO", o "Reclamações: 6 dia(s)" e a milhar brinde fixos
  do comprovante. `milhar_brinde` = `{ valor_minimo, valor_premio }` em string decimal ou `null`
  (desligada, sem valor, cartela ou bilhete instantâneo): com `null` o pule não imprime a linha do brinde.
  Contrato: `../zooloo/docs/references/api-contract.md` § Campos do `detalhe`.
- `cancelar` com `bilhete_id` e `data.motivo` (**obrigatório**, 3 a 200 caracteres: 422 `Informe o
  motivo do cancelamento (3 a 200 caracteres)`). Backend valida `pode_cancelar`, dono do bilhete,
  estado (422: `Bilhete com prêmio pago não pode ser cancelado`, `Bilhete com sorteio encerrado não
  pode ser cancelado`, `Dia já fechado: o bilhete não pode ser cancelado`), tempo limite e
  quantidade diária; devolve `{ jb_id, cancelado, data_cancelamento }`. É cancelamento
  **direto** (não há fluxo de solicitação aprovada). O app nunca marca o bilhete como cancelado
  localmente: relê o `detalhe` depois do sucesso e exibe a mensagem do backend em caso de erro.

### `PremioRestService::situacao` e `pagar` (pagamento de bilhete premiado)

Pagamento de bilhete premiado, só pelo vendedor que vendeu. Regra em
`app/service/jb/PagamentoPremio.php` (a mesma do painel). Params planos (sem envelope `data`).

- `situacao` — `{ bilhete_id }`. Resposta `{ jb_id, bilhete_numero, string_autorizacao, cancelado,
  itens[], total_a_pagar, pode_pagar, motivo, versao_pagamento }`. Item: `{ jb_sorteio_id, data_sorteio,
  extracao_descricao, modalidade_apresentacao, palpites[], sorteado_colocacao, sorteado_valor, pago
  ('S'|'N'), pago_em ('AAAA-MM-DD HH:MM:SS' ou null), prazo_ate ('AAAA-MM-DD'), expirado,
  aguarda_encerramento }`. `aguarda_encerramento` (bool, desde 2026-12-26): premiado de sorteio ainda não encerrado, fora de
  `total_a_pagar`; a tela mostra `AGUARDANDO ENCERRAMENTO`. Instantâneo nunca aguarda.
  `motivo` é `null` quando há o que pagar; senão a mesma mensagem que `pagar` devolveria.
  Vendedor sem `pode_pagar` recebe `pode_pagar: false` e `motivo: "Vendedor sem permissão para
  pagar prêmios"`; `pagar` devolve 422 com a mesma mensagem. `versao_pagamento` é um hash opaco do
  que seria pago agora (`null` quando `pode_pagar` é `false`): o app guarda e devolve em `pagar`,
  sem interpretar.
- `pagar` — `{ bilhete_id, chave_idempotencia, versao_pagamento }` (8–64 caracteres, letras, dígitos e `-`; gerada
  pelo app por tentativa). Paga todos os itens premiados, não pagos, de sorteio encerrado e no prazo
  (`cfg_parametros.dias_prazo_premio`, padrão 6, contado da data do sorteio). Resposta
  `{ jb_id, bilhete_numero, string_autorizacao, vendedor_nome, itens[], total_pago, pago_em,
  reenvio }`; item sem `pago`/`pago_em`/`prazo_ate`/`expirado`/`aguarda_encerramento`. Reenvio com a mesma chave devolve o
  mesmo comprovante com `reenvio: true`.

**Versão de pagamento (CR-04).** `pagar` só liquida se `versao_pagamento` ainda for a da consulta:
senão 422 `Prêmio alterado, consulte novamente`, nada é pago e o app chama `situacao` de novo e
pede nova confirmação (ex.: consultou R$ 100, apuraram mais R$ 50 → nova consulta mostra R$ 150).
A mesma `chave_idempotencia` já paga devolve o comprovante original sem olhar a versão.
**Obrigatória por padrão (2026-12-21, sem vendedores em produção):** sem versão, 422
`versao_pagamento é obrigatória. Atualize o aplicativo e consulte o bilhete novamente`. Valor que
não é texto (`false`, número) recebe 422 `versao_pagamento inválida`, nunca é tratado como
ausente. Reversão:
`PAGAMENTO_EXIGE_VERSAO=0` no servidor volta ao modo compatível. Reenvio de chave já paga segue recuperável nas três fases.

Erros 422: `bilhete_id é obrigatório`, `chave_idempotencia é obrigatória`,
`chave_idempotencia inválida`, `Bilhete não encontrado` (inclui bilhete de outro vendedor),
`Bilhete cancelado`, `Bilhete não premiado`, `Prazo de pagamento expirado em DD/MM/AAAA`,
`Prêmio só pode ser pago depois do encerramento do sorteio`,
`Prêmio já pago em DD/MM/AAAA HH:MM` (ou `Prêmio já pago` em pagamentos antigos sem data),
`Prêmio alterado, consulte novamente` (o `UPDATE` não encontrou todos os itens elegíveis — uma
correção de resultado mudou o item entre a leitura e a gravação; o app deve chamar `situacao` de
novo; vale também quando a versão enviada não é mais a atual), `Dia fechado. Pagamentos só a partir do próximo dia.` (o vendedor já fechou o dia; reenvio
com a mesma chave continua devolvendo o comprovante).

Prêmio vencido não é pago, mas o bilhete não é cancelado. O prêmio pago entra no caixa e na coleta
de quem pagou, no dia do pagamento (`pago_em`), não do dia da venda. Pago pela banca no painel, não sai do
caixa do vendedor (2026-12-26).

`BilheteRestService::detalhe`: cada item de `sorteios` traz `sorteado_pago` (`'S'|'N'`). Usado por
`temPremioAPagar` (`utils/premioHelpers.ts`) para mostrar o botão "Pagar prêmio" no detalhe do
bilhete.

### `BilheteRestService::porAutorizacao` (leitura do QR Code do pule)

- Body `{ autorizacao }`: o `string_autorizacao` que o pule imprime como `Aut:` e que é **todo**
  o conteúdo do QR Code (nada que permita forjar o bilhete; ver `utils/qrCode.ts`). Devolve o
  mesmo formato de `detalhe`, só de bilhete do vendedor autenticado.
- O backend normaliza (maiúsculas, sem espaços nas pontas) e responde 422 com `Informe o código
  do bilhete`, `Código do bilhete inválido` (fora de `[A-Z0-9]{6,60}`) ou `Bilhete não
  encontrado` (inclui bilhete de outro vendedor). O app mostra a mensagem como veio.
- O app recusa antes de chamar o backend o QR que não tem esse formato (ex.: QR de PIX ou link),
  com a mesma regra.

### `BilheteRestService::registrar`

Cada jogo leva `valor_palpite` (valor digitado por palpite; o app nunca o divide)
e `rateado` (`bitT_rateado` do
carrinho: `true` = valor dividido entre as colocações, `false` = "por cada"; em duque, terno e
passe o intervalo é uma janela e conta como uma colocação só, com ou sem rateio). Montado por
`montarJogosPayload` em `utils/apostaHelpers.ts`. O backend calcula `total_sorteio` e
`valor_palpites` (valor de uma aposta numa colocação, base da previsão e do pagamento) — regra
em `../zooloo/docs/product-specs/dominio.md` § "Valor do palpite". A resposta traz
`modalidade_sigla` (`int_jogo.abreviacao`) e os `palpites` brutos por item; na pule, o valor do
item é `total_sorteio`, não `valor_palpites`.

**Rateio entre extrações (desde 2026-12-24).** Com "Ratear Valor" e duas ou mais extrações, vai um jogo
por item com `ratear_sorteios: [ids]` (em ordem de data) no lugar de `sorteio_id`. O servidor divide e
põe o centavo que sobra nas primeiras. Backend anterior não conhece o campo e responde `sorteio_id
inválido`: publicar o backend antes do app. App anterior continua vendendo no formato antigo.

**Valor mínimo e milhar brinde (desde 2026-12-24).** Os mínimos por prêmio e por aposta da modalidade são
conferidos no `validar` e no `registrar`; o app só mostra a mensagem no item. A milhar brinde chega como
item extra em `sorteios[]` (`MB`, `total_sorteio` 0): tela e impressão mostram o que veio.

**Validações do JB comum no servidor (desde 2026-12-14).** O backend (`PalpiteJb`) é a referência
do formato do palpite; `utils/palpiteRegras.ts` é espelho de UX. Erros 422, também em
`validar.erros[].mensagem`: formato (`O palpite deve ter N dígitos: X`, `O grupo deve ser de 01 a
25: X`, `O palpite deve ter de N a M dígitos: X`, `Informe N números de 2 dígitos (grupos): X`,
`Cada grupo deve ser de 01 a 25: X`, `O palpite não pode ter dezenas repetidos: X`),
`Palpite repetido: X`, `Esta modalidade aceita no máximo N palpites por aposta.`
(`qtd_max_palpites`), `Colocação inválida: esta extração paga do 1º ao Nº.` (`premiacao_maxima`
do `abertos`), `Colocação inválida: esta modalidade vale do 1º ao Nº.` (duque, terno e passe; o app já fixa a
janela), `Número N indisponível` (cotação 0 em `palpites_cotados`) e `Modalidade não
disponível nesta extração.` (`cfg_extracao_modalidade`). O palpite é gravado sem espaços nas
pontas. Detalhes em `../zooloo/docs/references/api-contract.md` § `registrar`.

**Idempotência ([ADR-001](../design-docs/adr/ADR-001-venda-sem-offline.md)).** O body leva
`chave_idempotencia` (`gerarChave('v')`, uma por tentativa; o backend aceita `[A-Za-z0-9-]{8,64}`).
Se o vendedor já tem bilhete com a chave, o backend devolve esse bilhete sem gravar outro e sem
revalidar hora limite, limites e dia fechado. A resposta traz `reenvio` (`true` = já existia).
Quem orquestra é `ApostaService.iniciarVenda` / `enviarVenda`. A pendência fica em
`services/vendaPendente.ts` até haver resposta definitiva. Sem conexão, timeout ou 5xx deixam a
venda pendente (`podeTerSidoGravado`). Erro 4xx no primeiro envio descarta a pendência; no
**reenvio**, o app chama `resolverPendencia` antes de apagar a chave (401 e 409 a mantêm nos dois casos).

**Vendedor esperado (backend e app desde 2026-12-23, A15).** `vendedor_esperado`
(inteiro, opcional) é o `dono.vendedor_id` da pendência: em `data` no `registrar`, plano em `porChave` e
`resolverPendencia`. Com outro vendedor autenticado, os três respondem **409**, sem gravar, mostrar nem
descartar nada nele. 409 **não é recusa da venda**: mantém a pendência, também no primeiro envio, e o app não
chama `resolverPendencia` depois dele. Decidir pelo status, não pelo texto. O campo é posto no envio a partir do
dono, então a pendência gravada por versão anterior também o leva. No `porChave` do registro sem dono vai o
vendedor da sessão; o 409 não é "não consta" (o servidor nem procurou): a venda segue bloqueada até nova consulta. Sem o campo, vale o comportamento anterior. Valor malformado: 422 `vendedor_esperado inválido`. Ao publicar o primeiro APK
com o A15, subir `app_versao_minima` no painel.

### `AppVersaoRestService::info` e o header `X-App-Version` (atualização do app)

- **Público** (whitelist no `rest.php`, como `login`): o app consulta antes de autenticar.
  Resposta `{ versao_minima: int|null, versao_atual: int|null, url_apk: string|null }`, lida de
  `cfg_parametros.app_versao_minima/app_versao_atual/app_url_apk` (mínima `NULL` = sem
  bloqueio). Usado por `services/appVersao.ts` (`consultarVersao`) e `AppVersaoProvider`
  (`context/AppVersaoContext.tsx`), que checa ao montar e ao voltar ao foreground (no máximo uma
  vez a cada 30 min). Serve também de teste de conexão (`verificarConexao`): com a home aberta, no
  máximo uma chamada por minuto por aparelho, e só sem outro tráfego.
- Toda chamada do `apiClient` leva `X-App-Version` com o `versionCode` instalado
  (`Application.nativeBuildVersion`, nunca a `versionName`). O backend lê esse header e injeta
  `$request['_app_versao']`; o `_app_versao` que vier no corpo é descartado, como o `_auth`.
- `BilheteRestService::registrar` responde **422** com `Versão do app desatualizada. Atualize o
  app para continuar vendendo.` quando o header falta ou está abaixo da mínima — mas **só numa
  venda nova**: a checagem roda depois do retorno do reenvio idempotente, então reenviar uma
  `chave_idempotencia` já gravada devolve o bilhete existente (`reenvio: true`) mesmo vindo de um
  app desatualizado. Consulta de bilhete, 2ª via, caixa e pagamento seguem liberados abaixo da
  mínima — só a venda nova bloqueia.
- Decisão: [ADR-002](../design-docs/adr/ADR-002-atualizacao-por-apk.md). Contrato completo no
  backend: `../zooloo/docs/references/api-contract.md`.

### `BilheteRestService::validar` (pré-validação no Preview)

- Mesmo body do `registrar`. O backend roda as mesmas regras sem gravar e devolve
  `{ valido, total_bilhete, erro_geral, erros: [{ indice, sorteio_id, modalidade_id, mensagem }] }`.
  `indice` é a posição do jogo em `data.jogos`; `erro_geral` cobre dia fechado, terminal, meio de
  pagamento e limite de venda. O app valida antes de escolher o meio e não envia `meio_pagamento`: a recusa
  só vem se nenhum meio estiver liberado.
- Chamado por `ApostaService.validarBilhete` no "Confirmar" do Preview, antes de
  `iniciarVenda`. `errosPorItem` (`utils/validacaoBilhete.ts`) liga o `indice` ao item do
  carrinho (o payload é extração × item, na ordem de `montarJogosPayload`). O item com erro fica
  marcado e a venda não começa.
- Se a checagem falhar (rede, versão, 5xx), `validarBilhete` devolve `null` e a venda segue: o
  `registrar` valida de novo e trata esses casos. `valido: true` também não garante a venda (hora
  limite e limites podem mudar entre as chamadas).
- As mensagens de limite (palpite e venda, em `erros[].mensagem`, `erro_geral` e no `registrar`)
  trazem os valores formatados em `R$ 0,00` (ex.: `Valor R$ 50,00 excede o limite de R$ 20,00
  para esta modalidade`). Só texto para exibir; não interprete a mensagem.

### `BilheteRestService::repetir` (botão "Repetir aposta")

- Body `{ bilhete_id, formato: 2 }`, bilhete do vendedor (pode estar cancelado). Devolve
  `{ jb_id, ratear_extracoes, itens: [{ modalidade_id, filtro_banca, palpites, colocacao_inicial,
  colocacao_final, valor_palpite, rateado, valor_por_extracao }], ignorados, avisos }`. Os itens não trazem
  `sorteio_id`: o vendedor escolhe data e extrações de novo no Preview.
- Desde 2026-12-25 `valor_palpite` e `rateado` são os digitados na venda. O app estima "por cada" como
  valor × colocações × palpites (duque e terno: sem multiplicar a colocação).
- `ratear_extracoes: true`: `valor_palpite` é o valor a dividir. Carrinho vazio: a chave "Ratear" volta ligada.
  Carrinho com apostas: o item entra com `valor_por_extracao` e `rateado: true`, sem mexer na chave,
  e o app mostra também `avisos_sem_divisao` (`repeticaoParaCarrinho`).
- Bilhete anterior a 2026-12-25, ou backend que não conhece `formato`: `rateado: true` com o valor que cobra
  o mesmo total (`valor_palpite` pode ter fração de centavo; não arredondar). Sem `formato`, o backend responde
  sempre assim, para o APK antigo.
- A cópia do item em outra extração não multiplica o carrinho; itens legítimos repetidos voltam repetidos.
  `avisos: string[]` é mostrado antes de incluir no carrinho (`confirmarRepeticao`); backend antigo sem o
  campo = sem avisos.
- Item de modalidade inativa fica de fora (`ignorados`). `BilheteService.itensParaRepetir` busca
  as modalidades de cada `filtro_banca` e também descarta o item cuja modalidade não está mais na
  lista ou que tem número com cotação 0. O vendedor vê o aviso de `avisoIgnorados` (`utils/repeticao.ts`).
- Usado no detalhe do bilhete (vai para o Preview) e no pule logo após a venda (o carrinho
  recebe os itens e o Preview continua aberto).

### `BilheteRestService::porChave`

Body `{ chave_idempotencia, vendedor_esperado? }`. Devolve o bilhete do vendedor gravado com a chave (formato de
`detalhe`) ou `null`. Usado só por `ApostaService.conciliarVendaAntiga` (registro sem dono,
ADR-003). Erros 422: `chave_idempotencia é obrigatória` e `chave_idempotencia inválida`. `null` não
prova que a venda não será gravada: para descartar uma pendência o app usa `resolverPendencia`.

### `BilheteRestService::resolverPendencia`

Body `{ chave_idempotencia, vendedor_esperado? }`. Resposta `{ estado: 'confirmada', bilhete }` ou
`{ estado: 'descartada' }`. Só `descartada` devolve os itens ao carrinho; depois dela o `registrar`
com a mesma chave responde 422. Erro, timeout, 404 (backend antigo) ou resposta desconhecida: o app
mantém a pendência. 422 no **reenvio** também não a remove sozinho: a primeira tentativa ainda pode
chegar, então `ApostaService.enviarVenda` chama `resolverPendencia`.
Recusas do `BilheteRestService` agora são 422 com mensagem legível (limite, sorteio encerrado etc.);
erro técnico continua 500 e mantém a pendência.

Limites (CR-13, decidido em 2026-12-21): valem os do servidor (limite por palpite, limite de venda,
`qtd_max_palpites`, colocação até `premiacao_maxima`/`qtd_premios`). Não há mínimo/máximo de
colocações por jogo: o app não cria parâmetro nem limite próprio e mantém a grade 1–10.

### `PagamentoRestService::meios` e `status` (Pix na venda)

Desde 2026-12-26. O app nunca fala com a InfinitePay: só abre a `url` que o backend devolve.

- `meios` → `{ meios: [{ codigo: 'DINHEIRO' | 'PIX', descricao, valor_minimo }] }`, só os liberados para o vendedor.
- `registrar` recebe `data.meio_pagamento`. Com `PIX` responde `{ aguardando_pagamento: true, cobranca }`, sem bilhete;
  a pendência continua gravada e o reenvio da mesma chave devolve a mesma cobrança (ou o bilhete, se já saiu).
- `status` com `{ chave_idempotencia, vendedor_esperado }` → `cobranca` + `bilhete`. `situacao`: `aguardando`, `expirada`,
  `confirmando`, `paga`, `cancelada` ou `estorno`. `expirada` ainda pode virar `paga`: o app continua consultando.
- Cancelar é o `resolverPendencia`. 422 `O pagamento já foi recebido...` mantém a pendência.
- `detalhe` traz `meio_pagamento`, impresso no pule. Sem o campo (backend antigo) = dinheiro.

Publicar o backend antes do app: sem `meios`, o app novo não vende.

### `ModalidadeRestService::listar`

Além dos campos de `cad_modalidade` e `int_jogo` (`sigla`/`abreviacao`, `digitos`/`tamanho_max`,
`qtd_colocacao_premio`), devolve `palpites_cotados` (`{ palpite, cotacao, componente }[]`) com os
registros ativos de `cfg_palpite_cotado` que a trigger aplica na modalidade, usados na tela de
palpites: aviso, ou recusa com cotação 0. `qtd_max_palpites` (`null` = sem limite) vem para todas as
modalidades e limita os palpites por aposta no JB comum e no instantâneo. Nos compostos (`MC`, `MCD`, `CD`, `MI`, `CI`, `MCI`) vêm os cotados da
Milhar/Centena/Dezena com `componente` `M`/`C`/`D`; cotado sem `componente` (backend antigo)
é ignorado nessas modalidades. `BilheteRestService::registrar` recusa `PS` sem sufixo e
`DDCOMB` (sem apuração no sorteio).

## Conta do operador (`trocarSenha`, `VendedorRestService::me`)

- `ApplicationAuthenticationRestService::trocarSenha` (Bearer) com `senha_atual` e `nova_senha`.
  Só funciona com token de login mobile (com terminal). Regra do backend: 4 a 72 caracteres,
  diferente da atual (sem exigir senha forte). Erros chegam como 422 com a mensagem
  (`Senha atual incorreta.` etc.); muitas tentativas erradas = 429. No sucesso, o backend revoga
  **todas** as sessões do usuário e devolve `token` + `refresh_token` novos: `AuthService.trocarSenha`
  grava o par e este aparelho segue logado; os outros recebem 401 e voltam ao login. A confirmação
  da nova senha é só da tela (`utils/contaHelpers.ts`). Sem resposta do servidor, a troca pode ter
  sido gravada: a tela avisa para entrar com a senha nova se o app pedir login.
- `VendedorRestService::me` → perfil do vendedor ativo (`nome`, `area_descricao`, `comissao`,
  `limite_venda`, flags `pode_*`, `exibe_comissao`, `treinamento`). `comissao` é **`null`** quando
  `exibe_comissao <> 'S'` (também em `vendedor.comissao` do login), e o `resumo` de
  `FechamentoDiaRestService` segue a permissão atual (`total_comissao` nulo). Usuário sem vendedor ativo
  (ex.: coletor) recebe 422 `Este usuário não tem cadastro de vendedor ativo.`. Tipo: `types/conta.ts`.

Telas: `app/conta/perfil.tsx` (Meu perfil) e `app/conta/senha.tsx` (Trocar senha), no menu,
seção **Conta**.

## Avisos da banca (`CircularRestService`)

- `pendentes` → `{ circulares: [{ circular_id, titulo, mensagem, inicio, versao }] }`: só os vigentes, da área do vendedor e
  ainda não lidos pelo usuário. Quem recebe e quando é decisão do backend; o app só exibe. Coletor recebe a lista vazia.
- `marcarLida` com `circular_id` e `versao` do aviso exibido. Repetir é seguro. 422 = o aviso mudou ou saiu: o app consulta
  de novo e mostra o que vale agora.

`components/AvisosBanca.tsx` consulta na home, ao entrar e ao voltar para o app, e mostra um por vez. "Depois" fecha até a
próxima abertura. Falha na consulta não mostra nada, não mexe na sessão e é tentada de novo no próximo foco da home.

## Relatórios do vendedor (`CaixaRestService::resumo`)

Usado por Caixa, Movimento e Comissão (`services/relatorioService.ts`, tipos em
`types/relatorio.ts`). Nos períodos prontos o app **não manda datas do aparelho**: "Hoje" vai sem parâmetro e
"7 dias"/"30 dias" vão como `dias: 7|30`; o backend resolve o período com a data dele e devolve
`data_inicio`/`data_fim` (é o que a tela e o cupom mostram). Na faixa livre ("Período...")
vão `data_inicio`/`data_fim` (`AAAA-MM-DD`; o backend aceita até 93 dias, o app até 31). Escopa pelo vendedor do token.
Devolve totais já calculados e arredondados (`total_vendido`, `total_cancelado`, `total_liquido`,
`total_comissao` (**`null`** quando `exibe_comissao <> 'S'`), `total_premios_pagos` (só o que o próprio vendedor pagou),
`total_pix` e `total_dinheiro` (ausentes em fechamento antigo), `saldo_liquido` — só dinheiro, e **não** desconta a comissão),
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
- Reabertura só no painel (Master e Administrador, só o dia de hoje, desde 2026-12-26): `situacao` volta a
  `fechado: false` e fechar de novo gera outro `resumo`.

Usado em `app/relatorios/fechamento.tsx` (`RelatorioService.situacaoFechamento` / `fecharDia`, tipo
`FechamentoDiaResponse`) e no aviso de `app/aposta/modalidades.tsx`. Com o dia fechado,
`BilheteRestService::registrar` falha com 422 `Dia fechado. Novas vendas só a partir do próximo
dia.` — erros `BusinessException` chegam com a mensagem mesmo em produção (`debug='0'`). Desde 2026-12-23 (B24)
isso vale para as recusas de todos os serviços da allowlist (ex.: `Vendedor não encontrado`, data ou `filtro_banca`
inválidos), que antes chegavam como 500 `Erro interno`. Exceções, de propósito em 500: `Vendedor não encontrado` em
`PremioRestService::pagar` e no `BilheteRestService`, para o app manter a chave e a pendência. Contrato: `docs/references/api-contract.md`.

## Coleta (`ColetaRestService`)

Só o **coletor/gerente** (`cad_coletor`) acessa; quem não é recebe 422 `Acesso restrito ao coletor.`.
O login devolve `coletor` (`{ coletor_id, nome, area_id }` ou `null`); o app guarda em
`secureStorage` (`getColetor`) e `useAuth().coletor` decide se o menu mostra a seção **Coleta**
(`constants/menu-itens.ts`, `secoesVisiveis`) e se as rotas `/coleta/*` abrem (`app/coleta/_layout.tsx`
redireciona para `/(tabs)` quem não é coletor, inclusive por deep link). Coletor sem `cad_vendedor`
entra só em terminal `multi_usuario = 'S'` (em `'N'` o login é recusado: "Terminal vinculado a outro
vendedor."). O perfil é lido no login. Ao abrir ou voltar ao app, `AuthService.coletorRevogado` chama
`lancamentos` sem parâmetros e trata o 422 como perfil revogado; perfil novo só aparece no próximo login.
Carteira (2026-12-05): os pontos são os vendedores das áreas do gerente (um gerente pode ter várias
áreas; cada área tem no máximo um gerente). `area_id` é a área principal (a menor). O backend
deixou de enviar `outras_areas` em 2026-12-26 (B08); o app nunca o leu e aceita o login com ou sem ele.
Ponto inativo (2026-12-26): continua na carteira, e aceita lançamento, enquanto tiver saldo ou lançamento
na data consultada. `pontos[]` traz `ativo` (boolean), que o app ainda não lê. O ponto pode ter início e saldo
inicial próprios, cadastrados no painel; já vêm somados em `saldo_atual`. O app não precisa mudar.

- `saldos` → `saldo_desde` (início da coleta, `cfg_parametros.coleta_data_inicio`, ou `null`) +
  `pontos[]` (`saldo_dia`, `acertado_dia`, `saldo_atual`, `tipo_sugerido`) + `totais`. `saldo_atual`
  vai de `saldo_desde` até o fim da `data` pedida. O app só filtra (Todos/Deve/A receber) e formata;
  sinal e totais vêm do backend.
- `lancamentos` → lançamentos do dia (recibo + `permite_exclusao`) + `totais`.
- `lancar` → lote de 1..100 itens (`chave`, `vendedor_id`, `tipo`, `valor`, `observacao?`), tudo ou nada.
  Idempotente por `chave` (única por coletor, sem prazo no backend). O app guarda a chave por
  ponto + tipo + valor (`services/coletaChaves.ts`, AsyncStorage, 24 h) até a resposta de sucesso:
  reenviar após falha de rede, inclusive depois de reiniciar o app ou só mudar a observação, não
  duplica. Recusa 4xx libera as chaves que só aquele envio usou e a do lançamento citado na mensagem
  (`lançamento N`, posição no lote: o app depende desse texto); a de um item já enviado antes fica, porque
  ele pode estar gravado. Falha de conexão/5xx mantém e avisa que o lançamento pode ter sido gravado. Devolve o recibo de cada item (`repetido: true` = já existia; a
  tela avisa). Reenvio de chave de lançamento excluído = 422; reenvio de ponto que saiu da carteira
  devolve o original com `saldo_atual: null`.
- `excluir` → só o próprio coletor, só no dia. A chave fica consumida no backend.

Telas: `app/coleta/index.tsx` (saldos), `lancamento.tsx` (individual + recibo impresso; recebe só o `vendedor_id` e lê nome e tipo sugerido de `saldos`), `lote.tsx`,
`lancamentos.tsx` (do dia: reimprimir, excluir). Recibo: `utils/coletaHelpers.ts`
(`gerarLinhasRecibo`) e `services/coletaRecibos.ts` (impressão, com o motivo da falha; se a via original não
saiu, inclusive porque o app morreu, a primeira reimpressão sai sem a marca de 2ª via). Contrato completo: `../zooloo/docs/references/api-contract.md`.

## Resultados (`ResultadoRestService::recentes`)

- Um dia por consulta. Sem `data`, o backend usa o dia dele (fuso São Paulo); com `data`
  (`AAAA-MM-DD`) consulta aquele dia. Também aceita `filtro_banca` (1 a 4, padrão 1) e
  `extracao_id` (0 = todas); o app manda `data` e o `filtro_banca` do jogo escolhido na tela.
- Devolve `{ data, hoje, data_minima, resultados[] }`. A tela anda dia a dia entre
  `data_minima` (hoje − 30) e `hoje`, sem usar a data do aparelho. Cada resultado traz
  `sorteio_id`, `sorteio_numero`, `data_sorteio`, `hora_sorteio`, `extracao_id`,
  `extracao_descricao` e `numeros[]` (`posicao`, `numero`, `grupo`, `grupo_descricao`). Só
  sorteios encerrados (`situacao = 'F'`), da área do vendedor, da extração mais tarde para a
  mais cedo.
- O grupo vem pronto do backend (final `00` = grupo 25, Vaca); nos jogos de dezenas `grupo` e
  `grupo_descricao` vêm `null`.
- Erros 422: `data inválida. Use AAAA-MM-DD`, `Data não pode ser posterior a hoje`,
  `Consulta limitada aos últimos 30 dias`, `filtro_banca inválido`, `extracao_id inválido`.

Tela: `app/relatorios/resultados.tsx` (menu, seção **Relatórios**). Imprime na térmica
(`gerarLinhasResultados` em `utils/resultadoHelpers.ts`) e compartilha só a imagem do cupom,
nunca texto. Tipos: `types/resultado.ts`.

## Disponível no backend, ainda não usado pelo app

- `ModalidadeRestService::disponiveis`
- `TerminalRestService::registrar`
- `VendasJbRestService` (relatórios de vendas JB) — **não usar no app**: não escopa por vendedor (ver `tech-debt` do backend)

## Como mudar o contrato

1. Mude no backend primeiro (com teste em `tests/` do backend).
2. Atualize esta tabela e `types/aposta.ts`.
3. Ajuste o service do app e os testes em `__tests__/services/`.

Última verificação contra o código do backend: 2026-12-05.

### Quininha, Seninha e Lotinha (cartela de dezenas)

- `ModalidadeRestService::jogos` (sem body) → `[{ filtro_banca, sigla, nome }]`: jogos da Home
  (JB, QUI, SEN, LOT, nessa ordem), ligados para a banca toda. Desde 2026-12-28 o `nome` do item JB é
  `JB Zooloo` (antes `Jogo do Bicho`); a `sigla` não mudou. Vale quando o backend novo for publicado.
- `ModalidadeRestService::listar` com `filtro_banca` 2/3/4 traz por modalidade `qtd_dezenas`
  (quantas dezenas marcar), `qtd_dezenas_grade` (cartela de 01 até este número) e
  `multiplicador_colocacao_01` (prêmio máximo por R$ 1: o "paga N x" da modalidade).
- `BilheteRestService::registrar`: `palpites` = dezenas com 2 dígitos (`["01","05",...]`). O
  backend recusa (422) quantidade diferente de `qtd_dezenas`, dezena fora de 01..`qtd_dezenas_grade`,
  repetida ou sem 2 dígitos, extração de outro jogo (`A extração escolhida não é deste jogo.`),
  jogo desligado no admin (`Quininha não está liberada para venda.`) e modalidade inativa
  (`Modalidade inativa.`, vale também para o JB), cartela sem chance de prêmio ou com prêmio garantido
  nas faixas pagas (`Qtd Números (N) nunca ganha...` / `sempre ganha...`, desde 2026-12-21; `validar`
  e `registrar` iguais; o app só exibe a mensagem). Item cujo total arredonda para zero (ex.: R$ 0,01
  rateado em 3 extrações) volta `Valor da aposta abaixo de R$ 0,01.` Item cuja base do prêmio arredonda para
  zero volta `Valor muito baixo para esta aposta: ... Aumente o valor.` (JB comum, desde 2026-12-27). Valor em que alguma faixa ativa
  pagaria R$ 0,00 volta `Valor mínimo desta cartela: R$ X,XX. ...` (`validar` e `registrar`, desde
  2026-12-24; o app só exibe a mensagem).
- Cartela: Quininha e Seninha 80, Lotinha 25 (modalidades 17 a 23). O admin limita "Qtd Números"
  a 67.
  Grava as dezenas em ordem, fixa as colocações (QUI/SEN 1º ao 3º, LOT 1º) e cobra a cartela uma
  vez (`total_sorteio = valor_palpite`). `colocacao_*` e `rateado` enviados pelo app são ignorados.
- Detalhes: `../zooloo/docs/references/api-contract.md` e `../zooloo/docs/product-specs/dominio.md`
  § Cartela de dezenas.

### Jogos instantâneos (Milhar, Centena, Dezena e Grupo)

Backend pronto para venda e listagens em 2026-12-05 (plano `../zooloo/docs/exec-plans/completed/2026-12-03-milhar-instantanea.md`).

- `ModalidadeRestService::listar` com `filtro_banca` 5 traz as modalidades instantâneas, com
  `qtd_premios` (colocação máxima) e `qtd_max_palpites` (`null` = sem limite). Elas não vêm mais no
  `filtro_banca` 1: o app não precisa marcar `MINST` como `nao_suportada` no JB.
- `ResultadoRestService::recentes` (`filtro_banca` 1) inclui os sorteios instantâneos, um por item
  vendido, com `instantanea: true` (campo novo em todo resultado; `false` nos demais). Só
  aparecem na área ligada à extração instantânea (desde 2026-12-24).

- `ModalidadeRestService::jogos` passa a trazer `{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea' }`
  quando há modalidade instantânea ativa e `cfg_parametros.ativo_instantaneo` não é `'N'`. É um
  tipo de jogo próprio na Home, com carrinho só de instantâneos (os quatro misturam entre si).
- Desde 2026-12-08 o item `filtro_banca` 5 de `jogos` traz `modo_resultado` (`N` pule direto, `C`
  cartas, `A` cartas com revelação; ausente = `N`). O app guarda o valor em
  `ApostaService.modoResultadoInstantaneo()` e decide a revelação depois do `registrar`
  ([spec](../design-docs/2026-12-08-revelacao-cartas-instantaneo.md)).
- `BilheteRestService::registrar`: item de modalidade `MINST`, `CINST`, `DINST` ou `GINST` vai
  **sem** `sorteio_id`. Sem tela de sorteio. Colocação de 1 até a `qtd_premios` da modalidade.
  Palpites: Milhar 4 dígitos (`0000` aceita desde 2026-12-05: o sorteio vai de 0000 a 9999),
  Centena 3, Dezena 2, Grupo `01`–`25` com dois dígitos (`05`). Quantidade de palpites até
  `qtd_max_palpites` (nula = sem limite). Não pode ter todos os palpites do jogo (100 dezenas, 25
  grupos...). **`chave_idempotencia` é obrigatória** no bilhete instantâneo.
- A resposta já traz o resultado: por item `instantanea: true`, `numeros_sorteados`
  (`[{ posicao, numero, grupo, grupo_descricao }]`), `sorteado`, `sorteado_valor`,
  `sorteado_colocacao`; no bilhete, `premio_total`. Os campos novos valem para todo bilhete
  (`numeros_sorteados` vem `[]` enquanto o sorteio do JB não sai).
- Mostrar "Aguarde o sorteio..." durante a chamada. Em erro de rede, reenviar com a mesma
  `chave_idempotencia`: volta o mesmo bilhete e os mesmos números, sem sortear de novo.
- Erros novos (422): `Jogo instantâneo é vendido em bilhete separado.` (no `validar`, em
  `erro_geral`), `Jogo instantâneo não está liberado para venda.`, `Jogos instantâneos não estão
  configurados.`, `Milhar inválida: X` / `Centena inválida: X` / `Dezena inválida: X` / `Grupo
  inválido: X` (e "repetida/repetido"), `Esta modalidade aceita no máximo N palpite(s) por
  aposta.`, `Colocação inválida: ...`, `Número N indisponível` (cotação 0, desde 2026-12-15),
  `Não foi possível fazer o sorteio desta aposta dentro do
  limite da banca. Diminua o valor ou a quantidade de palpites.`, `A aposta não pode ter todos os
  palpites possíveis do jogo.` e `Bilhete instantâneo precisa da chave_idempotencia.`
  (`Jogo instantâneo não está liberado para venda.` também quando a extração instantânea está
  inativa).
- Desde 2026-12-24 os instantâneos respeitam a área do vendedor (`cfg_area_extracao`): `jogos` não
  traz o item `INST`, `recentes` não traz os sorteios instantâneos e `registrar` recusa com
  `Jogo instantâneo não está liberado para a sua área.` (422); `validar` devolve a mesma mensagem em
  `erros[]`, com `valido: false`. Sem campo novo.
- Desde 2026-12-24 a Área pode ter janela de venda dos instantâneos: fora dela `registrar` (422) e
  `validar` (`erros[]`) respondem `Fora do horário de venda do jogo instantâneo (das HH:MM às HH:MM).`
  `jogos` continua trazendo `INST` fora do horário.
- `cancelar` recusa bilhete instantâneo: `Bilhete instantâneo não pode ser cancelado: o sorteio
  já foi feito.` Esconder o botão para esses bilhetes (`sorteios[].instantanea`).
- Pule (como o app-base): cabeçalho "Pule - Sorteio" / "{bilhete} Instantâneo", bloco "Resultado
  JI" com `posicao - numero grupo`, a frase "parabéns !" quando `premio_total > 0` ou "Não foi
  desta vez! Tente a sorte novamente!", e "Prêmio: R$ {premio_total}".
- Detalhes: `../zooloo/docs/references/api-contract.md` § `BilheteRestService::registrar`.
