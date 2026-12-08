---
created: 2026-12-07
updated: 2026-12-07
fase: 5
status: a-fazer
branch: feat/pule-parametrizado-colunas
tags: [tarefa, status/a-fazer, impressao]
---

# Pule com os textos da banca e largura por impressora

> ALTA 5 e 6 da [auditoria de paridade com o app-base](../../references/auditoria-paridade-app-base-2026-12-07.md).
> O pule imprime regra fixa no código: "ZOOLOO - COMPROVANTE", "Reclamações: 6 dia(s)" e a
> milhar brinde de 5,00/300,00 (`utils/comprovante.ts:139,182-187`, `components/PuleTermica.tsx:244-249`).
> Toda impressão usa 47 colunas (`utils/comprovante.ts:9`), mas uma Bluetooth de 58 mm costuma
> ter 32 e quebra as linhas. O legado baixava as colunas por modelo de impressora
> (`app-base/.../entities/impressao/Impressora.java:7-15`).

**Depende do backend:** `../zooloo/docs/exec-plans/active/2026-12-07-app-pule-parametros.md`
(bloco `pule` no `detalhe`). A parte de colunas (subtarefas 4 a 6) não depende dele e pode ir antes.

## Escopo
- Entra:
  - pule (impresso e na tela) com `pule.nome_banca`, `pule.dias_reclamacao` e `pule.milhar_brinde`
    vindos do backend (e `pule.mensagens`, se o backend decidir mandar);
  - colunas por impressora para pule, recibo da coleta, comprovante de prêmio e resultados.
- Fica fora: layout novo do pule, logotipo e o milhar brinde automático (decisão do negócio no
  `tech-debt.md`).

## Decisões
1. **Sem o bloco `pule`** (venda pendente gravada antes da atualização, ou backend antigo): o
   app imprime o cabeçalho "COMPROVANTE", sem a linha de reclamação e sem o texto da milhar brinde.
   Não inventar valor (golden-principles).
2. **Colunas:**
   - impressora interna (CloudPOS): 47 (`COLUNAS_CUPOM` de hoje), até o smoke no aparelho
     confirmar (`tech-debt.md`, seção "Impressora interna");
   - Bluetooth: escolhida em Ajustes entre 32 (58 mm) e 48 (80 mm), padrão 32;
   - guardada em `AsyncStorage` (`@zooloo/printer.colunas`), como a preferência de backend.
3. **Os geradores de linhas recebem `colunas`**: `gerarLinhasComprovante`, `gerarLinhasRecibo`,
   `gerarLinhasComprovantePremio` e `gerarLinhasResultados`. Quem imprime pergunta
   `PrinterService.colunasDoBackend()` e passa o valor. A tela (`PuleTermica`) continua em 47.

## Critérios de Aceite
- [ ] Pule impresso e na tela usam `pule.*` do backend; sem o bloco, seguem a decisão 1.
- [ ] Pule instantâneo sem `milhar_brinde` não imprime o rodapé de brinde (fecha o item do
      `tech-debt.md`, seção "Jogos instantâneos").
- [ ] Nenhuma linha passa de `colunas` em nenhum dos quatro comprovantes (teste com 32 e 48).
- [ ] Ajustes permite escolher a largura da Bluetooth.
- [ ] `npm run check` verde.

## Subtarefas
1. [ ] **Tipos:** em `types/` (onde está `BilheteRegistroResponse`), acrescentar
   `pule?: { nome_banca: string; dias_reclamacao: number; milhar_brinde: { valor_minimo: string; valor_premio: string } | null; mensagens?: string[] } | null`.
   Conferir o formato final em `docs/references/backend-zooloo.md` depois do plano do backend.
2. [ ] **Teste (falha primeiro)** em `__tests__/utils/comprovante.test.ts`:
   - com `pule = { nome_banca: 'Banca X', dias_reclamacao: 3, milhar_brinde: { valor_minimo: '5.00', valor_premio: '300.00' } }`,
     as linhas trazem "BANCA X - COMPROVANTE", "Reclamações: 3 dia(s)", "A PARTIR DE 5,00" e "VALOR DE 300,00";
   - com `milhar_brinde: null` não há linha com "MILHAR BRINDE";
   - sem `pule` vale a decisão 1.
3. [ ] **Implementar** em `utils/comprovante.ts:126-196` (formatar o valor com o helper de moeda já
   usado no arquivo) e no rodapé de `components/PuleTermica.tsx:244-249`; teste da tela em
   `__tests__/components/` para o rodapé.
4. [ ] **Teste de largura (falha primeiro):** para `gerarLinhasComprovante`, `gerarLinhasRecibo`
   (`utils/coletaHelpers.ts:61`), `gerarLinhasComprovantePremio` (`utils/premioHelpers.ts:11`) e
   `gerarLinhasResultados` (`utils/resultadoHelpers.ts:39`), com `colunas` 32 e 48:
   `linhas.every(l => l.length <= colunas)`. Incluir um caso com palpites longos (cartela de
   Quininha, `quebrarDezenas`) e nome de operador longo.
5. [ ] **Implementar:** trocar `COLUNAS_CUPOM`, `DIVISOR` e `DIVISOR_APOSTAS` constantes por
   funções de `colunas` (`divisor(colunas)`, `divisorApostas(colunas)`); o padding de pontos
   (`45 - palpitesStr.length`) passa a usar `colunas - 2`; textos longos quebram em linhas, sem
   cortar. Manter o padrão de 47 para não mudar a interna.
6. [ ] **PrinterService + Ajustes:**
   - `PrinterService.getColunasBluetooth()` / `setColunasBluetooth(32 | 48)`;
   - `PrinterService.colunasDoBackend(backend)`: interna → 47, Bluetooth → a salva;
   - seletor em `app/(tabs)/configuracoes.tsx`, perto da escolha de impressora;
   - os quatro chamadores passam o valor (`components/PuleTermica.tsx:83`,
     `services/coletaRecibos.ts:34`, `app/bilhete/pagar/[id].tsx:85,156`, `app/relatorios/resultados.tsx:78`);
   - testes em `__tests__/services/PrinterService.test.ts` e `__tests__/app/configuracoes.test.tsx`.
7. [ ] **Docs:**
   - `ARCHITECTURE.md`, seção de impressão: colunas por backend;
   - `docs/product-specs/fluxo-app.md`, pule: os textos vêm da banca;
   - `tech-debt.md`: tirar o item do rodapé do JI; manter o da fonte da interna;
   - auditoria: marcar ALTA 5 e 6.

## Referências
- [[AGENTS]]
- [[golden-principles]]
- [[auditoria-paridade-app-base-2026-12-07]]

## Log de progresso
- 2026-12-07: plano criado a partir da auditoria com o app-base.
