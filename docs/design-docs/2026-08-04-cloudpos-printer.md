# Spike: impressora interna CloudPOS (maquininha)

**Data:** 2026-08-04  
**Status:** atualizado em 2026-12-01 — integrado com o **SDK oficial** (ver "Atualização 2026-12-01").
Falta o smoke em maquineta real.

## Atualização 2026-12-01

O bloqueio era "sem SDK oficial". A WizarPOS publica o CloudPOS SDK como AAR para download
direto ([lista de versões](https://smartpossdk.gitbook.io/cloudpossdk/cloudpos-sdk/cloudpos-sdk-aar),
[Javadoc](https://sdkwiki.wizarpos.com/wizarposapi/)), sem coordenada Maven. Usamos a
`1.8.4.18` (2026-11-11), com `armeabi-v7a` e `arm64-v8a`, como repositório Maven local em
`modules/zooloo-printer/android/libs/` (origem e SHA-256 no README de lá). Nada do APK
decompilado do legado entra no app: ele só serviu para confirmar que a maquineta do legado é
CloudPOS (`e2/s.java`, permissão `CLOUDPOS_PRINTER`).

Decisão: **opção A** (AAR oficial). Implementação em `CloudPosPrinter.kt`, seguindo o
[PrinterDemo oficial](https://github.com/SmartPOSSamples/PrinterDemo): `POSTerminal.getDevice` →
`open` → `queryStatus` → `printText` → `close`. O módulo Expo roda `AsyncFunction` fora da main
thread. O modelo exato da maquineta-alvo ainda não está confirmado: o legado recebia a impressora
do próprio servidor (grupo `12`). Qualquer modelo com `ro.wp.product.model` (Q2, Q3...) é tratado.

O texto abaixo é o spike original.

Contrato já exposto:

- Nativo: `isInternalPrinterAvailable()` / `printInternal(lines)` → `false` (stub)
- JS: `PrinterService.getAvailableBackends()`, `printReceipt(lines, { backend })`
- UI Ajustes: banner “Impressora interna (CloudPOS) indisponível neste build”

## Contexto

O app-base (`../app-base`) imprime em dois caminhos:

1. **Bluetooth ESC/POS** — socket SPP (já coberto no módulo `zooloo-printer`).
2. **Impressora embutida POS** — CloudPOS SDK via `POSTerminal.getDevice(DeviceName.PRINTER)`.

Referência principal no app-base:

- `sources/e2/s.java` (decompilado como `PrinterGrupoM`)
- `sources/com/cloudpos/printer/PrinterDevice.java`
- `sources/com/cloudpos/sdk/printer/impl/PrinterDeviceImpl.java`
- Native libs: `resources/lib/armeabi-v7a/libjni_cloudpos_printer*.so`

Fluxo típico no legado:

```java
PrinterDevice printer = (PrinterDevice) POSTerminal.getInstance(context)
    .getDevice(DeviceName.PRINTER);
printer.open();
printer.printText(format, line);
printer.close();
```

## Artefatos necessários

| Artefato | Situação no monorepo |
|----------|----------------------|
| `.so` CloudPOS (armeabi-v7a) | Presente no APK decompilado do app-base |
| Classes Java `com.cloudpos.*` | Presentes (decompiladas/ofuscadas) |
| AAR/SDK **oficial** do fabricante | **Não** encontrado no repositório |
| arm64-v8a printer `.so` | Não listado (só armeabi-v7a no extract) |

## Decisões

| Opção | Avaliação |
|-------|-----------|
| **A)** AAR oficial do fabricante do terminal | Preferida — legal e estável |
| **B)** Service AIDL do device (se o OEM expõe) | Viável em alguns modelos SmartPOS |
| **C)** Empacotar classes/SO decompilados | **Rejeitado** para merge em produção sem validação legal e sem ABIs completas |

**Decisão atual:** (C) adiada. Stub de contrato no `PrinterService` / módulo com `isInternalPrinterAvailable() === false` até haver SDK oficial ou AIDL do hardware alvo.

## Contrato JS unificado (futuro)

```ts
type PrinterBackend = 'bluetooth' | 'internal';

// PrinterService
getAvailableBackends(): Promise<PrinterBackend[]>
printReceipt(lines: string[], options?: {
  backend?: 'auto' | 'bluetooth' | 'internal'
}): Promise<boolean>
```

**Auto:** tenta `internal` se `isInternalPrinterAvailable()`, senão Bluetooth preferido.

## API nativa mínima (quando SDK existir)

```kotlin
fun isInternalPrinterAvailable(): Boolean
fun printInternal(lines: List<String>): Boolean
// open → printText loop → feed → close; thread dedicada
```

## Riscos

- Licença e redistribuição do CloudPOS SDK
- Dependência de modelo/OEM (não todo Android POS é CloudPOS)
- ABI: builds arm64 modernos podem falhar se só houver `armeabi-v7a`
- Threading: impressão bloqueante no main thread causa ANR

## Próximos passos

Implementado e validado em aparelho: `docs/exec-plans/completed/2026-11-26-impressora-cloudpos.md`.
Pendências (colunas da fonte, tamanho do APK) em `docs/exec-plans/tech-debt.md` › Impressora
interna (CloudPOS).
