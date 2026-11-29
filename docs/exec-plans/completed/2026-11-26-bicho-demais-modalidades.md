---
created: 2026-11-26
updated: 2026-11-29
fase: Fase 4
status: concluido
branch: main
tags: [tarefa, status/concluido, venda]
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
- [x] Combinadas enviadas com os dados brutos; valores do pule relidos da resposta.
- [x] Testes por modalidade no helper de validação; telas `palpites`/`premios` com cobertura ≥ 90%.
- [x] `npm run check` verde (ver nota de cache frio no log)

## Subtarefas

1. [x] Mapear modalidades ativas e seus parâmetros a partir do retorno real do backend.
2. [x] Generalizar `app/aposta/milhar.tsx` em `app/aposta/palpites.tsx` (rota `/aposta/palpites`).
3. [x] Validador por modalidade em `utils/palpiteRegras.ts` (só UX; servidor é autoritativo).
4. [x] Tela de prêmios com janela fixa para duque/terno.
5. [x] Ajustar pule para mostrar modalidade e palpites de combinadas como o backend devolver.
6. [x] Testes + atualizar [[regras-jogo]] e [[fluxo-app]].
7. [x] Palpites cotados (`cfg_palpite_cotado`) como aviso — via `ModalidadeRestService::listar`.
8. [x] Teste ponta a ponta contra o backend com as modalidades cadastradas (`tests/integration/bilhete-modalidades.test.php` no banco `teste` com triggers reais).
9. [x] Confirmar na trigger `func_trg_mv_sorteio_regular` e `int_jogo` a janela de `PS`, `GCOMB`, `DDCOMB` e variantes "3 linhas".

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
- 2026-11-29: subtarefas 5, 7, 8 e 9 concluídas.
  - Subtarefa 5: `BilheteRestService::detalhe` agora expõe `modalidade_sigla` (`int_jogo.abreviacao`);
    `utils/comprovante.ts` e `components/PuleTermica.tsx` usam `modalidade_sigla` (com fallback
    corrigido para combinadas) e mantêm os palpites brutos e `total_sorteio` devolvidos pelo backend.
  - Subtarefa 7: `ModalidadeRestService::listar` agora expõe `palpites_cotados` (`cfg_palpite_cotado`
    ativo), preservando o fluxo atual (`modalidades` → `palpites` → `premios` → `preview`);
    `app/aposta/palpites.tsx` exibe banner de aviso não bloqueante ao digitar/adicionar palpite cotado.
  - Subtarefa 8: teste de integração `../zooloo/tests/integration/bilhete-modalidades.test.php`
    cobre `ModalidadeRestService::listar` (com `palpites_cotados`) e `BilheteRestService::registrar` +
    `detalhe` para 15 modalidades (`M`, `C`, `D`, `G`, `MC`, `MI`, `CI`, `MCI`, `DG1/5`, `TG1/5`,
    `DD`, `TD`, `GCOMB`, `DD3Li`, `MBP`) contra o banco `teste` e triggers reais.
  - Subtarefa 9: conferência direta em `func_trg_mv_sorteio_regular` e `int_jogo` (`applications`):
    `GCOMB`, `DD3Li` e `TD3Li` têm `qtd_colocacao_premio = 1` (conferem em um único número sorteado;
    não têm janela fixa e permitem partes repetidas); `DD3L`, `TD3L`, `DD3La`, `TD3La` têm
    `qtd_colocacao_premio > 1` (janela `1º ao 5º`, permitem partes repetidas); `PS1/2` (`1º ao 2º`)
    e `PS1/5` (`1º ao 5º`); `PS` sem sufixo e `DDCOMB` ficam na janela `1º ao 5º` (sem ramo ativo na trigger).
  - Docs atualizados (`api-contract.md`, `backend-zooloo.md`, `regras-jogo.md`, `fluxo-app.md`).
  - `npm run check` (22 suítes, 268 testes, `docs:check` 52 arquivos) e `npm run test:coverage` verdes.
- 2026-11-29: correções da revisão de código.
  - Palpite cotado nos compostos: a trigger aplica `cfg_palpite_cotado` pelo `modalidade_id` das
    linhas expandidas (Milhar/Centena/Dezena), não da composta. `ModalidadeRestService::listar`
    agora devolve `componente` em cada cotado e, para `MC`/`MCD`/`CD`/`MI`/`CI`/`MCI`, os cotados
    das modalidades base. `buscarPalpitesCotados` compara pelo fim do palpite ou por arranjo dos
    dígitos; o palpite em digitação só conta quando válido; avisos deduplicados; texto neutro
    ("pago a X% do normal"), pois `cotacao` pode passar de 100.
  - `PS` sem sufixo e `DDCOMB` (sem ramo em `func_trg_mv_sorteio_regular`) viraram não suportados
    no app e `BilheteRestService::registrar` recusa a venda. Dívida em `../zooloo/docs/exec-plans/tech-debt.md`.
  - Teste de integração: cotado da Milhar reduz o prêmio em `M`, `MC` e `MI` (e o da própria `MC`
    é ignorado), recusa de `PS`/`DDCOMB`, setup dentro do `try` e `assert` de terminal. Removido o
    teste de contrato que procurava texto no fonte.
  - Fallback de sigla por nome: `MBP` reconhecido; comentário sobre sufixo perdido (`DG1/5` → `DG`).
  - Modalidade base dos compostos: as triggers `func_trg_mv_jb_sorteio_atualiza_palpites` e
    `func_trg_mov_jb_sorteio_previsao` escolhiam Milhar/Centena/Dezena sem `ORDER BY`; migration
    `../zooloo/app/migrations/2026-11-29_modalidade_base_deterministica.sql` fixa a de menor id
    (mesma regra do `listar`), aplicada em `applications` e `teste`, com teste de integração.

