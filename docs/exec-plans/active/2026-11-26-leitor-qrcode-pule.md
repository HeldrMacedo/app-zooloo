---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/leitor-qrcode
tags: [tarefa, status/a-fazer, pos-venda]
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

- [ ] Pule impresso e imagem compartilhada trazem QR legível.
- [ ] Ler o QR abre o detalhe do bilhete certo; código inválido mostra erro do backend.
- [ ] Permissão de câmera pedida só ao abrir o leitor, com tratamento de recusa.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Definir o conteúdo do QR com o backend (código de autorização, não payload).
2. [ ] Comando ESC/POS de QR no módulo nativo + fallback em imagem.
3. [ ] QR no componente de pule (`PuleTermica`/cupom de imagem).
4. [ ] Tela de leitura com `expo-camera` + entrada manual.
5. [ ] Testes + docs ([[backend-zooloo]], ARCHITECTURE se mudar o fluxo de impressão).

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[app-base-legado]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
