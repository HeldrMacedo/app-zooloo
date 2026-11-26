---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 4
status: a-fazer
branch: feat/jogos-dezenas
tags: [tarefa, status/a-fazer, venda]
---

# Quininha, Seninha e Lotinha (grade de dezenas) + home com os 4 jogos

Hoje a home só oferece o Jogo do Bicho. Falta o fluxo dos jogos de dezenas (grade → escolher
números → valor → carrinho), descrito em [[fluxo-app]] §4–5, e a home listar os quatro jogos.
No legado o equivalente é `JogoNumeroActivity` + `JogoValorFixoActivity` com tipos de jogo
configurados (ver [[app-base-legado]] §4.2).

## Escopo

- Entra: tela de grade de dezenas parametrizável (tamanho da grade, mínimo/máximo de números),
  modalidades de Quininha (jogo 25), Seninha (jogo 27) e Lotinha (jogo 37), valor por aposta,
  item no carrinho comum, renderização no pule, home com os quatro jogos.
- Entra: decidir se a lista de jogos da home é fixa ou filtrada pelas `permissoes` do login
  (pendência aberta em [[fluxo-app]]).
- Fora: cálculo de prêmio/cotação (backend), outras modalidades do Bicho
  ([[2026-11-26-bicho-demais-modalidades]]), surpresinha ([[2026-11-26-recursos-venda]]).

## Dependências

- Fase 0 pendente para estes jogos: tamanho da grade e quantidade mínima de números de cada
  modalidade (Quininha 13…45, Seninha 14…40, Lotinha 17…23 — ver [[regras-jogo]] §1 e
  [[plano]] §3.3–3.4). Confirmar com amostras reais de `palpites` antes de codar.
- `ModalidadeRestService::listar`/`disponiveis` precisa devolver as modalidades desses jogos
  com os parâmetros da grade. Se não devolver, a mudança nasce no backend (`../zooloo`).
- `BilheteRestService::registrar` precisa aceitar o formato de `palpites` desses jogos
  (lista de dezenas separadas por vírgula, registro único).

## Critérios de Aceite

- [ ] Home mostra JB, Quininha, Seninha e Lotinha (filtrados por `permissoes` se essa for a decisão).
- [ ] Grade respeita mínimo/máximo vindos do backend; nada de limite hardcoded por jogo.
- [ ] Aposta de cada jogo vai ao carrinho junto com apostas do JB e é registrada no backend.
- [ ] Pule mostra as dezenas e os valores relidos da resposta do backend.
- [ ] Testes de componente da grade e do helper de `palpites`; cobertura ≥ 90% nos arquivos novos da venda.
- [ ] [[regras-jogo]], [[fluxo-app]] e [[backend-zooloo]] atualizados.
- [ ] `npm run check` verde

## Subtarefas

1. [ ] Levantar amostras reais de `palpites` e parâmetros (grade, min, máx) dos jogos 25, 27 e 37; registrar em [[regras-jogo]].
2. [ ] Conferir/ajustar no backend o retorno de modalidades e o `registrar` para esses jogos.
3. [ ] Componente `GradeDezenas` parametrizável (tokens de cor, acessível, toque grande para POS).
4. [ ] Rota `app/aposta/dezenas.tsx` (ou por jogo) com seleção + input de valor.
5. [ ] Estender o item do carrinho e `apostaHelpers` para o formato de dezenas.
6. [ ] Ajustar `utils/comprovante.ts` / `PuleTermica` para imprimir dezenas na largura da térmica.
7. [ ] Home com os quatro jogos (decisão sobre `permissoes` registrada em [[fluxo-app]]).
8. [ ] Testes + docs.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[regras-jogo]]
- [[fluxo-app]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
