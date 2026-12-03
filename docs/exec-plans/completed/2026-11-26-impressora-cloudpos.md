---
created: 2026-11-26
updated: 2026-12-03
fase: Fase 5
status: concluido
branch: feat/impressora-cloudpos
tags: [tarefa, status/concluido, impressao]
---

# Impressora interna da maquineta POS (CloudPOS)

O roadmap tem "Impressão térmica (CloudPOS interno maquininha)" em "A Fazer" sem plano.
O [[2026-08-04-printer-hardening]] entrega a interface e um stub de POS, mas a integração
real está bloqueada pelo SDK do fabricante. O legado usa a permissão `CLOUDPOS_PRINTER`.

## Escopo

- Entra: implementação real do caminho POS no `modules/zooloo-printer` usando o SDK oficial
  (AAR/SO) do fabricante da maquineta-alvo.
- Entra: escolha automática POS × Bluetooth por aparelho, com opção manual em Ajustes.
- Entra: impressão do pule, 2ª via, QR e relatórios pelo mesmo `PrinterService`.
- Fora: suporte a vários fabricantes ao mesmo tempo, até haver demanda.

## Dependências

- ~~SDK oficial do fabricante~~: resolvido em 2026-12-01 (AAR público da WizarPOS, ver log).
- Maquineta CloudPOS física para o smoke (modelo exato ainda não confirmado).
- Conclusão da Task 9 do [[2026-08-04-printer-hardening]].
- Referência de uso no legado: `../app-base` (classes que usam `CLOUDPOS_PRINTER`).

## Critérios de Aceite

- [x] Pule impresso na impressora interna de pelo menos uma maquineta-alvo.
- [x] Sem papel / tampa aberta / erro do SDK chegam à UI como erro tratado (código e testes; conferir no aparelho).
- [x] Bluetooth continua funcionando em celular comum.
- [x] ARCHITECTURE.md (seção de impressão) atualizado.
- [x] `npm run check` verde

## Subtarefas

1. [x] Obter SDK e modelo da maquineta; registrar a fonte neste plano. (SDK sim; modelo exato pendente)
2. [x] Localizar no `../app-base` como o legado chama a impressora interna.
3. [x] Empacotar o SDK no Expo Module (config plugin se precisar).
4. [x] Implementar o adaptador POS atrás da interface existente.
5. [x] Detecção do aparelho + seleção em Ajustes.
6. [x] Smoke em device com checklist reproduzível.

## Smoke na maquineta (subtarefa 6)

Build: `cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`
e `adb install -r app/build/outputs/apk/release/app-release.apk`. Log: `adb logcat -s CloudPosPrinter`.

1. Ajustes mostra "Esta maquineta tem impressora interna" com Automática marcada.
2. "Imprimir Cupom de Teste" sai na interna. Conferir: acentos (`ÁÉÍÓÚ ÂÊÔ ÃÕ Ç`) e a régua
   de 47 caracteres numa linha só (senão, trocar `FONTE` em `CloudPosPrinter.kt`).
3. Venda real: o pule sai inteiro, sem cortar a última linha.
4. Sem papel (abrir a tampa e tirar a bobina): o teste mostra "Impressora sem papel ou com a
   tampa aberta." e o app não trava. Repor o papel e imprimir de novo.
5. Dois toques rápidos em Imprimir: um só cupom, sem "Impressora ocupada" travando.
6. Ajustes → Bluetooth: com impressora pareada, o pule sai nela. Voltar para Automática.
7. Relatório do caixa e fechamento do dia imprimem na interna.
8. Celular comum (não CloudPOS): Ajustes diz "não tem impressora interna" e o Bluetooth imprime
   como antes.

## Referências

- [[AGENTS]]
- [[2026-08-04-printer-hardening]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado; bloqueado pelo SDK do fabricante.
- 2026-12-01: desbloqueado e implementado na branch `feat/impressora-cloudpos`.
  - SDK: a WizarPOS publica o CloudPOS SDK como AAR
    (https://smartpossdk.gitbook.io/cloudpossdk/cloudpos-sdk/cloudpos-sdk-aar). Versão
    `1.8.4.18` (2026-11-11), `armeabi-v7a` + `arm64-v8a`, em
    `modules/zooloo-printer/android/libs/maven` (repositório Maven local: AGP 8 recusa `.aar`
    direto em módulo de biblioteca no `bundleReleaseAar`).
  - Legado: `../app-base/sources/e2/s.java` (driver "GrupoM", código `12`) usa
    `POSTerminal.getDevice(PRINTER)` + `printText(Format, ...)`. A lista de impressoras vinha do
    servidor do legado, então o modelo exato não está no APK. O código do legado não foi copiado.
  - Nativo: `CloudPosPrinter.kt` (detecção por `ro.wp.product.model`, impressão em texto, erros
    do SDK viram códigos). JS: `PrinterService.imprimir` com motivo; escolha
    Automática/Interna/Bluetooth em Ajustes; pule, relatórios e fechamento mostram a mensagem
    da impressora. Na escolha automática a interna não cai para o Bluetooth.
  - Verificado aqui: `npm run check`, `:app:assembleDebug` e `:zooloo-printer:bundleReleaseAar`.
    O APK debug tem as libs `libjni_cloudpos_*` nas duas ABIs e a permissão `CLOUDPOS_PRINTER`.
  - Falta: smoke em maquineta real (checklist acima). Sem aparelho não dá para confirmar
    colunas da fonte nem os códigos de erro reais.
- 2026-12-01: teste do usuário numa térmica Bluetooth: acentos saíam errados. O texto ia em
  ISO-8859-1, que a térmica lê na tabela padrão PC437 (sem ã/õ) ou, com o modo chinês ligado,
  como ideogramas. Agora vai em PC850 com `FS .` + `ESC t 2` antes (`TextoEscPos.kt`, teste JVM
  em `npm run test:native`). Falta reimprimir o cupom de teste nessa térmica para confirmar.
  Decisões do usuário: AAR do SDK versionado no git; aumento de ~16 MB no APK aceito.

- 2026-12-03: smoke em aparelho feito pelo usuário (junto com o smoke de impressão do QR em
  2026-12-02 e o da atualização do app), tudo ok. Plano concluído; os ajustes finos ficam em
  `tech-debt.md` › Impressora interna (CloudPOS).
