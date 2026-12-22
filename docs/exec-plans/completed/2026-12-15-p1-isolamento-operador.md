---
created: 2026-12-15
updated: 2026-12-22
fase: concluido
status: concluido
branch: main
tags: [tarefa, revisao, p1]
---

# A1 — P1 • Carrinho e pendências por operador (CR-02, 03)

## Objetivo

Impedir que um operador visualize, reenvie, descarte ou venda itens de outra sessão.

O carrinho é volátil por identidade. A pendência é durável por proprietário e terminal. O servidor já consulta por vendedor e chave.

Base do review de 15/12/2026 — [plano de origem](../completed/2026-11-26-fila-offline-venda.md) e [princípios do projeto](../../design-docs/golden-principles.md).
Expo 54, React Native 0.81 e TypeScript. REST via `apiCall`, sessão via `useAuth`, valores oficiais do servidor.

## Dependências e ordem de entrega

Começar imediatamente. Não depende de B1. Conferir o identificador estável disponível no login e em `VendedorRestService::me`. Se insuficiente, acordar campo adicional com o backend antes de habilitar recuperação. A3 amplia o descarte após B4.

- [B1 — P1 • Gravação concorrente de vendas (CR-01)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p1-vendas-concorrentes.md)
- [B4 — P2 • Venda, descarte e repetição (CR-07, 09, 10, 13, 15)](../../../../zooloo/docs/exec-plans/completed/2026-12-15-p2-venda-reenvio-repeticao.md)
- [A3 — P2 • Pendência, repetição e validação (CR-07, 08, 09, 10, 13, 15)](2026-12-15-p2-recuperacao-repeticao.md)

Contratos descritos aqui são propostas. Para cada mudança, o backend define o contrato e os testes antes da adoção no app. Sincronizar `zooloo/docs/references/api-contract.md` e `app-zooloo/docs/references/backend-zooloo.md` no mesmo ciclo.

## Passos e testes

### 1. CR-02 • Propriedade da pendência

- [x] Em `__tests__/services/vendaPendente.test.ts`, `apostaService.test.ts` e `__tests__/app/preview.test.tsx`, simular timeout de A, reinício com B, retorno de A, terminal trocado, armazenamento indisponível e resposta atrasada de A.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Em `services/vendaPendente.ts` versionar chave e conteúdo por identidade estável da banca, vendedor e terminal. Em `services/apostaService.ts`, vincular gravação, leitura e remoção à identidade capturada e à chave original. Em `app/(tabs)/index.tsx` e `app/aposta/preview.tsx` aguardar a carga antes de habilitar nova venda. Se a leitura falhar, oferecer nova tentativa.
- [x] Reexecutar os casos e conferir o critério 1 abaixo.

### 2. CR-02 • Dados anteriores à atualização

- [x] Criar fixture da chave única `zooloo.venda.pendente` sem proprietário. Testar primeira abertura por B, operador original não identificado e recuperação interrompida.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Preservar o registro antigo até conciliação comprovada. Não atribuir ao primeiro login nem usar apenas terminal como identificação. Oferecer aviso sem dados da aposta e fluxo de conciliação com o vendedor original. Documentar recuperação e reversão de versão.
- [x] Reexecutar os casos e conferir o critério 2 abaixo.

### 3. CR-03 • Ciclo do carrinho

- [x] Em `__tests__/context/CarrinhoContext.test.tsx`, `AuthContext.test.tsx` e `__tests__/app/home.test.tsx`, montar carrinho de A e testar logout, expiração, login de B, refresh e troca de senha da mesma identidade.
- [x] Executar os casos novos isoladamente e registrar a falha inicial ou o comportamento já correto.
- [x] Em `app/_layout.tsx`, `context/AuthContext.tsx` e `context/CarrinhoContext.tsx`, reiniciar estado volátil ao sair ou mudar de identidade. Ignorar callbacks da sessão encerrada. Preservar estado durante refresh normal e manter a pendência em armazenamento próprio.
- [x] Reexecutar os casos e conferir o critério 3 abaixo.

## Critérios de aceite

- [x] 1. B não acessa a pendência de A. A recupera exatamente o payload e chave originais. Uma resposta tardia não apaga outra tentativa. Falha de leitura não equivale a ausência.
- [x] 2. Atualização não perde dados nem permite reenviar por outra conta. Registro antigo inconclusivo não é apagado automaticamente.
- [x] 3. B começa com zero itens e sem recibo anterior. Refresh de A preserva os itens. Sair da conta não descarta uma tentativa financeira pendente.
- [x] Atualizar `docs/design-docs/autenticacao.md` com troca de operador e TTL confirmado no backend. Registrar decisão complementar ao ADR-001 sobre migração e persistência.
- [x] `npm run check` verde. Registrar evidências no log, reconciliar `docs/exec-plans/tech-debt.md` e atualizar índices e roadmap ao mover para `completed/`. Atualizar também links dos planos relacionados.

## Validação

Na raiz do app, executar os testes focados e a verificação completa. Conferir o fluxo alterado em aparelho de homologação quando houver mudança visual ou de sessão.

```sh
npx jest --ci --runInBand "vendaPendente|apostaService|preview|CarrinhoContext|AuthContext|home"
npm run check
```

## Log de progresso

- 2026-12-15 — Plano criado a partir do review de `zooloo@cbd0ba4` e `app-zooloo@38cf9c8`. Implementação e validações deste plano ainda não iniciadas.
- 2026-12-22 — Implementado (ADR-003). Banca = host e caminho do `apiBaseUrl` (decisão do usuário),
  sem campo novo no backend. O terminal fica no registro, fora da chave.
  - Falha inicial registrada: posse da pendência 14 testes, registro antigo e carrinho por sessão
    em lotes seguintes; cada correção de revisão entrou com teste que falhava antes.
  - Revisão do Codex (`gpt-6.3-astra`, esforço médio, somente leitura): rodada 1 com 7 achados,
    rodada 2 com 3, rodada 3 com 3; todos tratados. **As correções da rodada 3 não foram
    revisadas** (limite de três rodadas). Registro ilegível é só copiado à parte, sem aviso.
  - `npm run check` verde: 996 testes. Cobertura: `npm run test:coverage` sai com erro só por
    não achar dados de `app/aposta/dezenas.tsx` e `utils/cartelaDezenas.ts`, não tocados aqui.
  - **NÃO TESTADO em aparelho** (nenhum conectado por USB). Conferir: troca de operador, sessão
    caindo numa tela interna, pendência após reiniciar e a atualização sobre uma pendência antiga.
- 2026-12-22 — Conferido em aparelho (SM-A715F, build de desenvolvimento, backend local, dois
  vendedores de teste no mesmo aparelho): pendência continua após reiniciar o app; o segundo
  operador não vê a pendência nem o carrinho do primeiro; ao voltar, o primeiro reencontra a
  pendência (o carrinho volta vazio) e o reenvio emite o comprovante; tokens revogados numa tela
  interna levam ao login e o "voltar" sai do app; registro antigo sem dono (gravado à mão no
  armazenamento) mostra o aviso quando não consta e emite o comprovante quando consta.
