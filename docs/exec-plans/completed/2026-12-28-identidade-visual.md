---
created: 2026-12-28
updated: 2026-12-29
fase: identidade visual
status: concluido
branch: identidade-visual
tags: [tarefa, status/concluido, visual]
---

# Identidade visual Zooloo: app

> **Para agentes:** executar tarefa a tarefa com `superpowers:executing-plans` ou `superpowers:subagent-driven-development`.

**Objetivo:** aplicar a identidade visual em todas as telas do app, em claro e escuro, sem mudar fluxo, regra ou contrato.

**Abordagem:** uma paleta com os mesmos nomes nos dois temas e uma fábrica de estilos (`criarEstilos`) que escolhe a paleta ativa.
Cada tela é convertida uma vez só. Enquanto houver tela antiga, `colors.ts` continua existindo; ele sai na tarefa 11.

**Stack:** Expo SDK 54, React Native 0.81, TypeScript strict, Jest. Dependências novas: `react-native-svg` 15.12.1 e as fontes
`@expo-google-fonts/lexend` e `@expo-google-fonts/onest`.

**Especificação:** `../zooloo/docs/design-docs/2026-12-28-identidade-visual.md` — cores, fontes, medidas e decisões. Pranchas em
`../zooloo/docs/references/identidade-visual/`, copiadas pela tarefa 1 do plano irmão
`../zooloo/docs/exec-plans/completed/2026-12-28-identidade-visual.md`.

## Escopo

- Entra: todas as telas de `app/`, componentes, ícone, splash, nome exibido, fontes e a escolha de tema em Ajustes.
- Fica fora: impressão térmica (módulo `zooloo-printer` e `utils/comprovante.ts`), animação e sons da revelação, grade de bichos no
  palpite (A80) e qualquer chamada REST nova.

## Ordem

Começa depois da fase 2 do painel. O painel é dono das fases 1, 2 e 7.

| Fase | Tarefas | Portão |
|---|---|---|
| 3 | 1 a 3 — base | `npm run check` |
| 4 | 4 a 6 — telas desenhadas | **Aprovação do dono**, com capturas ao lado das pranchas |
| 5 | 7 e 8 — venda | `npm run check` e jornada Maestro |
| 6 | 9 a 11 — demais telas | `npm run check` |
| 7 | 12 — conferência e APK | ok do dono para publicar |

## Restrições

- `testID`, textos de aviso e ordem dos passos da venda não mudam. Exceções de texto: "JB Zooloo" e os subtítulos da Home na prancha.
- Nenhuma cor literal em `app/` e `components/` (o lint já barra).
- Peso de fonte pela família (`Onest_600SemiBold`), nunca por `fontWeight`: o Android falsifica o negrito.
- Texto mínimo de 14 px. Exceções: cupom e cartas pequenas da revelação. Toque mínimo de 44 px.
- Data de venda, sorteio e relatório continua vindo do servidor. A data das casas é só decorativa.
- Gates de cobertura do `package.json` não baixam.
- Pacote `com.anonymous.appzooloo`, `slug` e `scheme` não mudam. `android/` é gerado: mudança nativa só por `app.json` ou `plugins/`.
- Um commit por fase, na branch `identidade-visual`.

## Pontos de atenção

Situações que as pranchas não mostram. Cada uma tem teste ou conferência na tarefa indicada.

1. Maquineta fica ligada na Home e vira o dia: a data das casas precisa mudar quando o app volta ao primeiro plano (tarefa 5).
2. Banca com número ímpar de jogos, ou com o JB desligado: a grade não pode quebrar nem deixar o card principal vazio (tarefa 5).
3. Falha ao ler a preferência de tema: o app abre em Automático e nunca fica preso no splash (tarefa 2).
4. Trocar o tema com o calendário já aberto: o `react-native-calendars` guarda o tema antigo (tarefa 7).
5. Fonte do sistema ampliada e tela de 360×640: botão, abas e casas não podem cortar texto (tarefas 3, 5 e 12).

## Critérios de aceite

- [x] Splash, login, terminal, Home e revelação fiéis às pranchas, com as diferenças listadas nas decisões
- [x] Todas as telas legíveis em claro e escuro, no Galaxy A71 e em 360×640
- [x] Automático, Claro e Escuro funcionam e sobrevivem a fechar o app
- [x] Nenhum uso de `colors.ts` nem de `fontWeight` fora do cupom
- [ ] Jornada Maestro passa (A84)
- [x] Cupom, QR e recibos iguais aos de antes
- [x] Dono aprovou a fase 4 e autorizou a publicação
- [x] `npm run check` verde

---

## Fase 3 — base

### Tarefa 1: dependências, fontes, ícone, splash e nome

**Arquivos**
- Alterar: `package.json`, `app.json`, `plugins/withZoolooAndroidTheme.js`, `assets/styles/fontFamily.ts`
- Substituir: `assets/images/{icon,favicon,splash-icon,android-icon-foreground,android-icon-background,android-icon-monochrome}.png`
- Criar: `assets/images/splash-icon-escuro.png`, `assets/fonts/LICENCAS.md`
- Teste: `__tests__/scripts/appConfig.test.ts`

