---
created: 2026-12-05
updated: 2026-12-05
fase: Fase 4
status: concluido
branch: feat/jogos-instantaneos
tags: [tarefa, status/concluido, venda]
---

# Jogos instantâneos (Milhar, Centena, Dezena e Grupo)

O backend já vende os quatro jogos instantâneos (`MINST`, `CINST`, `DINST`, `GINST`) com o
resultado sorteado no ato da venda. Falta o app: tipo de jogo próprio na Home, carrinho só de
instantâneos e pule com o resultado.

Contrato e regras (fonte de verdade, não copiar aqui):

- [backend-zooloo.md](../../references/backend-zooloo.md) § Jogos instantâneos.
- `../zooloo/docs/references/api-contract.md` § `BilheteRestService::registrar`,
  `ModalidadeRestService::listar`/`jogos` e `ResultadoRestService::recentes`.
- `../zooloo/docs/product-specs/dominio.md` § Jogos instantâneos.
- Plano do backend: `../zooloo/docs/exec-plans/completed/2026-12-03-milhar-instantanea.md`.

## Escopo

- Entra: card "Mod. Instantânea" na Home (`jogos`, `filtro_banca` 5).
- Entra: escolher a modalidade (`listar` com `filtro_banca` 5), palpites com os dígitos de cada
  jogo, colocação de 1 até `qtd_premios`, respeitando `qtd_max_palpites`.
- Entra: carrinho só de instantâneos, itens **sem** `sorteio_id`, sem tela de sorteio.
- Entra: pule com o bloco "Resultado JI" (`numeros_sorteados`) e o `premio_total`, como no
  app-base. Não reenviar a venda depois de resposta com sucesso.
- Entra: resultados recentes marcando `instantanea: true`.
- Fora: cancelar bilhete instantâneo (o backend recusa).
- Fora: janela de venda por área e pule reduzida (dívidas, sem campo no backend).

## Critérios de Aceite

- [x] Home mostra "Mod. Instantânea" só quando `jogos` traz o `filtro_banca` 5.
- [ ] Venda das quatro apostas de exemplo das pules (Milhar `2545, 6545`; Centena
      `667, 498, 846`; Dezena `85, 94` do 1º ao 5º; Grupo `15`) imprime o resultado no pule.
      Coberto por testes (palpites, payload e pule); **falta o smoke em aparelho** com o backend.
- [x] Erros 422 do backend (palpite inválido/repetido, bilhete misturado) aparecem na tela.
- [x] Bilhete instantâneo sem opção de cancelar.

## O que o código do backend confirma (2026-12-05)

Lido em `../zooloo/app/service/` (`JogoInstantaneo`, `BilheteRestService`,
`ModalidadeRestService`, `ResultadoSorteio`):

- `int_jogo`: `MINST` 4 dígitos, `CINST` 3, `DINST` 2, `GINST` 2 (`tamanho_max`), todos com
  `filtro_banca` 5. `listar` devolve `qtd_premios` (int) e `qtd_max_palpites` (int ou `null`).
- Valor do item: cai no cálculo genérico do `ApostaValorCalculator` (igual ao M/C/D/G do JB):
  `rateado` divide entre colocações, "por cada" multiplica. O total estimado do app é o mesmo.
- `prepararJogo` ignora `sorteio_id` no instantâneo; cada item ganha um sorteio próprio. Por
  isso `numeros_sorteados` vem **por item** (em `sorteios[]`), e o bilhete traz `premio_total`.
- `validar` aceita o mesmo payload e devolve os erros por `indice`; `exigirCarrinhoSeparado`
  vai em `erro_geral`.
- `registrar` exige `chave_idempotencia` no instantâneo: o app já manda em todo `iniciarVenda`,
  e o reenvio com a mesma chave devolve o bilhete gravado (mesmos números). O fluxo de venda
  pendente (ADR-001) continua valendo sem mudança.
- `cancelar` recusa; `detalhe` marca `sorteios[].instantanea`.
- `repetir` devolve os itens com `filtro_banca` 5: o "Repetir aposta" funciona sem mudança.

## Decisões

- Reaproveitar o fluxo do JB (modalidades → palpites → prêmios → carrinho) com o parâmetro
  `filtroBanca=5`, em vez de telas novas. As regras de palpite já existem (`fixo` e `grupo`).
- Pule: bloco "Resultado JI" logo abaixo de cada item instantâneo (cada item tem o seu
  sorteio); frase e "Prêmio: R$" uma vez, depois do Total.
- Constantes do instantâneo em `utils/jogoInstantaneo.ts` (filtro 5, siglas, helpers puros).

## Tarefas

Cada tarefa: teste primeiro (ver falhar), implementação, `npx jest <arquivos>` verde, commit.

### Task 1: tipos, service e helpers do instantâneo

- Modify `types/aposta.ts`: `Modalidade.qtd_premios?`, `qtd_max_palpites?: number | null`;
  `JogoPayload.sorteio_id?` opcional; `SorteioDetalhe.instantanea?`, `numeros_sorteados?:
  NumeroSorteado[]`, `sorteado_colocacao?`; `BilheteRegistroResponse.premio_total?`.
- Modify `types/resultado.ts`: `ResultadoSorteio.instantanea?: boolean`.
- Modify `services/apostaService.ts` (`listarModalidades`): lê `qtd_premios` e
  `qtd_max_palpites` (`null` fica `null`).
- Create `utils/jogoInstantaneo.ts`: `FILTRO_BANCA_INSTANTANEO = 5`, `ehJogoInstantaneo(filtro)`,
  `bilheteInstantaneo(bilhete)` (algum `sorteios[].instantanea`), `montarJogosInstantaneos(itens)`
  (payload sem `sorteio_id`), `limitePalpites(qtdMax)` e `mensagemLimitePalpites(n)` (mesmo texto
  do backend).
