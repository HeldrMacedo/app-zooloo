---
created: 2026-11-26
updated: 2026-12-03
fase: Fase 5
status: concluido
branch: feat/resultados
tags: [tarefa, status/concluido, consulta]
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

- [x] Tela de resultados com filtro de data, dados vindos só do backend.
- [x] Impressão na térmica e compartilhamento como imagem (nunca texto, como o pule).
- [x] Testes do service e da tela.
- [x] [[backend-zooloo]] move `ResultadoRestService::recentes` para "Usado pelo app".
- [x] `npm run check` verde

## Subtarefas

1. [x] Conferir contrato de `recentes`.
2. [x] `services/resultadoService.ts` + testes.
3. [x] Tela de resultados + acesso pelo menu.
4. [x] Layout de impressão do resultado.
5. [x] Docs.

## Referências

- [[AGENTS]]
- [[backend-zooloo]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-03: o `recentes` original não servia (grupo 1 no final `00`, sem filtro de data
  exata, JB misturado com os jogos de dezenas, `CURRENT_DATE` em UTC). Ajustado no backend na
  mesma branch `feat/resultados` (plano `../zooloo/docs/exec-plans/completed/2026-12-03-resultados.md`):
  agora consulta um dia por vez e devolve `hoje` e `data_minima`.
- 2026-12-03: decisões — filtro de uma data só, padrão hoje do servidor, até 30 dias para trás;
  imprimir e compartilhar levam o dia inteiro (todas as extrações), não uma extração; só o
  Jogo do Bicho no app (Quininha/Seninha/Lotinha em `tech-debt.md`).
- 2026-12-03: tela `app/relatorios/resultados.tsx` no menu Relatórios, `ResultadoService`,
  `utils/resultadoHelpers.ts` e testes. `npm run check` verde (678 testes). Falta validar
  impressão e imagem em aparelho (anotado em `tech-debt.md`).
