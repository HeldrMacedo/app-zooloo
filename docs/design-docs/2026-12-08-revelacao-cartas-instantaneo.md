# Revelação em cartas do resultado instantâneo

**Data:** 2026-12-08
**Status:** aprovado em 2026-12-08; implementado (falta conferir na CloudPOS, A32)
**Depende de:** [jogos instantâneos](../exec-plans/completed/2026-12-05-jogos-instantaneos.md)
(venda e pule já prontos)

## Objetivo

Hoje, depois de "Finalizar" no carrinho da Mod. Instantânea, o app mostra o pule com o bloco
"Resultado JI". A proposta é encenar esse resultado antes do pule, como a abertura de pacote
de cartas do Clash Royale ou do FIFA: para cada colocação sorteada (do 5º ao 1º), uma carta gira,
revela o bicho e a milhar roda até travar. O 1º prêmio tem efeito especial. Depois da revelação
vem o pule, igual a hoje.

A banca escolhe no painel um de três modos:

| Valor | Modo | Comportamento |
|---|---|---|
| `N` | Pule direto | Como hoje (padrão) |
| `C` | Cartas | Cartas já abertas, sem animação de revelação |
| `A` | Cartas com revelação | Revelação animada carta a carta |

O campo só aparece no painel quando o jogo instantâneo está ligado (`ativo_instantaneo`).

### Critérios de sucesso

- Modo `A` em celular médio: animação fluida, cerca de 13 s por item, sempre pulável.
- Maquineta POS (CloudPOS): mesma sequência em versão leve, sem travar.
- Venda, pule, impressão e venda pendente funcionam igual em qualquer modo.
- Backend sem o campo novo (ou app velho com backend novo): tudo como hoje.

## Regra de ouro

A revelação **só encena** o que o backend já sorteou e apurou. O app não sorteia, não compara
palpite com número e não calcula prêmio. Ele lê da resposta do `registrar`:

- `sorteios[].numeros_sorteados` (`posicao`, `numero`, `grupo`, `grupo_descricao`) para as cartas;
- `sorteios[].sorteado_colocacao` para marcar as cartas premiadas;
- `premio_total` para o fechamento ("Parabéns!" ou "Não foi desta vez!").

`sorteado_colocacao` é texto gravado pela apuração: lista de colocações separadas por vírgula
(`"1"`, `"1,3"`); `'0'` ou vazio = nenhuma. O app só faz o `split` para saber qual carta destacar.
Ver [golden-principles.md](golden-principles.md).

## Decisões

- **Quais cartas:** todas as colocações sorteadas do item (`numeros_sorteados`, de 1 até a
  `qtd_premios` da modalidade), independente da colocação apostada. Igual ao "Resultado JI" do
  pule. Quem apostou só no 1º de uma modalidade 1º ao 5º vê as 5 cartas.
- **Vários itens:** um item por vez. Cada item mostra o cabeçalho (modalidade e palpites) e as
  suas cartas; o vendedor avança com "Próximo item". Cada item tem o seu sorteio no backend.
- **Desfecho:** carta premiada ganha destaque; no fim, tela de fechamento com o `premio_total`,
  depois o pule.
- **Som:** sim, com `expo-audio`, no volume de mídia do aparelho. O silencioso do Android não cala o som
  (decisão do dono em 2026-12-26).
- **Configuração no backend**, entregue ao app pelo `ModalidadeRestService::jogos` (o card da
  Home já vem dali). O modo é da banca, não do bilhete.
- **Técnica:** Reanimated 4 (já instalado) para giro, rolagem e brilho; `lottie-react-native`
  só para o efeito do 1º prêmio e para a comemoração. Descartados: Skia (APK maior, risco na
  POS) e Lottie para a carta inteira (texto dinâmico funciona mal em Lottie).
- **POS em versão leve:** mesma sequência, sem Lottie e sem sombra ou blur animados.

## Backend (`../zooloo`, dono do contrato)

A mudança nasce lá, com testes de lá, e entra em `../zooloo/docs/references/api-contract.md` e em
[backend-zooloo.md](../references/backend-zooloo.md) no mesmo ciclo.

- Migration: `cfg_parametros.modo_resultado_instantaneo char(1) not null default 'N'`
  (`N`, `C` ou `A`).
- `ParametrosSistemaForm`: combo "Resultado do instantâneo" com "Pule direto", "Cartas" e
  "Cartas com revelação". Visível só com `ativo_instantaneo` diferente de `'N'`.
- `ModalidadeRestService::jogos`: o item `filtro_banca` 5 ganha `modo_resultado` (`'N'` quando não
  há parâmetros cadastrados).
- Sorteio, apuração e triggers não mudam.

## App

### Componentes

