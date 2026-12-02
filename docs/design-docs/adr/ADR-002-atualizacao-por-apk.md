---
id: ADR-002
data: 2026-12-02
status: aceita
tags: [adr, atualizacao, release]
---

# ADR-002: Atualização por APK próprio, com versão mínima validada no backend

## Contexto

O app não é publicado na Play Store — nem no celular do vendedor, nem nas maquinetas POS. Hoje
o release assina com a `debug.keystore` pública do template Expo: qualquer um poderia gerar um
APK que o Android aceitaria como "atualização" do nosso, porque o sistema só exige a mesma
assinatura entre a versão instalada e a nova. Sem loja, também não há como avisar quem está numa
versão antiga que existe uma nova, nem impedir que ela continue vendendo. O legado resolve isso
em `AppDownloadActivity` (download pelo `DownloadManager` e intent `ACTION_VIEW` com o APK; a URL
vinha no login).

## Decisão

O APK fica hospedado no próprio backend (`../zooloo/download/`), com versão atual, URL e versão
mínima editadas no painel (`cfg_parametros`, via `ParametrosForm`). Cada request do app leva o
header `X-App-Version` com o `versionCode` instalado (nunca a `versionName`); o backend injeta
isso em `$request['_app_versao']` e `BilheteRestService::registrar` recusa (HTTP 422) uma venda
**nova** quando o header falta ou está abaixo da versão mínima configurada — quem bloqueia é
sempre o backend, o app só antecipa a UX com um banner e a tela `/atualizar`, que baixa o APK e
abre o instalador do Android. O release passa a assinar com uma keystore própria
(`plugins/withReleaseSigning.js`), fora do repositório; sem as quatro propriedades `ZOOLOO_*`, a
tarefa de release falha em vez de cair silenciosamente na `debug.keystore`.

## Consequências

- O app funciona sem Play Store e sem servidor de updates adicional: publicar uma versão nova é
  gerar o APK, copiar para `download/` e atualizar o painel.
- Perder a keystore de release (ou as senhas) significa nunca mais conseguir atualizar os
  aparelhos já instalados com aquela assinatura — exige backup fora da máquina de build.
- Cada versão nova exige um build manual (`assembleRelease` + cópia do APK); não há CI de
  release automatizado ainda.
- No primeiro update, o Android pede ao vendedor para permitir "instalar apps de fontes
  desconhecidas" — recusar não derruba o app: só a venda nova fica bloqueada abaixo da mínima,
  consulta de bilhete, 2ª via, caixa e pagamento continuam liberados.
- Verificação: `tests/app-versao.test.php` e `tests/integration/app-versao.test.php` no backend
  (leitura do header, configuração, bloqueio); `__tests__/services/appVersao.test.ts`,
  `__tests__/context/AppVersaoContext.test.tsx`, `__tests__/app/atualizar.test.tsx` e
  `__tests__/plugins/withReleaseSigning.test.ts` no app.

## Alternativas consideradas

- **`expo-updates`** — resolve só o lado JS (OTA); não cobre mudança nativa (dependência nova,
  versão do React Native) nem a assinatura do APK, e exigiria manter um servidor de updates à
  parte. YAGNI para o volume atual de aparelhos.
- **Checagem só no app, sem bloqueio no backend** — um APK antigo (ou um cliente forjado
  reusando o contrato REST) continuaria vendendo; contraria a regra de ouro de que o backend é
  a única fonte de validação (`docs/design-docs/golden-principles.md`).
- **Bloqueio total do app abaixo da mínima** (inclusive consulta, caixa e pagamento) — pior para
  o vendedor em campo, que ficaria sem ver bilhetes já vendidos ou fechar o caixa só porque a
  venda está bloqueada; optou-se por bloquear só a venda nova.

## Correção (2026-12-02)

O `X-App-Version` é declarado pelo próprio cliente. O bloqueio no backend impede o APK honesto
desatualizado de vender, mas não é proteção contra um APK adulterado ou um cliente REST forjado
que mande um header mentindo a versão — esses continuam vendendo. A alternativa "Checagem só no
app, sem bloqueio no backend" acima deve ser lida com essa ressalva.
