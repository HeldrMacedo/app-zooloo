# Dívida técnica

Fila de coisas conhecidas para limpar. Ao resolver um item, remova-o daqui no mesmo PR.

## Decisões pendentes do negócio (auditoria app-base, 2026-12-07)

Itens da [auditoria de paridade com o app-base](../references/auditoria-paridade-app-base-2026-12-07.md)
que exigem decisão da banca. O que resta depende do jurídico.

- [ ] [A01](completed/2026-12-22-dt-produto-operacao.md) **Imposto no prêmio:** falta o parecer do jurídico sobre retenção e isenção. Decidido em
      2026-12-24 não coletar dados do apostador (`design-docs/pagamento-premio.md`).

## Venda

- [ ] A72 **Milhar brinde sem ensaio no aparelho** (A08, 2026-12-24): coberta por testes automáticos. Ligar a Milhar Premiada
      num ambiente de teste, vender a partir do mínimo e conferir o item na tela, na reimpressão e na impressora térmica.

## Sessão e venda pendente

- [ ] A58 O aviso de venda antiga sem dono ou ilegível não sai do aparelho, mesmo depois de o suporte resolver
      ([roteiro](../references/suporte-venda-sem-confirmacao.md)). Encerrar com auditoria exige um método no backend.
- [ ] A57 Se o servidor troca o par e a resposta se perde (rede ou os 15 s de timeout), o app não conhece o par
      novo e não tem como revogá-lo no logout: vale até expirar. O que chega e é descartado já é revogado.
      Fechar exige o backend revogar os descendentes do refresh (`parent_jti`) no `logout`.

## Observabilidade

- [ ] A77 **Conferir o diagnóstico na maquineta CloudPOS** (impressora interna) e a troca de operador em aparelho:
      em 2026-12-26 só o celular foi testado; o resto tem teste automatizado.

## Verificação mecânica (transformar regra escrita em checagem)

- [ ] [A19](active/2026-12-22-dt-qualidade.md) Regra ESLint `no-restricted-syntax` contra literais hex em `app/` e `components/`.
      Corrigir antes `components/themed-text.tsx` e `components/PuleTermica.tsx`.
- [ ] [A20](active/2026-12-22-dt-qualidade.md) Regra ESLint `no-restricted-globals` para `fetch` fora de `services/apiClient.ts`.
- [ ] [A21](active/2026-12-22-dt-qualidade.md) Regra ESLint `no-restricted-imports` para `../../`.
- [ ] [A22](active/2026-12-22-dt-qualidade.md) CI (GitHub Actions) rodando `npm run check` em PR.
- [ ] [A23](active/2026-12-22-dt-qualidade.md) Hook (pre-commit ou Stop do Claude Code) rodando `npm run check`.
- [ ] [A24](active/2026-12-22-dt-qualidade.md) Script que confere as classes/métodos usados em `apiCall` contra os services do backend.

## Jogos instantâneos

- [ ] [A32](completed/2026-12-22-dt-instantaneos.md) **Revelação na CloudPOS antiga**: a carta não usa mais emoji (imagens
      WebP, com o número do grupo em texto se a imagem falhar). Conferido no A71; falta ver os 25 bichos na maquineta,
      sem cortes nem travamento.

## Cobertura e verificação de app rodando

- [ ] [A35](active/2026-12-22-dt-cobertura.md) Gate de cobertura ainda não inclui `app/aposta/modalidades.tsx`, `utils/apostaHelpers.ts`,
      `components/PuleTermica.tsx` e `components/ui/`. Preview, palpites, prêmios,
      cartela de dezenas, seletor de data, `utils/comprovante.ts` e `utils/palpiteRegras.ts` já
      estão com 90% por arquivo.
- [ ] [A36](active/2026-12-22-dt-cobertura.md) Sem e2e (Maestro) para login -> aposta -> preview; agente não consegue "ver" o app.

