---
created: 2026-12-07
updated: 2026-12-07
fase: 5
status: a-fazer
branch: feat/permissoes-filtros-pos-venda
tags: [tarefa, status/a-fazer, pos-venda]
---

# Permissões na tela e filtros do pós-venda

> Itens de pós-venda da [auditoria de paridade com o app-base](../../references/auditoria-paridade-app-base-2026-12-07.md).
> - **Permissões:** o login devolve `permissoes`, mas o app não guarda; Reimprimir, Cancelar e
>   Pagar aparecem sempre e só o backend recusa (no legado, `liberarReimpressao`,
>   `cancelamentoPassador` e `bloquearPagamentoPremio` escondiam as ações).
> - **Filtros:** não há filtro "Premiados" nem faixa de datas livre (o legado tinha as duas).
> - **Resultados:** Quininha, Seninha e Lotinha não aparecem.
> - **2ª via:** o comprovante de prêmio reimpresso sai sem a marca.

**Depende do backend:** `../zooloo/docs/exec-plans/completed/2026-12-07-app-pos-venda-barreiras.md`
(filtro `premiados`, `pode_pagar` no `situacao`, `total_comissao` anulável). As subtarefas 1 a 3, 6 e
7 não dependem dele.

## Escopo
- Entra:
  - guardar `permissoes` e esconder Reimprimir, Cancelar e Pagar sem permissão;
  - mostrar o motivo do backend (`pode_pagar: false`);
  - chip "Premiados";
  - faixa de datas livre em Bilhetes e Relatórios;
  - seletor de jogo nos Resultados;
  - marca de 2ª via no comprovante de prêmio.
- Fica fora:
  - cancelamento por solicitação/aprovação e senha gerencial (decisão do negócio, `tech-debt.md`);
  - tempo de cancelamento e de reimpressão calculado no app: o backend é quem recusa, e o app só
    esconde pela flag `S`/`N`.

## Decisões
1. **`permissoes` vão para o SecureStore no login**, como o `coletor` (`services/auth.ts:144-145`,
   `services/secureStorage.ts:125-129`), e o `AuthContext` expõe `permissoes`. Sem `permissoes`
   salvas (sessão aberta antes da atualização), mostrar as ações como hoje: o backend continua
   recusando.
2. **Esconder só pelas flags `S`/`N`** (`pode_reimprimir`, `pode_cancelar`, `pode_pagar`). Os
   limites de quantidade e de tempo continuam só no backend; o app mostra a mensagem dele.
3. **Faixa de datas:** chip "Período..." abre um calendário (`react-native-calendars`, já
   usado em `components/aposta/SeletorDataSorteio.tsx`) com início e fim; máximo de 31 dias e
   nenhuma data futura. O backend já aceita `data_inicio`/`data_fim` na `lista` e no `resumo`.

## Critérios de Aceite
- [ ] Sem `pode_reimprimir`, `pode_cancelar` ou `pode_pagar`, o botão correspondente não aparece
      (detalhe do bilhete, leitor de QR e tela de pagamento).
- [ ] `situacao` com `pode_pagar: false` mostra o `motivo` e esconde Confirmar.
- [ ] Chip "Premiados" filtra pela `situacao=premiados`.
- [ ] Bilhetes e Relatórios aceitam faixa de datas livre.
- [ ] Resultados têm seletor JB, Quininha, Seninha e Lotinha.
- [ ] Comprovante de prêmio reimpresso sai com "*** 2ª VIA ***".
- [ ] Comissão: com `total_comissao: null` a tela não quebra.
- [ ] `npm run check` verde.

## Subtarefas
1. [ ] **Guardar as permissões.**
   - Teste em `__tests__/services/auth.test.ts`: o login salva `permissoes` e o logout apaga.
   - Teste em `__tests__/services/secureStorage.test.ts`: `savePermissoes`/`getPermissoes`.
   - Implementar em `services/secureStorage.ts`, `services/auth.ts` (onde salva o `coletor`) e
     `context/AuthContext.tsx` (`permissoes: PermissoesPayload | null`, carregado no
     `checkAuthStatus` e no `login`).
