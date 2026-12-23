---
id: ADR-005
data: 2026-12-23
status: aceita
tags: [adr, navegacao]
---

# ADR-005: Navegação pelo Expo Router, com a sessão decidindo a rota

Responsável: dono do produto (escopo definido no plano `2026-12-22-dt-arquitetura`).

## Contexto

O app usa o Expo Router desde o primeiro commit. O `README.md` antigo citava um registro dessa escolha,
`docs/decisoes/001-por-que-expo-router.md`, mas o arquivo sempre esteve vazio e foi removido na
reorganização dos documentos. O número ADR-001 passou para outra decisão. Este registro descreve o
que está em uso; não recupera a discussão original, que não foi documentada.

A decisão continua relevante: as rotas vêm da estrutura de `app/`, todas ficam acessíveis pelo
esquema `appzooloo://` do `app.json`, e a proteção por sessão depende disso.

## Decisão

Manter o Expo Router (`~6.0`, SDK 54, `typedRoutes`) como única navegação.

- **Rotas públicas:** só `login` e `terminal`. Com sessão, levam à Home. `atualizar` abre com ou sem
  sessão.
- **Demais rotas:** dentro de `Stack.Protected` em `app/_layout.tsx`. Pasta nova em `app/` entra
  nesse grupo. Quando a sessão cai, elas saem do histórico.
- **Abas:** `index`, `bilhetes`, `configuracoes` e `menu`. A aba Menu é uma âncora: o toque abre o
  `MenuPrincipal` e a tela não aparece.
- **Restrição por papel:** no `_layout` do grupo, como em `coleta`. Esconder o item de menu não basta,
  porque o link abre a rota. O servidor confere de novo.
- **Deep links:** o app não publica nenhum; o QR do pule leva só o código de autorização. Como o
  esquema existe, a tela deve tratar parâmetro como entrada não confiável, e abrir uma rota nunca
  vende, paga, cancela nem lança sozinho. `utils/routeParams.ts` só garante o tipo (número
  finito ou texto); faixa e coerência ficam com quem usa. Em operação de dinheiro, o link leva só o
  id e a tela busca o resto no servidor, como em `coleta/lancamento`. `regraDaModalidade` recusa
  `digitos` fora da faixa.
- **Link sem sessão:** a tela não abre. O app frio vai para o login; se já estava em `login` ou
  `terminal`, fica onde está. Depois de entrar, abre a Home. O destino não é guardado: no aparelho
  compartilhado, o próximo operador abriria a tela pedida por outro.

## Consequências

- Renomear ou mover arquivo em `app/` muda a rota e o link.
- Publicar deep links (`https://`, notificação, QR com URL) exige novo ADR: destino após o login,
  domínio verificado e parâmetros aceitos.
- Verificação: `__tests__/app/layout-navegacao.test.tsx` (rotas públicas e protegidas, link com e
  sem sessão) e `__tests__/app/coleta-layout.test.tsx` (papel). `typedRoutes` acusa rota inexistente
  no `npm run typecheck`.

## Alternativas consideradas

- **React Navigation direto** — é a base do Expo Router. Exigiria manter à mão a árvore, os tipos e o
  mapa de links, e reescrever telas e testes sem ganho para o vendedor.
- **Retirar o esquema `appzooloo`** — fecharia a entrada por link, mas o `expo-linking`, usado pelo
  Expo Router, espera um esquema no build nativo. A proteção por sessão já cobre o caso.
- **Só retirar a referência antiga, sem ADR** — deixaria sem registro as regras de rota pública e de
  link, que hoje só aparecem no código.