| Arquivo | Papel |
|---|---|
| `types/aposta.ts` | `JogoDisponivel.modo_resultado?: 'N' \| 'C' \| 'A'` (ausente = `N`) |
| `services/apostaService.ts` | `listarJogos` guarda em memória o modo do item 5; `modoResultadoInstantaneo()` lê (sem cache = `N`) |
| `utils/revelacaoInstantanea.ts` | Puro: decide se revela e monta o roteiro a partir do bilhete |
| `components/revelacao/CartaResultado.tsx` | Uma carta (verso, frente, destaque, selo); prop `animada` |
| `components/revelacao/RevelacaoInstantanea.tsx` | Orquestra itens, cartas, "Pular", "Próximo item", fechamento; chama `onConcluir` |
| `components/revelacao/efeitos.ts` | Modo leve (POS), sons e mapa de imagens |
| `assets/revelacao/` | Sons, Lottie e arte (ver "Arte") |
| `app/aposta/preview.tsx` | Entre o sucesso da venda e o `PuleTermica`, mostra a revelação no mesmo `Modal` |

O cache do modo em `apostaService` evita passar parâmetro por todas as telas do fluxo (Home,
modalidades, palpites, prêmios, carrinho). A Home recarrega `jogos` ao focar.

Modo leve: o aparelho é POS quando `PrinterService` lista o backend `internal` (CloudPOS).

### Roteiro (`montarRoteiro`)

Entrada: o bilhete da resposta. Saída:

- por item com `instantanea`: sigla e apresentação da modalidade, palpites, cartas ordenadas do
  5º ao 1º com `posicao`, `numero`, `grupo`, `grupo_descricao` e `premiada`;
- do bilhete: `premio_total` e `ganhou` (`premio_total > 0`).

A parte destacada na frente da carta sai da sigla: `MINST` milhar inteira, `CINST` 3 últimos
dígitos, `DINST` 2 últimos, `GINST` o grupo. É apresentação, não validação.

### Quando revela

Em `mostrarRecibo` do `preview.tsx`: bilhete instantâneo (`bilheteInstantaneo`) e modo `C` ou
`A`. Vale também para a venda pendente resolvida como `confirmada` (a idempotência devolve os
mesmos números). Reimpressão, detalhe do bilhete e "Repetir aposta" nunca revelam.

### Visual

