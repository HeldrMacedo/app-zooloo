# Dívida técnica

Fila de coisas conhecidas para limpar. Ao resolver um item, remova-o daqui no mesmo PR.

## Decisões pendentes do negócio (auditoria app-base, 2026-12-07)

Itens da [auditoria de paridade com o app-base](../references/auditoria-paridade-app-base-2026-12-07.md)
que exigem decisão da banca. O que resta depende do jurídico.

- [ ] [A01](completed/2026-12-22-dt-produto-operacao.md) **Imposto no prêmio:** falta o parecer do jurídico sobre retenção e isenção. Decidido em
      2026-12-24 não coletar dados do apostador (`design-docs/pagamento-premio.md`).

## Venda

- [ ] A80 **Grade dos 25 bichos para escolher o palpite**: ideia da prancha de bichos, fora da
  [identidade visual](completed/2026-12-28-identidade-visual.md) porque muda o fluxo da venda. Avaliar depois da homologação.
- [ ] A81 **Janela recriada com o app aberto derruba a navegação**: "Attempted to navigate before mounting the Root Layout", em
  `router.replace('/login')` do `app/_layout.tsx`. Reproduzido no A71 mudando a densidade da tela; trocar o idioma do
  aparelho também recria a janela (não testado). Fechar e abrir o app resolve. Visto de novo em 2026-12-29 ao mudar o
  tamanho da fonte ([identidade visual](completed/2026-12-28-identidade-visual.md)).
- [ ] A82 **Teclado cobre metade do "Confirmar cancelamento"**: no detalhe do bilhete, a janela do motivo não sobe com o teclado
  (A71). Ainda dá para tocar. Os formulários de venda já usam `KeyboardAvoidingView`.
- [ ] A83 **Leitor de tela recebe o ícone junto do texto do botão**: botões com Ionicons, como "Cancelar bilhete" e "Pagar prêmio",
  chegam como ", Cancelar bilhete". Em `Botao`, usar o título como `accessibilityLabel` padrão.
- [ ] A84 **Conferências que faltaram na [identidade visual](completed/2026-12-28-identidade-visual.md)**: jornada Maestro com o visual novo (depende de
  A79), leitura dos QR do bilhete e do Pix com outro aparelho e o app no escuro, e atualização por cima com venda pendente.
- [ ] A85 **Duas chaves de assinatura em uso**: os APKs 4 e 6 publicados têm certificado `a7019912...`; o 5 e o 7, `577502f2...`.
  O Android recusa atualizar entre elas, então quem está no 4 ou no 6 precisa desinstalar. Descobrir onde está a outra chave, não
  publicar mais com ela e guardar cópia da keystore atual fora da máquina de build.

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

- [ ] A78 **Ver a CI rodar no GitHub**: o workflow (`.github/workflows/check.yml`) só foi reproduzido em contêiner. No
      primeiro PR, confirmar que passa, que um erro de lint, teste ou link o reprova, e exigir o `check` na `main`.

## Jogos instantâneos

- [ ] [A32](completed/2026-12-22-dt-instantaneos.md) **Revelação na CloudPOS antiga**: a carta não usa mais emoji (imagens
      WebP, com o número do grupo em texto se a imagem falhar). Conferido no A71; falta ver os 25 bichos na maquineta,
      sem cortes nem travamento.

## Cobertura e verificação de app rodando

- [ ] A79 **Terminal exclusivo para a jornada Maestro** (`.maestro/venda.yaml`): em 2026-12-26 ela rodou com operador
      próprio, mas no terminal multiusuário do Galaxy A71. Cadastrar aparelho e terminal só de homologação e repetir
      com uma extração aberta.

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

## Coleta

- [ ] [A55](completed/2026-12-22-dt-coleta.md) Conferir o papel do recibo de coleta: via original, 2ª via e falta de papel. Matar o
      app com lançamento em andamento e reenviar foi feito no Galaxy A71 em 2026-12-26, sem impressora.

## Pix na venda

- [ ] [A73](completed/2026-11-26-meio-pagamento-pix-infinitepay.md) Venda real no Pix de R$ 1,00 com estorno, quando houver URL HTTPS
      (B96 no backend). Conferir se o checkout e o QR ficam legíveis na maquineta e se há navegador instalado nela. Até
      agora só aposta instantânea foi vendida no Pix em aparelho; repetir com Jogo do Bicho.
