---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/pagamento-premio
tags: [tarefa, status/a-fazer, pos-venda, financeiro]
---

# Consulta e pagamento de bilhete premiado

O legado consulta se o bilhete foi premiado e registra o pagamento no ponto de venda
(`BilhetesPremiadosActivity`, `CentralPagamentoActivity`, `MeioPagamentoActivity`,
`SolicitacaoDadosUsuarioImpostoActivity`, `DadosApostadorActivity`). Ver o fluxo em
[[app-base-legado]] §7.3.

## Escopo

- Entra: consultar bilhete (código, QR ou lista de premiados) e mostrar o prêmio **calculado
  pelo backend**.
- Entra: registrar o pagamento ao apostador e imprimir comprovante de pagamento.
- Entra: coletar dados do apostador quando o backend exigir (limite de imposto).
- Fora: apurar ganhador ou calcular prêmio/imposto no app (regra de ouro).
- Fora: PIX e outros meios eletrônicos de pagamento — decidir com o negócio; se entrar, vira plano próprio.

## Dependências

- Backend: não há endpoint de pagamento de prêmio hoje (`BilheteRestService::lista` só filtra
  `premiados`). Precisa de endpoints novos em `../zooloo`: consultar premiação, pagar (idempotente),
  dados do apostador. Regras de prazo de pagamento e limite de imposto moram lá.
- [[2026-11-26-leitor-qrcode-pule]] e [[2026-11-26-bilhetes-consulta-cancelamento]].

## Critérios de Aceite

- [ ] Bilhete não premiado, já pago, expirado ou de outro vendedor/área: mensagem do backend.
- [ ] Pagamento registrado uma única vez mesmo com retry.
- [ ] Comprovante de pagamento impresso com valores relidos do backend.
- [ ] Dados do apostador pedidos só quando o backend sinalizar; não ficam salvos no aparelho.
- [ ] [[backend-zooloo]] atualizado.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Levantar com o negócio: quem paga (qualquer ponto ou só o vendedor), prazo, limite de imposto, meios.
2. [ ] Backend: endpoints de consulta e pagamento + testes.
3. [ ] `services/premioService.ts` + testes.
4. [ ] Telas: consulta → detalhe do prêmio → dados do apostador (condicional) → confirmação.
5. [ ] Comprovante de pagamento (térmica + imagem).
6. [ ] Docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[arquitetura-dados]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
