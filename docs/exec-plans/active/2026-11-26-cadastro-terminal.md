---
created: 2026-11-26
updated: 2026-12-22
fase: Fase 2
status: bloqueado
branch: feat/cadastro-terminal
tags: [tarefa, status/bloqueado, sistema]
---

# Solicitação de cadastro do terminal pelo app

**Bloqueado por decisão de produto e contrato do backend.** Hoje o vendedor abre a
engrenagem no login, copia o serial em `app/terminal.tsx` e o administrador cadastra o
aparelho em Cadastros → Terminal. Esse fluxo continua válido e deve permanecer acessível.

## Contrato conferido

- [x] Conferir `../zooloo/rest.php`, `app/service/rest/RestEndpoints.php` e
  `app/service/rest/TerminalRestService.php` do backend.
- `TerminalRestService::registrar` exige autenticação e vendedor ativo. Recebe
  `data.serial` e `data.tipo` (padrão `APP`), valida o vínculo via
  `TerminalAuthHelper::validateForLogin` e pode atualizar o tipo. Retorna
  `terminal_id`, `vendedor_id`, `serial` e `tipo`. Não cria pedido nem informa pendência.
- O [login](../../design-docs/autenticacao.md) já exige terminal autorizado. Chamar
  esse método na rota pública não resolve o primeiro acesso. Não liberar o método
  existente para acesso anônimo.

## Próximos passos e critérios de aceite

1. [ ] Confirmar se a operação precisa de uma fila de solicitações. Se a cópia do
   serial bastar, registrar a decisão e arquivar o plano mantendo o fluxo manual.
2. [ ] Se aprovada, definir primeiro em `../zooloo` como identificar e autorizar o
   solicitante antes do login, quais dados mínimos enviar, como evitar duplicatas
   e abuso e como consultar o próprio pedido sem expor cadastros de terceiros.
   Definir estados, erros, aprovação pelo administrador e testes de contrato.
3. [ ] Com o contrato disponível, documentá-lo em [backend-zooloo](../../references/backend-zooloo.md)
   e atualizar a documentação de autenticação. Implementar `services/terminalService.ts`
   via `apiCall` conforme a autorização definida. Reutilizar `getDeviceSerial()`.
4. [ ] Em `app/terminal.tsx`, permitir solicitar sem digitar o serial, preservar cópia
   e retorno ao login e mostrar somente estados confirmados pelo servidor. Um pedido
   não cria sessão nem autoriza venda. Após aprovação, usar o login normal.
5. [ ] Testar serviço e tela com falha na leitura do serial, envio repetido, resposta
   perdida, recusa e aprovação. Verificar que o login continua recusando aparelhos
   sem autorização e que o terminal da sessão vem do backend. Rodar `npm run check`.

## Log de progresso

- 2026-11-26 — Plano aberto a partir do roadmap.
- 2026-12-22 — Contrato verificado. A solicitação pré-login depende de um fluxo novo
  no backend. A decisão de substituir ou complementar o processo manual segue aberta.