**Entrega:** `fontFamily = { titulo: 'Lexend_600SemiBold', texto: 'Onest_400Regular', medio: 'Onest_500Medium', forte: 'Onest_600SemiBold' }`.
As chaves antigas `regular`, `medium` e `bold` apontam para `texto`, `medio` e `titulo` até a tarefa 6.

- [x] Criar a branch `identidade-visual`. Rodar
      `npx expo install react-native-svg @expo-google-fonts/lexend @expo-google-fonts/onest`.
- [x] Escrever o teste e vê-lo falhar. Sobre `app.json`: `name` é `Zooloo`; `slug` e `android.package` iguais aos de hoje;
      `userInterfaceStyle` é `automatic`; o splash usa `#FAF7F2` e, no escuro, `#0B1D2C`; os quatro `.ttf` citados no plugin
      `expo-font` existem em disco.
- [x] Embutir os quatro TTF pelo plugin `expo-font`: não há carregamento em tempo de execução nem tela sem fonte.
- [x] Gerar os PNGs dos SVGs das pranchas `Icone` e `Splash-*`: ícone 1024 px sobre `#16324A`; no Android, símbolo a 44% da arte, fundo
      liso e versão de uma cor; splash com o Z em 150 dp; favicon com o Z cheio.
- [x] No plugin de tema, trocar o `parent` para `Theme.AppCompat.DayNight.NoActionBar` e corrigir o comentário: avisos nativos
      (`Alert`) passam a seguir o tema.
- [x] Rodar `npx expo prebuild --platform android` e instalar um build debug no A71. O app novo exige APK novo: Metro sozinho não basta.

### Tarefa 2: paleta, estilos por tema e preferência

**Arquivos**
- Criar: `assets/styles/cores.ts`, `assets/styles/tipografia.ts`, `hooks/use-tema.ts`, `services/preferenciaTema.ts`
- Alterar: `app/_layout.tsx`, `assets/styles/colors.ts`
- Teste: `__tests__/styles/cores.test.ts`, `__tests__/hooks/use-tema.test.tsx`, `__tests__/services/preferenciaTema.test.ts`

**Interfaces**

```ts
// assets/styles/cores.ts — nomes da coluna "Token no app" da especificação, mais:
// botaoDesativado, botaoDesativadoTexto (mudam com o tema);
// veu, branco, preto, whatsapp, cupom e revelacao (iguais nos dois temas, valores atuais de colors.ts)
export const coresClaras: Cores;
export const coresEscuras: Cores;

// assets/styles/tipografia.ts — estilos prontos, sem cor
export const tipografia: Record<'destaque' | 'titulo' | 'secao' | 'valor' | 'texto' | 'rotulo' | 'apoio', TextStyle>;

// hooks/use-tema.ts
export function useTema(): { cores: Cores; escuro: boolean };
export function criarEstilos<T extends StyleSheet.NamedStyles<T>>(fabrica: (cores: Cores) => T): () => T;

// services/preferenciaTema.ts
export type PreferenciaTema = 'automatico' | 'claro' | 'escuro';
export function carregarPreferenciaTema(): Promise<PreferenciaTema>;
export function aplicarPreferenciaTema(p: PreferenciaTema): void;
export function salvarPreferenciaTema(p: PreferenciaTema): Promise<void>;
```

Uso nas telas: `const useStyles = criarEstilos((cores) => ({ … }))` no módulo e `const styles = useStyles()` no componente. A fábrica
roda no máximo uma vez por tema. `botaoDesativado`: `#E6DFD3` / `#1E3D56`; texto `#5A6874` / `#94A3B8`.

`aplicarPreferenciaTema` chama `Appearance.setColorScheme('light' | 'dark' | null)`. O `useColorScheme` já reflete a escolha, então não
há contexto novo. Android anterior ao 10 não tem tema do sistema: ali Automático fica claro.

- [x] Escrever os testes e vê-los falhar:
  - `cores`: os dois temas têm as mesmas chaves; contraste de pelo menos 4,5 para `texto`, `textoApoio` e `link` sobre `fundo` e
    `superficie`, e para `botaoTexto`/`botao`, `destaqueTexto`/`destaque`, `sucesso`/`sucessoFundo`, `alerta`/`alertaFundo`, `erro`/`erroFundo`,
    `erroTexto`/`erro` e `abaAtivaTexto`/`abaAtiva`; pelo menos 3 para `bordaCampo` sobre `superficie`;
  - `criarEstilos`: devolve o mesmo objeto em dois renders do mesmo tema e cores diferentes ao trocar de tema;
  - preferência: sem valor, valor desconhecido ou leitura que falha devolvem `'automatico'`; salvar e carregar devolve o mesmo valor;
    aplicar `'automatico'` chama `setColorScheme(null)`.
- [x] Implementar. A chave no AsyncStorage é do aparelho, não do operador: sair da conta não a apaga.
- [x] Em `_layout.tsx`, aplicar a preferência antes de esconder o splash. Falha não bloqueia a abertura.
- [x] Rodar os três testes: passam.

