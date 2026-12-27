---
created: 2026-12-02
status: aprovado
tags: [design, sistema, atualizacao]
---

# Atualização do app e versão mínima

Sub-projeto A de [[2026-11-26-observabilidade-atualizacao]]. O app **não é publicado na Play
Store** (nem nas maquinetas POS, nem nos celulares): toda instalação e atualização é por APK
próprio. Por isso o app precisa saber se está desatualizado, impedir venda abaixo da versão mínima e baixar
e instalar o APK novo sozinho. O legado faz isso em `AppDownloadActivity` (download pelo
`DownloadManager` + intent `ACTION_VIEW` com o APK; URL vinha no login).

## Decisões

- **Quem bloqueia é o backend.** Todo request do app leva o header `X-App-Version` com o
  `versionCode`. `BilheteRestService::registrar` recusa a venda quando o header falta ou está
  abaixo da mínima. O app só antecipa o bloqueio para a UX (banner e tela de atualização).
  Um APK desatualizado não vende. O header é declarado pelo próprio cliente, então isso não é
  proteção contra um APK adulterado ou um cliente REST forjado — só contra o app honesto que
  ainda não atualizou.
- **Só a venda bloqueia.** Consulta de bilhete, 2ª via, caixa e pagamento seguem liberados
  numa versão abaixo da mínima.
- **Versão = `versionCode` inteiro**, nunca a string `versionName`.
- **APK hospedado no próprio backend** (arquivo estático em `download/` na raiz web). Versão
  mínima, versão atual e URL são editadas no painel (`ParametrosForm`).
- **Assinatura de release própria.** O release hoje assina com a `debug.keystore` pública do
  template Expo: qualquer um assinaria um APK que "atualiza" o nosso, e o Android só instala
  update com a mesma assinatura. Keystore nova, fora do repo; sem ela o `assembleRelease` falha.
  Não há aparelho em produção, então a troca de chave não exige rollout.
- **Fora:** `expo-updates` (pede servidor de updates; YAGNI), ping, diagnóstico e crash report
  (outros sub-projetos do plano).

## Backend (`../zooloo`)

- Migration `2026-12-02_cfg_parametros_app_versao.sql` em `cfg_parametros`:
  `app_versao_minima integer`, `app_versao_atual integer`, `app_url_apk varchar(255)`. Mínima
  `NULL` = sem bloqueio. As colunas legadas `versao_id`/`versao_app` ficam como estão.
- `AppVersaoRestService::info` — **público** (whitelist no `rest.php`, como `login`).
  Resposta: `{ versao_minima: int|null, versao_atual: int|null, url_apk: string|null }`.
- `rest.php`: lê `X-App-Version` e injeta `$request['_app_versao']` (int ou `null`); o mesmo
  campo vindo no corpo é descartado, como o `_auth`. `X-App-Version` entra no
  `Access-Control-Allow-Headers`.
- `AppVersao::exigirMinima($conn, $param['_app_versao'])`: sem mínima configurada não faz nada;
  header ausente ou menor que a mínima lança `BusinessException` (HTTP 422)
  `Versão do app desatualizada. Atualize o app para continuar vendendo.`. Chamado no
  `BilheteRestService::registrar` logo depois do retorno do reenvio idempotente (chave já
  gravada devolve o bilhete existente mesmo de um app desatualizado, porque não é venda nova) e
  antes de qualquer validação ou gravação de venda nova.
- `ParametrosForm`: os três campos novos.
- `download/*.apk` no `.gitignore`.

## App

- `apiClient` envia `X-App-Version` em toda chamada (`Application.nativeBuildVersion`).
- `services/appVersao.ts`:
  - `versionCodeInstalado(): number | null`;
  - `consultarVersao()` via `apiCall` com `skipAuth`;
  - `situacao(instalada, info): 'ok' | 'disponivel' | 'obrigatoria'` (pura).
    `obrigatoria` se `instalada < versao_minima`; `disponivel` se `instalada < versao_atual`;
    senão `ok`. Versão instalada desconhecida (web, testes) = `ok`.
- `useAppVersao`: checa ao montar e quando o app volta ao foreground, no máximo uma vez a cada
  30 min. Erro de rede mantém o último resultado e não mostra nada.
- UI:
  - banner no login e na home: "Nova versão disponível" (informativo) ou "Atualização
    obrigatória" (vermelho), ambos abrem a tela de atualização;
  - com `obrigatoria`, tocar num jogo na home abre a tela de atualização em vez da venda.
- `app/atualizar.tsx`: versão instalada × nova, botão "Baixar e instalar". Fluxo:
  `expo-file-system` baixa para o cache com progresso → `getContentUriAsync` →
  `expo-intent-launcher` abre `android.intent.action.VIEW` com
  `application/vnd.android.package-archive` e `FLAG_GRANT_READ_URI_PERMISSION`. Se algo falhar,
  oferece abrir a URL no navegador.
- `app.json`: `android.versionCode`, `android.permissions` com
  `android.permission.REQUEST_INSTALL_PACKAGES`. Deps novas `expo-file-system` e
  `expo-intent-launcher` (pedem build novo do APK e do dev client).

## Assinatura e release

- `plugins/withReleaseSigning.js` injeta `signingConfigs.release` no `android/app/build.gradle`
  lendo as propriedades `ZOOLOO_STORE_FILE`, `ZOOLOO_STORE_PASSWORD`, `ZOOLOO_KEY_ALIAS` e
  `ZOOLOO_KEY_PASSWORD` (de `~/.gradle/gradle.properties`). Faltando alguma, gerar APK ou
  bundle de release falha com mensagem clara, também por nome abreviado (`aR`); o debug continua com a `debug.keystore`.
- A keystore é gerada uma vez com `keytool` (comando no `ARCHITECTURE.md`) e tem backup fora da
  máquina. Perder a keystore = nunca mais atualizar os aparelhos instalados.
- Roteiro de release (no `ARCHITECTURE.md`): subir `android.versionCode` → `expo prebuild` → `assembleRelease` →
  copiar o APK para `download/` do backend → no painel, atualizar versão atual, URL e, se
  necessário, a mínima.

## Testes

- Backend: `AppVersao::exigirMinima` (sem mínima, header ausente, abaixo, igual, acima),
  `info` e whitelist no teste de contrato dos endpoints.
- App: `situacao`, header no `apiClient`, `useAppVersao` (throttle, erro de rede), bloqueio na
  home, tela de atualização com `expo-file-system`/`expo-intent-launcher` mockados.
- Aparelho: instalar a versão N, publicar N+1 como mínima, conferir bloqueio da venda (app e
  backend), baixar e instalar pelo app.

## Docs a atualizar

`../zooloo/docs/references/api-contract.md`, `backend-zooloo.md`,
`../zooloo/docs/references/schema-banco.md`, `ARCHITECTURE.md` (release e atualização), ADR-002
(atualização por APK próprio com versão mínima no backend).
