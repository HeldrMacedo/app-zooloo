# ARCHITECTURE.md — App Zooloo

Visão de camadas do app. Para regras de negócio veja `docs/product-specs/`; para invariantes,
`docs/design-docs/golden-principles.md`.

## Camadas e direção de dependência

```
types/  →  utils/  →  services/  →  context/  →  components/  →  app/ (telas)
```

Uma camada só importa das que estão à esquerda. Telas não falam com `fetch` nem com
`AuthService` direto: passam por `context/` (sessão, carrinho) e `services/` (REST, impressão).

## Pastas

```
app/                     Expo Router (rotas por arquivo)
  _layout.tsx            AuthProvider + guard de navegação (login <-> (tabs))
  login.tsx              login
  terminal.tsx           vínculo do terminal / sessão
  (tabs)/                abas principais (home, bilhetes, configurações)
  aposta/                fluxo de aposta: modalidades -> palpites -> premios -> preview
  bilhete/               pós-venda: detalhe do bilhete ([id]) com 2ª via e cancelamento
assets/styles/
  cores.ts               paleta clara e escura, cores fixas dos cupons e da revelação
  tipografia.ts          tamanhos de texto; o peso vem da família (fontFamily.ts)
components/ui/           peças comuns: Screen, Botao, Campo, Opcao, Icone, Casas, ErroComRepetir, cabeçalho
hooks/use-tema.ts        useTema() e criarEstilos(): todo estilo com cor passa por aqui
context/
  AuthContext.tsx        fonte única do estado de sessão (useAuth)
  CarrinhoContext.tsx    carrinho em memória (useCarrinho); limite de 150 itens
services/
  apiClient.ts           wrapper de fetch: Bearer, refresh proativo, retry em 401, ApiError
  conectividade.ts       sinal de conexão e último erro, alimentados por cada `apiCall`
  relatorioFalhas.ts     envio sanitizado ao Sentry (desligado sem DSN; ADR-007)
  apiConfig.ts           resolve baseURL (expo.extra.apiBaseUrl ou hostUri do Expo); HTTPS fora de dev
  auth.ts                AuthService: login/logout/refresh/isAuthenticated (JWT decodificado local)
  secureStorage.ts       tokens no expo-secure-store; usuário/cache no AsyncStorage; migração legada
  apostaService.ts       envio/consulta de apostas no backend
  bilheteService.ts      pós-venda: lista, detalhe (2ª via) e cancelamento de bilhetes
  resultadoService.ts    resultados das extrações do JB por dia (ResultadoRestService::recentes)
  preferenciaTema.ts     Automático, Claro ou Escuro: guarda a escolha de Ajustes e aplica no app
  deviceSerial.ts        identidade do device (terminais POS)
  PrinterService.ts      orquestra impressão do comprovante
modules/zooloo-printer/  módulo nativo Expo: Bluetooth ESC/POS + ponte para impressora interna (CloudPOS)
types/aposta.ts          tipos de domínio: Modalidade, ApostaItem, JogoPayload, BilheteRegistro*
utils/apostaHelpers.ts   helpers puros de formatação/exibição (nunca autoritativos)
utils/bilheteHelpers.ts período/paginação/formatação da consulta de bilhetes
utils/resultadoHelpers.ts linhas do cupom de resultados (térmica) e navegação por dia
utils/repeticao.ts       itens de "Repetir aposta" no formato do carrinho
utils/jogoInstantaneo.ts jogo instantâneo (filtro 5): payload sem sorteio, limite de palpites, falha de resultado
utils/surpresinha.ts     palpites aleatórios do JB no formato da modalidade
utils/validacaoBilhete.ts erros da pré-validação (BilheteRestService::validar) por item do carrinho
utils/routeParams.ts     validação de parâmetros de rota
__tests__/               espelha a árvore: app/, context/, services/, utils/
```

## Falando com o backend

Toda chamada autenticada passa por `apiCall` (`services/apiClient.ts`):

```ts
import { apiCall } from '@/services/apiClient';
const dados = await apiCall<Tipo>({ class: 'XxxRestService', method: 'listar', data: {...} });
```