### Tarefa 3: componentes base

**Arquivos**
- Criar: `components/ui/{icone,logotipo,casas,botao,campo}.tsx`, `components/ui/cabecalho.ts`
- Alterar: `components/ui/screen.tsx`, `components/ui/tab-bar-background.tsx`, `hooks/use-system-bars.ts`,
  `plugins/withZoolooAndroidTheme.js`
- Apagar (sobras do template do Expo, sem uso em tela): `components/{hello-wave,parallax-scroll-view,themed-text,themed-view}.tsx`,
  `components/ui/{collapsible,icon-symbol,icon-symbol.ios}.tsx`, `constants/{theme,system-bars}.ts`, `hooks/use-theme-color.ts` e
  `assets/images/{partial-react-logo,react-logo,react-logo@2x,react-logo@3x}.png`
- Teste: `__tests__/components/ui.test.tsx`

**Interfaces**

```ts
export type NomeIcone = 'inicio' | 'bilhetes' | 'ajustes' | 'menu' | 'bicho' | 'cartela' | 'instantanea' | 'caixa' | 'cadastros'
  | 'relatorios' | 'ler-qr' | 'imprimir' | 'compartilhar' | 'repetir' | 'voltar' | 'sair' | 'fechar' | 'sucesso' | 'alerta' | 'erro';
Icone(p: { nome: NomeIcone; tamanho?: number; cor?: string })          // padrão: 24 e cores.texto; escondido do leitor de tela
Logotipo(p: { largura: number; sobreEscuro?: boolean })                 // rótulo "Zooloo"
Simbolo(p: { tamanho: number; sobreEscuro?: boolean })                  // exportado por logotipo.tsx
Casas(p: { valores: string[]; tamanho?: number; sobreEscuro?: boolean; rotulo: string; contorno?: number })
  // última casa em destaque; as primeiras `contorno` casas só com borda; `rotulo` é lido no lugar dos dígitos soltos
Botao(p: { titulo: string; onPress: () => void; variante?: 'principal' | 'contorno' | 'suave' | 'perigo'; icone?: ReactNode;
  carregando?: boolean; textoCarregando?: string; disabled?: boolean; testID?: string; accessibilityLabel?: string })
Campo(p: TextInputProps & { rotulo: string; erro?: string; acao?: ReactNode })
useOpcoesCabecalho(): NativeStackNavigationOptions                       // fundo `fundo`, texto `texto`, título Lexend, sem sombra
```

- [x] Escrever os testes e vê-los falhar: `Botao` não dispara desativado nem carregando e informa `busy`; `Campo` liga rótulo e erro ao
      `TextInput` e repassa `ref`; `Casas` com quatro valores destaca só a última e expõe o `rotulo`; `Screen` pinta as faixas com `cores.fundo`
      e usa ícones escuros no claro e claros no escuro; `systemBarColor` ainda pode ser trocada pela tela.
- [x] Implementar com altura mínima (`minHeight: 54`), não fixa, para aceitar fonte ampliada.
- [x] A faixa inferior deixa de ser preta: `cores.fundo` nas telas e `cores.superficie` sob as abas.
- [x] Apagar as sobras e os testes delas; atualizar a lista de cobertura em `ARCHITECTURE.md`.
- [x] `npm run check` verde. Commit da fase.

---

## Fase 4 — telas desenhadas

### Conversão das telas (vale das tarefas 4 a 10)

Cada arquivo com `StyleSheet.create` passa a `criarEstilos`, usa `Botao`, `Campo` e `tipografia`, e troca as cores por papel:

| Antes | Depois |
|---|---|
| `brand.primary`, `blue[600]` em fundo de botão ou opção escolhida; branco sobre eles | `botao`; `botaoTexto` |
| `blue[*]` em ícone ou texto de ação | `link` |
| `blue[50]`, `blue[100]`, `gray[100]` em fundo | `superficieApoio` |
| `background.screen`, `gray[50]` | `fundo` |
| `white`, `background.card`, `background.input` em fundo | `superficie` |
| `gray[700]` a `[900]`, `text.title`, `text.label`, `text.body` | `texto` |
| `gray[400]` a `[600]`, `text.muted`, `text.secondary`, `text.placeholder` | `textoApoio` |
| `border.*`, `gray[200]`, `gray[300]`, `blue[200]` | `bordaCampo` em campo; `borda` no resto |
| `red`, `danger` / `green`, `success` / `yellow` | `erro` / `sucesso` / `alerta`, com o fundo de mesmo nome |
| `overlay.*` | `veu` |

Sombras saem. Ícone que existe entre os vinte usa `Icone`; os outros usam a versão cheia do Ionicons. Laranja só em uma coisa por bloco.

### Tarefa 4: login e terminal

**Arquivos**
- Alterar: `app/login.tsx`, `app/terminal.tsx`, `components/AtualizacaoBanner.tsx`, `components/ui/screen.tsx`
- Teste: testes existentes das duas telas