Direção de arte: bichos 3D cartoon (cabeças com olhos grandes, estilo mobile), carta como pôster
de pergaminho com moldura de madeira, placas de madeira com texto em relevo, fundo de selva
noturna azul-escura com vagalumes, moedas de ouro na comemoração. Referência de estilo:
[RetroStyle Games — 3D Slot Design & Animation | Jogo Do Bicho](https://www.behance.net/gallery/228571595/3D-Slot-Design-Animation-Jogo-Do-Bicho)
(só referência; a arte de lá não pode ser usada).

- **Layout (retrato):** carta grande no centro; faixa embaixo com 5 espaços (5º a 1º) onde as
  cartas reveladas pousam; topo com o cabeçalho do item ("Milhar — 2545, 6545", "Item 1/2");
  botão "Pular" no canto.
- **Frente da carta:** cabeça do bicho, placa "1º" a "5º", milhar grande em dígitos de slot, nome
  do grupo. Cores do grupo `revelacao` de `assets/styles/cores.ts` (tokens novos entram lá).
- **Verso:** folhagem com "?" ou logo da banca.

### Roteiro de animação (modo `A`)

Cada carta do 5º ao 2º, cerca de 2,2 s:

1. Verso entra no centro (300 ms).
2. Gira em `rotateY` duas voltas, desacelerando (900 ms); a face troca em 90°. Som de giro.
3. Bicho e nome aparecem (300 ms). Vibração leve.
4. Milhar rola como slot; dígitos travam da esquerda para a direita, 120 ms entre eles (~700 ms).
   Tique durante a rolagem e "clack" em cada trava.
5. Destaque da parte apostada (ver "Roteiro").
6. Carta premiada: borda dourada, selo "Premiado", som de acerto, vibração forte.
7. Carta encolhe para o seu espaço na faixa (400 ms).

1º prêmio, cerca de 4,5 s: a placa "1º PRÊMIO" desce com rufar de tambor
(800 ms); a carta treme, gira três voltas mais lentas com raios de luz atrás; dígitos travam com
250 ms entre eles, o último com suspense; moldura dourada, moedas (Lottie) e fanfarra.

Fim do item: as cartas ficam em grade, premiadas pulsando; botão "Próximo item (2/3)" ou "Ver
resultado". Não avança sozinho.

Fechamento: com `premio_total > 0`, "Parabéns!" e o valor subindo até o `premio_total` (1 s),
moedas e som de vitória; senão "Não foi desta vez! Tente a sorte novamente!" com som neutro.
Botão "Ver pule" abre o `PuleTermica`.

Controles: tocar na tela leva a carta atual direto ao estado revelado; "Pular" e o voltar do
Android vão direto ao pule.

### Modo `C`

Mesma tela e fundo, cartas já abertas na grade com as premiadas destacadas, mesma navegação por
item e mesmo fechamento. Sem giro nem rolagem; só o som do fechamento.

### POS (modo leve)

Mesma sequência do `A`, sem Lottie (moedas e raios viram brilho estático), sem sombra ou blur
animados (vira cor de borda) e sem tremor. Sons e vibração ficam.

### Acessibilidade

Com "reduzir animações" ligado no sistema (`useReducedMotion` do Reanimated), o modo `A` vira `C`.

## Erros e bordas

A revelação começa com o bilhete gravado e o carrinho limpo. Nenhuma falha dela bloqueia a venda:
o destino é sempre o pule.

- Item sem o resultado inteiro, ou bilhete sem `premio_total`: não revela nada, e o pule avisa a
  falha (desde 2026-12-26; ver [fluxo-app](../product-specs/fluxo-app.md) § 5.1).
- Número fora do formato esperado: mostrado como veio, sem rolagem.
- `sorteado_colocacao` vazio, `'0'` ou inválido: nenhuma carta premiada. O fechamento usa só o
  `premio_total`.
- Imagem do grupo ausente: carta em texto (número do grupo e `grupo_descricao`).
- Som que falha ao carregar ou tocar: ignorado, a animação segue. Sons carregados ao abrir a
  revelação e liberados ao sair.
- Lottie que falha: some, fica o brilho estático.
- Exceção de render: `ErrorBoundary` em volta de `RevelacaoInstantanea` chama `onConcluir`.
- App em segundo plano no meio: continua de onde parou. Nada é persistido.
- Modo ausente ou desconhecido, ou `jogos` não carregado: `N`.

## Testes

Jest e React Native Testing Library, com tudo mockado. Teste primeiro em cada tarefa.

- `utils/revelacaoInstantanea.ts` entra na lista de **90% por arquivo** (`package.json` e
  [ARCHITECTURE.md](../../ARCHITECTURE.md)). Casos: só itens instantâneos; ordem 5º→1º; 1 carta com
  `qtd_premios` 1; `sorteado_colocacao` `"1,3"`, `'0'`, `''`, `null` e inválido; destaque por
  sigla; item sem números; roteiro vazio; desfecho só por `premio_total`; decisão por modo
  (`N`/ausente/desconhecido não revela, `C`/`A` revelam, bilhete JB nunca revela).
- `apostaService`: `listarJogos` guarda o modo do item 5; sem item 5 ou sem cache dá `N`.
- `CartaResultado`: frente completa, selo só na premiada, texto sem imagem.
- `RevelacaoInstantanea` com timers falsos e mocks de Reanimated, `expo-audio`, Lottie e
  `expo-haptics`: `C` abre com tudo visível; `A` avança carta a carta; "Próximo item" e "Ver
  resultado"; fechamento com valor do backend; "Pular" e voltar do Android chamam `onConcluir`;
  erro de som não quebra; `ErrorBoundary` cai em `onConcluir`; POS sem Lottie; reduzir animações
  vira `C`.
- `preview.tsx` (segue nos 90%): instantâneo com `A` mostra a revelação e depois o pule; `N`
  mostra o pule direto; venda JB nunca revela; pendente `confirmada` revela; carrinho limpo antes
  da revelação.
- Backend, nos testes de lá: `jogos` devolve `modo_resultado`; padrão `N`; campo do form só com
  o instantâneo ligado.

Smoke manual em aparelho (checklist no plano): fluidez em celular médio e na CloudPOS, som no
volume real, tempo por item até 15 s, memória com as 25 imagens.

## Arte

Trabalho paralelo, fora do código. A v1 sai com a carta em texto e a arte entra trocando arquivos
em `assets/revelacao/`, sem mudar código.

Pedido (estúdio de referência ou outro): 25 cabeças dos grupos do JB no mesmo estilo, moldura e
verso da carta, placas "1º" a "5º" e "1º PRÊMIO", fundo de selva noturna, Lottie de moedas e
raios, sons (giro, tique, clack, acerto, rufar, fanfarra, vitória, neutro). Formato: WebP de até
~300 KB por imagem. Licença de uso comercial registrada no doc de assets.

Arquivos esperados: `bichos/01.webp` a `bichos/25.webp`, `moldura.webp`, `verso.webp`,
`fundo-floresta.webp`, `lottie/moedas.json`, `lottie/raios.json`, `sons/*.mp3`.

## Dependências novas

`expo-audio` e `lottie-react-native`, nas versões casadas com o Expo SDK 54 (`npx expo install`).
Ambas são nativas: exigem APK novo para POS e celular. Confirmar a API atual de cada uma na
documentação antes de codar.

## Fora de escopo

- Revelar em reimpressão, detalhe do bilhete ou histórico.
- Configuração do modo no próprio app (é só da banca).
- Ilustrações finais (entram depois, ver "Arte").
- Animação para jogos que não são instantâneos.

## Riscos

- Desempenho na CloudPOS: mitigado pelo modo leve e pelo smoke na maquineta antes de ligar `A`.
- Fila no ponto de venda: "Pular" sempre visível e toque para acelerar; a banca pode usar `C`.
- Tamanho do APK com 25 imagens: limite de ~300 KB por imagem.