- Injeta `Authorization: Bearer`, faz refresh proativo quando faltam < 60 s, repete uma vez
  em 401 e lança `ApiError` (`httpStatus`, `message`).
- Toda resposta Adianti vem no envelope `{ status: 'success'|'error', data }`; o `apiClient`
  desembrulha. Quem chama recebe só `data` ou uma exceção.
- Login e refresh usam `{ skipAuth: true }`.
- Classes/métodos REST usados hoje: `docs/references/backend-zooloo.md`.

## Sessão e offline

- Access token curto em SecureStore; refresh token rotativo com revogação no servidor (`jti`).
  O TTL é definido no backend (`ACCESS_TTL_SECONDS`) — ver `docs/design-docs/autenticacao.md`.
- O app abre offline se o JWT local ainda decodifica como válido (maquinetas sem rede estável).
- Permissões operacionais (cancelar, reimprimir, exibir comissão) vêm de `cad_vendedor` no
  payload de login; a UI se adapta, o backend continua validando.

## Impressão (Bluetooth + interna/CloudPOS)

`PrinterService.imprimir(lines, { backend?, qr? })` devolve `{ ok: true }` ou
`{ ok: false, motivo: 'sem-impressora' | 'sem-papel' | 'erro', mensagem }`. A tela mostra a
`mensagem`. `printReceipt` é o mesmo caminho só com `boolean` (nenhuma tela usa). O backend sai da escolha
em Ajustes (`getPreferenciaImpressora`, AsyncStorage), ou de `options.backend`:

- `'auto'` (padrão): impressora interna se o aparelho é maquineta CloudPOS, senão Bluetooth. Se
  a interna falhar (sem papel, ocupada), **não** cai para o Bluetooth.
- `'internal'`: só a interna.
- `'bluetooth'`: impressora pareada/preferida; reconecta (`ensureConnected`) antes de imprimir.

**Largura do cupom:** quem imprime pergunta `PrinterService.colunasDoBackend()` e passa `colunas` ao
gerador de linhas (pule, recibo da coleta, pagamento de prêmio, resultados e relatórios). Interna: 47
(`COLUNAS_CUPOM`, também a largura da tela). Bluetooth: qualquer largura de 24 a 80, padrão 32
(58 mm), ajustada em Ajustes e salva em `@zooloo/printer.colunas` (uma só, não por impressora
pareada). Texto longo quebra em linhas (`quebrarTexto` em `utils/comprovante.ts`), sem cortar.

**Interna (CloudPOS / WizarPOS):** `CloudPosPrinter.kt` usa o SDK oficial (AAR em
`modules/zooloo-printer/android/libs/`, ver o README de lá). Reconhece a maquineta por
`ro.wp.product.model` + `POSTerminal.isDeviceExist`. Em celular comum o SDK nem é carregado.
Imprime em modo texto (`open` → `queryStatus` → `printText` → `close`). Erros do SDK viram
`CodedException` (`ERR_IMPRESSORA_SEM_PAPEL`, `_OCUPADA`, `_INDISPONIVEL`, `ERR_IMPRESSORA`) com
mensagem em português. Permissão `android.permission.CLOUDPOS_PRINTER` no manifesto do módulo.
Spike e decisão: `docs/design-docs/2026-08-04-cloudpos-printer.md`.

**QR Code do pule:** `utils/qrCode.ts` gera a matriz (`qrcode-generator`, JS puro) com só o
código de autorização. A mesma matriz é desenhada na tela e na imagem compartilhada
(`components/QrCodeView.tsx`, com Views) e vai como `options.qr` para a impressora:
`printLines(lines, qr)` e `printInternal(lines, qr)` imprimem o QR centralizado depois do texto.
`QrRaster.kt` amplia a matriz (6 pontos por módulo, limitado aos 384 pontos da bobina de 58 mm):
no Bluetooth vira raster ESC/POS `GS v 0`, na CloudPOS vira `Bitmap` para `printBitmap`. O
comando nativo de QR (`GS ( k`) não é usado porque muitas térmicas genéricas não têm. O loop
legado por linha (sem `printLines`) não imprime QR.