- [x] Login: topo `marcaTopo` com 264 px, cantos inferiores de 40 px e logotipo de 286 px. "Bem-vindo", campos e botão conforme a prancha.
      A engrenagem vira o ícone `ajustes`, com o mesmo `testID` e rótulo. A barra de status usa a cor do topo, com ícones claros.
- [x] Com o teclado aberto em 360×640, os dois campos e "Entrar" ficam alcançáveis pela rolagem.
- [x] Terminal: bloco de marca de 200 px com quatro casas, serial em destaque, "Copiar serial" e "Voltar ao login". "Copiado!",
      "Indisponível" e o carregamento continuam.
- [x] Testes existentes passam sem mudar as asserções de comportamento.

### Tarefa 5: Home, abas, menu e avisos

**Arquivos**
- Criar: `utils/casasDaData.ts`
- Alterar: `app/(tabs)/index.tsx`, `app/(tabs)/_layout.tsx`, `components/{MenuPrincipal,AvisosBanca,IndicadorConexao}.tsx`, `constants/menu-itens.ts`
- Teste: `__tests__/utils/casasDaData.test.ts`, `__tests__/app/home.test.tsx`, `__tests__/app/abas.test.tsx`

**Interface:** `casasDaData(data: Date): string[]`, na hora local do aparelho.

- [x] Escrever os testes e vê-los falhar:

```ts
expect(casasDaData(new Date(2026, 11, 28))).toEqual(['2', '8', '1', '2']);
expect(casasDaData(new Date(2027, 0, 5))).toEqual(['0', '5', '0', '1']);
```

  Na Home: o card do JB mostra "JB Zooloo" e o rótulo "Hoje, 28 de dezembro"; ao voltar do segundo plano no dia seguinte, passa a
  "Hoje, 29 de dezembro"; sem o jogo 1 na lista, não há card principal e os demais aparecem; com três jogos na grade, todos aparecem; sem
  resposta do backend, mostra só "JB Zooloo".
- [x] Card principal: fundo `marca`, raio 28, nome em Lexend 27, subtítulo, `Simbolo` de 128 px com `sobreEscuro` e `Casas` de 50 px. A data é
      relida ao focar a tela e quando o `AppState` volta a `active`. Trocar também o nome de reserva `JOGO_DO_BICHO` e os textos
      "Jogo do Bicho" dos testes.
- [x] Demais jogos em duas colunas, raio 24. Subtítulo da instantânea: "Sorteio na hora". `testID` `jogo-<sigla>` mantidos.
- [x] A tela inteira rola. Conexão, atualização, avisos da banca e venda pendente ficam entre a saudação e o card principal. O aviso
      de venda pendente usa `erro`, não laranja.
- [x] Abas: ícones próprios, pílula de 58 px na aba ativa, texto de 14 px, faixa inferior em `superficie`. Menu e avisos seguem o tema.
- [x] Rodar os testes: passam.

### Tarefa 6: revelação da instantânea

**Arquivos**
- Alterar: `components/revelacao/{CartaResultado,RevelacaoInstantanea,ChuvaMoedas,Vagalumes}.tsx`, `assets/styles/{cores,fontFamily}.ts`
- Teste: `__tests__/components/revelacao/CartaResultado.test.tsx`

- [x] Ajustar os testes e vê-los falhar: na carta grande, o número aparece em quatro casas; os dígitos fora de `marcado` (quando houver
      algum marcado) ficam só com contorno; a última casa é laranja; o selo mostra "Premiado"; número inválido continua em texto.
- [x] Carta grande: bicho, "07 · Carneiro" em Lexend, casas de 36 px que cabem nos 200 px da carta e selo `#16324A`. Os dígitos rolam dentro das
      casas com os mesmos tempos. Carta pequena: só cores e fonte.
- [x] Botões em pílula com fundo `#C7D8E2` e texto `#0E2231`. Rótulos iguais aos de hoje, inclusive "Ver pule".
- [x] Não mudar `useRevelacao.ts`, `efeitos.ts`, `utils/revelacaoInstantanea.ts` nem o modo leve. Remover as chaves antigas de `fontFamily`.
- [x] Testes passam. `npm run check` verde. Commit da fase.

### Portão 2 — aprovação do dono

- [x] Capturar splash, login, terminal, Home e revelação (perdedora e premiada), em claro e escuro, no Galaxy A71 e num emulador
      de 360×640, ao lado das pranchas. Não há emulador criado nesta máquina: pedir autorização para baixar a imagem do Android.
- [x] Conferir a troca de tema do aparelho com o app aberto e um `Alert` no escuro.
- [x] Apresentar e **parar até a resposta**. Registrar no log o que foi aprovado e o que mudou.

---

## Fase 5 — venda

### Tarefa 7: montagem da aposta

**Arquivos**
- Alterar: `app/aposta/{_layout,modalidades,palpites,premios,dezenas}.tsx`, `components/aposta/{GradeDezenas,LoteDezenasModal,SeletorDataSorteio,SeletorModalidadeDezenas}.tsx`,
  `components/SeletorFaixaDatas.tsx`, `utils/datasSorteio.ts`