2. [ ] **Esconder ações.**
   - Testes em `__tests__/app/bilhete-detalhe.test.tsx`: com `pode_reimprimir: 'N'` não há
     "Reimprimir"; com `pode_cancelar: 'N'` não há "Cancelar bilhete"; sem `permissoes`, os dois
     aparecem.
   - Testes em `__tests__/app/bilhete-pagar.test.tsx`: com `pode_pagar: 'N'` não há Confirmar.
   - Implementar em `app/bilhete/[id].tsx:206,300-309` (somar à regra `podeCancelar` atual) e em
     `app/bilhete/pagar/[id].tsx`; conferir também o atalho do leitor (`app/bilhete/ler.tsx`).
3. [ ] **Motivo do backend no pagamento.** Teste: `situacao` com
   `{ pode_pagar: false, motivo: 'Vendedor sem permissão para pagar prêmios' }` mostra o texto.
   Provavelmente já funciona pelo `motivo` genérico; se sim, só o teste.
4. [ ] **Chip "Premiados"** (depende do backend).
   - Acrescentar `'premiados'` em `SituacaoBilhete` (`types/`) e em `SITUACOES`
     (`app/(tabs)/bilhetes.tsx:33`).
   - Teste em `__tests__/app/bilhetes.test.tsx`: o chip chama `BilheteService.lista` com
     `situacao: 'premiados'`.
   - Tirar o item "Filtro Premiados" do `tech-debt.md`.
5. [ ] **Faixa de datas livre.**
   - Função pura `validarFaixa(inicio, fim, hoje)` em `utils/bilheteHelpers.ts`: recusa fim antes
     do início, data futura e mais de 31 dias. Teste em `__tests__/utils/bilheteHelpers.test.ts`.
   - Componente `components/SeletorFaixaDatas.tsx` (modal com `Calendar`, `markingType="period"`).
   - Usar em `app/(tabs)/bilhetes.tsx:26-63` e em `components/relatorio/RelatorioBase.tsx:20-58`.
     `RelatorioService.resumo(periodo)` passa a aceitar `{ data_inicio, data_fim }`; ajustar
     `services/relatorioService.ts:15-19` e o teste.
   - Testes de tela: escolher a faixa chama o service com as datas.
6. [ ] **Resultados por jogo.**
   - Seletor de jogo em `app/relatorios/resultados.tsx` com os jogos ligados
     (`ModalidadeRestService::jogos`, já usado na Home), mandando o `filtro_banca` para
     `ResultadoService`.
   - Linha de resultado sem grupo para Quininha/Seninha/Lotinha (`utils/resultadoHelpers.ts:31`:
     `grupo` vem `null` e o número vem com 2 dígitos).
   - Testes em `__tests__/app/resultados.test.tsx` e `__tests__/utils/resultadoHelpers.test.ts`.
   - Tirar o item do `tech-debt.md` (seção "Resultados").
7. [ ] **2ª via do comprovante de prêmio.**
   - `gerarLinhasComprovantePremio(c, { segundaVia })` em `utils/premioHelpers.ts:11`, com
     `MARCA_SEGUNDA_VIA` de `utils/comprovante.ts:119`.
   - Usar `segundaVia: true` na reimpressão (`app/bilhete/pagar/[id].tsx:120-122`).
   - Teste em `__tests__/utils/premioHelpers.test.ts`.
8. [ ] **Comissão anulável.** Tipo `total_comissao: number | null`; teste em
   `__tests__/app/relatorios.test.tsx` com `null` e `exibe_comissao: 'S'` (mostra "—").
9. [ ] **Docs:** `docs/product-specs/fluxo-app.md` (pós-venda e relatórios);
   `docs/references/backend-zooloo.md` (já atualizado pelo backend; conferir); auditoria (marcar
   os itens).

## Referências
- [[AGENTS]]
- [[golden-principles]]
- [[auditoria-paridade-app-base-2026-12-07]]

## Log de progresso
- 2026-12-07: plano criado a partir da auditoria com o app-base.