**Bluetooth:** prefere o `printLines` nativo em lote; sem ele, cai no loop por linha com init
ESC/POS manual (`0x1b 0x40`). Permissões BLUETOOTH_CONNECT/SCAN só no Android API 31+.
Texto sai na tabela PC850 (`TextoEscPos.kt`): cada `printText` manda antes `FS .` (desliga o
modo chinês das térmicas genéricas) e `ESC t 2`. Caractere fora da tabela perde o acento ou vira
`?`. Teste JVM do codificador e do raster do QR: `npm run test:native` (precisa do JDK 17+ e da pasta `android/`).

## Release e atualização (APK próprio)

O app não é publicado na Play Store — nem no celular do vendedor, nem nas maquinetas POS: toda
instalação e atualização é por APK. O app verifica a versão no backend e se baixa e instala
sozinho quando precisa.

**Keystore de release (uma vez):**

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore zooloo-release.keystore \
  -alias zooloo -keyalg RSA -keysize 2048 -validity 10000
```

Em `~/.gradle/gradle.properties`:

```
ZOOLOO_STORE_FILE=<caminho absoluto para zooloo-release.keystore>
ZOOLOO_STORE_PASSWORD=...
ZOOLOO_KEY_ALIAS=zooloo
ZOOLOO_KEY_PASSWORD=...
```

`plugins/withReleaseSigning.js` injeta `signingConfigs.release` no `android/app/build.gradle`
gerado pelo `expo prebuild`, lendo essas quatro propriedades. Faltando alguma, gerar o APK ou o
bundle de release **falha** antes de compilar, com "Assinatura de release ausente", também pelo
nome abreviado (`./gradlew aR`): a checagem olha as tarefas resolvidas pelo Gradle. O release
nunca cai na `debug.keystore` pública do template Expo; o build de debug continua usando ela
normalmente. **Faça backup da keystore e
das senhas fora desta máquina: perder a keystore é perder a capacidade de atualizar os aparelhos
já instalados** — o Android só aceita um "update" assinado com a mesma chave do APK anterior.

**Roteiro de uma versão nova:**

1. Subir `expo.android.versionCode` em `app.json`, acima do que `AppVersaoRestService::info` anuncia no servidor. Só durante o build,
   trocar `extra.apiBaseUrl` para a URL HTTPS do servidor e `allowInsecureHttp` para `false`; restaurar depois.
2. `npx expo prebuild --platform android` (regenera `android/` já com a assinatura de release).
3. `cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`.
4. Copiar o APK gerado para `../zooloo/download/zooloo-<versionCode>.apk` no servidor.
5. No painel (Parâmetros do Sistema): atualizar "Versão atual do app" e "URL do APK"; se a
   versão for obrigatória, também "Versão mínima do app".

**Fluxo no app:** `AppVersaoProvider` (`context/AppVersaoContext.tsx`) consulta o endpoint
público `AppVersaoRestService::info` ao montar e quando o app volta ao foreground (no máximo
uma vez a cada 30 min) e expõe `situacao`: `ok`, `disponivel` ou `obrigatoria`.
`AtualizacaoBanner` aparece no login e na home nos dois últimos casos (vermelho quando
obrigatória) e leva à rota `/atualizar`; com `obrigatoria`, tocar num jogo na home também abre
essa tela em vez da venda. `app/atualizar.tsx` baixa o APK com `expo-file-system` (mostrando o
progresso) e abre o instalador do Android com `expo-intent-launcher`
(`android.intent.action.VIEW`, MIME `application/vnd.android.package-archive`); falha no
download oferece abrir a URL no navegador.

Toda chamada do `apiClient` leva o header `X-App-Version` com o `Application.nativeBuildVersion`
instalado. É esse header — não o que a tela mostra — que o backend usa para recusar uma venda
nova abaixo da versão mínima; quem bloqueia é sempre o backend
(`docs/references/backend-zooloo.md`), o app só antecipa a UX. Decisão registrada em
[ADR-002](docs/design-docs/adr/ADR-002-atualizacao-por-apk.md).

## Conectividade, diagnóstico e relatórios de falha

`apiCall` registra o resultado de cada chamada em `services/conectividade.ts`. Qualquer resposta do
backend que não seja 5xx conta como "Conectado", inclusive recusa 4xx; sem resposta é "Sem conexão";
5xx ou 200 sem o envelope do backend (portal de Wi-Fi) é "Servidor indisponível". O último erro guarda
só tipo, código HTTP e horário, em memória, e some na troca de operador.

`IndicadorConexao` mostra o sinal na home. Com a home focada, o app ativo e 60 s sem nenhuma chamada, ele
consulta `AppVersaoRestService::info` (timeout de 5 s, uma por vez, junto com a checagem de versão). É só
informativo: não bloqueia nem repete venda ([ADR-001](docs/design-docs/adr/ADR-001-venda-sem-offline.md)).
O toque abre `app/conta/diagnostico.tsx`, também acessível em Ajustes: só leitura, não conecta a
impressora nem imprime.

Os relatórios vão para o Sentry quando `expo.extra.sentryDsn` existe em `app.json`. O que sai do aparelho e
por quê: [ADR-007](docs/design-docs/adr/ADR-007-relatorio-de-falhas-sentry.md).

## Testes

Jest (`jest-expo`) + React Native Testing Library, tudo mockado (sem backend real).
O gate de cobertura (`jest.coverageThreshold` no `package.json`) tem duas camadas:

- global (80% linhas/funções/statements, 70% branches; o Jest tira dessa conta os arquivos com
  meta própria) sobre `services/`, `context/`,
  `app/login.tsx`, `app/terminal.tsx`, `app/aposta/preview.tsx`, `app/aposta/palpites.tsx`,
  `app/aposta/premios.tsx`, `app/aposta/dezenas.tsx`, `utils/cartelaDezenas.ts`,
  `components/aposta/`, `components/revelacao/`, `components/ui/`, `utils/datasSorteio.ts`,
  `utils/comprovante.ts` e `utils/palpiteRegras.ts`;
- **80% (70% branches), por arquivo**, nos componentes genéricos de `components/ui/`: `screen`,
  `tab-bar-background`, `botao`, `campo`, `casas`, `icone`, `logotipo`, `opcao` e
  `erro-com-repetir`;
- **90% em tudo, por arquivo**, no que mexe com dinheiro da venda: `app/aposta/preview.tsx`,
  `app/aposta/modalidades.tsx`, `app/aposta/palpites.tsx`, `app/aposta/premios.tsx`,
  `app/aposta/dezenas.tsx`, `components/PuleTermica.tsx`, `utils/apostaHelpers.ts`,
  `utils/cartelaDezenas.ts`, `components/aposta/SeletorDataSorteio.tsx`,
  `components/aposta/GradeDezenas.tsx`, `components/aposta/LoteDezenasModal.tsx`,
  `components/aposta/SeletorModalidadeDezenas.tsx`,
  `utils/datasSorteio.ts`, `utils/comprovante.ts`, `utils/palpiteRegras.ts`,
  `utils/revelacaoInstantanea.ts`, `services/apostaService.ts` e `services/vendaPendente.ts`.
  Arquivo novo de regra de venda entra nessa lista.

### Jornada Maestro

`.maestro/venda.yaml` percorre login, modalidade, palpite e valor até o Preview num aparelho Android,
confere o item e o total estimado (R$ 10,00) e para antes de confirmar: não registra bilhete.
Os toques usam `testID`; só o aviso do modo debug é achado pelo texto.

O fluxo **apaga os dados locais do app** (`clearState`): use aparelho e operador só de homologação.

1. No painel de homologação, crie um usuário vendedor só para isto e cadastre o serial do aparelho
   (engrenagem do login) em Cadastros → Terminal.
2. Instale o build e, no build debug, deixe o Metro ligado, com `adb reverse tcp:8081 tcp:8081` e o
   da porta do `apiBaseUrl`.
3. Rode com as credenciais só no ambiente (o Maestro lê variáveis `MAESTRO_*`):

```bash
read -r MAESTRO_E2E_LOGIN; read -rs MAESTRO_E2E_SENHA; export MAESTRO_E2E_LOGIN MAESTRO_E2E_SENHA
maestro test .maestro/venda.yaml
```

A modalidade é a Milhar do banco de dev (`modalidade_id` 33); em outro banco defina
`MAESTRO_E2E_MODALIDADE_ID`. Os registros do Maestro ficam em `~/.maestro/tests`, fora do repositório.
