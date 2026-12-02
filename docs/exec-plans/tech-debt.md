# Dívida técnica

Fila de coisas conhecidas para limpar. Ao resolver um item, remova-o daqui no mesmo PR.

## Verificação mecânica (transformar regra escrita em checagem)

- [ ] Regra ESLint `no-restricted-syntax` contra literais hex em `app/` e `components/`.
      Corrigir antes `components/themed-text.tsx` e `components/PuleTermica.tsx`.
- [ ] Regra ESLint `no-restricted-globals` para `fetch` fora de `services/apiClient.ts`.
- [ ] Regra ESLint `no-restricted-imports` para `../../`.
- [ ] CI (GitHub Actions) rodando `npm run check` em PR.
- [ ] Hook (pre-commit ou Stop do Claude Code) rodando `npm run check`.
- [ ] Script que confere as classes/métodos usados em `apiCall` contra os services do backend.

## Docs e regras com conflito

- [ ] **TTL do access token:** docs dizem 15 min; o backend usa
      `ACCESS_TTL_SECONDS = 86400` (24 h) em `ApplicationAuthenticationRestService.php`.
      Decidir o valor certo e alinhar código + `docs/design-docs/autenticacao.md`.
- [ ] ADR sobre o limite "total estimado para UX" × "valor oficial" (rascunho em
      `docs/design-docs/golden-principles.md` §1).
- [ ] A skill `.agents/skills/zooloo_regras_negocio` manda validar valor mín/máx no app;
      `docs/design-docs/plano.md` §7 diz que o servidor valida. Definir: app valida só para
      UX, servidor é autoritativo — e registrar no ADR acima.
- [ ] `docs/design-docs/plano.md` §7 cita `VendaRestService` e `CargaInicialRestService`;
      o backend usa `BilheteRestService` e não tem carga inicial. Atualizar ou marcar como histórico.
- [ ] `README.md` antigo citava um ADR `001-por-que-expo-router` que estava vazio — escrever
      o ADR de verdade se a decisão ainda importa.

## Cobertura e verificação de app rodando

- [ ] Gate de cobertura ainda não inclui `app/aposta/modalidades.tsx`, `utils/apostaHelpers.ts`,
      `components/PuleTermica.tsx` e `components/ui/`. Preview, palpites, prêmios, seletor de
      data, `utils/comprovante.ts` e `utils/palpiteRegras.ts` já estão com 90% por arquivo.
- [ ] Testes de tela falham por timeout (5 s) na primeira rodada com cache frio do Jest
      (ex.: logo após `npm ci`); passam na seguinte. Aquecer o cache no CI ou subir o timeout.
- [ ] Sem e2e (Maestro) para login -> aposta -> preview; agente não consegue "ver" o app.
- [ ] Task 9 do printer-hardening (smoke no device) sem checklist reproduzível.

## Venda (pendência sem resposta, ADR-001)

- [ ] A pendência só aparece no Preview (Fazer aposta → carrinho). Se o vendedor não voltar a
      vender, ela fica sem resolver. Avaliar um aviso na Home.
- [ ] "Verificar e descartar" confia no `porChave`. Se a requisição original ainda estiver
      presa no servidor quando o vendedor verifica, o servidor responde `null` e depois grava.
      Na prática o timeout de 15 s cobre isso; um backend mais rígido poderia "queimar" a chave
      descartada, como `mov_coleta_chave_excluida` faz na coleta.
- [ ] Validar no aparelho (maquineta) com a rede caindo no meio da venda.

## Impressora interna (CloudPOS)

- [ ] O AAR da WizarPOS traz +16 MB de libs nativas (EMV, biometria, pinpad...) nas duas ABIs
      (aumento aceito em 2026-12-01; o corte é opcional).
      Depois do smoke na maquineta, testar excluir as que a impressora não usa
      (`packaging.jniLibs.excludes` no app via config plugin); manter `libjni_cloudpos_printer*`
      e `libjni_cloudpos_sdkconstant`.
- [ ] Fonte da interna (`FONTE` em `CloudPosPrinter.kt`) escolhida sem aparelho: conferir se as
      47 colunas de `COLUNAS_CUPOM` cabem numa linha.
- [ ] Coleta (`coletaRecibos`) ainda usa `printReceipt` (só `boolean`): a tela não mostra o
      motivo da falha da impressora.

## Pós-venda (bilhetes)

- [ ] **Filtro "Premiados":** `BilheteRestService::lista` aceita `situacao=premiados` no
      comentário mas não filtra (devolve tudo). O app não oferece o filtro. Quando o backend
      implementar (bilhete com `mov_jb_sorteio.sorteado = 'S'`, não cancelado), adicionar o chip
      em `app/(tabs)/bilhetes.tsx` e `SituacaoBilhete`.
- [ ] **Permissões não chegam à UI:** o login devolve `permissoes` (`pode_cancelar`,
      `pode_reimprimir`...), mas o app não persiste. Reimprimir/Cancelar aparecem sempre e o
      backend recusa; guardar `permissoes` no `AuthContext` e esconder as ações sem permissão.
- [ ] **Ação "Repetir"** no detalhe do bilhete depende de [[2026-11-26-recursos-venda]].

## Coleta

- [ ] Alerta de confirmação pode empilhar com toque duplo rápido (lançamento individual e excluir):
      a trava síncrona impede lançar duas vezes, mas o segundo `Alert` aparece.
- [ ] No lote, o tipo da linha (padrão = `tipo_sugerido`) pode mudar se o saldo mudar no refresh de
      foco antes de o coletor confirmar (a confirmação mostra o tipo de cada linha).
- [ ] Falha na recarga depois de excluir em "Lançamentos do dia" fica silenciosa.
- [ ] Observação longa é cortada no recibo (sem quebra em linhas).
- [ ] `accessibilityLabel` do botão de tipo no lote não diz o tipo atual.
- [ ] `login()` grava o perfil de coletor depois do token; o perfil só é relido no próximo login
      (coletor desativado continua vendo o menu até sair; o backend recusa as chamadas).
- [ ] Validar em aparelho: impressora, matar o app com lançamento em andamento e reenviar.

## Jogos de dezenas (2026-12-01)

- [ ] Rodapé do pule "ATENÇÃO, TODAS AS APOSTAS A PARTIR DE 5,00 TERÃO" tem 48 caracteres e passa de
  `COLUNAS_CUPOM` (47).
- [ ] Campos de valor da cartela e do lote aceitam mais de 2 casas decimais.
- [ ] `premios.tsx` adiciona os intervalos com `adicionarItem` em laço: num toque o carrinho pode
  passar de 150 por (intervalos − 1). Trocar por `adicionarItens` (atômico).
- [ ] Switch "Ratear entre extrações" do Preview também divide o valor da cartela de dezenas; o
  "possível retorno" mostrado na cartela deixa de bater. Avaliar esconder para dezenas.
- [ ] Lote que não cabe no carrinho diz só "Limite máximo de 150 apostas atingido"; dizer quantas
  ainda cabem.
- [ ] Venda pendente + reinício do app (carrinho vazio) deixa montar carrinho de outro jogo; se a
  pendência for descartada, `restaurarItens` mantém o carrinho novo e as apostas antigas se perdem
  (a mensagem diz que continuam no carrinho).
- [ ] `npm run check` completo: 1 a 8 primeiros testes de tela estouram 5 s com cache frio (arquivo
  diferente a cada rodada); isolados passam.
