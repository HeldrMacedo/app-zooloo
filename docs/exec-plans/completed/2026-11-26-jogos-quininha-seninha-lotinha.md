---
created: 2026-11-26
updated: 2026-12-01
fase: Fase 4
status: concluido
branch: feat/jogos-dezenas
backend: ../zooloo/docs/exec-plans/completed/2026-12-01-jogos-dezenas.md
tags: [tarefa, status/concluido, venda]
---

# Quininha, Seninha e Lotinha (cartela de dezenas) + home com os 4 jogos

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development ou
> superpowers:executing-plans. Passos com checkbox (`- [ ]`). Depende do plano do backend
> (`../zooloo`, mesmo branch) estar mergeado ou rodando localmente.

**Goal:** o vendedor escolhe Quininha, Seninha ou Lotinha na Home, marca as dezenas numa cartela
(ou gera por Surpresa/Lote), põe no carrinho, escolhe a extração do jogo e imprime o pule.

**Architecture:** um jogo por carrinho (`CarrinhoContext` guarda o `filtro_banca` do carrinho).
Tela única `app/aposta/dezenas.tsx` (rota com `filtroBanca`) com select de modalidade, valor,
possível retorno, `GradeDezenas` e ações Lote / Surpresa / Limpar / OK. Regras puras em
`utils/cartelaDezenas.ts`. O Preview passa `filtro_banca` para datas/extrações e mostra o item
de dezenas sem colocação/rateio. O pule quebra as dezenas na largura da térmica.

**Tech Stack:** Expo SDK 54, RN 0.81, TypeScript strict, Jest + RNTL.

## Decisões (com o usuário, 2026-12-01)