- Teste: testes existentes dessas telas e `__tests__/utils/datasSorteio.test.ts`

- [x] `montarMarkedDates(datas, selecionada, corSelecionada: string)`: o utilitário deixa de importar cor. Ajustar o teste antes.
- [x] Os dois calendários recebem tema pela paleta e `key={escuro ? 'escuro' : 'claro'}`. Teste: trocar o tema com o calendário aberto muda a cor
      do fundo.
- [x] Converter as telas. Palpites e dezenas escolhidas usam `botao`; o laranja fica para o total ou o valor em foco. Dezena
      escolhida se distingue também por peso ou forma, não só pela cor.
- [x] Os gates de 90% continuam verdes, sem mudar asserção de regra, valor ou envio.

### Tarefa 8: carrinho, pagamento e pule

**Arquivos**
- Alterar: `app/aposta/preview.tsx`, `components/aposta/{EscolherPagamento,AguardandoPix}.tsx`, `components/{PuleTermica,QrCodeView}.tsx`
- Teste: testes existentes, incluindo `preview-valores.test.tsx`

- [x] Converter. Em `PuleTermica`, só cabeçalho e botões mudam; o cupom mantém papel claro, fonte e medidas nos dois temas.
- [x] QR do bilhete: preto sobre branco com margem nos dois temas. O do Pix é desenhado pela página do checkout, no navegador, fora do app.
- [ ] Ler os dois QR com outro aparelho, com o app no escuro. Até aqui, só o do bilhete, lido por programa nas capturas de tela (A84).
- [x] Comparar a imagem compartilhada do cupom antes e depois: igual.
- [ ] Rodar `maestro test .maestro/venda.yaml` no A71 com operador de homologação (A84).
- [x] `npm run check` verde. Commit da fase.

---

## Fase 6 — demais telas

### Tarefa 9: bilhetes e resultados

**Arquivos**
- Alterar: `app/(tabs)/bilhetes.tsx`, `app/bilhete/{_layout,[id],ler}.tsx`, `app/bilhete/pagar/[id].tsx`, `app/relatorios/resultados.tsx`
- Teste: testes existentes dessas telas

- [x] Converter. Situação do bilhete sempre com texto, não só cor. A leitura por câmera mantém o fundo escuro.
- [x] Resultados: o primeiro prêmio de cada sorteio do JB mostra o bicho do grupo sobre círculo `#C7D8E2` e o número em `Casas`. Usar
      `IMAGEM_BICHO`; sem grupo ou sem imagem, fica o texto de hoje. Os demais prêmios seguem em linhas. Nos jogos de dezenas, sem bicho.
- [x] Teste: resultado com grupo mostra a imagem; sem grupo, não quebra; texto impresso e compartilhado não muda.

### Tarefa 10: relatórios, coleta, conta e ajustes

**Arquivos**
- Alterar: `app/relatorios/{_layout,fechamento}.tsx`, `components/relatorio/RelatorioBase.tsx`, `app/coleta/{_layout,index,lancamento,lancamentos,lote}.tsx`,
  `app/conta/{_layout,diagnostico,perfil,senha}.tsx`, `app/atualizar.tsx`, `app/(tabs)/configuracoes.tsx`
- Teste: testes existentes e `__tests__/app/configuracoes.test.tsx`

- [x] Converter. Dinheiro em `tipografia.valor`, com algarismos tabulares e alinhado à direita nas listas. Sem bicho nestas telas.
- [x] Ajustes ganha "Aparência" no topo, com Automático, Claro e Escuro, no mesmo formato das escolhas da impressora e `testID`
      `tema-automatico`, `tema-claro`, `tema-escuro`. Vale na hora.
- [x] Teste: tocar em Escuro aplica e salva; reabrir a tela mostra Escuro marcado; se salvar falhar, avisa e mantém a escolha
      na sessão.

### Tarefa 11: retirar o sistema antigo

**Arquivos**
- Apagar: `assets/styles/colors.ts`
- Alterar: `eslint.config.js`, `__tests__/scripts/regrasLint.test.ts`, `AGENTS.md`, `docs/design-docs/golden-principles.md`, `ARCHITECTURE.md`

- [x] Escrever o teste de lint e vê-lo falhar: `fontWeight` em `app/` e `components/` é erro; em `components/PuleTermica.tsx` é permitido; a mensagem de
      cor literal aponta para `cores.ts`.
- [x] Conferir que `grep -rn "styles/colors" app components hooks constants utils __tests__` não acha nada e apagar o arquivo.
- [x] Atualizar os três documentos: paleta em `cores.ts`, `criarEstilos` obrigatório, peso pela família da fonte.
- [x] `npm run check` verde. Commit da fase.

---

## Fase 7 — fechamento

### Tarefa 12: conferência e APK

- [x] Percorrer todas as telas no A71 e em 360×640, em claro e escuro, e com a fonte do sistema no máximo. Anotar no log a lista com
      ok ou o ajuste feito.
