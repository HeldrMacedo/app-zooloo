# Regras de Negócio e Lógica de Processamento - Jogo do Bicho

Esta documentação consolida as regras de negócio, formatos de palpites e fluxo de processamento mapeados diretamente a partir do schema de banco de dados (`jogo_do_bicho.sql`).

## 1. Mapa de Modalidades

A tabela abaixo mapeia as modalidades ativas no sistema, correlacionando-as com as definições de jogos internos (`int_jogo`) e as tabelas de movimentação:

| Modalidade (Apresentação) | Código/ID (Modalidade/Jogo) | Formato de Entrada Aceito | Formato Normalizado (DB) | Função de Validação | Trigger Associada | Observações |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Milhar** | Mod: `2` / Jogo: `2` | 4 dígitos numéricos (ex: `1234`). Múltiplos separados por vírgula. | Registro individual de 4 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Registrado na tabela `mov_jb_sort_palpite`. |
| **Centena** | Mod: `3` / Jogo: `4` | 3 dígitos numéricos (ex: `123`). Múltiplos separados por vírgula. | Registro individual de 3 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Registrado na tabela `mov_jb_sort_palpite`. |
| **Dezena** | Mod: `4` / Jogo: `8` | 2 dígitos numéricos (ex: `12`). Múltiplos separados por vírgula. | Registro individual de 2 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Registrado na tabela `mov_jb_sort_palpite`. |
| **Grupo** | Mod: `7` / Jogo: `6` | 2 dígitos numéricos de 01 a 25 (ex: `05`). Múltiplos por vírgula. | Registro individual de 2 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Mapeia o grupo do bicho (01 a 25). |
| **Milhar Invertida** | Mod: `11` / Jogo: `3` | String contendo de 3 a 4 dígitos (ex: `1234`). | Múltiplos registros de 4 dígitos (combinações permutadas) salvos na modalidade Milhar (`M`). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Desmembrado dinamicamente usando CTE recursiva na trigger. |
| **Centena Invertida** | Mod: `12` / Jogo: `5` | String contendo de 3 a 4 dígitos (ex: `123`). | Múltiplos registros de 3 dígitos (combinações permutadas) salvos na modalidade Centena (`C`). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Desmembrado dinamicamente usando CTE recursiva na trigger. |
| **Milhar e Centena Invertida** | Mod: `10` / Jogo: `10` | String de dígitos numéricos (ex: `1234`). | Múltiplos registros divididos entre Milhar (4 dígitos) e Centena (3 dígitos) contendo todas as permutações. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Desmembrado para as tabelas equivalentes de `M` e `C`. |
| **Milhar e Centena** | Mod: `1` / Jogo: `9` | 4 dígitos numéricos (ex: `1234`). Múltiplos separados por vírgula. | Desmembrado em dois registros por palpite: um de Milhar (4 dígitos) e um de Centena (últimos 3 dígitos). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Registra um palpite na modalidade Milhar (`M`) e outro na Centena (`C`). |
| **Milhar Centena Dezena** | Mod: `14` / Jogo: `18` | 4 dígitos numéricos (ex: `1234`). Múltiplos separados por vírgula. | Desmembrado em três registros por palpite: Milhar (4 dígitos), Centena (últimos 3 dígitos) e Dezena (últimos 2 dígitos). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Registra palpites nas modalidades `M`, `C` e `D`. |
| **Centena Dezena** | Mod: `15` / Jogo: `19` | 3 dígitos numéricos (ex: `123`). Múltiplos separados por vírgula. | Desmembrado em dois registros por palpite: Centena (3 dígitos) e Dezena (últimos 2 dígitos). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Registra palpites nas modalidades `C` e `D`. |
| **Quininha (13 a 45)** | Mod: `25-37` / Jogo: `25` | Lista de dezenas separadas por vírgula (ex: `01,15,22,43,59...`). Quantidade depende da modalidade (13 a 45 dezenas). | Salva a string original completa na coluna `palpite` (registro único). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Apurado usando operações de array `@>` comparando com os números sorteados. |
| **Seninha (14 a 40)** | Mod: `38-48` / Jogo: `27` | Lista de dezenas separadas por vírgula (ex: `02,11,18,34,55...`). Quantidade depende da modalidade (14 a 40 dezenas). | Salva a string original completa na coluna `palpite` (registro único). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Apurado usando operações de array `@>` comparando com os números sorteados. |
| **Lotinha (17 a 23)** | Mod: `50-56` / Jogo: `37` | Lista de dezenas separadas por vírgula (ex: `05,12,32,45...`). Quantidade depende da modalidade (17 a 23 dezenas). | Salva a string original completa na coluna `palpite` (registro único). | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Apurado usando operações de array `@>` comparando com os números sorteados. |
| **Milhar Instantânea** | Criada dinamicamente / Jogo: `22` | 4 dígitos numéricos (ex: `1234`). | Registro individual de 4 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio_instantaneo` (tabela `mov_jb_sorteio`) | O sorteio é executado na hora pela função `func_sorteio_milhar_instanaea`. |
| **Milhar Brinde** | Mod: `13` / Jogo: `20` | 4 dígitos numéricos (ex: `1234`). | Registro individual de 4 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | Previsão de prêmio força o valor do palpite para 1 (`func_trg_mov_jb_sorteio_previsao`). |
| **Milhar Brinde Progressiva** | Mod: `49` / Jogo: `28` | 4 dígitos numéricos (ex: `1234`). | Registro individual de 4 dígitos na coluna `palpite`. | ⚠️ Não identificado no schema | `trg_mv_jb_sorteio` (tabela `mov_jb_sorteio`) | O prêmio escala com base no valor total apostado no bilhete, limitado a 10 vezes. |

---

### Entrada de palpites no app

Implementado em `utils/palpiteRegras.ts`. A regra sai de `int_jogo` (`abreviacao`,
`tamanho_max`, `qtd_colocacao_premio`) e foi conferida em 2026-11-26 contra amostras reais
de `mov_jb_sorteio.palpites` no banco legado `jb` e contra a trigger
`func_trg_mv_jb_sorteio_atualiza_palpites`. É só UX: o servidor continua autoritativo.

| Tipo | Siglas | Formato de cada palpite | Amostra real (`jb`) |
| :--- | :--- | :--- | :--- |
| Tamanho fixo | `M`, `C`, `D`, `MC`, `MCD`, `CD`, `MB`, `MBP`; instantâneos `MINST` (4), `CINST` (3), `DINST` (2) | exatamente `tamanho_max` dígitos | `3593`, `345`, `57` |
| Grupo | `G`, `GINST` | 2 dígitos, `01` a `25` | `24`, `09` |
| Invertida | `MI` (mín. 4), `CI` (mín. 3), `MCI` (mín. 4) | de mín. a `tamanho_max` (10) dígitos | `8604` |
| Duque / terno | `DG*`, `TG*`, `PS1/2`, `PS1/5`, `GCOMB` (grupos 01–25); `DD*`, `TD*` (dezenas 00–99) | partes de 2 dígitos separadas por `x`; nº de partes = (`tamanho_max` + 1) / 3 | `22x07`, `76x81`, `06x22x10` |
| Sem fluxo no app | `BIL`, `PS`, `DDCOMB` | — | — |

- Várias apostas no mesmo item vão no array `palpites` (o backend junta com vírgula:
  `22x07,09x07`). Partes repetidas no mesmo palpite (`05x05`) e palpites repetidos no mesmo
  item são recusados — exceto `GCOMB` e variantes `3L*` (`DD3L`, `DD3Li`, `DD3La`, `TD3L`,
  `TD3Li`, `TD3La`), que conferem posições distintas do mesmo número ou de linhas distintas.
- **Colocações de duque/terno são fixas da modalidade quando `qtd_colocacao_premio > 1`:** o
  sufixo `1/N` da sigla define a janela (`DG1/5` = 1º ao 5º, `DG1/2` = 1º ao 2º, `PS1/2` = 1º ao
  2º, `TG1/3` = 1º ao 3º, `TG1/10` = 1º ao 10º); sem sufixo (`DD`, `TD`, `DD3L`, `DD3La`, `TD3L`,
  `TD3La`), 1º ao 5º (todas as amostras de `DD`, `TD`, `DG1/5` e `TG1/5` no `jb`
  usam 1–5). O vendedor não escolhe colocação e o valor não é multiplicado por elas
  (`ApostaValorCalculator` usa `colocacoes = 1` quando `qtd_colocacao_premio > 1`).
- **`GCOMB`, `DD3Li` e `TD3Li` (`qtd_colocacao_premio = 1`):** conferem dentro de um único
  número sorteado na trigger `func_trg_mv_sorteio_regular`. Não têm janela fixa: o vendedor
  escolhe as colocações (1º ao 10º) e o valor segue o switch Por Cada / Rateado.
- **`PS` (sem sufixo) e `DDCOMB` não são vendidos:** existem no `int_jogo`
  (`qtd_colocacao_premio = 2`), mas `func_trg_mv_sorteio_regular` não tem ramo para eles (só
  `PS1/2` e `PS1/5`): a aposta nunca seria premiada. O app mostra "Indisponível no app" e
  `BilheteRestService::registrar` recusa. Decisão pendente em `../zooloo/docs/exec-plans/tech-debt.md`.
- **O servidor valida (JB comum, desde 2026-12-14):** formato do palpite (`PalpiteJb`, de que
  `utils/palpiteRegras.ts` é espelho), `qtd_max_palpites`, cotação 0 e colocação final até a
  `premiacao_maxima` da extração. O app só antecipa os mesmos erros.
- **Palpites cotados (`cfg_palpite_cotado`):** vêm em `ModalidadeRestService::listar` e geram
  aviso não bloqueante na tela de palpites. **Cotação 0** nunca paga: o palpite é recusado com
  "Número X indisponível" (`palpiteIndisponivel`), e a surpresinha não o sorteia. O ajuste do prêmio (`premio * cotacao / 100`, que
  pode ser acima ou abaixo de 100%) ocorre na trigger do banco. Nos compostos a trigger aplica
  a cotação da Milhar/Centena/Dezena às linhas expandidas, não a da própria composta: o
  backend devolve esses cotados com `componente` (`M`/`C`/`D`) e o app compara pelo fim do
  palpite (MC 1234 = milhar 1234 + centena 234) ou por arranjo dos dígitos (MI 5678 cobre a
  milhar 8765). Detalhe em `utils/palpiteRegras.ts` (`buscarPalpitesCotados`).

### Cartela de dezenas (Quininha, Seninha, Lotinha)

Implementado em `utils/cartelaDezenas.ts` e `app/aposta/dezenas.tsx`. Conferido em 2026-12-01
contra as triggers (`func_trg_mv_jb_sorteio_atualiza_palpites`, `func_trg_mv_sorteio_qui_sen`,
`func_trg_mv_sorteio_lotinha`); o `jb` não tem nenhuma venda desses jogos para amostra.

- Cada modalidade diz **quantas dezenas marcar** (`qtd_dezenas` = `cad_modalidade.multiplicador`;
  "Quininha 13" = 13) e o **tamanho da cartela** (`qtd_dezenas_grade`, editável por modalidade
  no admin: Quininha e Seninha 80, Lotinha 25). Mesmo numa cartela de 80, a Quininha 13 aceita
  só 13 dezenas: com a cartela cheia, só dá para desmarcar. Lotinha tem modalidades de 17 a 23.
- `palpites` = as dezenas com 2 dígitos (`["01","05",...]`); o backend grava em ordem, num único
  palpite, e recusa quantidade diferente, dezena fora da cartela, repetida ou sem 2 dígitos.
- Colocações e rateio não são do vendedor: o backend fixa 1º ao 3º (Quininha/Seninha: todas,
  todas menos 1, todas menos 2) ou só o 1º (Lotinha). A cartela é cobrada uma vez em cada
  extração: o Preview não oferece "Ratear entre extrações" para cartelas.
- Sorteadas por concurso: Quininha 5, Seninha 6, Lotinha 15.
- **Surpresa** sorteia as dezenas da cartela; **Lote** gera N cartelas aleatórias distintas
  (1 a 99) com o mesmo valor.

### Jogos instantâneos (Milhar, Centena, Dezena e Grupo)

Implementado em `utils/jogoInstantaneo.ts` e no fluxo do JB com `filtroBanca=5`. Contrato em
[backend-zooloo.md](../references/backend-zooloo.md) § Jogos instantâneos.

- Modalidades `MINST`, `CINST`, `DINST`, `GINST` (`int_jogo.filtro_banca` 5), vendidas em
  carrinho próprio ("Mod. Instantânea" na Home). Os quatro misturam entre si, nunca com o JB.
- Palpites como no JB comum (tabela acima). O vendedor escolhe a colocação de 1 até
  `qtd_premios` da modalidade e o Por Cada / Rateado. Mais de `qtd_max_palpites` palpites
  (quando não nulo) é bloqueado já na tela, com o texto do backend.
- Sem data nem extração: o item vai sem `sorteio_id` e o backend sorteia `qtd_premios`
  milhares por item na venda. Centena, Dezena e Grupo conferem o fim da milhar ou o grupo.
- O resultado volta na resposta (`numeros_sorteados` por item, `premio_total` no bilhete) e
  sai no pule ("Resultado JI"). Bilhete instantâneo não pode ser cancelado.

## 2. Fluxo de Processamento

O ciclo de vida completo de um palpite/aposta no sistema segue as seguintes etapas:

```mermaid
graph TD
    A[Inserção da Aposta: mov_jb & mov_jb_sorteio] --> B[Data e Hora: func_trg_mv_jb_datahora]
    B --> C[Cálculo de Prêmios e Comissões: func_trg_mov_jb_sorteio_previsao & func_trg_mv_jb_sorteio_comissao]
    C --> D[Criação de Sorteio Instantâneo se MINST: func_trg_mov_jb_sorteio_instantaneo]
    D --> E[Desmembramento & Persistência de Palpites: func_trg_mv_jb_sorteio_atualiza_palpites]
    E --> F[Inserção do Resultado: mov_sorteio]
    F --> G[Apuração e Cálculo do Prêmio: func_trg_mv_sorteio_regular / _qui_sen / _lotinha]
    G --> H[Efetivação de Pagamentos: func_trg_mv_jb_sorteio_pagamento]
