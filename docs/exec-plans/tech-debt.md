# Dívida técnica

Fila de coisas conhecidas para limpar. Ao resolver um item, remova-o daqui no mesmo PR.

## Decisões pendentes do negócio (auditoria app-base, 2026-12-07)

Itens da [auditoria de paridade com o app-base](../references/auditoria-paridade-app-base-2026-12-07.md)
que o legado tinha e que só viram plano depois que a banca decidir. O que não depende de decisão
já está nos planos `2026-12-07-*` (aqui e no `../zooloo`).

- [ ] **Imposto no prêmio:** limite de isenção, dados do apostador (nome, CPF validado, telefone,
      chave PIX). Hoje está fora por decisão (`design-docs/pagamento-premio.md`); validar com o
      jurídico.
- [ ] **Valor mínimo** por prêmio e por pule (`numValorMinimoAposta` no legado). Hoje só `> 0`.
- [ ] **Teto de "valor elevado"** com senha do operador acima de um valor. Hoje só `limite_venda`.
- [ ] **Modo de rateio por modalidade** (padrão "P/ Cada" ou "P/ Todos"; "só P/ Todos").
      Hoje o switch é livre.
- [ ] **Várias extrações e rateio entre elas** dependiam de `bitRateiaExtracao`; hoje estão sempre
      liberados, e o rateio é dividido no app (`utils/apostaHelpers.ts:280`).
- [ ] **Dias da semana por modalidade** (`TipoJogoDiaSemana`).
- [ ] **Janela de horário de venda do instantâneo** ("Limite horario venda excedido").
- [ ] **Milhar brinde automático** (sugestão, mínimo, `ValidaBrinde`); o texto do rodapé já vem do
      backend.
- [ ] **Cancelamento por solicitação** com aprovação e consulta de status, e lista fixa de
      motivos; senha gerencial em telas sensíveis.
- [ ] **Coleta:** lançamento por boletim e confirmação de cancelamento de pule pelo coletor.
- [ ] **GPS** do coletor e localização do ponto: ADR no plano `2026-11-26-observabilidade-atualizacao`.
- [ ] **Login numérico** (usuário de 8 dígitos e senha de 4) e lembrar o último usuário.
- [ ] **Diálogo "Valor total: X. Deseja enviar?"** antes de registrar a venda.
- [ ] **"Possível retorno" da cartela** calculado no app (`utils/cartelaDezenas.ts:70-71`): pedir
      ao backend se a banca quiser manter o número na tela.

## Sessão e venda pendente

- [ ] O backend não recebe o vendedor esperado no `registrar`: o app confere em `me` antes de
      reenviar, mas uma troca de vínculo entre as duas chamadas ainda duplicaria. Fechar exige
      mudança de contrato.
- [ ] Login, logout, refresh e troca de senha gravam credenciais sem uma trava comum; há
      conferências pontuais, não serialização.
- [ ] Registro de venda pendente ilegível é só guardado à parte (`…:ilegivel:<hora>`), sem aviso
      na tela.
- [ ] Venda antiga (sem dono) que nenhum vendedor reconhece fica no aparelho com o aviso (ADR-003).

## Verificação mecânica (transformar regra escrita em checagem)

- [ ] Regra ESLint `no-restricted-syntax` contra literais hex em `app/` e `components/`.
      Corrigir antes `components/themed-text.tsx` e `components/PuleTermica.tsx`.
- [ ] Regra ESLint `no-restricted-globals` para `fetch` fora de `services/apiClient.ts`.
- [ ] Regra ESLint `no-restricted-imports` para `../../`.
- [ ] CI (GitHub Actions) rodando `npm run check` em PR.
- [ ] Hook (pre-commit ou Stop do Claude Code) rodando `npm run check`.
- [ ] Script que confere as classes/métodos usados em `apiCall` contra os services do backend.

## Docs e regras com conflito

- [ ] **TTL do access token:** o backend usa `ACCESS_TTL_SECONDS = 86400` (24 h), já refletido em
      `docs/design-docs/autenticacao.md`; o desenho original falava em 15 min. Decidir o valor.
- [ ] ADR sobre o limite "total estimado para UX" × "valor oficial" (rascunho em
      `docs/design-docs/golden-principles.md` §1).
- [ ] A skill `.agents/skills/zooloo_regras_negocio` manda validar valor mín/máx no app;
      `docs/design-docs/plano.md` §7 diz que o servidor valida. Definir: app valida só para
      UX, servidor é autoritativo — e registrar no ADR acima.
- [ ] `docs/design-docs/plano.md` §7 cita `VendaRestService` e `CargaInicialRestService`;
      o backend usa `BilheteRestService` e não tem carga inicial. Atualizar ou marcar como histórico.
- [ ] `README.md` antigo citava um ADR `001-por-que-expo-router` que estava vazio — escrever
      o ADR de verdade se a decisão ainda importa.

## Jogos instantâneos

- [ ] Item instantâneo que volte sem `numeros_sorteados` (só com backend quebrado) ainda mostra
      "Não foi desta vez!". O app-base mostrava "Falha ao receber jogo.".
- [ ] Carrinho vazio aberto pelo fluxo instantâneo mostra a seção de data/extração do JB (o
      jogo do Preview sai dos itens do carrinho).
