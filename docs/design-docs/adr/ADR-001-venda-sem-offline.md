---
id: ADR-001
data: 2026-12-01
status: aceita
tags: [adr, venda, offline]
---

# ADR-001: Venda só com resposta do servidor; reenvio idempotente

## Contexto

O vendedor confirma o bilhete e o app chama `BilheteRestService::registrar`. Se a rede cai ou
o tempo esgota depois do envio, o app não sabe se o bilhete foi gravado. Antes desta decisão o
app só mostrava o erro: um novo "Confirmar" podia vender em dobro, e desistir podia deixar sem
comprovante um bilhete que já tinha sido gravado.

O [plano](../plano.md) previa fila offline. Mas aceitar uma aposta depende do que só o
servidor sabe na hora da venda:

- `hora_limite` da extração (o sorteio fecha no horário do servidor, não do aparelho);
- limites por palpite e de venda, dia fechado e terminal válido;
- numeração diária do bilhete e código de autorização impressos no comprovante.

Um bilhete emitido offline e recusado depois (sorteio encerrado, limite estourado) já teria
sido pago pelo cliente e impresso.

## Decisão

O app **não vende offline**: comprovante só sai com a resposta do servidor. Cada tentativa de
venda leva uma `chave_idempotencia` gerada no app. Se a resposta se perde, a venda fica
**pendente**: reenviar usa a mesma chave e o backend devolve o bilhete já gravado em vez de
criar outro. Para descartar a pendência, o app pede a decisão ao servidor (`resolverPendencia`,
desde 2026-12-22; antes `porChave`): `confirmada` mostra o comprovante; só `descartada` apaga a
chave, que o servidor passa a recusar.

## Consequências

- Sem rede não se vende. A tela mostra a venda pendente e o carrinho continua no aparelho.
- Nova venda fica bloqueada enquanto houver pendência: uma chave nova com a pendente ainda sem
  resposta poderia duplicar o bilhete.
- A pendência (chave, payload e itens) fica no AsyncStorage e sobrevive a reinício do app. O
  carrinho comum continua só em memória.
- "Pode ter sido gravado" = sem conexão, tempo esgotado ou erro 5xx (`podeTerSidoGravado`).
  Erro 4xx no primeiro envio é recusa: o servidor desfez tudo, então a pendência é descartada.
  No reenvio o 4xx não basta (a primeira requisição ainda pode chegar): vale a decisão de
  `resolverPendencia`. Exceções: `401` e `409` (usuário ligado a outro vendedor) não são recusa da venda e
  mantêm a pendência nos dois casos ([ADR-003](ADR-003-pendencia-por-operador.md)).
- Verificação: testes de `services/apostaService` (timeout, reenvio, duplicidade, descarte) e
  da tela `preview`; no backend, `tests/integration/bilhete-idempotencia.test.php`.

## Alternativas consideradas

- **Fila offline com envio posterior** — o bilhete impresso sem validação do servidor pode ser
  recusado depois (hora limite, limites), com o dinheiro já recebido.
- **Só bloquear e mostrar o erro, sem chave** — continua sem saber se o bilhete foi gravado.
  Reenviar duplica e desistir perde o comprovante.
- **Consultar a lista do dia para achar o bilhete** — não há como saber, com certeza, qual
  bilhete corresponde à tentativa sem resposta. A chave identifica a tentativa.
