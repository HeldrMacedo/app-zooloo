---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 5
status: a-fazer
branch: feat/resultados
tags: [tarefa, status/a-fazer, consulta]
---

# Consulta de resultados das extrações

O vendedor precisa consultar os resultados para atender o apostador. O legado tem
`ResultadosActivity`. O backend já expõe `ResultadoRestService::recentes`.

## Escopo

- Entra: lista de resultados recentes por data/extração (1º ao 10º prêmio, milhar e grupo).
- Entra: imprimir/compartilhar o resultado como imagem.
- Fora: resultados de Quininha/Seninha/Lotinha se o backend ainda não devolver — anotar em `tech-debt.md`.

## Dependências

- `ResultadoRestService::recentes`: conferir parâmetros (dias, paginação) e formato da resposta.

## Critérios de Aceite

- [ ] Tela de resultados com filtro de data, dados vindos só do backend.
- [ ] Impressão na térmica e compartilhamento como imagem (nunca texto, como o pule).
- [ ] Testes do service e da tela.
- [ ] [[backend-zooloo]] move `ResultadoRestService::recentes` para "Usado pelo app".
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Conferir contrato de `recentes`.
2. [ ] `services/resultadoService.ts` + testes.
3. [ ] Tela de resultados + acesso pelo menu.
4. [ ] Layout de impressão do resultado.
5. [ ] Docs.

## Referências

- [[AGENTS]]
- [[backend-zooloo]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
