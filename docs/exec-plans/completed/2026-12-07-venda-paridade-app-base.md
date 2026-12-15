---
created: 2026-12-07
updated: 2026-12-15
fase: 4
status: concluido
branch: feat/venda-paridade-app-base
tags: [tarefa, status/concluido, venda]
---

# Venda: espelhar no app as validações novas do backend

> ALTA 1 e 2 e os itens de MÉDIA de venda da
> [auditoria de paridade com o app-base](../../references/auditoria-paridade-app-base-2026-12-07.md).
> O backend passa a validar o formato do palpite do JB, a colocação contra a `premiacao_maxima`
> da extração, `qtd_max_palpites`, cotação 0 e `cfg_extracao_modalidade`. Aqui o app só antecipa
> esses erros para o vendedor não descobrir no "Fazer aposta". O backend continua sendo a
> referência (golden-principles).

**Depende do backend:** `../zooloo/docs/exec-plans/completed/2026-12-07-app-venda-validacoes.md`
(`premiacao_maxima` no `SorteioRestService::abertos` e as mensagens novas).

## Escopo
- Entra:
  - Preview: extração cuja `premiacao_maxima` é menor que a colocação final de algum item fica
    desabilitada, com o motivo;
  - palpite com cotação 0 bloqueado na digitação, com o texto do legado;
  - `qtd_max_palpites` também no JB comum;
  - erro de validação do backend mostrado com o item do carrinho a que se refere, quando der para
    identificar.
- Fica fora, por depender do negócio (`tech-debt.md`):
  - valor mínimo e "valor elevado";
  - modo de rateio por modalidade;
  - diálogo "Valor total: X. Deseja enviar?";
  - dias da semana por modalidade;
  - janela de horário do instantâneo;
  - milhar brinde automático.

## Decisões
1. **A grade de prêmios continua de 1 a 10** em `app/aposta/premios.tsx:26`: a extração só é
   escolhida depois, no Preview. A barreira fica no Preview, com a `premiacao_maxima` de cada
   sorteio.
2. **`utils/palpiteRegras.ts` vira espelho do `PalpiteJb` do backend.** Divergência entre os dois
   é bug do app. O comentário do arquivo passa a citar `app/service/jb/PalpiteJb.php`.
3. **Cotação 0:** hoje `buscarPalpitesCotados` devolve o aviso "pago a 0% do normal". Com cotação
   0, `palpites.tsx` recusa o palpite com "Número X indisponível" (mesmo texto do backend) em vez
   de só avisar.

## Critérios de Aceite
- [x] `Extracao.premiacao_maxima` lido do `abertos`; no Preview, extração incompatível com o
      carrinho fica desabilitada e mostra "Paga até o Nº prêmio".
- [x] Ao selecionar a extração não dá para criar combinação inválida; ao adicionar um item com
      colocação maior a uma seleção já feita, a extração incompatível é desmarcada com aviso.
- [x] Palpite com cotação 0 não entra na lista.
- [x] JB comum respeita `qtd_max_palpites`.
- [x] `npm run check` verde.

## Subtarefas
1. [x] **Tipo e service.**
   - `premiacao_maxima?: number` em `Extracao` (`types/aposta.ts:64-71`).
   - `ApostaService.listarExtracoes` (`services/apostaService.ts:228`) faz `Number(...)` do campo;
     ausente = sem restrição, para o backend antigo.
   - Teste em `__tests__/services/apostaService.test.ts`.
2. [x] **Regra pura (falha primeiro).** Em `utils/apostaHelpers.ts`:
   `extracaoAceitaItens(ext: Extracao, itens: ApostaItem[]): string | null`, que devolve o
   motivo ou `null`.
   - Testes em `__tests__/utils/apostaHelpers.test.ts`: `premiacao_maxima` 5 com item 1º ao 5º →
     `null`; com item 1º ao 7º → "Paga até o 5º prêmio";
   - item de cartela (Quininha) e item instantâneo são ignorados;
   - `premiacao_maxima` ausente → `null`.