- **Carrinho por jogo:** JB, Quininha, Seninha e Lotinha não se misturam. Ao abrir outro jogo
  com itens no carrinho, aviso ("O carrinho tem N apostas de Quininha. Trocar de jogo esvazia o
  carrinho.") e, confirmando, limpa.
- **Tela da cartela:** ao tocar no jogo abre direto a cartela; select de modalidades na mesma
  tela (rótulo `13 dezenas · paga 4.000x`). Contador `marcadas/necessárias`. Ao completar, novas
  marcações são bloqueadas (toque numa marcada desmarca).
- **Tamanho da cartela por modalidade** (`qtd_dezenas_grade`, admin; padrão 80). Trocar para
  modalidade com cartela menor descarta as dezenas fora dela; com menos dezenas, mantém as
  primeiras marcadas.
- **Possível retorno** = valor × `multiplicador_colocacao_01` (prêmio máximo: quina, sena…).
  Igual à previsão que a trigger grava nesses jogos. Só exibição; exceção registrada em
  `golden-principles.md` §1.
- **Surpresa:** preenche a cartela com N dezenas aleatórias da modalidade.
- **Lote:** modal com modalidade, valor e quantidade (1–99); gera N cartelas aleatórias
  distintas e põe todas no carrinho (respeita o limite de 150).
- **Sem toggle Teclado.** Layout original (não copiar o app legado).
- **Home:** lista de `ModalidadeRestService::jogos` (vale para a banca toda, não por vendedor).

## Fatos do backend (ver plano do backend)

- Quantidade de dezenas da modalidade = `cad_modalidade.multiplicador` (`qtd_dezenas` no `listar`).
- Dezena com 2 dígitos, 01..`qtd_dezenas_grade`, sem repetir; o backend recusa o resto.
- O backend fixa as colocações (QUI/SEN 1º ao 3º; LOT 1º) e cobra a cartela uma vez.
- `SorteioRestService::abertos/datas` aceitam `filtro_banca` (padrão 1).

## Global Constraints

- Imports `@/`; REST só via `apiCall`; cores de `assets/styles/colors.ts`; `StyleSheet.create` local.
- Toque grande para POS: célula da cartela ≥ 48 dp.
- Acessibilidade: cada dezena `accessibilityRole="checkbox"` com `accessibilityState.checked`.
- Cobertura ≥ 90% por arquivo em `app/aposta/dezenas.tsx`, `components/aposta/GradeDezenas.tsx`,
  `components/aposta/LoteDezenasModal.tsx`, `utils/cartelaDezenas.ts` (entrar em `coverageThreshold`).
- `npm run check` verde (node 22 via nvm, ver memória do projeto).

## Review Focus

- Trocar de modalidade com dezenas marcadas além da nova cartela: some, contador correto.
- Valor vazio/zero e OK: alerta, nada vai ao carrinho.
- Lote que estoura 150 itens: alerta antes de adicionar, carrinho intacto.
- Voltar para a Home com venda pendente (ADR-001): não limpa o carrinho nem a pendência.
- Pule com 45 dezenas: nenhuma linha passa de `COLUNAS_CUPOM`.

---

### Task 1: `utils/cartelaDezenas.ts`

**Interfaces (Produces):**

```ts
export const JOGOS_DEZENAS: Record<number, { sigla: 'QUI' | 'SEN' | 'LOT'; nome: string }>;
export const ehJogoDezenas = (filtroBanca: number) => boolean;
export const formatarDezena = (n: number) => string;            // 5 -> '05'
export const alternarDezena = (marcadas: string[], dezena: string, limite: number) => string[]; // ordenadas
export const ajustarAModalidade = (marcadas: string[], qtd: number, grade: number) => string[];
export const sortearDezenas = (qtd: number, grade: number, aleatorio?: () => number) => string[];
export const gerarLote = (qtdCartelas: number, qtd: number, grade: number, aleatorio?: () => number) => string[][];
export const possivelRetorno = (valor: number, premioMaximo: number) => number;
```

- [ ] Testes em `__tests__/utils/cartelaDezenas.test.ts` (com `aleatorio` determinístico):
  alternar marca/desmarca e não passa do limite; `ajustarAModalidade` descarta > grade e corta em
  `qtd`; `sortearDezenas(13, 80)` tem 13 distintas entre `01` e `80`, ordenadas; `gerarLote(3, 5, 25)`
  devolve 3 cartelas distintas; `possivelRetorno(1.5, 4000) === 6000`.
- [ ] Implementar (Fisher–Yates parcial sobre 1..grade). Commit.

### Task 2: tipos, serviço e carrinho por jogo

**Files:** `types/aposta.ts`, `services/apostaService.ts`, `context/CarrinhoContext.tsx`, testes em
`__tests__/services/apostaService.test.ts` e `__tests__/context/`.

- [ ] `Modalidade` ganha `qtd_dezenas?`, `qtd_dezenas_grade?`, `multiplicador_colocacao_01?`;
  `listarModalidades` mapeia os três.
- [ ] `ApostaService.listarJogos(): Promise<JogoDisponivel[]>` (`{ filtro_banca, sigla, nome }`) →
  `ModalidadeRestService::jogos`.
- [ ] `listarExtracoes(data, filtroBanca = 1)` e `listarDatasSorteio(filtroBanca = 1)` mandam `filtro_banca`.
- [ ] `ApostaItem` ganha `filtro_banca: number` (JB = 1). `CarrinhoContext`: `jogo: number | null`
  (filtro do 1º item), `adicionarItens(itens[])` (lote, checa 150 antes de adicionar qualquer um),
  `adicionarItem` recusa item de outro jogo ("O carrinho já tem apostas de outro jogo.").
  `vendaPendente` antiga sem `filtro_banca` → tratar como 1.
- [ ] Ajustar `premios.tsx` para gravar `filtro_banca: 1`. Testes. Commit.

### Task 3: `components/aposta/GradeDezenas.tsx`

Props: `{ grade: number; marcadas: string[]; limite: number; onAlternar(d: string): void; colunas?: number }`.
Grade em `FlatList`/linhas de 5 colunas (80 → 16 linhas), célula quadrada ≥ 48 dp, marcada com
fundo `colors.brand.system` e texto branco; completa a cartela → não marcadas ficam esmaecidas.
- [ ] Testes RNTL: renderiza `grade` células; toque chama `onAlternar('07')`; estado `checked`.
  Commit.

### Task 4: `app/aposta/dezenas.tsx` + `LoteDezenasModal`

- [ ] Usar a skill `frontend-design:frontend-design` para o layout (original, cores dos tokens).
- [ ] Rota com `filtroBanca`; título do header = nome do jogo; carrinho no header com badge e total.
- [ ] Topo: select de modalidade, campo valor (R$), possível retorno, contador `x/N`.
- [ ] Rodapé fixo: Lote, Surpresa, Limpar, OK (OK desabilitado até completar a cartela e ter valor).
- [ ] OK → `adicionarItem({ filtro_banca, modalidade, palpites: marcadas, colocacao_inicial: 1,
  colocacao_final: 1, valor_palpite: valor, total_item: valor, bitT_rateado: true })`, limpa a
  cartela, mantém modalidade e valor, toast "Cartela adicionada".
- [ ] `LoteDezenasModal`: modalidade, valor, quantidade (stepper 1–99); confirma → `gerarLote` →
  `adicionarItens`.
- [ ] Registrar a rota em `app/aposta/_layout.tsx`. Testes da tela (carregar modalidades, marcar,
  surpresa, lote, valor inválido, limite 150). Commit.

### Task 5: Home com os jogos + troca de jogo

- [ ] `app/(tabs)/index.tsx`: cards de `listarJogos()` (fallback: só JB se a chamada falhar).
  JB → `/aposta/modalidades`; outros → `/aposta/dezenas?filtroBanca=N`.
- [ ] Antes de navegar: se `carrinho.jogo` existe e ≠ jogo escolhido, `Alert` de troca; com venda
  pendente, bloqueia com aviso ("Resolva a venda não confirmada no carrinho").
- [ ] Testes. Commit.

### Task 6: Preview e pule

- [ ] Preview: `filtro_banca` do carrinho em `listarDatasSorteio`/`listarExtracoes`; item de
  dezenas mostra `QUI · 13 dezenas` + dezenas, sem colocação/"Por Cada".
- [ ] `utils/comprovante.ts`: `quebrarPalpites(palpites, colunas)` — junta com espaço e quebra em
  linhas ≤ `COLUNAS_CUPOM`; para QUI/SEN/LOT, linha `QUI 13 dezenas` no lugar de `QUI 1 ao 3`.
  `PuleTermica` usa a mesma função. Testes com 45 dezenas. Commit.

### Task 7: Docs e fechamento

- [ ] `regras-jogo.md` (§ Entrada de palpites: cartela), `fluxo-app.md` (§2, §4, §5, §6, pendências),
  `backend-zooloo.md`, `golden-principles.md` §1 (possível retorno), `QUALITY_SCORE.md`.
- [ ] `npm run check` verde; plano para `completed/`.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[regras-jogo]]
- [[fluxo-app]]

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-11-26: plano criado a partir do levantamento de lacunas contra o app legado.
- 2026-12-01: levantamento no `jb` e nas triggers (sem amostras reais de venda; quantidade =
  `multiplicador`; colocações apuradas 1–3 / 1). Decisões com o usuário registradas acima.
  Backend ganha plano próprio em `../zooloo`.
- 2026-12-01: Tasks 1–7 feitas (cartela, surpresa, lote, carrinho de um jogo, Home pelos jogos do
  backend, Preview por jogo, pule com dezenas quebradas, docs). Revisão final sem críticos; menores
  em `tech-debt.md` § Jogos de dezenas. `npm run check`: lint, typecheck e docs verdes; testes com
  1 a 8 timeouts de cache frio por rodada, todos passam isolados. Falta validar no aparelho
  (cartela de 80 numa POS e impressão térmica do pule com 45 dezenas).
