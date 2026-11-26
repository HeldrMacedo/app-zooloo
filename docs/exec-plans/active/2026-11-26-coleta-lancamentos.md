---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/coleta
tags: [tarefa, status/a-fazer, financeiro]
---

# Coleta: saldo e lançamentos financeiros

O módulo Coleta do legado (`w/coleta`) permite consultar saldo e registrar lançamentos
(individual, em lote, por boletim) com recibo: `SaldoActivity`, `LancamentoActivity`,
`LancamentoLoteActivity`, `LancamentoBoletimActivity`, `ReciboActivity`. É usado pelo
coletor/gerente que recolhe o dinheiro do vendedor.

## Escopo

- Entra (se o negócio confirmar que o Zooloo usa coleta): saldo do vendedor, lançamento
  individual com recibo impresso, lançamento em lote.
- Fora: lançamento por boletim até entender o formato no legado.
- Fora: qualquer cálculo de saldo no app.

## Dependências

- **Decisão de negócio primeiro:** quem usa (vendedor ou coletor), com qual perfil de acesso.
- Backend: não há endpoints de coleta; precisa de modelo (`mov_*`) e services em `../zooloo`.
- Permissão por perfil no login (`permissoes`) — ver [[autenticacao]].

## Critérios de Aceite

- [ ] Decisão registrada (implementar ou descartar), com o motivo, neste plano.
- [ ] Se implementado: lançamento idempotente, recibo impresso, saldo relido do backend.
- [ ] Tela visível só para o perfil autorizado.
- [ ] [[backend-zooloo]] atualizado.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Ler `w/coleta` no `../app-base` para mapear campos e fluxo de cada lançamento.
2. [ ] Validar com o negócio uso, perfis e tipos de lançamento.
3. [ ] Modelo e endpoints no backend.
4. [ ] `services/coletaService.ts` + telas + recibo.
5. [ ] Testes + docs.

## Referências

- [[AGENTS]]
- [[app-base-legado]]
- [[arquitetura-dados]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
