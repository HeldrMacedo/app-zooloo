---
created: 2026-05-24
updated: 2026-12-22
tags: [fluxo, navegacao, arquitetura]
status: revisado
---

# Fluxo do App — App Zooloo

> Mapa de navegação do PDV móvel, do login até a impressão do pule. O conceito
> central é o **carrinho**: o vendedor monta várias apostas, elas se acumulam no
> carrinho, e só no final escolhe a **extração** (dia/horário) e finaliza.
> Detalhes de regra que dependem do banco estão marcados com ❓ (ver [[regras-jogo]]).

## Regra de ouro (vale para todo o fluxo)

Em **toda** tela com valores, o app só **monta dados brutos** e **relê** o que o
backend devolve. O app nunca calcula prêmio, comissão, limite ou ganhador.
Ver [[AGENTS#Regra-de-ouro-inegociável]] e [[plano#2.4]].

---

## Conceito central: o carrinho

Diferente de um fluxo linear "uma aposta por vez", o app funciona como um **carrinho
de compras**:

1. O vendedor escolhe um jogo, monta uma aposta e **adiciona ao carrinho**.
2. A tela volta para que ele possa adicionar **outra aposta** (do mesmo jogo ou de outro).
3. Quando termina, abre o **carrinho**, escolhe a **extração** (dia/horário) e **finaliza**.
4. Ao finalizar, o backend registra tudo e o app imprime o **pule** (com NSU e detalhes).

✔️ **Confirmado:** A extração é selecionada globalmente na tela de Preview para todas as apostas do carrinho. No entanto, o vendedor pode selecionar **múltiplas extrações** (se `cfg_parametros.multiplas_extracoes` permitir), e o app gera a combinação de jogos multiplicando-os para cada extração no payload final.

---

## Avisos da banca

Na home, depois do login e ao voltar para o app, os avisos não lidos aparecem um por vez, com "Li" (registra no backend) e
"Depois" (volta na próxima abertura). Nunca bloqueiam a venda e não abrem sobre outra tela.

---

## Diagrama de navegação

```mermaid
flowchart TD
    Start([App abre]) --> AuthCheck{JWT local válido?}
    AuthCheck -->|Não| Login[Tela de Login]
    AuthCheck -->|Sim, offline ok| Home[Tela Inicial / Escolha de Jogo]
    Login -->|login OK| Home

    Home --> JB[JB - Jogo do Bicho]
    Home --> Qui[Quininha]
    Home --> Sen[Seninha]
    Home --> Lot[Lotinha]

    %% Jogo do Bicho
    JB --> Mod[Escolher Modalidade<br/>milhar, centena, dezena, grupo...]
    Mod --> Num[Digitar números da aposta]
    Num -->|OK| Premio[Definir valor por intervalo de prêmio<br/>1º / 1º-5º / 1º-10º / 3º-6º...]
    Premio -->|OK| AddCarrinho

    %% Quininha / Seninha / Lotinha
    Qui --> GradeQ[Cartela de dezenas<br/>modalidade + valor]
    Sen --> GradeS[Cartela de dezenas<br/>modalidade + valor]
    Lot --> GradeL[Cartela de dezenas<br/>modalidade + valor]
    GradeQ -->|valor + OK| AddCarrinho
    GradeS -->|valor + OK| AddCarrinho
    GradeL -->|valor + OK| AddCarrinho

    AddCarrinho[(Adiciona ao carrinho)] --> Decisao{Mais apostas?}
    Decisao -->|Sim, mesma modalidade/jogo| Home
    Decisao -->|Concluir / abrir carrinho| Carrinho[Carrinho]

    Carrinho --> Extracao[Escolher Extração<br/>dia + horário disponível]
    Extracao --> Finaliza[/apiCall: registrar apostas/]
    Finaliza -->|sucesso| Pule[Pule / NSU + detalhes]
    Finaliza -->|ApiError| ErroC[Mostra erro] --> Carrinho
    Pule --> Imprime[Imprimir na térmica ❓ Fase 3]
    Pule --> Home
```

---

## Fluxo passo a passo

### 0. Abertura do app

`AuthContext.checkAuthStatus` roda no mount e decodifica o **JWT local** (sem rede).
Se `exp` está no futuro, abre direto na tela inicial — mesmo offline (maquinetas POS).
Senão, vai para o login. Ver [[autenticacao#Por-que-o-app-abre-offline]].

### 1. Login e terminal

Tela `app/login.tsx`. O label **Login** e o ícone de **engrenagem** ficam na mesma
linha (`space-between`). A engrenagem abre `app/terminal.tsx` (rota pública), que
mostra o serial do aparelho (copiável) para cadastro no back-office.

Vendedor informa login/senha → app anexa o serial do device → `AuthService.login` →
backend autentica **e** valida `cad_terminal` → devolve `access`, `refresh`, `user`,
`vendedor`, `permissoes`, `terminal`. Tokens e `terminal_id` no SecureStore; o guard
(`app/_layout.tsx`) redireciona para a área autenticada. Rotas públicas: `/login`,
`/terminal`. Ver [[autenticacao#Binding-de-terminal]].

### 2. Tela inicial — escolha do tipo de jogo

O vendedor escolhe entre:

- **JB** — Jogo do Bicho
- **Quininha**
- **Seninha**
- **Lotinha**
- **Mod. Instantânea** — Milhar, Centena, Dezena e Grupo sorteados na hora (§ 5.1)

✔️ **Decidido (2026-12-01):** a lista vem de `ModalidadeRestService::jogos` e vale para a banca
toda (não depende das `permissoes` do vendedor): jogo com modalidade ativa e ligado em
`cfg_parametros`. Sem resposta do backend, a Home mostra só o JB.

**Um jogo por carrinho.** Com apostas no carrinho, tocar em outro jogo pergunta "Trocar de
jogo?" e, confirmando, esvazia o carrinho. Com venda não confirmada (ADR-001), só abre o jogo
dessa venda até resolvê-la no carrinho, mesmo com o carrinho vazio depois de reiniciar o app.

---

### 3. Fluxo do JB (Jogo do Bicho)

O mais elaborado. Etapas:

**3.1 — Escolher modalidade.** Milhar, centena, dezena, grupo, etc.
✔️ **Confirmado:** Toda modalidade ativa no backend (`ModalidadeRestService::listar`) fica
habilitada, exceto as que não têm fluxo no app (Bilhetinho), que aparecem como "Indisponível
no app". Os instantâneos não aparecem aqui: têm tipo de jogo próprio (§ 5.1). A regra de entrada de cada uma sai de `int_jogo` (ver
[[regras-jogo]] § "Entrada de palpites no app").

**3.2 — Digitar os números da aposta.** Abre a tela de palpites (`app/aposta/palpites.tsx`),
onde o vendedor informa os números conforme a modalidade (ex.: 4 dígitos para milhar, grupo
de 01 a 25, duque de grupo `05x12`). Palpites de tamanho fixo entram sozinhos ao completar;
nas invertidas o vendedor toca em **Adicionar**. Palpite repetido no mesmo item é recusado.
Se o palpite estiver em `cfg_palpite_cotado` (recebido via `ModalidadeRestService::listar`),
a tela exibe um aviso com o percentual do prêmio sem bloquear o envio (nos compostos, cita a
parte expandida: "5678: milhar 8765 pago a 50% do normal"). Com cotação 0 o palpite não entra na
lista: "Número 1234 indisponível". Com `qtd_max_palpites` na modalidade, a tela não deixa passar
do limite.
**Surpresinha** adiciona um palpite aleatório por toque, no formato da modalidade
(`utils/surpresinha.ts`): sem repetir os que já estão na lista, combinações com as partes
distintas e em ordem (`01x13`), invertida no tamanho mínimo. Quando a modalidade não tem mais
palpites livres, avisa "Não há mais palpites possíveis nesta modalidade.".
Ao clicar em **Próximo**, segue para o valor.
✔️ **Confirmado:** A modalidade Milhar exige palpites de 4 dígitos. A listagem de palpites vira o campo `palpites` que é enviado como array e processado como string separada por vírgula no helper.

**3.3 — Definir o valor por intervalo de prêmio.** Esta é a parte rica do JB. O vendedor
informa o valor associado a um **intervalo de colocações de prêmio**, sempre dentro da
faixa **1º ao 10º**. Exemplos:

- **1º prêmio** → informa o valor
- **1º ao 5º prêmio** → informa o valor
- **1º ao 10º prêmio** → informa o valor
- **Intervalo livre** → ex.: 3º ao 5º, 1º ao 6º, 4º ao 9º — qualquer intervalo dentro de 1–10

Regras de validação:

- ✔️ **Intervalo Contíguo:** A API espera `colocacao_inicial` e `colocacao_final` (intervalo de 1 a 10). Se o vendedor selecionar colocações não contíguas no app, a UI preenche as lacunas automaticamente para garantir a contiguidade no payload final.
- ✔️ **Valor da Aposta:** Controlado pelo switch `bitT_rateado` ("Por Cada" vs "Rateado"). Se "Por Cada", o total do item é multiplicado pela quantidade de prêmios no intervalo. Se "Rateado", o total do item é exatamente o valor digitado.
- ✔️ **Múltiplos Intervalos:** Um item no carrinho só suporta um único intervalo (início ao fim), mas o vendedor pode adicionar múltiplas apostas ao carrinho (ex: uma para o 1º prêmio e outra para o 5º prêmio).

**Resetar** (`app/aposta/premios.tsx`): fica ao lado de "Intervalos Adicionados" e só aparece com pelo
menos um intervalo. Remove todos os intervalos e o valor digitado, volta o modo para "Por Cada" e a
seleção para o inicial (1º prêmio, ou as colocações fixas da modalidade em duque/terno). Atua só no
palpite em edição: os palpites e o carrinho não mudam. Decisão de 2026-12-22.

Ao clicar em **OK**, a aposta vai para o **carrinho** e a tela **volta para a tela de
modalidades**, para o vendedor montar outra aposta do JB se quiser. Se não quiser, ele
clica em **Concluir** ou no **carrinho** para finalizar.

---

### 4. Fluxo da Quininha

Tela única `app/aposta/dezenas.tsx` (`filtroBanca` na rota), aberta direto da Home:

**4.1 — Modalidade.** Opções no topo ("13 dezenas · paga 4.000x"), da menor para a maior. A
modalidade define quantas dezenas marcar e o tamanho da cartela. Trocar de modalidade mantém as
dezenas que cabem na nova.

**4.2 — Valor.** Valor da cartela (até 2 casas decimais). O app não mostra prêmio estimado (A14).

**4.3 — Cartela.** Marca exatamente a quantidade da modalidade (contador "Faltam N"); cheia, só
desmarca. **Surpresa** marca dezenas aleatórias, **Limpar** esvazia, **Lote** abre o modal
(modalidade, valor, quantidade 1–99) e põe N cartelas aleatórias no carrinho.

**4.4 — Carrinho.** "Adicionar ao carrinho" (só com a cartela completa e valor digitado; sem
valor, o botão pede "Digite o valor da cartela") põe a cartela no carrinho e limpa a cartela,
mantendo modalidade e valor. Lote que não cabe no carrinho diz quantas apostas ainda cabem.

---

### 5. Fluxo da Seninha e da Lotinha

Mesma tela e mesmo fluxo da Quininha. Quantidade de dezenas e tamanho da cartela vêm de cada
modalidade (ver [[regras-jogo]] § Cartela de dezenas): a Lotinha usa cartela de 25.

### 5.1 Fluxo da Mod. Instantânea

Mesmas telas do JB (modalidades → palpites → prêmios), abertas da Home com `filtroBanca=5`. A
lista traz só `MINST`, `CINST`, `DINST` e `GINST` (`listar` com `filtro_banca` 5). Palpites como
no JB; com `qtd_max_palpites` a tela não deixa passar do limite. Os prêmios vão de 1 até
`qtd_premios` da modalidade, com Por Cada / Rateado.

No carrinho não há data nem extração: o aviso "O sorteio é feito na hora da venda" fica no lugar.
Durante o envio o botão mostra "Aguarde o sorteio...". O pule traz "{bilhete} Instantâneo" no
cabeçalho, o bloco "Resultado JI" abaixo de cada item e, depois do total, "parabéns !" ou "Não
foi desta vez! Tente a sorte novamente!" com o prêmio do backend. A venda pendente (ADR-001)
vale igual: o reenvio usa a mesma `chave_idempotencia` e devolve os mesmos números.

Com o modo de resultado da banca em `C` ou `A` (`ModalidadeRestService::jogos`, item 5), o pule
vem depois de uma revelação em cartas: um item por vez, cartas do 5º ao 1º com bicho e milhar,
premiadas (`sorteado_colocacao`) com selo, fechamento "Parabéns!" com o `premio_total` ou "Não foi
desta vez!", e só então o pule. `A` anima (giro, rolagem, efeito no 1º, som e vibração); `C` mostra
as cartas abertas. "Pular" e o voltar do Android vão direto ao pule. Maquineta POS sem Lottie;
"reduzir animações" vira `C`. Reimpressão e detalhe não revelam.

**Falha de resultado** (`falhaResultado`, `utils/jogoInstantaneo.ts`): se um item voltar sem os
números (ausentes, vazios, malformados, com posição faltando ou sem chegar à colocação apostada) ou
o bilhete sem `premio_total`, nada é revelado em nenhum modo. O pule (tela e impressão) e o detalhe
mostram "Falha ao receber o resultado. Consulte o bilhete.", sem frase de derrota ou vitória nem
valor de prêmio; no detalhe, o selo de premiado e "Pagar prêmio" do item instantâneo somem até a consulta
dar certo. "Consultar resultado" relê o bilhete por `detalhe`; nunca reenvia a venda. A
resposta não traz `qtd_premios`: número faltando além da colocação apostada não é percebido.
Spec: [[2026-12-08-revelacao-cartas-instantaneo]].

---

### 6. Carrinho

Reúne **todas as apostas** adicionadas (de qualquer jogo). O vendedor:

- Revê as apostas e pode **remover** itens (edição deve ser feita removendo e adicionando novamente).
- Com o carrinho **vazio**, vê só "Nenhuma aposta no carrinho.": sem data, extração nem aviso do
  instantâneo, seja qual for o jogo de onde veio.
- Escolhe a **data** (calendário) e as **extrações** na tela de Preview. Pode marcar extrações
  de várias datas no mesmo bilhete: trocar de data só troca a lista exibida, as já marcadas ficam
  no resumo "Selecionadas" (data · extração, com botão para remover) e entram no total. Só a
  primeira extração da data inicial vem marcada; trocar de data não marca nada sozinho. O
  calendário só habilita dias com sorteio aberto, a partir de hoje (`SorteioRestService::datas`).
  Abre em hoje se houver sorteio hoje; senão na primeira data disponível. "Hoje" é a menor data
  entre o relógio do aparelho e a lista do servidor: aparelho adiantado não esconde o dia de hoje
  (o servidor só devolve datas ainda vendáveis e é quem recusa data passada).
- No JB comum, extração cuja `premiacao_maxima` é menor que a colocação final de algum item fica
  desabilitada, com "Paga até o Nº prêmio" no lugar da hora limite; a primeira marcada sozinha é a
  primeira compatível. Item que entra depois (ex.: "Repetir") desmarca as extrações incompatíveis
  de todas as datas, com aviso.
- Vê o **valor total estimado** localmente para UX (calculado multiplicando pelo número de extrações se não for rateado). Cartela de dezenas não tem rateio entre extrações. A venda enviada guarda essa estimativa (R$ 10 em três extrações: R$ 30 sem rateio, R$ 10 rateado) para identificar a pendência; ela nunca vai para o comprovante.
- **Escolhe o pagamento**: depois da pré-validação, o modal "Como o apostador vai pagar?" lista os meios liberados pela
  banca (Dinheiro, Pix). Pix some abaixo de R$ 1,00. Sem nenhum meio, a venda é bloqueada com aviso. Com um meio só não há
  modal: o **diálogo do total** diz qual será usado: "Total estimado: R$ X. Pagamento: Dinheiro. Deseja enviar esta aposta?".
  Cancelar ou fechar não gera venda nem chave e mantém o carrinho. O diálogo fica dentro da trava da
  confirmação: toque duplo não abre outro. Se o servidor gravar outro total, vale o do comprovante.
- **Finaliza** (enviando para o backend, que recalcula oficialmente). Antes de gerar a venda, o
  "Confirmar" chama a **pré-validação** (`BilheteRestService::validar`, não grava nada): item com
  erro (limite do palpite, extração encerrada, modalidade inativa...) fica com a borda vermelha e
  a mensagem embaixo, com a extração quando há mais de uma, e a venda não começa. Erro do bilhete
  todo (dia fechado, terminal, limite de venda) vem num alerta. As marcas somem quando o carrinho
  ou as extrações mudam. Se a pré-validação falhar (sem conexão), a venda segue e o `registrar`
  valida de novo.

✔️ **Confirmado:** A lista de extrações disponíveis é carregada do backend via `SorteioRestService::abertos` para a data selecionada (venda antecipada: cada extração mantém 7 sorteios abertos no backend). O app realiza a multiplicação de cada item do carrinho para cada extração no payload final.

### 7. Finalização e pule

Ao finalizar, o app envia o carrinho via `apiCall` (Bearer + refresh + retry já cuidados
pelo `apiClient`). Quando o servidor recusa (4xx, menos `401` e `409`), `ApiError` é exibido e o Preview relê datas e
extrações (o sorteio pode ter passado da hora limite enquanto o vendedor revisava): mantém a data
escolhida se ainda houver sorteio aberto nela, senão vai para a primeira disponível. Extrações
marcadas que não estão mais abertas saem da seleção. O vendedor confere e tenta de novo. A recusa
mostra a orientação do servidor (inclusive a do item e a da cartela sem faixa possível), mantém o
carrinho e não emite comprovante. O app não tem limite comercial próprio: a grade de colocações é
1–10 e os limites são os do servidor.

**Pix:** a tela "Aguardando pagamento" mostra o valor do servidor, a contagem de 5 minutos e abre o checkout da
InfinitePay no navegador do aparelho. O vendedor escolhe Pix e mostra o QR ao apostador. O app consulta o backend a cada
3 a 10 s, e na hora quando volta do navegador; com o bilhete emitido, mostra o pule. Passado o prazo, mostra "Pagamento
expirado" e continua consultando, porque a confirmação atrasada ainda vale. **Cancelar venda** pede confirmação e devolve as
apostas ao carrinho. Pago sem bilhete (cartão, sorteio encerrado) mostra o motivo e avisa que a banca fará o estorno. Fechar
a tela ou o app não perde a venda: o Preview mostra o cartão "Pix em aberto", com **Continuar**.

Sem resposta (sem conexão, tempo esgotado, 5xx), a venda **não** é vendida offline
([ADR-001](../design-docs/adr/ADR-001-venda-sem-offline.md)): fica **pendente** e o carrinho é
mantido. O Preview mostra o cartão "Venda não confirmada", com o "total estimado" do envio quando
conhecido (pendência gravada por versão anterior fica sem valor), e bloqueia nova venda até resolver.
**Reenviar** manda a mesma venda com a mesma `chave_idempotencia`; se o servidor já tinha gravado,
devolve o mesmo bilhete. **Verificar e descartar** pede a decisão ao servidor
(`resolverPendencia`): `confirmada` mostra o pule; `descartada` apaga a pendência (o servidor passa
a recusar aquela chave) e devolve as apostas ao carrinho (antes das que o vendedor já tiver posto;
se não couberem, por outro jogo ou pelo limite de 150, avisa para refazê-las). Erro, tempo esgotado,
servidor sem esse método ou resposta desconhecida mantêm a pendência. Se o **reenvio** for recusado
(4xx, menos `401` e `409`), o app também consulta `resolverPendencia` antes de apagar a chave: a primeira tentativa ainda
pode chegar ao servidor.
Resposta de sucesso sem o número do bilhete também mantém a pendência. Confirmada a venda com o
carrinho já alterado, saem só os itens vendidos. Reenvio e descarte rodam um por vez e releem a
pendência gravada antes de agir. Se a confirmação chegar com o Preview fechado, um alerta manda
conferir o comprovante em Bilhetes; "Repetir" abandonado (tela fechada) não mexe no carrinho. A
pendência sobrevive a reiniciar o app (AsyncStorage) e aparece ao abrir o Preview. A **Home** mostra "Há uma
venda não confirmada. Toque para resolver." e abre o Preview mesmo com o carrinho vazio; o aviso some quando a
pendência é resolvida.

A pendência é do vendedor que vendeu ([ADR-003](../design-docs/adr/ADR-003-pendencia-por-operador.md)):
outro operador no mesmo aparelho não a vê. Enquanto o app não consegue lê-la (ou identificar o
vendedor), não vende: a Home oferece "Tentar novamente" ao abrir um jogo e o Preview mostra o mesmo
botão. `401` mantém a pendência até o vendedor entrar de novo. O carrinho é zerado ao sair ou
trocar de operador. Uma venda pendente gravada antes dessa mudança não tem dono: se o servidor a
reconhece para quem está logado, o Preview mostra o comprovante; senão fica guardada, com um aviso. Registro
que não pode ser lido tem outro aviso. Os dois mostram só o código para o
[suporte](../references/suporte-venda-sem-confirmacao.md), sem dados da aposta, e não bloqueiam a venda. Se o
servidor responde que o usuário está ligado a outro vendedor (`409`), a venda continua pendente e o app pede
para sair, entrar de novo e conferir com a banca.
Com sucesso, o backend retorna os dados registrados (IDs, **NSU**, valores, extração) e o
app renderiza o **pule** para impressão. Ver [[AGENTS#Como-falar-com-o-backend]].

**Textos da banca.** Nome da banca no título, "Reclamações: N dia(s)" e o texto da milhar brinde vêm
do bloco `pule` do backend (`cfg_parametros`), na tela e na impressão. Com `milhar_brinde` `null`
(desligada, cartela ou bilhete instantâneo) o texto do brinde não sai. O bilhete que ganhou a milhar
brinde traz o número sorteado como mais um item, com "BRINDE - PRÊMIO R$ X" no lugar do valor cobrado. Sem o bloco (backend antigo), o pule
sai com o título "COMPROVANTE", sem prazo e sem brinde: o app não inventa valor.

**Compartilhar (WhatsApp e afins) só como imagem.** O botão "Compartilhar no WhatsApp" e o
"Compartilhar" dos avisos de impressora geram um PNG do cupom exibido na tela
(`react-native-view-shot`) e abrem a folha de compartilhamento do sistema (`expo-sharing`); o
vendedor escolhe o WhatsApp ali. O comprovante nunca sai como texto: texto é fácil de editar e
repassar como bilhete falso. Se a imagem não puder ser gerada, o app avisa e não envia nada.
A validade do bilhete continua sendo conferida pelo código de autorização no backend.

**Repetir aposta no pule.** O pule logo após a venda tem "Repetir aposta": as apostas do bilhete
voltam ao carrinho (`BilheteRestService::repetir`), com a mesma revisão de avisos do detalhe, e o
Preview continua aberto para escolher data e extrações. Regras em § 9 (Pós-venda).

### 8. Impressão (Fase 3)

Impressão do pule na **térmica** da maquineta POS. Planejada para a Fase 3
(ver [[plano#12]]). A largura segue a impressora: 47 colunas na interna; na Bluetooth, de 24 a 80,
ajustada em Ajustes (atalhos de 58 mm = 32 e 80 mm = 48, e − / + para as demais). O cupom de teste
imprime uma régua para conferir a escolha. Vale para todos os comprovantes e relatórios.

---

### 9. Pós-venda: bilhetes, 2ª via e cancelamento

**Navegação (decisão de 2026-11-29):** nova aba **Bilhetes** em `app/(tabs)/bilhetes.tsx` (Home,
Bilhetes, Ajustes) e o detalhe fica fora das abas, em `app/bilhete/[id].tsx` (Stack próprio, como
`app/aposta/`). Sem atalho na Home: o acesso é só pela aba (decisão de 2026-11-29; a aba já
abre em "Hoje", o que cobre as "Últimas transações" do legado).

- **Permissões (2026-12-15):** Reimprimir, Cancelar e Pagar somem quando o login devolveu
  `pode_reimprimir`, `pode_cancelar` ou `pode_pagar` = `N` (`useAuth().permissoes`). Sem permissões
  salvas (sessão aberta antes da atualização), as ações aparecem. As permissões são lidas no login:
  mudança no cadastro só aparece no próximo. Limites de quantidade e de tempo ficam só no backend, que
  recusa com a mensagem dele. `pode_reimprimir` vale só para o pule: "Imprimir novamente" do comprovante
  de prêmio aparece sempre (decisão de 2026-12-15).
- **Lista:** filtros de período (Hoje / 7 dias / 30 dias, dia local do aparelho, ou "Período...") e
  situação (Todos / Ativos / Cancelados / Premiados), paginação por rolagem e *pull to refresh*. Ao voltar à aba com o
  mesmo filtro (ex.: depois de cancelar no detalhe), rebusca as páginas já em tela sem limpar a
  lista nem perder a rolagem; trocar filtro recarrega do zero. Bilhete repetido entre páginas
  (paginação por OFFSET) é descartado. Erro ao paginar ou atualizar com itens em tela aparece no
  rodapé com "Tentar novamente". "Período..." abre o calendário
  (`components/SeletorFaixaDatas.tsx`): início e fim até hoje, no máximo 31 dias; um toque só vale como
  um dia. "Hoje" usa o dia local do aparelho e o backend filtra por `DATE(data_hora)` no
  fuso do servidor: os dois precisam estar no mesmo fuso.
- **Detalhe:** só valores devolvidos por `BilheteRestService::detalhe`. Item com `sorteado = 'S'`
  mostra "PREMIADO" com `sorteado_valor` como veio. Ações escondidas em bilhete cancelado. Id
  inválido na rota mostra erro sem "Tentar novamente".
- **Reimprimir:** o botão fica desativado do primeiro toque até a resposta (ou até desistir), para
  um toque duplo não gastar duas reimpressões. Confirmação (`Alert` no nativo, `confirm` do
  navegador no web), depois `detalhe` com `reimprimir=1` (o backend conta e pode recusar); a
  resposta atualiza o contador de reimpressões do detalhe e abre `PuleTermica` com `segundaVia` (marca `*** 2ª VIA ***` na tela, na impressão térmica e na
  imagem compartilhada).
- **Ler QR Code (2026-12-01):** botão "Ler QR" na aba Bilhetes abre `app/bilhete/ler.tsx`. A
  permissão da câmera é pedida só ao abrir o leitor; recusada, a tela explica e oferece "Permitir
  câmera" (ou "Abrir ajustes" quando o sistema não pergunta mais), e a digitação continua
  disponível. O QR (ou o código `Aut` digitado) vai para `BilheteRestService::porAutorizacao`;
  achou, abre o detalhe no lugar do leitor. Erro do backend aparece na tela; o mesmo QR que
  falhou não é buscado de novo até "Ler novamente". QR fora do formato do código (PIX, link) é
  recusado sem chamar o backend. O pule (tela, imagem compartilhada e impressão) traz o QR com
  só o código de autorização.
- **Repetir aposta (2026-12-04):** botão no detalhe, também em bilhete cancelado. Busca os itens
  em `BilheteRestService::repetir`, põe no carrinho e abre o Preview para escolher data e
  extrações. Desde 2026-12-25 cada item volta como foi digitado ("Por Cada" ou "Rateado", com o valor da
  época). Bilhete dividido entre extrações volta com o valor inteiro e a chave "Ratear" ligada; se o
  carrinho já tem apostas, volta com o valor de uma extração e a chave não muda. Bilhete mais antigo não
  guarda a escolha: volta "Rateado" com o valor que cobra o mesmo, com aviso. A chave "Ratear" acompanha o
  carrinho entre as telas e começa desligada em cada carrinho novo.
  O mesmo item em várias extrações volta uma vez, com o valor de uma extração; itens repetidos de
  propósito voltam repetidos. Havendo `avisos` do backend ou item de fora (modalidade que não está
  mais ativa, número com cotação 0), o app mostra tudo e pergunta antes: **Incluir** põe os itens no
  carrinho; **Voltar** mantém o carrinho como estava. Vale igual no detalhe e no pule. Se não couber
  no carrinho (outro jogo, limite de 150), mostra o erro e nada muda: não há inclusão parcial.
- **Cancelar:** modal com motivo obrigatório (até 200 caracteres, tamanho de
  `mov_jb.cancelado_motivo`, com contador); erro do backend (prazo, limite diário, permissão)
  aparece no modal e nada muda localmente; sucesso relê o bilhete. Bilhete instantâneo
  (`sorteios[].instantanea`) não mostra o botão: o backend recusa, o sorteio já foi feito. O
  detalhe dele lista o "Resultado JI" de cada item. O cancelamento é direto, com motivo em texto
  livre: sem solicitação, aprovação nem senha gerencial (A09, 2026-12-24). Transições em
  [[cancelamento]].

## Telas / componentes reaproveitáveis

- **Tela inicial** (escolha de jogo)
- **Grade de dezenas** parametrizável (Quininha 80, Seninha/Lotinha ❓) — mesma base
- **Input de valor** (máscara R$ + validação)
- **Carrinho** (comum a todos os jogos)
- **Seletor de extração** (no carrinho)
- **Pule / comprovante**

O que muda por jogo é a etapa de **montar a aposta**: o JB tem modalidade + dígitos +
intervalo de prêmios; os demais têm grade de dezenas + valor.

---

## Estado a manter no app (carrinho)

O carrinho precisa de um estado global (ex.: Context próprio, separado do `AuthContext`)
contendo a lista de apostas em construção. Cada item do carrinho deve guardar, no mínimo:

- `jogo` (JB / Quininha / Seninha / Lotinha)
- `modalidade` (só JB)
- `palpites` / números escolhidos (formato bruto ❓ Fase 0)
- para JB: `intervalo` (início, fim) + `valor`
- para os demais: `valor`

A **extração** é definida uma vez no carrinho, na finalização. Nenhum cálculo de prêmio
ou total fica no app — o total exibido vem do backend.

---

## Pendências do fluxo

- ✔️ **Extração:** Selecionada na Preview, compartilhada pelas apostas do carrinho. Lista vem do backend via `SorteioRestService::abertos` para a data escolhida no calendário.
- ✔️ **Pule:** cada bloco de aposta mostra número do sorteio, extração, data do sorteio,
  `modalidade_sigla` e os palpites/totais devolvidos pelo backend (`utils/comprovante.ts`).
- ✔️ **JB Modalidades:** todas as ativas no backend, menos Milhar Instantânea e Bilhetinho.
  Duque/terno têm colocações fixas da modalidade (ex.: DG1/5 = 1º ao 5º) e não usam o
  switch "Por Cada"/"Rateado".
- ✔️ **JB Prêmios:** Intervalo contíguo via `colocacao_inicial` e `colocacao_final`. Switch "Por Cada" vs "Rateado" controla a multiplicação.
- ✔️ Quininha / Seninha / Lotinha — quantidade exata de dezenas e tamanho da cartela vêm da
  modalidade (`qtd_dezenas`, `qtd_dezenas_grade`).
- ✔️ **Carrinho:** Permite remover itens. Não possui edição direta (deve remover e reinserir).
- ✔️ Lista de jogos: `ModalidadeRestService::jogos`, para a banca toda.
- ✔️ **Formato do `palpites`:** Para o Milhar, palpites são enviados como array no JSON e processados no backend.

## Referências

- [[AGENTS]] — índice operacional do app
- [[plano]] — roadmap e modelagem do banco
- [[autenticacao]] — autenticação e abertura offline
- [[regras-jogo]] — regras das modalidades
- [[regras-jogo]] — regras + amostras do banco (bloqueante)
- [[fase-2-aposta-bicho]] — implementação do fluxo do JB
- [[roadmap]] — quadro Kanban

## Menu e relatórios do vendedor

**Menu hambúrguer (2026-11-29):** 4ª aba "Menu", à direita de Ajustes. O toque não navega: abre
`components/MenuPrincipal.tsx` (bottom sheet) com seções e itens definidos em
`constants/menu-itens.ts`, sempre exibidos em ordem alfabética (pt-BR; `ordenarSecoes`) e com
folga inferior igual à área segura da barra de navegação. Item sem `rota` aparece desabilitado
("Em breve"). Novas seções/itens entram só nesse arquivo.

**Relatórios** (`app/relatorios/`, Stack próprio com header): **Caixa** (vendas, cancelamentos,
líquido, prêmios pagos, comissão, saldo), **Movimento** (por extração e por modalidade, com
quantidade e sigla, no período escolhido) e **Comissão**. Os três leem `CaixaRestService::resumo`
(`services/relatorioService.ts`), com filtro Hoje / 7 dias / 30 dias (padrão Hoje) ou "Período..."
(o mesmo calendário de Bilhetes). Nos três primeiros o período é resolvido pela data do **servidor**
(o app manda `dias`, não datas do aparelho); na faixa livre o app manda as datas escolhidas. Imprimem na
térmica (`utils/relatorioHelpers.ts`, mesma largura `COLUNAS_CUPOM` do pule). Nenhum valor é
calculado no app. Comissão só aparece (tela e impressão, inclusive a 2ª via do fechamento) se o
backend devolver `exibe_comissao = 'S'`; zero autorizado aparece e valor nulo com `S` vira "—". Estrutura
comum em `components/relatorio/RelatorioBase.tsx`.
**Resultados** (`app/relatorios/resultados.tsx`): um dia por vez, com seletor dos jogos ligados
(`ModalidadeRestService::jogos`; sem a lista, só o Jogo do Bicho). Os sorteios instantâneos saem junto
com o Jogo do Bicho. Nos outros jogos o cupom leva o nome do jogo.
**Fechamento do dia** (`app/relatorios/fechamento.tsx`): mostra se o dia está aberto/fechado;
"Fechar dia" pede confirmação, chama `FechamentoDiaRestService::fechar` com o dia mostrado na tela
e imprime o comprovante (retrato do resumo gravado no fechamento + hora do fechamento). Se o
servidor já virou o dia, `fechar` recusa e nada é fechado. Se outro aparelho já fechou, o app avisa
e imprime como 2ª via. Com o dia fechado o backend recusa novas vendas; a tela de modalidades mostra
o aviso "Dia DD/MM/AAAA fechado..." logo ao abrir (só aviso: quem bloqueia é o `registrar`). Dia
fechado não reabre pelo app; abre sozinho no dia seguinte ou quando a banca o reabre no painel. "Imprimir comprovante" só **lê**
(`situacao`), nunca chama `fechar`, e imprime `*** 2ª VIA ***` com a hora da reimpressão; se a tela
estava aberta desde ontem, avisa que o dia mudou e não imprime.

**Coleta (2026-11-29, só coletor/gerente):** seção "Coleta" do menu, visível quando o login devolve `coletor` (`useAuth().coletor`; `secoesVisiveis` em `constants/menu-itens.ts`). Telas em `app/coleta/` (Stack próprio): **Saldos dos pontos** (`index`: totais e saldo por ponto do backend, filtro Todos/Deve/A receber, puxar para atualizar; tocar num ponto abre o lançamento), **Lançamento** (`lancamento`: Coleta ou Pagamento, valor, observação; se o tipo contraria o `tipo_sugerido` pede confirmação; grava, imprime o recibo e volta), **Lançamento em lote** (`lote`: um valor por ponto, tipo por linha, confirma e imprime um recibo por lançamento; digitar o valor fixa o tipo da linha, e "O saldo indica ..." aparece quando o tipo é o contrário do sugerido) e **Lançamentos do dia** (`lancamentos`: reimprimir e excluir os do próprio coletor feitos hoje; a reimpressão sai como via original se o recibo não saiu no lançamento, senão 2ª via; se a lista não recarregar, um aviso oferece Atualizar). As rotas `/coleta/*` redirecionam quem não é coletor (`app/coleta/_layout.tsx`). Idempotência: chave por ponto + tipo + valor (`chaveDaTentativa` em `services/coletaChaves.ts`, persistida até a resposta de sucesso, por no máximo **24 h** no aparelho: dentro do prazo, repetir o mesmo lançamento sem resposta reusa a chave e não duplica; depois dele, gera chave nova e o servidor trata como outro lançamento); erro de conexão avisa que o lançamento pode ter sido gravado; reenvio reconhecido (`repetido`) avisa que já estava registrado. A tela de saldos mostra "Saldo desde DD/MM/AAAA" quando o backend tem data de início da coleta. Fora de escopo: lançamento por boletim, cancelamento de pule e localização do ponto. Dados em `services/coletaService.ts`; contrato em `docs/references/backend-zooloo.md`.

Sem lançamento por boletim (guia anterior, créditos, comissões) nem confirmação de cancelamento pelo
coletor: o saldo é o calculado no servidor (A10, 2026-12-24).