- [ ] Repetir a jornada Maestro (A84).
- [x] Conferir venda, segunda via digital, cancelamento e consulta de prêmio com operador de homologação.
- [x] Atualizar por cima, sem desinstalar: a sessão continua.
- [ ] Atualizar por cima com venda pendente (A84).
- [x] Subir `versionCode` para 7 (o 6 já está publicado) e gerar o APK pelo roteiro do `ARCHITECTURE.md`. Publicar só com o ok do dono, junto com a tarefa 9 do painel.
- [x] Mover o plano para `completed/`, atualizar README, `roadmap.md`, `QUALITY_SCORE.md` (Design system) e `tech-debt.md`.

**Não coberto:** maquineta CloudPOS real (não há aparelho). O 360×640 confere tamanho, não desempenho nem impressão. Fica para a R3.

**Como voltar atrás:** o Android não instala `versionCode` menor. Se for preciso, gerar um APK do commit anterior com `versionCode` 8.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[fluxo-app]]

## Log de progresso

- 2026-12-28 — Plano criado. Decisões Q1 a Q18 fechadas com o dono do produto. Execução não iniciada.
- 2026-12-28 — Tarefa 1 pronta, sem commit (o commit é um por fase). Build debug instalado no A71 por cima do anterior, sem perder os dados.
  Conferido no aparelho, que está no tema escuro: splash, nome, ícone e as quatro fontes (prova temporária na tela de login, desfeita). Decisões:
  - `icon.png` segue a prancha (símbolo em 62% da arte); os 44% valem só para o ícone adaptativo do Android.
  - Os PNGs do Android têm 1024 px. O favicon tem o Z cheio, porque o navegador o mostra em 16 px.
  - Os campos de Lançar coleta e Coleta em lote não definiam cor: com o tema seguindo o aparelho, o texto digitado ficaria branco sobre branco.
    Receberam `colors.text.body`.
  - Até a tarefa 11, um aparelho no escuro mostra mistura: menu lateral e avisos escuros, telas ainda claras. Não publicar antes disso.
  - Falta conferir no aparelho: splash claro e ícone temático (monocromático).
- 2026-12-28 — Tarefa 2 pronta, sem commit. Conferido no A71 com uma prova temporária no login (desfeita): a troca é imediata, os avisos nativos
  acompanham, Automático volta ao tema do aparelho e "Claro" continua depois de fechar o app. Decisões:
  - As barras do sistema (`constants/system-bars.ts`) passaram para a tarefa 3: trocar só a cor da raiz agora deixaria ícones escuros sobre a
    faixa preta que as telas ainda pintam.
  - As cores do cupom e da revelação moram em `cores.ts`; `colors.ts` só as repassa até sair, na tarefa 11.
  - `Screen` e as telas atuais não usam a paleta nova ainda. A escolha em Ajustes chega com a tela, na tarefa dela.
  - Limite do Android: o splash segue o tema do aparelho, não a escolha do app, porque aparece antes de o app rodar.
- 2026-12-28 — Tarefa 3 pronta; commit da fase 3. Componentes conferidos no A71 em claro e escuro, com uma galeria temporária (desfeita). Decisões:
  - `systemBarColor` troca só a faixa de cima. A de baixo é sempre `fundo`, e os botões do Android seguem essa faixa; por isso
    `useSystemBars` não tem mais parâmetros e `constants/system-bars.ts` saiu. `styleBarBottom` também saiu: só repetia o preto.
  - O React Native religa o contraste da barra de navegação ao criar a Activity, e o Android pintava um véu sobre a faixa. O plugin
    de tema agora o desliga na `MainActivity`. Exige APK novo.
  - Texto do botão em 15/20 e do campo em 16, como na tabela da especificação; as pranchas das telas usam 17.
  - Casas fora de bloco de marca usam `botao`/`botaoTexto`: igual à prancha no claro e legível no escuro.
  - `Simbolo` abaixo de 32 px vira o Z cheio, como manda a especificação.
  - `expo-symbols` saiu do `package.json`: só as sobras do template o usavam.
  - Até a conversão de cada tela (tarefas 4 a 10), quem não define fundo próprio fica com texto escuro sobre fundo escuro no tema escuro.
- 2026-12-28 — Tarefa 4 pronta, sem commit (o commit é um por fase). Login e terminal conferidos no A71 em claro e escuro, e em 360×640 simulado
  no mesmo aparelho. Decisões:
  - Com edge-to-edge o `adjustResize` do manifest não encolhe a janela: o teclado cobria "Entrar" sem deixar rolar, e o mesmo valia para as
    outras telas de digitação. O `Screen` agora desconta a altura do teclado no Android. Conferir palpites, prêmios, dezenas, leitura de
    bilhete, coleta e senha na conversão de cada uma. `LoteDezenasModal` é um `Modal`, fora do `Screen`: tratar na tarefa 7.
  - O topo do login tem 264 px, mas no máximo 32% da altura da tela: em 360×640 tudo cabe sem rolar.
  - Títulos nos tamanhos da especificação (28 no login, 20 no terminal); as pranchas usam 27 e 22.
  - Recriar a Activity com o app aberto quebra a navegação (A81). A lógica de rota é anterior a este plano, mas o erro não foi testado na versão antiga. Não corrigido aqui.