- Tests: `__tests__/services/apostaService.test.ts`, `__tests__/utils/jogoInstantaneo.test.ts`.
- Commit: `feat(instantaneo): tipos, service e helpers do jogo instantâneo`.

### Task 2: regras de palpite

- Modify `utils/palpiteRegras.ts`: `MINST`/`CINST`/`DINST` = `fixo`, `GINST` = `grupo`; tirar
  `MINST` de `NAO_SUPORTADAS`.
- Tests: `__tests__/utils/palpiteRegras.test.ts` (as quatro siglas, exemplos das pules).
- Commit: `feat(instantaneo): regras de palpite dos quatro jogos`.

### Task 3: telas de modalidade, palpites e prêmios com `filtroBanca`

- `app/aposta/modalidades.tsx`: param `filtroBanca` (padrão 1) em `listarModalidades`; título
  "Mod. Instantânea" no 5; repassa `filtroBanca`, `qtdPremios`, `maxPalpites` para palpites.
- `types/aposta.ts` (`PalpitesRouteParams`): `filtroBanca?`, `qtdPremios?`, `maxPalpites?`.
- `app/aposta/palpites.tsx`: com `maxPalpites`, não deixa passar do limite (adicionar,
  surpresinha e avançar) com a mensagem do backend; repassa os params para prêmios.
- `app/aposta/premios.tsx`: `filtro_banca` do param; no instantâneo, prêmios de 1 até
  `qtdPremios`; título "1º ao Nº".
- Tests: `__tests__/app/modalidades.test.tsx`, `palpites.test.tsx`, `premios.test.tsx`.
- Commit: `feat(instantaneo): fluxo de aposta com modalidades instantâneas`.

### Task 4: Home

- `app/(tabs)/index.tsx`: filtro 5 abre `/aposta/modalidades?filtroBanca=5`; subtítulo
  "Milhar, centena, dezena e grupo na hora"; ícone `flash-outline`.
- Tests: `__tests__/app/home.test.tsx` (card aparece só com o 5; abre a rota certa).
- Commit: `feat(instantaneo): card Mod. Instantânea na Home`.

### Task 5: carrinho e envio

- `app/aposta/preview.tsx`: com `filtroBanca` 5 não busca datas/extrações nem mostra a seção de
  sorteios; payload por `montarJogosInstantaneos`; total sem multiplicador; botão
  habilitado sem extração; durante o envio "Aguarde o sorteio...". Erros da validação por item
  (`errosPorItem` com lista de extrações vazia) e `erro_geral` no alerta, como hoje.
- Tests: `__tests__/app/preview.test.tsx`.
- Commit: `feat(instantaneo): carrinho instantâneo sem escolha de sorteio`.

### Task 6: pule com o resultado

- `utils/comprovante.ts`: no bilhete instantâneo, cabeçalho `"{bilhete} Instantâneo"`; abaixo
  de cada item instantâneo `Resultado JI:` + `posicao - numero grupo`; depois do Total
  "parabéns !" (prêmio > 0) ou "Não foi desta vez! Tente a sorte novamente!" e
  `Prêmio: R$ x,xx`. Helpers exportados para a tela.
- `components/PuleTermica.tsx`: mesmo conteúdo na tela.
- Tests: `__tests__/utils/comprovante.test.ts`, `__tests__/components/PuleTermica.test.tsx`.
- Commit: `feat(instantaneo): resultado JI e prêmio no pule`.

### Task 7: detalhe do bilhete

- `app/bilhete/[id].tsx`: esconde "Cancelar bilhete" no instantâneo; mostra os números
  sorteados de cada item instantâneo.
- Tests: `__tests__/app/bilhete-detalhe.test.tsx`.
- Commit: `feat(instantaneo): detalhe sem cancelamento e com o resultado`.

### Task 8: resultados

- `app/relatorios/resultados.tsx` e `utils/resultadoHelpers.ts`: sorteio com `instantanea`
  ganha a marca "INSTANTÂNEA" (tela e cupom).
- Tests: `__tests__/utils/resultadoHelpers.test.ts`, `__tests__/app/resultados.test.tsx`.
- Commit: `feat(instantaneo): marca de sorteio instantâneo nos resultados`.

### Task 9: docs e fechamento

- `docs/product-specs/regras-jogo.md` e `fluxo-app.md`: seção do instantâneo.
- `docs/references/backend-zooloo.md`: já atualizado (commit junto).
- `npm run check` verde; plano para `completed/` com log; `exec-plans/README.md`.
- Commit: `docs(instantaneo): regras, fluxo e plano concluído`.

## Log de progresso

- 2026-12-05: Tasks 1–9 feitas na branch `feat/jogos-instantaneos` (TDD por tarefa).
  `npm run check` verde: 68 suítes, 766 testes.
- Decisões tomadas na execução:
  - Palpite digitado além de `qtd_max_palpites` fica no campo e trava o "Próximo" até ser
    apagado (igual a um palpite inválido digitado).
  - O rodapé "ATENÇÃO... MILHAR BRINDE" continua no pule instantâneo (texto fixo hoje; o
    app-base não dava brinde no JI). Ver `tech-debt.md`.
- Pendente: smoke em aparelho (vender as quatro apostas das pules e imprimir). O
  `npm run test:coverage` já falhava antes desta branch ("Coverage data for
  ./app/aposta/dezenas.tsx was not found"); os arquivos alterados ficaram com 90% ou mais de linhas.