```

### Detalhamento das Etapas:

1. **Inserção do Cabeçalho e Metadados (Tabela `mov_jb`)**
   - O bilhete é criado inserindo as informações do cliente, vendedor e valor total do bilhete.
   - **Objeto Responsável:** Trigger `trg_mv_jb` (linha 676950) executa a função `public.func_trg_mv_jb_datahora()` (linha 711) antes da inserção (`BEFORE INSERT`), garantindo o carimbo de data e hora oficial do servidor na coluna `data_hora_servidor`.

2. **Cálculo da Previsão de Prêmio e Comissões (Tabela `mov_jb_sorteio`)**
   - Ao adicionar as modalidades da aposta associadas aos sorteios, o banco intercepta os dados para calcular a previsão máxima de premiação e a comissão devida ao vendedor.
   - **Previsão de Prêmio:** Trigger `trg_mv_jb_sorteio_previsao` (linha 676990) executa a função `public.func_trg_mov_jb_sorteio_previsao()` (linha 571). Ela calcula o multiplicador da aposta cruzando os dados da modalidade (`cad_modalidade.multiplicador`) com possíveis exceções (ex: soma de multiplicadores para jogos conjuntos ou limites e multiplicadores especiais da tabela `cfg_area_cotacao`), multiplicando pelo valor apostado para gravar na coluna `previsao_premio`.
   - **Cálculo de Comissão:** Trigger `trg_mv_jb_sorteio_comissao` (linha 676974) executa a função `public.func_trg_mv_jb_sorteio_comissao()` (linha 1127). Ela busca as regras de comissão baseadas no vendedor, área e modalidade a partir das configurações (`cfg_vendedor_mod_comissao` ou `cad_vendedor`), e atualiza a coluna `comissao_sorteio` e a comissão total acumulada do bilhete (`mov_jb.comissao_valor`).

3. **Associação ao Sorteio e Lógica Instantânea (Tabela `mov_jb_sorteio`)**
   - Para extrações normais, a aposta é apenas vinculada ao `sorteio_id` ativo. Para extrações instantâneas, o ciclo do sorteio ocorre no ato.
   - **Objeto Responsável:** Trigger `trg_mv_jb_sorteio_instantaneo` (linha 676982) executa a função `public.func_trg_mov_jb_sorteio_instantaneo()` (linha 519) antes de inserir a aposta. Caso seja uma Milhar Instantânea (`MINST`), ela cria automaticamente o sorteio com a situação `F` (Fechado) em `mov_sorteio`, associa-o à aposta e atualiza o bilhete principal.

4. **Desmembramento, Normalização e Persistência (Tabela `mov_jb_sort_palpite`)**
   - A string de palpites enviada pelo cliente é tratada, normalizada e persistida de forma estruturada.
   - **Objeto Responsável:** Trigger `trg_mv_jb_sorteio` (linha 676966) executa a função `public.func_trg_mv_jb_sorteio_atualiza_palpites()` (linha 734) no evento `AFTER INSERT OR DELETE OR UPDATE`.
   - **Ação:**
     - Limpa os palpites anteriormente gerados para a aposta se for uma alteração/exclusão.
     - Analisa os palpites enviados. Se for um jogo com desmembramento composto ou invertido (como `MI`, `CI`, `MC`, `MCD`, `CD`), a função quebra a string, calcula as permutações ou divide as frações e insere múltiplos registros na tabela `mov_jb_sort_palpite` vinculados ao mesmo `jb_sorteio_id`.
     - Caso o palpite conste na tabela `cfg_palpite_cotado` com status ativo, multiplica o prêmio por `cotacao / 100`. A comparação usa o `modalidade_id` da linha em `mov_jb_sort_palpite`; nos compostos as linhas expandidas levam o id da Milhar/Centena/Dezena.
     - Se o jogo for do tipo `MINST`, executa a simulação automática do sorteio chamando `public.func_sorteio_milhar_instanaea(jb_sorteio_id)` (linha 164).

5. **Apuração do Sorteio e Cálculo do Prêmio (Tabela `mov_sorteio`)**
   - O sorteio é finalizado e os números sorteados são lançados em `mov_sorteio.numeros_sorteados`. A inserção dos números dispara as triggers de apuração.
   - **Objetos Responsáveis:**
     - **Jogo do Bicho Regular:** Trigger `trg_mv_sorteio_verifica_ganhadores` (linha 677006) executa `public.func_trg_mv_sorteio_regular()` (linha 2117) para apurar os palpites do Jogo do Bicho comum, comparando milhares, centenas, dezenas e grupos (mapeando dezenas para grupos com base em `int_grupo`). O prêmio da aposta é calculado rateando o prêmio total ganho pelo número de colocações jogadas (`ijogo.qtd_colocacao_premio`).
     - **Quininha / Seninha:** Trigger `trg_mv_sorteio_verifica_ganhadores_qui_sen` (linha 677022) executa `public.func_trg_mv_sorteio_qui_sen()` (linha 1996) usando operações de interseção de arrays (`@>`) para verificar acertos de dezenas.
     - **Lotinha:** Trigger `trg_mv_sorteio_verifica_ganhadores_lotinha` (linha 677014) executa `public.func_trg_mv_sorteio_lotinha()` (linha 1919) usando lógica semelhante de arrays.
     - **Próximo Sorteio:** Trigger `trg_mv_sorteio_cria_sorteio_aberto` (linha 38) executa `public.func_trg_mv_sorteio_cria_novo_sorteio_aberto()` (linha 1261) ao fechar o sorteio, criando o próximo sorteio aberto para o próximo dia útil da extração.

6. **Efetivação de Pagamentos (Tabela `mov_jb_sort_palpite` & `mov_jb_sorteio`)**
   - Controla o pagamento dos palpites ganhadores individuais e atualiza o saldo pago do bilhete.
   - **Objeto Responsável:** Trigger `trg_mv_jb_sorteio` (linha 676966) executa `public.func_trg_mv_jb_sorteio_pagamento()` (linha 1203) no evento `AFTER UPDATE ON mov_jb_sort_palpite`. Ela acumula os valores pagos nas colocações individuais em `mov_jb_sorteio.sorteado_valor_pago` e marca `sorteado_pago = 'S'` quando o prêmio for integralmente quitado.

---

## 3. Regras de Validação por Modalidade

O formato do palpite, a quantidade, a cotação 0 e a colocação × `premiacao_maxima` da extração são validados no backend antes da gravação (`BilheteRestService::prepararJogo` e `PalpiteJb`; mensagens em [backend-zooloo.md](../references/backend-zooloo.md) § `registrar`). No schema SQL não há `RAISE EXCEPTION` associado aos palpites: os "não identificado no schema" abaixo se referem só ao banco. A normalização e inserção dos palpites seguem as lógicas descritas abaixo (realizadas pela função `public.func_trg_mv_jb_sorteio_atualiza_palpites()`):

*   **Milhar (`M`) / Milhar Brinde (`MB`) / Milhar Brinde Progressiva (`MBP`) / Milhar Instantânea (`MINST`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* A string de palpites é fatiada em substrings de 4 caracteres (conforme `int_jogo.tamanho_max = 4`). Se houver múltiplos palpites separados por vírgula, eles são fatiados e gravados individualmente.
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Centena (`C`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* A string é fatiada em substrings de 3 caracteres (`tamanho_max = 3`).
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Dezena (`D`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* A string é fatiada em substrings de 2 caracteres (`tamanho_max = 2`).
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Grupo (`G`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* Palpites de 2 dígitos representando o grupo de animais (01 a 25) são fatiados e persistidos individualmente.
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Milhar Invertida (`MI`) / Centena Invertida (`CI`) / Milhar e Centena Invertida (`MCI`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* O palpite contendo múltiplos dígitos é desmembrado em todas as permutações matemáticas distintas e únicas possíveis (usando CTE `distinct` no PostgreSQL).
        *   Para Milhar (`MI`): Gera permutações de 4 dígitos e salva na modalidade Milhar (`M`).
        *   Para Centena (`CI`): Gera permutações de 3 dígitos e salva na modalidade Centena (`C`).
        *   Para Milhar e Centena (`MCI`): Gera permutações de 4 e 3 dígitos e as salva sob as respectivas modalidades de Milhar e Centena.
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Milhar e Centena (`MC`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* Cada palpite de 4 dígitos é replicado em dois registros separados: um contendo os 4 dígitos originais (Milhar) e outro contendo apenas os 3 dígitos finais (Centena).
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Milhar Centena Dezena (`MCD`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* Cada palpite de 4 dígitos é dividido e gera três registros individuais: Milhar (4 dígitos), Centena (últimos 3 dígitos) e Dezena (últimos 2 dígitos).
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Centena Dezena (`CD`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* Cada palpite de 3 dígitos gera dois registros individuais: Centena (3 dígitos) e Dezena (últimos 2 dígitos).
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.
*   **Quininha (`QUI`) / Seninha (`SEN`) / Lotinha (`LOT`)**
    *   *Regex/Validação:* ⚠️ Não identificado no schema.
    *   *Transformação:* A lista completa de dezenas fornecida (separadas por vírgula) é mantida e gravada na íntegra como um único registro de texto. A trigger não divide as dezenas em registros separados, tratando-a como uma única aposta de conjunto de dezenas.
    *   *Erros/Exceções:* ⚠️ Não identificado no schema.

---

## 4. Regras de Negócio Transversais

As seguintes regras aplicam-se transversalmente a todas as modalidades de apostas do sistema:

### Limites de Valor
*   **Mínimo e Máximo de Aposta:** ⚠️ Não identificado no schema. Não há restrições ativas de limites mínimos ou máximos de valor na inserção de apostas do Jogo do Bicho no banco de dados. Os campos `limite_descarga`, `limite_palpite` e `limite_aceite` existem no cadastro de modalidades (`cad_modalidade`), mas não são validados por triggers/functions no SQL. Quem aplica o limite por palpite e o de venda é o `BilheteRestService` (`validar` e `registrar`); o app só mostra a recusa ([ADR-004](../design-docs/adr/ADR-004-estimativa-e-valor-oficial.md)).

### Horários de Corte / Fechamento de Sorteio
*   **Regra de Corte por Horário:** A trigger `trg_mv_cad_extracao_cria_sorteios` (ao rodar `func_trg_cad_extracao_criar_sorteio()`) impede que sorteios sejam gerados para o próprio dia caso a data atual coincida com o dia do sorteio e a hora do servidor tenha ultrapassado a `hora_limite` da extração (`prxData = now()::date and new.hora_limite < now()::time`). Se isso ocorrer, o sorteio é empurrado para o próximo dia útil ativo daquela extração.
*   *Nota:* O bloqueio de apostas individuais por horário (corte de vendas) não possui regras de validação em triggers de banco para a tabela `mov_jb_sorteio` no schema fornecido.

### Unicidade de Palpites por Bilhete
*   **Apostas Repetidas no Mesmo Bilhete:** ⚠️ Não identificado no schema. Não há chaves de unicidade que impeçam a inserção de palpites duplicados para a mesma modalidade e sorteio num bilhete.
*   *Nota:* Para evitar duplicidades lógicas durante atualizações, a função `func_trg_mv_jb_sorteio_atualiza_palpites()` executa um comando de exclusão (`DELETE`) de todos os palpites anteriores do respectivo `jb_sorteio_id` antes de inserir a nova lista. Além disso, as modalidades invertidas utilizam a instrução `SELECT DISTINCT` ao gerar permutações para evitar a inserção de combinações idênticas geradas a partir de dezenas/dígitos repetidos inseridos na entrada do palpite.

### Lógica de Cálculo de Prêmio e Rateio
*   **Multiplicadores e Cotas Especiais:** O prêmio estimado de uma aposta (`previsao_premio`) é gerado pelo multiplicador padrão da modalidade (`cad_modalidade.multiplicador`) multiplicado pelo valor jogado. No entanto, se o palpite estiver cadastrado e ativo em `cfg_palpite_cotado`, a estimativa de prêmio é multiplicada pela cotação reduzida (`cotacao / 100`).
*   **Valor do palpite (`valor_palpites`):** é o valor de uma aposta numa colocação, não o valor digitado. O backend calcula a partir de `valor_palpite` + `rateado` enviados pelo app (regra completa em `../zooloo/docs/product-specs/dominio.md` § "Valor do palpite"). Ex.: Milhar 1º ao 5º, 2 palpites, R$ 1,00 rateado = total R$ 2,00, `valor_palpites` 0,20, previsão R$ 800.
*   **Rateio entre extrações:** a estimativa do app multiplica o item "por cada" pelas extrações e não multiplica o rateado (R$ 10 em três extrações: R$ 30 ou R$ 10). O valor oficial é o do bilhete. O servidor divide o rateado e põe o centavo que sobra nas primeiras extrações (3,34 + 3,33 + 3,33).
*   **Valor mínimo (A02):** por prêmio (um palpite em uma colocação) e por aposta (total do item), configurados por modalidade no painel e conferidos só no servidor. Igual ao mínimo passa.
*   **Milhar brinde automática (A08):** só no Jogo do Bicho, com a opção ligada no painel e o bilhete a partir do valor mínimo. O servidor sorteia a milhar, que vale no 1º prêmio da extração que corre primeiro.
*   **Recuperação e repetição:** venda sem resposta só é dada como não registrada quando o backend responde `descartada` (`resolverPendencia`). "Repetir" usa os itens como o backend devolve (inclusive repetidos e com fração de centavo) e mostra os `avisos` antes de incluir; o app não reconstrói prêmio nem compensa centavos.
*   **Lógica de Rateio por Colocação:**
    *   No Jogo do Bicho regular, quando uma aposta é feita abrangendo várias colocações (ex: do 1º ao 5º prêmio, ou do 1º ao 10º prêmio), a apuração do prêmio ganho pelo cliente (`ganhou_premio_total`) é dividida pela quantidade de colocações que dividem o prêmio, utilizando a coluna `qtd_colocacao_premio` da tabela `int_jogo`.
    *   A fórmula matemática aplicada pelo banco para calcular o prêmio do rateio de colocações em `func_trg_mv_sorteio_regular` é:
        $$\text{Prêmio Final} = \frac{\sum_{i=1}^{10} (\text{Prêmio Colocação } i \text{ se ganhou e jogou})}{\text{ijogo.qtd\_colocacao\_premio}}$$
    *   Para Quininha (`QUI`), Seninha (`SEN`) e Lotinha (`LOT`), a apuração na trigger (`func_trg_mv_sorteio_qui_sen` e `func_trg_mv_sorteio_lotinha`) soma as premiações das colocações ganhas sem efetuar a divisão pela quantidade de colocações (não há rateio de colocação para esses jogos).
*   **Limitação Financeira na Milhar Instantânea (`MINST`):**
    *   A função `func_sorteio_milhar_instanaea` executa um loop gerando resultados aleatórios. Se os resultados simulados resultarem em um prêmio total diário que estoure o limite de segurança configurado na extração (`limite_min_sorteio_diario` ou `limite_min_sorteio_colocacao_diario`), o sorteio simulado é anulado e recalculado repetidamente até que seja sorteado um resultado que se enquadre nos limites financeiros do caixa.