- 2026-12-28 — Tarefa 5 pronta, sem commit. Home, abas, menu e avisos vistos no A71 em claro e escuro e em 360×640 simulado, com sessão e
  jogos de exemplo postos no código só para a prova e retirados depois; sem login real. Decisões:
  - No card principal o nome fica ao lado do Z, não sob ele: em 360 px de largura a posição fixa da prancha sobreporia o texto.
  - Os cards têm altura mínima (232 e 142 px), não fixa, para crescer com a fonte do aparelho. O rótulo da aba para em 1,2 vez.
  - Com três jogos na grade, o último ocupa uma coluna e não estica.
  - No menu, só "Caixa" tem ícone próprio; os outros usam o Ionicons cheio.
- 2026-12-28 — Tarefa 6 pronta, sem commit: espera a aprovação do dono (portão 2). Revelação vista no A71 com um sorteio de exemplo posto no
  código só para a prova: premiada, perdedora, modos A e C. Decisões:
  - A carta tem casas próprias, e não o componente `Casas`: as cores não mudam com o tema e os dígitos rolam dentro delas.
  - O ciano saiu; "Pular" e o apoio usam o azul-claro dos botões. A placa "1º PRÊMIO" virou pílula azul e subiu para o topo: em
    360×640 ela cobria a carta.
  - Rolando, o número fica fora do leitor de tela; parado, é lido inteiro.
  - Trocar o tema com o app aberto deixava a pílula da aba ativa com a cor do tema anterior, e o texto sumia. O botão da aba agora é
    recriado na troca. A causa na biblioteca não foi isolada.
  - Portão 2: 360×640 foi simulado no próprio A71; nenhum emulador foi baixado. O `Alert` no escuro é o do Android, cinza e legível.
  - No tema claro, as faixas da barra de status e dos botões ficam claras em volta da floresta; a prancha mostra a floresta na tela toda.
    A cor delas vem do `Screen` de `app/aposta/preview.tsx` (tarefa 7).
- 2026-12-28 — Portão 2: o dono aprovou a fase 4 como apresentada, sem pedir mudança. As faixas claras em volta da revelação ficam para a
  tarefa 7. A captura do splash claro não foi repetida neste portão, e o 360×640 foi simulado no A71, sem emulador.
- 2026-12-29 — Tarefa 7 pronta, sem commit (o commit é o da fase 5, no fim da tarefa 8). Modalidades, palpites, prêmios, cartela, lote e os
  dois calendários vistos no A71 com dados de exemplo postos no código só para a prova, sem rede e sem venda real; claro e escuro
  alternados entre as telas, e 360×640 simulado com o teclado aberto. Decisões:
  - Na cartela, só a dezena marcada tem círculo, e o número dela é mais grosso. Sem uma borda (invisível) o Android desenhava um quadrado.
  - Os prêmios de 1 a 10 viraram casas arredondadas: o círculo saía achatado no aparelho.
  - O laranja marca o Total Estimado, a quantidade no carrinho e o aviso de palpite cotado (cor de alerta).
  - "Próximo" não fica mais cinza sem palpite: ele já era tocável e explica o que falta.
  - `BotaoCarrinho` (cabeçalho de modalidades e cartela) e `useCalendario` (tema dos dois calendários) são novos, para não repetir código.
  - Em prêmios e na cartela, tocar num botão com o teclado aberto agora vale no primeiro toque. O cartão do lote rola.
  - As faixas claras em volta da revelação ficam. O React Native copia a cor dos ícones da barra de status só quando a janela (`Modal`)
    abre: com a floresta atrás do relógio, os ícones brancos continuavam no pule e sumiam no fundo claro. A faixa dos botões é do Android.
    Só sai se a revelação deixar de ser um `Modal`; decidir na tarefa 8.
- 2026-12-29 — Tarefa 8 pronta. Carrinho, escolha de pagamento, espera do Pix, venda pendente e pule vistos no A71 em claro e escuro, e o
  carrinho e o pagamento em 360×640 simulado, com dados de exemplo e sem rede: nenhuma venda foi enviada. Decisões:
  - A imagem compartilhada do cupom (1ª e 2ª via) saiu idêntica byte a byte à de antes. Para isso o cabeçalho do comprovante mantém 61 px
    de altura: com outra, o cupom muda de posição em fração de pixel e as bordas dos módulos do QR variam 1 px.
  - "Compartilhar no WhatsApp" perdeu o fundo verde: branco sobre `#25D366` não tem contraste. O logotipo do WhatsApp ficou no botão.
  - O aviso de venda pendente usa o fundo de erro, como na Home, e os botões dele ficam um embaixo do outro.
  - As faixas claras em volta da revelação ficam: tirá-las exige a revelação fora do `Modal`, uma mudança no fim da venda que não compensa
    pelo acabamento.
  - Pendente da fase 5: a jornada Maestro (não está instalada aqui, pede a senha de um operador e apaga os dados do app no aparelho) e a
    leitura dos QR com outro aparelho. Fazer antes da publicação; a tarefa 12 já repete a jornada.