## Venda (pendência sem resposta, ADR-001)

- [ ] [A40](completed/2026-12-22-dt-pendencia.md) Repetir na maquineta (CloudPOS) o ensaio de queda da rede antes do envio e
      depois do commit. Feito no Galaxy A71 em 2026-12-23.

## Impressora interna (CloudPOS)

- [ ] [A41](active/2026-12-22-dt-pos.md) O AAR da WizarPOS traz +16 MB de libs nativas (EMV, biometria, pinpad...) nas duas ABIs
      (aumento aceito em 2026-12-01; o corte é opcional).
      Depois do smoke na maquineta, testar excluir as que a impressora não usa
      (`packaging.jniLibs.excludes` no app via config plugin); manter `libjni_cloudpos_printer*`
      e `libjni_cloudpos_sdkconstant`.
- [ ] [A42](active/2026-12-22-dt-pos.md) Fonte da interna (`FONTE` em `CloudPosPrinter.kt`) escolhida sem aparelho: conferir se as
      47 colunas de `COLUNAS_CUPOM` cabem numa linha.

## Impressora Bluetooth

- [ ] [A44](active/2026-12-22-dt-pos.md) Validar pela [matriz da Task 9](completed/2026-08-04-printer-hardening.md) pule, recibo, prêmio, resultados e relatórios em 32 (58 mm), 48 (80 mm) e
      numa largura ajustada com − / +.
- [ ] [A76](completed/2026-08-04-printer-hardening.md) Repetir com a térmica ligada (sem impressora disponível em 2026-12-26): cupom de teste
      com régua e acentos (PC850); fechar o app, reabrir e imprimir na preferida; Desconectar mantém a preferida e
      Limpar não reconecta; imprimir com a preferida desligada sem falso sucesso; e desligar e religar a impressora com
      o app conectado: a primeira impressão pode falhar, a seguinte deve reconectar sozinha.

## Pós-venda (bilhetes)

- [ ] [A45](active/2026-12-22-dt-pos.md) Validar em aparelho: calendário de período, chips em tela estreita e 2ª via do prêmio na térmica.

## Relatórios

- [ ] [A47](active/2026-12-22-dt-pos.md) Comissão na impressão (caixa, comissão e 2ª via do fechamento, com e sem permissão) só foi
      conferida em teste automatizado: o aparelho de 2026-12-22 não tinha impressora.

## Resultados

- [ ] [A48](active/2026-12-22-dt-pos.md) Validar em aparelho: impressão do cupom de resultados na térmica e a imagem compartilhada
      (dia com várias extrações, rolagem longa).

## Atualização do app (versão mínima e release)

- [ ] [A49](active/2026-12-22-dt-release.md) `./gradlew aR` (nome abreviado da task) não imprime a mensagem "Assinatura de release
      ausente" de `plugins/withReleaseSigning.js` (a checagem olha `taskNames` por conter
      "release", e `aR` não contém essa palavra) — mas a validação de assinatura do próprio AGP
      ainda falha o build sem as propriedades `ZOOLOO_*`, só com uma mensagem genérica. Ajustar a
      checagem de nome de task para cobrir abreviações, se incomodar na prática.

## Coleta

- [ ] [A55](completed/2026-12-22-dt-coleta.md) Conferir o papel do recibo de coleta: via original, 2ª via e falta de papel. Matar o
      app com lançamento em andamento e reenviar foi feito no Galaxy A71 em 2026-12-26, sem impressora.

## Pix na venda

- [ ] [A73](completed/2026-11-26-meio-pagamento-pix-infinitepay.md) Venda real no Pix de R$ 1,00 com estorno, quando houver URL HTTPS
      (B96 no backend). Conferir se o checkout e o QR ficam legíveis na maquineta e se há navegador instalado nela. Até
      agora só aposta instantânea foi vendida no Pix em aparelho; repetir com Jogo do Bicho.
