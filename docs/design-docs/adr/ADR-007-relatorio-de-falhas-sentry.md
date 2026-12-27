---
id: ADR-007
data: 2026-12-26
status: aceita
tags: [adr, observabilidade, privacidade]
---

# ADR-007: Relatório de falhas no Sentry, só pelo JavaScript e com lista de campos permitidos

## Contexto

Falha no aparelho do vendedor só chegava ao suporte por relato. O app lida com tokens, palpites,
dados de venda e QR, que não podem sair dele num relatório automático.

## Decisão

Usar o Sentry (SaaS) com `@sentry/react-native`, ligado só quando `expo.extra.sentryDsn` existe. O
evento é remontado em `services/relatorioFalhas.ts` com campos permitidos. O terminal vai como
`terminal_id`, que o suporte encontra no painel; o serial do aparelho não é enviado.

## Consequências

- São relatadas exceções não tratadas e falhas de API 5xx ou com resposta inválida (classe, método e
  código HTTP), cada uma no máximo uma vez a cada 30 min por aparelho. Recusas (4xx) e falta de rede não são.
- A mensagem da exceção nunca é enviada, porque pode citar um valor. Para ler a pilha é preciso guardar o
  source map de cada versão publicada.
- O SDK nativo fica desligado (`enableNative: false`), porque envia sem passar pela sanitização. Perdemos
  falhas nativas (Kotlin, módulo da impressora) e a fila em disco: sem rede, o relatório se perde.
- Sessões, desempenho, breadcrumbs e integrações automáticas ficam desligados.
- O SDK não inicia sob o Metro: testar exige build de release.
- Verificação: `__tests__/services/relatorioFalhas.test.ts`.

## Alternativas consideradas

- **GlitchTip em servidor próprio** — mesmo SDK, mas exige hospedar e manter. Trocar depois é só mudar o DSN.
- **Filtrar os campos proibidos** — campo novo do SDK vazaria. A lista de permitidos falha para o lado seguro.
- **Serial ou hash do serial** — o `terminal_id` já basta para o suporte.
