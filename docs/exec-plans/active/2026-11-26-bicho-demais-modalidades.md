---
created: 2026-11-26
updated: 2026-11-26
fase: Fase 4
status: em-andamento
branch: feat/bicho-modalidades
tags: [tarefa, status/em-andamento, venda]
---

# Jogo do Bicho — demais modalidades

O MVP só habilitou **Milhar** (`app/aposta/modalidades.tsx` desabilita o resto via `ativa`).
O legado vende todas as modalidades configuradas (`JogoModalidadeActivity`,
`JogoNumeroActivity`, `JogoNumeroCotaActivity`). Este plano habilita as demais.

## Escopo

- Entra: Centena, Dezena, Grupo, Duque/Terno de grupo e de dezena, Passe seco, Milhar e
  Centena, MCD, Centena Dezena, Milhar/Centena invertida, Milhar Brinde e variantes que o
  backend devolver como ativas (ver [[regras-jogo]] §1 e [[plano]] §3.2).
- Entra: teclado de palpites genérico por modalidade (`tamanho_max`, só dígitos, grupo 01–25,
  múltiplos palpites, palpites em ordem para passe seco).
- Entra: colocações de duque/terno fixas pela modalidade (`qtd_colocacao_premio` é o número de
  grupos/dezenas do palpite, não o limite de colocações — corrigido em 2026-11-26).
- Entra: palpites cotados (`cfg_palpite_cotado`) só como aviso, se o backend devolver a cotação.
- Fora: qualquer cálculo de prêmio, desmembramento de combinadas (MC/MCD/invertidas) — é trigger.
- Fora: Milhar Instantânea (sorteio na hora) — exige fluxo próprio de resultado; decidir depois.

## Dependências

- `ModalidadeRestService::listar` precisa expor `tamanho_max`, `qtd_colocacao_premio`,
  `limite_palpite_min/max` e se a modalidade é combinada. Se faltar, mudar o backend antes.
- Amostras reais de `palpites` para cada modalidade (Fase 0) em [[regras-jogo]].

## Critérios de Aceite

- [x] Toda modalidade ativa no backend aparece habilitada; regras de entrada vêm dos parâmetros dela.
- [x] Palpites inválidos (tamanho, grupo fora de 01–25, repetido no mesmo item) bloqueados na UI.
- [ ] Combinadas enviadas com os dados brutos; valores do pule relidos da resposta.
- [x] Testes por modalidade no helper de validação; telas `palpites`/`premios` com cobertura ≥ 90%.
- [x] `npm run check` verde (ver nota de cache frio no log)

## Subtarefas

1. [x] Mapear modalidades ativas e seus parâmetros a partir do retorno real do backend.
2. [x] Generalizar `app/aposta/milhar.tsx` em `app/aposta/palpites.tsx` (rota `/aposta/palpites`).
3. [x] Validador por modalidade em `utils/palpiteRegras.ts` (só UX; servidor é autoritativo).
4. [x] Tela de prêmios com janela fixa para duque/terno.
5. [ ] Ajustar pule para mostrar modalidade e palpites de combinadas como o backend devolver.
6. [x] Testes + atualizar [[regras-jogo]] e [[fluxo-app]].
7. [ ] Palpites cotados (`cfg_palpite_cotado`) como aviso — depende de usar `ModalidadeRestService::disponiveis`.
8. [ ] Teste ponta a ponta contra o backend com as modalidades cadastradas (o banco local só tem Milhar e Milhar Brinde ativas).
9. [ ] Confirmar com o negócio a janela de PS, GCOMB, DDCOMB e variantes "3 linhas".

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[regras-jogo]]
- [[fase-2-aposta-bicho]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-11-26: implementado na branch `feat/bicho-modalidades`.
  - Regras conferidas no banco legado `jb` (amostras de `mov_jb_sorteio.palpites`) e na trigger
    `func_trg_mv_jb_sorteio_atualiza_palpites`: duque/terno usam `x` entre as partes
    (`22x07`, `06x22x10`), `tamanho_max` inclui o separador, invertidas aceitam até 10 dígitos.
  - `utils/palpiteRegras.ts` (novo) + tela `palpites.tsx` (antiga `milhar.tsx`), `modalidades.tsx`
    mostra "Indisponível no app" para MINST/BIL, `premios.tsx` com janela fixa e total sem
    multiplicar colocações para duque/terno. `validarMilhar` removido (sem uso).
  - Backend: nenhuma mudança; `ModalidadeRestService::listar` já expõe `abreviacao`,
    `tamanho_max` e `qtd_colocacao_premio`.
  - Gate 90% por arquivo inclui `palpites.tsx`, `premios.tsx` e `palpiteRegras.ts`.
  - `npm run check`: a primeira rodada após mudar arquivos estoura o timeout de 5 s em testes de
    tela (cache frio do Jest); a segunda passa (249 testes). Registrado em `tech-debt.md`.
  - Falta: subtarefas 5 (conferir pule com o backend), 7, 8 e 9.