3. [x] **Preview.**
   - Em `app/aposta/preview.tsx:479-510`: extração com motivo fica desabilitada
     (`accessibilityState.disabled`) e mostra o motivo no lugar de "Até HH:MM".
   - Se a seleção atual ficar incompatível (item adicionado depois), desmarcar e avisar.
   - Testes em `__tests__/app/preview.test.tsx`.
4. [x] **Cotação 0.**
   - Teste em `__tests__/utils/palpiteRegras.test.ts`: `palpiteIndisponivel(palpite, cotados, sigla)`
     devolve "Número 1234 indisponível" para cotado 0 e `null` para cotado 50.
   - Implementar em `utils/palpiteRegras.ts` reaproveitando `buscarPalpitesCotados`.
   - Em `app/aposta/palpites.tsx` (onde adiciona o palpite, perto de `:96-124`), recusar com o
     texto.
   - Teste de tela em `__tests__/app/palpites.test.tsx`.
5. [x] **`qtd_max_palpites` no JB comum.**
   - Hoje só o instantâneo limita (`utils/jogoInstantaneo.ts:59-69`). Generalizar o limite (ou
     mover para `utils/apostaHelpers.ts`) e aplicar em `app/aposta/palpites.tsx` quando
     `qtd_max_palpites` vier na modalidade. O `ModalidadeRestService::listar` já manda o campo
     para todas as modalidades; conferir se `services/apostaService.ts:109` o repassa.
   - Testes de helper e de tela.
6. [x] **Espelho do `PalpiteJb`.** Comparar a tabela da tarefa 1 do plano do backend com
   `utils/palpiteRegras.ts`; corrigir divergências com teste; atualizar o comentário do topo.
7. [x] **Docs:**
   - `docs/product-specs/regras-jogo.md`: o servidor valida o formato do palpite e a colocação ×
     extração; tirar a nota de que a trigger não valida (`:159`);
   - `docs/product-specs/fluxo-app.md`, Preview: extração desabilitada;
   - `docs/references/backend-zooloo.md`: conferir;
   - auditoria: marcar os itens.

## Referências
- [[AGENTS]]
- [[golden-principles]]
- [[regras-jogo]]
- [[auditoria-paridade-app-base-2026-12-07]]

## Log de progresso
- 2026-12-07: plano criado a partir da auditoria com o app-base.
- 2026-12-15: concluído na branch `feat/venda-paridade-app-base`. Notas:
  - Erro por item: a pré-validação (`validar`) já marcava o item do carrinho (`errosPorItem`). A
    recusa do `registrar` segue como alerta geral: a resposta não diz qual item falhou.
  - `palpiteRegras.ts` × `PalpiteJb.php`: nenhuma divergência de regra encontrada; só o comentário mudou.
  - `qtd_max_palpites`: a tela de palpites já limitava por `maxPalpites`; faltava
    `app/aposta/modalidades.tsx` repassar o campo fora do instantâneo.
  - A seleção do Preview guarda a `premiacao_maxima`, para desmarcar também extrações de outras datas.
  - A surpresinha não sorteia número com cotação 0.
  - Cotação 0 no instantâneo: o app recusa, mas o backend ainda não. Resolvido em 2026-12-15: o
    `registrar` e o `validar` do `../zooloo` também recusam.
- 2026-12-15: revisão do Codex (gpt-6.3-astra, medium): 3 importantes e 2 menores, todos corrigidos
  com teste. Surpresinha filtra a cotação 0 dentro de `gerarSurpresinha` (o laço na tela podia travar
  a interface); falha ao buscar extrações de outra data não deixa mais as da data anterior na tela
  (defeito anterior a esta branch); "Repetir" descarta aposta com número a 0%; invertida avisa a
  cotação 0 já na digitação; nota sobre erro por item corrigida.