- 2026-12-29 — Tarefas 9, 10 e 11 prontas; commit da fase 6. Bilhetes, resultados, relatórios, coleta, conta, atualização e Ajustes vistos no A71
  com dados de exemplo e sem rede, parte em claro e parte em escuro, e em 360×640 simulado: nenhuma venda, cancelamento, pagamento ou
  lançamento foi enviado. Decisões:
  - Os recibos compartilhados (resultados, 2 tipos, e pagamento de prêmio) saíram idênticos byte a byte aos de antes. Os de resultados são
    desenhados por `CupomResultados`, fora da área visível: a tela mostra os cards com o bicho.
  - `CupomResultados` é a segunda exceção à regra de `fontWeight`, além da `PuleTermica`, porque também é cupom.
  - `Opcao` (escolha única) e `ErroComRepetir` são novos, para não repetir o mesmo bloco em nove telas.
  - Nas listas o dinheiro usa `tipografia.valor` em tamanho menor (16 a 18 px); só os totais ficam em 24.
  - Aparência fica no topo de Ajustes e rola com a lista. Conferido no aparelho: a troca vale na hora, continua depois de fechar o app, e
    Automático volta ao tema do sistema. Se a escolha não puder ser salva, um aviso diz que ela vale até fechar o app.
  - "Atualizar app" ainda tinha o cabeçalho branco padrão no escuro: recebeu o cabeçalho comum.
  - No rodapé de Ajustes, Desconectar e Imprimir ficam lado a lado: empilhados, tomavam quase metade da área útil em 360×640.
  - `colors.ts` saiu. `docs/design-docs/plano.md` ainda o cita, mas é documento histórico.
  - Não conferido: leitura por câmera com a permissão concedida (só a tela sem permissão, no escuro) e a fonte do sistema ampliada (tarefa 12).
- 2026-12-29 — Tarefa 12 em andamento.
  - Fonte do sistema em 1,3 vez, em 360×640 simulado, em todas as telas de venda, pós-venda, relatórios, coleta, conta, login e terminal, com
    dados de exemplo. Ajustes feitos: em Saldos e Lançamento em lote o nome e o dinheiro quebravam no meio, e agora o valor e os controles descem
    de linha; os totais não separam mais "R$" do número; botões e opções não partem palavra. As demais, ok. Fontes acima de 1,3 não foram vistas.
  - Os recibos compartilhados foram comparados de novo, nos dois temas: iguais aos de antes.
  - Mudar o tamanho da fonte com o app aberto recria a Activity e cai no erro já registrado (A81).
  - O servidor de homologação já anuncia a versão 6 e tem um `zooloo-6.apk` de 28/12, com o visual antigo. Por isso esta versão é a 7.
  - Os APKs 4 e 6 publicados foram assinados com uma chave (SHA-256 `a7019912...`) diferente da keystore desta máquina (`577502f2...`), que
    assinou o 5. O Android recusa atualizar entre chaves: um 7 assinado aqui não instala por cima do 6. O dono decidiu publicar com a chave desta máquina: quem está no 4 ou no 6 desinstala antes.
  - APK 7 release gerado para `https://zooloo.alwaysdata.net` e aberto no A71 (cópia assinada com a chave de debug): login, terminal e
    "Atualizar app", que leu a versão do servidor.
  - Atualização por cima no A71, do debug 5 para o 7: os dados do app ficaram idênticos. Não havia sessão nem venda pendente no aparelho, então
    falta conferir essas duas com um operador.
  - Publicado no alwaysdata com o ok do dono: `zooloo-7.apk` (SHA-256 `13336c49...`), anunciado como versão atual, sem versão mínima.
  - Jornada com operador de homologação no A71, à mão, com a cópia do APK 7 assinada com a chave de debug, contra o alwaysdata:
    - "JB Zooloo" e a data vieram certos na Home.
    - Venda em dinheiro de R$ 1,00 (milhar 1234, 1º prêmio, extração HML TESTE), autenticação 261229D9B0C6. O carrinho esvaziou.
    - Segunda via com os mesmos dados e a marca "2ª VIA"; o detalhe passou a mostrar uma reimpressão.
    - Bilhete cancelado, com motivo. Detalhe e lista mostram CANCELADO.
    - Prêmio só consultado: um bilhete já pago (R$ 7,20) e um a pagar (R$ 18,00). O pagamento não foi confirmado.
    - Instalar o mesmo APK por cima manteve a sessão. Venda pendente não foi testada.
    - Achados: A82 e A83 em `tech-debt.md`.
- 2026-12-29 — Plano encerrado. Ficaram em A84 a jornada Maestro, a leitura dos QR com outro aparelho e a atualização com venda pendente.
  A chave dos APKs 4 e 6 ficou em A85.