- [ ] `npm run test:coverage` falha com "Coverage data for ./app/aposta/dezenas.tsx was not
      found" (também `utils/cartelaDezenas.ts`), de antes desta branch.
- **Arte da revelação em cartas** (2026-12-08): sons já entraram (cortes do Pixabay, ver
  `assets/revelacao/LICENCAS.md`); vagalumes, raios e moedas são desenhados em código. Ainda
  faltam as 25 cabeças dos bichos (hoje emoji do sistema, `EMOJI_BICHO`), moldura, verso e fundo
  (pedido no spec
  [2026-12-08-revelacao-cartas-instantaneo](../design-docs/2026-12-08-revelacao-cartas-instantaneo.md) § Arte).
  Entram só acrescentando arquivos e `require` em `components/revelacao/efeitos.ts`.
- **Emoji do bicho em maquineta antiga**: Android sem o glifo (pavão `🦚` é Unicode 11, Android 9+)
  mostra um quadrado. Conferir na CloudPOS no smoke da Task 11.
- **Sons da revelação não foram ouvidos por quem cortou**: os cortes saíram da duração e do
  envelope de volume. Conferir no aparelho se `trava`, `rufar` e `neutro` soam bem.
- **Beats de animação do spec ainda não implementados**: último dígito do 1º prêmio "com
  suspense" e "clack" em cada dígito travado (hoje um `tique` por rolagem). O resto da lista de
  2026-12-08 entrou na mesma data.

## Cobertura e verificação de app rodando

- [ ] Gate de cobertura ainda não inclui `app/aposta/modalidades.tsx`, `utils/apostaHelpers.ts`,
      `components/PuleTermica.tsx` e `components/ui/`. Preview, palpites, prêmios, seletor de
      data, `utils/comprovante.ts` e `utils/palpiteRegras.ts` já estão com 90% por arquivo.
- [ ] Sem e2e (Maestro) para login -> aposta -> preview; agente não consegue "ver" o app.
- [ ] Task 9 do printer-hardening (smoke no device) sem checklist reproduzível.

## Venda (pendência sem resposta, ADR-001)

- [ ] A pendência só aparece no Preview (Fazer aposta → carrinho). Se o vendedor não voltar a
      vender, ela fica sem resolver. Avaliar um aviso na Home.
- [ ] No Preview, o mesmo `loading` cobre a venda e a carga de datas/extrações: ao tirar o último
      item instantâneo o botão mostra "Registrando..." por alguns segundos, sem venda em curso.
- [ ] Validar em aparelho (A3): diálogo de avisos do "Repetir", estimativa com várias extrações do
      JB e venda confirmada depois do reenvio (recibo).
- [ ] `CarrinhoContext` atualiza a referência de conferência num efeito: duas inclusões no mesmo
      ciclo de desenho passariam juntas do limite de 150 (nenhum fluxo da tela faz isso hoje).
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

## Impressora Bluetooth

- [ ] Validar em aparelho: pule, recibo, prêmio, resultados e relatórios em 32 (58 mm), 48 (80 mm) e
      numa largura ajustada com − / +.

## Pós-venda (bilhetes)

- [ ] Validar em aparelho: calendário de período, chips em tela estreita e 2ª via do prêmio na térmica.
- [ ] **"Repetir aposta" não preserva "Por Cada":** `mov_jb_sorteio` não guarda se o item era
      rateado nem o valor digitado, então `BilheteRestService::repetir` devolve todo item como
      rateado com o valor que cobra o mesmo total. O rateio entre extrações da venda original
      também se perde (o item volta com o valor de uma extração). Resolver exige gravar
      `rateado`/`valor_digitado` no `registrar` (migration no backend).

## Resultados

- [ ] Validar em aparelho: impressão do cupom de resultados na térmica e a imagem compartilhada
      (dia com várias extrações, rolagem longa).

## Atualização do app (versão mínima e release)

- [ ] `./gradlew aR` (nome abreviado da task) não imprime a mensagem "Assinatura de release
      ausente" de `plugins/withReleaseSigning.js` (a checagem olha `taskNames` por conter
      "release", e `aR` não contém essa palavra) — mas a validação de assinatura do próprio AGP
      ainda falha o build sem as propriedades `ZOOLOO_*`, só com uma mensagem genérica. Ajustar a
      checagem de nome de task para cobrir abreviações, se incomodar na prática.

## Coleta

- [ ] Alerta de confirmação pode empilhar com toque duplo rápido (lançamento individual e excluir):
      a trava síncrona impede lançar duas vezes, mas o segundo `Alert` aparece.
- [ ] No lote, o tipo da linha (padrão = `tipo_sugerido`) pode mudar se o saldo mudar no refresh de
      foco antes de o coletor confirmar (a confirmação mostra o tipo de cada linha).
- [ ] Falha na recarga depois de excluir em "Lançamentos do dia" fica silenciosa.
- [ ] `accessibilityLabel` do botão de tipo no lote não diz o tipo atual.
- [ ] `login()` grava o perfil de coletor depois do token; o perfil só é relido no próximo login
      (coletor desativado continua vendo o menu até sair; o backend recusa as chamadas).
- [ ] Validar em aparelho: impressora, matar o app com lançamento em andamento e reenviar.
