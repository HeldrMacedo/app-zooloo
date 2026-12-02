---
created: 2026-11-26
updated: 2026-12-02
fase: Fase 5
status: concluido
branch: feat/leitor-qrcode
tags: [tarefa, status/concluido, pos-venda]
---

# QR Code no pule e leitura por câmera

O legado imprime QR Code no bilhete e lê QR/código de barras pela câmera
(`QrCodeReaderActivity`, `BarcodeCaptureActivity`, `ConsultaPuleActivity`) para consultar,
cancelar ou pagar um bilhete sem digitar. O [[plano]] Fase 5 já cita "QR/hash".

## Escopo

- Entra: QR Code no pule (térmica e imagem compartilhada) com o código de autorização/NSU que
  o backend devolve — nunca dados que permitam forjar o bilhete.
- Entra: tela de leitura por câmera (`expo-camera`) que abre o detalhe do bilhete.
- Entra: digitação manual do código como alternativa.
- Fora: validar autenticidade no app — quem valida é o backend.

## Dependências

- Backend: endpoint de busca por código/NSU (`VendasJbRestService::buscarNsu` existe; conferir
  se serve ou se `BilheteRestService::detalhe` ganha busca por código).
- Impressão de QR via ESC/POS no módulo `modules/zooloo-printer` (ver [[2026-08-04-printer-hardening]]).
- [[2026-11-26-bilhetes-consulta-cancelamento]] para a tela de detalhe.

## Critérios de Aceite

- [x] Pule impresso e imagem compartilhada trazem QR legível.
- [x] Ler o QR abre o detalhe do bilhete certo; código inválido mostra erro do backend.
- [x] Permissão de câmera pedida só ao abrir o leitor, com tratamento de recusa.
- [x] `npm run check` verde

## Subtarefas

1. [x] Definir o conteúdo do QR com o backend (código de autorização, não payload).
2. [x] QR no módulo nativo: raster `GS v 0` no Bluetooth, `printBitmap` na CloudPOS (ver decisões).
3. [x] QR no componente de pule (`PuleTermica`/cupom de imagem).
4. [x] Tela de leitura com `expo-camera` + entrada manual.
5. [x] Testes + docs ([[backend-zooloo]], ARCHITECTURE se mudar o fluxo de impressão).
6. [x] Smoke no aparelho: build novo (dev client e APK, por causa do `expo-camera`), imprimir
   pule na térmica Bluetooth e na maquineta CloudPOS, ler o QR impresso e o da imagem
   compartilhada, testar a recusa da permissão.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-01: implementado nos dois repos (branch `feat/leitor-qrcode`). Decisões:
  - Conteúdo do QR = só o `string_autorizacao` (o `Aut:` do pule). Backend ganhou
    `BilheteRestService::porAutorizacao` (filtra pelo vendedor, mesmo formato de `detalhe`) e o
    índice `idx_mov_jb_vendedor_autorizacao`. `VendasJbRestService::buscarNsu` não servia: é o
    relatório legado, sem filtro de vendedor.
  - Matriz gerada em JS (`qrcode-generator`, sem nativo) e usada na tela, na imagem e na
    impressão, para os três mostrarem o mesmo QR. Na tela/imagem é desenhada com Views
    (sem `react-native-svg`).
  - Impressão como raster (`GS v 0` no Bluetooth, `printBitmap` na CloudPOS) em vez do comando
    nativo `GS ( k` com fallback: muitas térmicas genéricas não têm o comando de QR, e o raster
    funciona em todas. Teste JVM do raster em `QrRasterTest.kt`.
  - QR que não tem o formato do código (PIX, link) é recusado no app sem chamar o backend.
  - Falta: smoke no aparelho (subtarefa 6). O critério "QR legível" só fecha com ele.
- 2026-12-02: smoke no aparelho feito pelo usuário (impressão, leitura do QR impresso e da
  imagem, recusa da permissão). Tudo funcionando; plano concluído.

