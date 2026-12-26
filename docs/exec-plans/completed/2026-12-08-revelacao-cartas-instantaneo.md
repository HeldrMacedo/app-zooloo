---
created: 2026-12-08
updated: 2026-12-26
fase: Fase 4
status: concluido
branch: feat/revelacao-cartas
tags: [tarefa, status/concluido, venda]
---

# Revelação em cartas do resultado instantâneo — plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development
> (recomendado) ou superpowers:executing-plans para executar tarefa por tarefa. Os passos usam
> checkbox (`- [ ]`).

**Objetivo:** depois da venda instantânea, encenar o resultado que o backend já sorteou como
abertura de cartas (5º ao 1º), conforme o modo escolhido pela banca, e então mostrar o pule.

**Arquitetura:** o backend ganha `cfg_parametros.modo_resultado_instantaneo` (`N`/`C`/`A`),
editado em Parâmetros do Sistema e entregue no item `filtro_banca` 5 de
`ModalidadeRestService::jogos`. No app, um módulo puro (`utils/revelacaoInstantanea.ts`) monta o
roteiro a partir da resposta do `registrar` e descreve as fases de cada carta; um hook roda as
fases com timers; componentes Reanimated desenham a carta; o `preview.tsx` intercala a revelação
entre o sucesso da venda e o `PuleTermica`.

**Stack:** Expo SDK 54, React Native 0.81, Reanimated 4.1, `expo-haptics`, `expo-audio` (nova),
`lottie-react-native` (nova), Jest + RNTL. Backend PHP 8.2 / Adianti 8.1 / Postgres.

**Spec:** [2026-12-08-revelacao-cartas-instantaneo.md](../../design-docs/2026-12-08-revelacao-cartas-instantaneo.md)

## Restrições globais

- Regra de ouro: o app não sorteia, não compara palpite com número, não calcula prêmio. Lê
  `numeros_sorteados`, `sorteado_colocacao` e `premio_total` da resposta.
- `sorteado_colocacao`: texto `"1"`, `"1,3"`; `'0'` ou vazio = nenhuma.
- Modos: `N` pule direto (padrão), `C` cartas sem animação, `A` cartas com revelação. Ausente
  ou desconhecido = `N`.
- Campo do painel só visível com `ativo_instantaneo` diferente de `'N'`.
- Cartas: todas as de `numeros_sorteados` do item, ordem 5º→1º, um item por vez.
- Nenhuma falha da revelação bloqueia a venda: o destino é sempre o pule.
- Reimpressão, detalhe do bilhete e "Repetir aposta" nunca revelam.
- POS (backend de impressão `internal`) = modo leve: sem Lottie, sem sombra/blur animados, sem tremor.
- "Reduzir animações" do sistema transforma `A` em `C`.
- Sem cor hex nas telas: tokens em `assets/styles/colors.ts`. Imports por `@/`.
- `utils/revelacaoInstantanea.ts` com 90% por arquivo (linhas, funções, branches, statements).
- Antes de "pronto": `npm run check` (app) e `composer check` (backend, no container).

## Foco de revisão

Casos que o spec implica e que mais provavelmente quebram na mão do vendedor:

1. Bilhete com item instantâneo sem `numeros_sorteados` (ou vazio) junto de item com números:
   a revelação mostra só o item com números, sem travar. Teste: Task 4 ("item sem números fica de fora").
2. Venda pendente resolvida como `confirmada` com modo `A`: revela igual à venda direta.
   Teste: Task 9 ("pendente reenviada e confirmada revela").
3. Toque repetido em "Pular" ou no voltar do Android: `onConcluir` uma vez só, pule aparece.
   Teste: Task 8 ("pular duas vezes chama onConcluir uma vez").
4. `premio_total` como string (`"12.50"`) vindo do PHP: fechamento mostra R$ 12,50.
   Teste: Task 4 ("premio_total string").
5. Bilhete com `qtd_premios` 1 (uma carta só, a do 1º): roteiro com uma carta e efeito de 1º.
   Teste: Task 4 ("uma carta só").

---

## Mapa de arquivos

Backend (`../zooloo`, branch `feat/revelacao-cartas` lá também):

| Arquivo | Ação |
|---|---|
| `app/migrations/2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql` | criar |
| `app/model/entities/Parametros.php` | atributo novo |
| `app/control/parametros/ParametrosSistemaForm.php` | combo, mostrar/esconder, validação |
| `app/service/rest/ModalidadeRestService.php` | `jogos` devolve `modo_resultado` no item 5 |
| `tests/integration/parametros-form.test.php` | casos novos |
| `tests/integration/bilhete-instantaneo.test.php` | caso de `jogos` |
| `docs/references/schema-banco.md`, `docs/references/api-contract.md` | registrar |

App:

| Arquivo | Responsabilidade |
|---|---|
| `types/aposta.ts` | `ModoResultadoInstantaneo`, `JogoDisponivel.modo_resultado` |
| `services/apostaService.ts` | cache do modo em `listarJogos`; `modoResultadoInstantaneo()` |
| `utils/revelacaoInstantanea.ts` | puro: roteiro, fases, navegação, som por fase |
| `components/revelacao/efeitos.ts` | assets opcionais, modo leve, sons, vibração |
| `components/revelacao/useRevelacao.ts` | hook: roda as fases com timers |
| `components/revelacao/CartaResultado.tsx` | uma carta, animada por fase |
| `components/revelacao/LimiteErro.tsx` | error boundary que chama `onConcluir` |
| `components/revelacao/RevelacaoInstantanea.tsx` | tela: cartas, resumo, fechamento, pular |
| `app/aposta/preview.tsx` | intercala a revelação antes do pule |
| `assets/styles/colors.ts` | tokens `revelacao` |
| `assets/revelacao/LICENCAS.md` | origem e licença dos assets |
| `__tests__/setup.ts` | mocks de `expo-audio`, `lottie-react-native`, Reanimated |

---

### Task 1: backend — coluna, model e painel

Trabalhar em `../zooloo` (criar a branch `feat/revelacao-cartas` a partir da `main`).

**Files:**
- Create: `../zooloo/app/migrations/2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql`
- Modify: `../zooloo/app/model/entities/Parametros.php` (lista de `addAttribute`)
- Modify: `../zooloo/app/control/parametros/ParametrosSistemaForm.php`
- Test: `../zooloo/tests/integration/parametros-form.test.php`
- Modify: `../zooloo/docs/references/schema-banco.md`

**Interfaces:**
- Produz: coluna `cfg_parametros.modo_resultado_instantaneo char(1) NOT NULL DEFAULT 'N'`;
  `ParametrosSistemaForm::MODOS_RESULTADO` (`['N' => 'Pule direto', 'C' => 'Cartas', 'A' => 'Cartas com revelação']`);
  `ParametrosSistemaForm::onChangeInstantaneo($param)`.

- [x] **Step 1: migration**

```sql
-- Revelação em cartas do resultado instantâneo no app: N = pule direto (como antes),
-- C = cartas sem animação, A = cartas com revelação animada. Só vale com ativo_instantaneo ligado.
-- Spec: ../app-zooloo/docs/design-docs/2026-12-08-revelacao-cartas-instantaneo.md
--
-- Idempotente. Rodar nos bancos "applications" e "teste":
-- psql -h postgres -U postgres -d applications -v ON_ERROR_STOP=1 -f 2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql

ALTER TABLE cfg_parametros ADD COLUMN IF NOT EXISTS modo_resultado_instantaneo char(1) NOT NULL DEFAULT 'N';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_cfg_parametros_modo_resultado_instantaneo') THEN
        ALTER TABLE cfg_parametros ADD CONSTRAINT ck_cfg_parametros_modo_resultado_instantaneo
            CHECK (modo_resultado_instantaneo IN ('N', 'C', 'A'));
    END IF;
END $$;
```

Aplicar nos dois bancos:

```bash
docker exec -i applications_db psql -U postgres -d applications -v ON_ERROR_STOP=1 < app/migrations/2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql
docker exec -i applications_db psql -U postgres -d teste -v ON_ERROR_STOP=1 < app/migrations/2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql
```

Esperado: `ALTER TABLE` e `DO` sem erro; rodar de novo também sem erro.

- [x] **Step 2: testes que falham** — em `tests/integration/parametros-form.test.php`:

Acrescentar `'modo_resultado_instantaneo'` ao fim de `PF_SISTEMA` (depois de `'app_url_apk'`) e
`'modo_resultado_instantaneo' => 'N'` ao array de `pf_post_sistema`. No fim do arquivo:

```php
test('parâmetros: modo do resultado instantâneo grava N, C ou A e recusa outro', function () {
    pf_com_tabela_vazia(function () {
        pf_salvar('ParametrosForm', pf_post_banca());
        assertContainsText('Registro salvo',
            pf_salvar('ParametrosSistemaForm', pf_post_sistema(['ativo_instantaneo' => 'S', 'modo_resultado_instantaneo' => 'A'])));
        assertSameValue('A', pf_linhas()[0]['modo_resultado_instantaneo']);

        $antes = pf_linhas()[0];
        assertContainsText('Resultado do instantâneo inválido',
            pf_salvar('ParametrosSistemaForm', pf_post_sistema(['modo_resultado_instantaneo' => 'X'])));
        assertSameValue($antes, pf_linhas()[0]);
    });
});

test('parâmetros: campo do modo só aparece com o instantâneo ligado', function () {
    $saida = function (array $param): string {
        ob_start();
        try {
            ParametrosSistemaForm::onChangeInstantaneo($param);
        } finally {
            return (string) ob_get_clean();
        }
    };
    assertContainsText("tform_show_field('form_parametros_sistema', 'modo_resultado_instantaneo'",
        $saida(['ativo_instantaneo' => 'S']));
    assertContainsText("tform_hide_field('form_parametros_sistema', 'modo_resultado_instantaneo'",
        $saida(['ativo_instantaneo' => 'N']));
    assertContainsText("tform_hide_field('form_parametros_sistema', 'modo_resultado_instantaneo'",
        $saida([]));
});

test('parâmetros: onEdit esconde o modo quando o instantâneo está desligado', function () {
    pf_com_tabela_vazia(function () {
        pf_salvar('ParametrosForm', pf_post_banca());
        pf_salvar('ParametrosSistemaForm', pf_post_sistema(['ativo_instantaneo' => 'N']));
        ob_start();
        try {
            (new ParametrosSistemaForm())->onEdit([]);
        } finally {
            $saida = (string) ob_get_clean();
        }
        assertContainsText("tform_hide_field('form_parametros_sistema', 'modo_resultado_instantaneo'", $saida);
    });
});
```

- [x] **Step 3: rodar e ver falhar**

```bash
docker exec -i applications_www sh -lc "cd /var/www/html && php -r \"require 'tests/bootstrap.php'; require 'tests/integration/parametros-form.test.php'; exit(runTests());\""
```

Esperado: FAIL ("ParametrosSistemaForm sem modo_resultado_instantaneo" e método inexistente).
Se o runner de integração exigir o `run.php`, usar `composer test:integration`.

- [x] **Step 4: model** — em `Parametros.php`, depois de `parent::addAttribute('dias_prazo_premio');`:

```php
        parent::addAttribute('modo_resultado_instantaneo');
```

- [x] **Step 5: form** — em `ParametrosSistemaForm.php`:

1. Em `CAMPOS`, acrescentar `'modo_resultado_instantaneo'` depois de `'app_url_apk'`.
2. Constante nova, abaixo de `SIM_NAO`:

```php
    /** Como o app mostra o resultado da venda instantânea (cfg_parametros.modo_resultado_instantaneo). */
    public const MODOS_RESULTADO = ['N' => 'Pule direto', 'C' => 'Cartas', 'A' => 'Cartas com revelação'];
```

3. No construtor, depois do `foreach (self::SIM_NAO ...)`:

```php
        // Só faz sentido com o instantâneo ligado: o combo some quando ativo_instantaneo = N.
        $modo_resultado = new TCombo('modo_resultado_instantaneo');
        $modo_resultado->addItems(self::MODOS_RESULTADO);
        $modo_resultado->setSize('100%');
        $modo_resultado->addValidation('Resultado do instantâneo', new TRequiredValidator);
        $combos['ativo_instantaneo']->setChangeAction(new TAction([__CLASS__, 'onChangeInstantaneo']));
```

4. Depois da linha que adiciona `ativo_lotinha`/`limite_extracao`:

```php
        $this->form->addFields([new TLabel('Resultado do instantâneo')], [$modo_resultado]);
```

5. Em `onSave`, antes de `Parametros::gravarCampos(...)`:

```php
            if (!array_key_exists((string) $data->modo_resultado_instantaneo, self::MODOS_RESULTADO)) {
                throw new Exception('Resultado do instantâneo inválido.');
            }
```

6. Em `onEdit`, depois de `$this->form->setData($existing);`:

```php
            self::onChangeInstantaneo(['ativo_instantaneo' => $existing->ativo_instantaneo]);
```

7. Método novo:

```php
    /** Mostra o modo do resultado só com o instantâneo ligado. */
    public static function onChangeInstantaneo($param)
    {
        if (($param['ativo_instantaneo'] ?? 'N') === 'N') {
            BootstrapFormBuilder::hideField('form_parametros_sistema', 'modo_resultado_instantaneo');
        } else {
            BootstrapFormBuilder::showField('form_parametros_sistema', 'modo_resultado_instantaneo');
        }
    }
```

- [x] **Step 6: rodar e ver passar** (mesmo comando do Step 3). Esperado: PASS, inclusive
  "toda coluna do model está em exatamente uma tela".

- [x] **Step 7: schema-banco.md** — entrada nova na lista de migrations, no padrão das outras:

```markdown
- `app/migrations/2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql` — `cfg_parametros`
  ganha `modo_resultado_instantaneo char(1) NOT NULL DEFAULT 'N'` (`N` pule direto, `C` cartas, `A`
  cartas com revelação; check constraint). Editável em Parâmetros do Sistema (só com o instantâneo
  ligado) e exposta em `ModalidadeRestService::jogos`. Não muda sorteio nem apuração. Idempotente;
  aplicada em `applications` e `teste`. **Aplicar antes de publicar o código**: `jogos` lê a coluna.
```

- [x] **Step 8: commit**

```bash
git add app/migrations/2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql app/model/entities/Parametros.php app/control/parametros/ParametrosSistemaForm.php tests/integration/parametros-form.test.php docs/references/schema-banco.md
git commit -m "feat(instantaneo): parâmetro do modo de resultado em cartas"
```

### Task 2: backend — `jogos` devolve `modo_resultado`

**Files:**
- Modify: `../zooloo/app/service/rest/ModalidadeRestService.php` (`jogos`)
- Test: `../zooloo/tests/integration/bilhete-instantaneo.test.php`
- Modify: `../zooloo/docs/references/api-contract.md` (§ `ModalidadeRestService::jogos`)

**Interfaces:**
- Produz: item `{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'N'|'C'|'A' }`.
  Os outros itens não mudam.

- [x] **Step 1: teste que falha** — no teste `jogos: Mod. Instantânea aparece...`, trocar a linha
  `assertSameValue([['filtro_banca' => 5, ...]], $instantaneo());` por
  `assertSameValue([['filtro_banca' => 5, 'sigla' => 'INST', 'nome' => 'Mod. Instantânea', 'modo_resultado' => 'N']], $instantaneo());`
  e acrescentar teste novo:

```php
test('jogos: Mod. Instantânea traz o modo do resultado da banca', function () {
    $instantaneo = fn () => array_values(array_filter(ModalidadeRestService::jogos([]), fn ($j) => $j['filtro_banca'] === 5));
    ji_com_modalidade(39, function () use ($instantaneo) {
        foreach (['C', 'A', 'N'] as $modo) {
            bd_com_parametros(['ativo_instantaneo' => 'S', 'modo_resultado_instantaneo' => $modo], function () use ($instantaneo, $modo) {
                assertSameValue($modo, $instantaneo()[0]['modo_resultado']);
            });
        }
        // Os outros jogos não ganham o campo.
        foreach (ModalidadeRestService::jogos([]) as $jogo) {
            if ($jogo['filtro_banca'] !== 5) {
                assertTrue(!array_key_exists('modo_resultado', $jogo));
            }
        }
    });
});
```

- [x] **Step 2: rodar e ver falhar**

```bash
docker exec -i applications_www sh -lc "cd /var/www/html && composer test:integration"
```

Esperado: FAIL nos dois testes de `jogos` (falta `modo_resultado`).

- [x] **Step 3: implementação** — em `ModalidadeRestService`, método novo abaixo de `jogoDesligado`:

```php
    /** cfg_parametros.modo_resultado_instantaneo (N, C ou A). Sem parâmetros ou valor fora = N. */
    public static function modoResultadoInstantaneo(\PDO $conn): string
    {
        $valor = trim((string) $conn->query(
            'SELECT modo_resultado_instantaneo FROM cfg_parametros ORDER BY parametros_id LIMIT 1'
        )->fetchColumn());
        return in_array($valor, ['N', 'C', 'A'], true) ? $valor : 'N';
    }
```

E no `foreach` de `jogos`, trocar o `$result[] = [...]` por:

```php
                    $item = ['filtro_banca' => $filtro, 'sigla' => $jogo['sigla'], 'nome' => $jogo['nome']];
                    if ($filtro === 5) {
                        // Como o app mostra o resultado da venda instantânea (revelação em cartas).
                        $item['modo_resultado'] = self::modoResultadoInstantaneo($conn);
                    }
                    $result[] = $item;
```

Atualizar o docblock de `jogos`: "Devolve [{filtro_banca, sigla, nome}] ...; o item 5 traz também
`modo_resultado` (N, C ou A)".

- [x] **Step 4: rodar e ver passar** (mesmo comando). Depois `composer check` inteiro verde.

- [x] **Step 5: api-contract.md** — na seção de `ModalidadeRestService::jogos`, acrescentar:

```markdown
- O item `filtro_banca` 5 traz `modo_resultado` (`'N'` pule direto, `'C'` cartas, `'A'` cartas
  com revelação), de `cfg_parametros.modo_resultado_instantaneo` (desde 2026-12-08). Os outros
  itens não têm o campo. App sem suporte ignora o campo.
```

- [x] **Step 6: commit**

```bash
git add app/service/rest/ModalidadeRestService.php tests/integration/bilhete-instantaneo.test.php docs/references/api-contract.md
git commit -m "feat(instantaneo): jogos devolve o modo de resultado da Mod. Instantânea"
```

### Task 3: app — tipo e cache do modo no service

Voltar para `app-zooloo` (branch `feat/revelacao-cartas`).

**Files:**
- Modify: `types/aposta.ts` (perto de `JogoDisponivel`)
- Modify: `services/apostaService.ts` (`listarJogos`)
- Test: `__tests__/services/apostaService.test.ts` (`describe('listarJogos')`)
- Modify: `docs/references/backend-zooloo.md` (§ Jogos instantâneos)

**Interfaces:**
- Produz: `type ModoResultadoInstantaneo = 'N' | 'C' | 'A'` (em `@/types/aposta`);
  `JogoDisponivel.modo_resultado?: ModoResultadoInstantaneo`;
  `ApostaService.modoResultadoInstantaneo(): ModoResultadoInstantaneo`.

- [x] **Step 1: testes que falham** — dentro de `describe('listarJogos')`:

```ts
    it('guarda o modo do resultado instantâneo do item 5', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([
        { filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' },
        { filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'A' },
      ]);

      const jogos = await ApostaService.listarJogos();

      expect(jogos[1]).toEqual({ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'A' });
      expect(jogos[0]).not.toHaveProperty('modo_resultado');
      expect(ApostaService.modoResultadoInstantaneo()).toBe('A');
    });

    it('modo ausente, desconhecido ou sem item 5 vale N', async () => {
      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'X' }]);
      await ApostaService.listarJogos();
      expect(ApostaService.modoResultadoInstantaneo()).toBe('N');

      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea', modo_resultado: 'C' }]);
      await ApostaService.listarJogos();
      expect(ApostaService.modoResultadoInstantaneo()).toBe('C');

      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' }]);
      await ApostaService.listarJogos();
      expect(ApostaService.modoResultadoInstantaneo()).toBe('N');

      (apiCall as jest.Mock).mockResolvedValueOnce([{ filtro_banca: 5, sigla: 'INST', nome: 'Mod. Instantânea' }]);
      const [inst] = await ApostaService.listarJogos();
      expect(inst.modo_resultado).toBe('N');
    });
```

- [x] **Step 2: rodar e ver falhar**

Run: `npx jest __tests__/services/apostaService.test.ts -t "listarJogos"`
Esperado: FAIL (`modoResultadoInstantaneo is not a function`).

- [x] **Step 3: tipo** — em `types/aposta.ts`, acima de `JogoDisponivel`:

```ts
/** Como a banca mostra o resultado da venda instantânea: N pule direto, C cartas, A cartas com revelação. */
export type ModoResultadoInstantaneo = 'N' | 'C' | 'A';
```

E em `JogoDisponivel`, depois de `nome`:

```ts
  /** Só no `filtro_banca` 5 (`cfg_parametros.modo_resultado_instantaneo`). */
  modo_resultado?: ModoResultadoInstantaneo;
```

- [x] **Step 4: service** — importar `ModoResultadoInstantaneo` e `FILTRO_BANCA_INSTANTANEO`
  (`@/utils/jogoInstantaneo`). Na classe `ApostaService`:

```ts
  /** Último modo do resultado instantâneo lido em `listarJogos` (a Home recarrega ao focar). */
  private static modoInstantaneo: ModoResultadoInstantaneo = 'N';

  /** Modo da revelação em cartas; `N` enquanto a Home não carregou os jogos. */
  static modoResultadoInstantaneo(): ModoResultadoInstantaneo {
    return ApostaService.modoInstantaneo;
  }
```

E trocar o `return lista.map(...)` de `listarJogos` por:

```ts
    const jogos = lista.map((j): JogoDisponivel => {
      const jogo: JogoDisponivel = {
        filtro_banca: Number(j.filtro_banca),
        sigla: String(j.sigla ?? ''),
        nome: String(j.nome ?? ''),
      };
      if (jogo.filtro_banca === FILTRO_BANCA_INSTANTANEO) {
        const modo = String(j.modo_resultado ?? '');
        jogo.modo_resultado = modo === 'C' || modo === 'A' ? modo : 'N';
      }
      return jogo;
    });
    ApostaService.modoInstantaneo =
      jogos.find((j) => j.filtro_banca === FILTRO_BANCA_INSTANTANEO)?.modo_resultado ?? 'N';
    return jogos;
```

- [x] **Step 5: rodar e ver passar** — `npx jest __tests__/services/apostaService.test.ts`
  (o arquivo todo, porque o teste antigo de `listarJogos` precisa continuar verde).

- [x] **Step 6: backend-zooloo.md** — em § Jogos instantâneos, depois do item de `jogos`:

```markdown
- Desde 2026-12-08 o item `filtro_banca` 5 de `jogos` traz `modo_resultado` (`N` pule direto, `C`
  cartas, `A` cartas com revelação; ausente = `N`). O app guarda o valor em
  `ApostaService.modoResultadoInstantaneo()` e decide a revelação depois do `registrar`
  ([spec](../design-docs/2026-12-08-revelacao-cartas-instantaneo.md)).
```

- [x] **Step 7: commit**

```bash
git add types/aposta.ts services/apostaService.ts __tests__/services/apostaService.test.ts docs/references/backend-zooloo.md
git commit -m "feat(instantaneo): modo do resultado em cartas lido dos jogos"
```

### Task 4: app — roteiro puro

**Files:**
- Create: `utils/revelacaoInstantanea.ts`
- Test: `__tests__/utils/revelacaoInstantanea.test.ts`
- Modify: `package.json` (`collectCoverageFrom` e `coverageThreshold`), `ARCHITECTURE.md` (lista dos 90%)

**Interfaces:**
- Consome: `BilheteRegistroResponse`, `SorteioDetalhe`, `ModoResultadoInstantaneo` (`@/types/aposta`);
  `bilheteInstantaneo` (`@/utils/jogoInstantaneo`).
- Produz (todos exportados):
  - `type ModoRevelacao = 'C' | 'A'`
  - `type Destaque = 'milhar' | 'centena' | 'dezena' | 'grupo'`
  - `interface CartaRevelacao { posicao: number; numero: string; numeroValido: boolean; grupo: number | null; grupoDescricao: string | null; premiada: boolean }`
  - `interface ItemRevelacao { modalidade: string; sigla: string; palpites: string[]; destaque: Destaque; cartas: CartaRevelacao[] }`
  - `interface RoteiroRevelacao { itens: ItemRevelacao[]; premioTotal: number; ganhou: boolean }`
  - `colocacoesPremiadas(texto?: string | null): Set<number>`
  - `destaquePorSigla(sigla?: string): Destaque`
  - `partesDoNumero(numero: string, destaque: Destaque): { antes: string; marcado: string }`
  - `montarRoteiro(bilhete: BilheteRegistroResponse): RoteiroRevelacao`
  - `deveRevelar(bilhete: BilheteRegistroResponse, modo: ModoResultadoInstantaneo): modo is ModoRevelacao`

- [x] **Step 1: testes que falham**

```ts
import type { BilheteRegistroResponse, SorteioDetalhe } from '@/types/aposta';
import {
  colocacoesPremiadas,
  destaquePorSigla,
  deveRevelar,
  montarRoteiro,
  partesDoNumero,
} from '@/utils/revelacaoInstantanea';

const numeros = (qtd: number) =>
  Array.from({ length: qtd }, (_, i) => ({
    posicao: i + 1,
    numero: String(1000 + i * 1111).padStart(4, '0'),
    grupo: i + 1,
    grupo_descricao: `Bicho ${i + 1}`,
  }));

const item = (extra: Partial<SorteioDetalhe> = {}): SorteioDetalhe => ({
  jb_sorteio_id: 1,
  sorteio_id: 10,
  extracao_descricao: 'INSTANTÂNEA',
  modalidade_id: 22,
  modalidade_apresentacao: 'Milhar Instantânea',
  modalidade_sigla: 'MINST',
  palpites: ['2545', '6545'],
  colocao_inicial: 1,
  colocao_final: 1,
  valor_palpites: 1,
  total_sorteio: 2,
  instantanea: true,
  numeros_sorteados: numeros(5),
  sorteado_colocacao: '0',
  ...extra,
});

const bilhete = (sorteios: SorteioDetalhe[], premio_total: unknown = 0): BilheteRegistroResponse =>
  ({
    jb_id: 1, bilhete_numero: 1, string_autorizacao: 'X', total_bilhete: 2,
    data_hora: '', vendedor_nome: '', sorteios, premio_total,
  }) as BilheteRegistroResponse;

describe('colocacoesPremiadas', () => {
  it('lê a lista da apuração', () => {
    expect([...colocacoesPremiadas('1')]).toEqual([1]);
    expect([...colocacoesPremiadas('1,3')]).toEqual([1, 3]);
    expect([...colocacoesPremiadas(' 2 , 5 ')]).toEqual([2, 5]);
  });
  it('0, vazio, nulo e lixo = nenhuma', () => {
    for (const v of ['0', '', null, undefined, 'abc', ',', '-1']) {
      expect(colocacoesPremiadas(v as string).size).toBe(0);
    }
  });
});

describe('destaquePorSigla e partesDoNumero', () => {
  it('destaca a parte apostada', () => {
    expect(destaquePorSigla('MINST')).toBe('milhar');
    expect(destaquePorSigla('CINST')).toBe('centena');
    expect(destaquePorSigla('DINST')).toBe('dezena');
    expect(destaquePorSigla('GINST')).toBe('grupo');
    expect(destaquePorSigla(undefined)).toBe('milhar');
    expect(partesDoNumero('2545', 'milhar')).toEqual({ antes: '', marcado: '2545' });
    expect(partesDoNumero('2545', 'centena')).toEqual({ antes: '2', marcado: '545' });
    expect(partesDoNumero('2545', 'dezena')).toEqual({ antes: '25', marcado: '45' });
    expect(partesDoNumero('2545', 'grupo')).toEqual({ antes: '2545', marcado: '' });
  });
});

describe('montarRoteiro', () => {
  it('só itens instantâneos, cartas do 5º ao 1º, premiadas pela apuração', () => {
    const jb = item({ instantanea: false, modalidade_sigla: 'M' });
    const r = montarRoteiro(bilhete([jb, item({ sorteado_colocacao: '1,3' })], 12.5));
    expect(r.itens).toHaveLength(1);
    const [it] = r.itens;
    expect(it.modalidade).toBe('Milhar Instantânea');
    expect(it.palpites).toEqual(['2545', '6545']);
    expect(it.destaque).toBe('milhar');
    expect(it.cartas.map((c) => c.posicao)).toEqual([5, 4, 3, 2, 1]);
    expect(it.cartas.filter((c) => c.premiada).map((c) => c.posicao)).toEqual([3, 1]);
    expect(it.cartas[4]).toEqual({
      posicao: 1, numero: '1000', numeroValido: true, grupo: 1, grupoDescricao: 'Bicho 1', premiada: true,
    });
    expect(r).toMatchObject({ premioTotal: 12.5, ganhou: true });
  });

  it('uma carta só (qtd_premios 1)', () => {
    const r = montarRoteiro(bilhete([item({ numeros_sorteados: numeros(1) })]));
    expect(r.itens[0].cartas.map((c) => c.posicao)).toEqual([1]);
  });

  it('item sem números fica de fora; os outros seguem', () => {
    const r = montarRoteiro(
      bilhete([item({ numeros_sorteados: [] }), item({ numeros_sorteados: undefined }), item({ modalidade_sigla: 'GINST' })]),
    );
    expect(r.itens).toHaveLength(1);
    expect(r.itens[0].destaque).toBe('grupo');
  });

  it('número fora do formato não rola', () => {
    const r = montarRoteiro(bilhete([item({ numeros_sorteados: [{ posicao: 1, numero: '12a', grupo: null, grupo_descricao: null }] })]));
    expect(r.itens[0].cartas[0]).toMatchObject({ numero: '12a', numeroValido: false, grupo: null });
  });

  it('desfecho só pelo premio_total (string do PHP, ausente, zero)', () => {
    expect(montarRoteiro(bilhete([item()], '12.50'))).toMatchObject({ premioTotal: 12.5, ganhou: true });
    expect(montarRoteiro(bilhete([item({ sorteado_colocacao: '1' })], 0))).toMatchObject({ premioTotal: 0, ganhou: false });
    expect(montarRoteiro(bilhete([item()], undefined))).toMatchObject({ premioTotal: 0, ganhou: false });
    expect(montarRoteiro(bilhete([item()], 'lixo'))).toMatchObject({ premioTotal: 0, ganhou: false });
  });

  it('bilhete sem sorteios', () => {
    expect(montarRoteiro(bilhete(undefined as never)).itens).toEqual([]);
  });
});

describe('deveRevelar', () => {
  const inst = bilhete([item()]);
  it('C e A revelam bilhete instantâneo com números', () => {
    expect(deveRevelar(inst, 'C')).toBe(true);
    expect(deveRevelar(inst, 'A')).toBe(true);
  });
  it('N, desconhecido, bilhete JB ou sem números não revelam', () => {
    expect(deveRevelar(inst, 'N')).toBe(false);
    expect(deveRevelar(inst, 'X' as never)).toBe(false);
    expect(deveRevelar(bilhete([item({ instantanea: false })]), 'A')).toBe(false);
    expect(deveRevelar(bilhete([item({ numeros_sorteados: [] })]), 'A')).toBe(false);
  });
});
```

- [x] **Step 2: rodar e ver falhar**

Run: `npx jest __tests__/utils/revelacaoInstantanea.test.ts`
Esperado: FAIL ("Cannot find module '@/utils/revelacaoInstantanea'").

- [x] **Step 3: implementação** — `utils/revelacaoInstantanea.ts`:

```ts
import type {
  BilheteRegistroResponse,
  ModoResultadoInstantaneo,
  SorteioDetalhe,
} from '@/types/aposta';
import { bilheteInstantaneo } from '@/utils/jogoInstantaneo';

/**
 * Revelação em cartas do resultado instantâneo. O app só encena o que o backend devolveu no
 * `registrar`: números sorteados, colocações premiadas (`sorteado_colocacao`) e `premio_total`.
 * Nada aqui sorteia, compara palpite ou calcula prêmio.
 * Spec: docs/design-docs/2026-12-08-revelacao-cartas-instantaneo.md
 */

export type ModoRevelacao = 'C' | 'A';

/** Parte do número que a modalidade aposta (só apresentação). */
export type Destaque = 'milhar' | 'centena' | 'dezena' | 'grupo';

export interface CartaRevelacao {
  posicao: number;
  numero: string;
  /** Quatro dígitos: pode rolar como slot. Fora disso, mostra como veio. */
  numeroValido: boolean;
  grupo: number | null;
  grupoDescricao: string | null;
  premiada: boolean;
}

export interface ItemRevelacao {
  modalidade: string;
  sigla: string;
  palpites: string[];
  destaque: Destaque;
  /** Do 5º ao 1º. */
  cartas: CartaRevelacao[];
}

export interface RoteiroRevelacao {
  itens: ItemRevelacao[];
  premioTotal: number;
  ganhou: boolean;
}

/** `sorteado_colocacao` da apuração ("1,3"); '0', vazio ou lixo = nenhuma. */
export const colocacoesPremiadas = (texto?: string | null): Set<number> =>
  new Set(
    String(texto ?? '')
      .split(',')
      .map((p) => Number.parseInt(p.trim(), 10))
      .filter((n) => Number.isInteger(n) && n > 0),
  );

const DESTAQUE_POR_SIGLA: Record<string, Destaque> = {
  MINST: 'milhar',
  CINST: 'centena',
  DINST: 'dezena',
  GINST: 'grupo',
};

export const destaquePorSigla = (sigla?: string): Destaque => DESTAQUE_POR_SIGLA[sigla ?? ''] ?? 'milhar';

const DIGITOS_MARCADOS: Record<Destaque, number> = { milhar: 4, centena: 3, dezena: 2, grupo: 0 };

/** Divide o número para marcar a parte apostada: "2545" + centena = "2" e "545". */
export const partesDoNumero = (numero: string, destaque: Destaque): { antes: string; marcado: string } => {
  const qtd = DIGITOS_MARCADOS[destaque];
  if (qtd === 0) return { antes: numero, marcado: '' };
  return { antes: numero.slice(0, Math.max(0, numero.length - qtd)), marcado: numero.slice(-qtd) };
};

const montarItem = (s: SorteioDetalhe): ItemRevelacao => {
  const premiadas = colocacoesPremiadas(s.sorteado_colocacao);
  const cartas = [...(s.numeros_sorteados ?? [])]
    .sort((a, b) => b.posicao - a.posicao)
    .map((n) => ({
      posicao: n.posicao,
      numero: String(n.numero),
      numeroValido: /^\d{4}$/.test(String(n.numero)),
      grupo: n.grupo ?? null,
      grupoDescricao: n.grupo_descricao ?? null,
      premiada: premiadas.has(n.posicao),
    }));
  return {
    modalidade: s.modalidade_apresentacao,
    sigla: s.modalidade_sigla ?? '',
    palpites: s.palpites ?? [],
    destaque: destaquePorSigla(s.modalidade_sigla),
    cartas,
  };
};

export const montarRoteiro = (bilhete: BilheteRegistroResponse): RoteiroRevelacao => {
  const itens = (bilhete.sorteios ?? [])
    .filter((s) => s.instantanea === true && (s.numeros_sorteados?.length ?? 0) > 0)
    .map(montarItem);
  const premio = Number(bilhete.premio_total);
  const premioTotal = Number.isFinite(premio) ? premio : 0;
  return { itens, premioTotal, ganhou: premioTotal > 0 };
};

/** Revela só a venda instantânea com números, nos modos C e A. */
export const deveRevelar = (
  bilhete: BilheteRegistroResponse,
  modo: ModoResultadoInstantaneo,
): modo is ModoRevelacao =>
  (modo === 'C' || modo === 'A') && bilheteInstantaneo(bilhete) && montarRoteiro(bilhete).itens.length > 0;
```

- [x] **Step 4: rodar e ver passar** — mesmo comando. Esperado: PASS.

- [x] **Step 5: gate de cobertura** — em `package.json`, acrescentar `"utils/revelacaoInstantanea.ts"`
  e `"components/revelacao/**/*.{ts,tsx}"` em `collectCoverageFrom`, e em `coverageThreshold`:

```json
      "./utils/revelacaoInstantanea.ts": {
        "branches": 90,
        "functions": 90,
        "lines": 90,
        "statements": 90
      },
```

Em `ARCHITECTURE.md` (lista "90% em tudo, por arquivo"), acrescentar `utils/revelacaoInstantanea.ts`
e, na lista global, `components/revelacao/`.

Run: `npx jest __tests__/utils/revelacaoInstantanea.test.ts --coverage --collectCoverageFrom=utils/revelacaoInstantanea.ts`
Esperado: 90%+ em tudo.

- [x] **Step 6: commit**

```bash
git add utils/revelacaoInstantanea.ts __tests__/utils/revelacaoInstantanea.test.ts package.json ARCHITECTURE.md
git commit -m "feat(instantaneo): roteiro da revelação em cartas"
```

### Task 5: app — fases, navegação e som por fase (puro)

**Files:**
- Modify: `utils/revelacaoInstantanea.ts`
- Test: `__tests__/utils/revelacaoInstantanea.test.ts`

**Interfaces:**
- Consome: `RoteiroRevelacao`, `CartaRevelacao`, `ModoRevelacao` (Task 4).
- Produz:
  - `type FaseCarta = 'suspense' | 'verso' | 'girando' | 'bicho' | 'rolando' | 'aberta'`
  - `fasesDaCarta(posicao: number): { fase: FaseCarta; ms: number }[]`
  - `voltasDaCarta(posicao: number): number`
  - `type TelaRevelacao = 'cartas' | 'resumo' | 'fechamento'`
  - `interface PassoRevelacao { tela: TelaRevelacao; item: number; carta: number; fase: number }`
  - `inicioRevelacao(modo: ModoRevelacao): PassoRevelacao`
  - `avancarFase(p: PassoRevelacao, roteiro: RoteiroRevelacao): PassoRevelacao`
  - `acelerar(p: PassoRevelacao, roteiro: RoteiroRevelacao): PassoRevelacao`
  - `proximoItem(p: PassoRevelacao, roteiro: RoteiroRevelacao, modo: ModoRevelacao): PassoRevelacao`
  - `faseAtual(p: PassoRevelacao, roteiro: RoteiroRevelacao): FaseCarta | null`
  - `type Som = 'giro' | 'tique' | 'trava' | 'acerto' | 'rufar' | 'fanfarra' | 'vitoria' | 'neutro'`
  - `somDaFase(fase: FaseCarta, carta: CartaRevelacao): Som | null`

- [x] **Step 1: testes que falham** — acrescentar ao arquivo de teste (importando as funções novas):

```ts
describe('fases da carta', () => {
  it('cartas comuns ~2,6 s; 1º prêmio mais longo, com suspense', () => {
    const comum = fasesDaCarta(3);
    expect(comum.map((f) => f.fase)).toEqual(['verso', 'girando', 'bicho', 'rolando', 'aberta']);
    expect(comum.reduce((s, f) => s + f.ms, 0)).toBe(2600);
    const primeiro = fasesDaCarta(1);
    expect(primeiro.map((f) => f.fase)).toEqual(['suspense', 'verso', 'girando', 'bicho', 'rolando', 'aberta']);
    expect(primeiro.reduce((s, f) => s + f.ms, 0)).toBe(4550);
    expect(voltasDaCarta(3)).toBe(2);
    expect(voltasDaCarta(1)).toBe(3);
  });
});

describe('navegação', () => {
  const dois = montarRoteiro(bilhete([item({ numeros_sorteados: numeros(2) }), item({ numeros_sorteados: numeros(1) })]));

  it('modo A começa na primeira fase da primeira carta; C no resumo', () => {
    expect(inicioRevelacao('A')).toEqual({ tela: 'cartas', item: 0, carta: 0, fase: 0 });
    expect(inicioRevelacao('C')).toEqual({ tela: 'resumo', item: 0, carta: 0, fase: 0 });
  });

  it('avança fase, depois carta, depois resumo do item', () => {
    let p = inicioRevelacao('A');
    for (let i = 0; i < 4; i++) p = avancarFase(p, dois);
    expect(p).toEqual({ tela: 'cartas', item: 0, carta: 0, fase: 4 });
    expect(faseAtual(p, dois)).toBe('aberta');
    p = avancarFase(p, dois);
    expect(p).toEqual({ tela: 'cartas', item: 0, carta: 1, fase: 0 });
    expect(faseAtual(p, dois)).toBe('suspense'); // carta 1 do item = 1º prêmio
    for (let i = 0; i < 6; i++) p = avancarFase(p, dois);
    expect(p).toEqual({ tela: 'resumo', item: 0, carta: 1, fase: 0 });
    expect(faseAtual(p, dois)).toBeNull();
    expect(avancarFase(p, dois)).toBe(p);
  });

  it('acelerar leva a carta atual para aberta', () => {
    const p = acelerar(inicioRevelacao('A'), dois);
    expect(faseAtual(p, dois)).toBe('aberta');
    const resumo = { tela: 'resumo' as const, item: 0, carta: 0, fase: 0 };
    expect(acelerar(resumo, dois)).toBe(resumo);
  });

  it('próximo item: cartas no A, resumo no C, fechamento no fim', () => {
    const resumo = { tela: 'resumo' as const, item: 0, carta: 1, fase: 0 };
    expect(proximoItem(resumo, dois, 'A')).toEqual({ tela: 'cartas', item: 1, carta: 0, fase: 0 });
    expect(proximoItem(resumo, dois, 'C')).toEqual({ tela: 'resumo', item: 1, carta: 0, fase: 0 });
    expect(proximoItem({ ...resumo, item: 1 }, dois, 'A')).toEqual({ tela: 'fechamento', item: 1, carta: 0, fase: 0 });
  });
});

describe('somDaFase', () => {
  const carta = { posicao: 3, numero: '1234', numeroValido: true, grupo: 1, grupoDescricao: 'Avestruz', premiada: false };
  it('mapeia cada fase', () => {
    expect(somDaFase('verso', carta)).toBeNull();
    expect(somDaFase('bicho', carta)).toBeNull();
    expect(somDaFase('girando', carta)).toBe('giro');
    expect(somDaFase('rolando', carta)).toBe('tique');
    expect(somDaFase('aberta', carta)).toBe('trava');
    expect(somDaFase('aberta', { ...carta, premiada: true })).toBe('acerto');
    expect(somDaFase('suspense', { ...carta, posicao: 1 })).toBe('rufar');
    expect(somDaFase('aberta', { ...carta, posicao: 1 })).toBe('fanfarra');
    expect(somDaFase('aberta', { ...carta, posicao: 1, premiada: true })).toBe('acerto');
  });
});
```

- [x] **Step 2: rodar e ver falhar** — `npx jest __tests__/utils/revelacaoInstantanea.test.ts`.
  Esperado: FAIL (funções não exportadas).

- [x] **Step 3: implementação** — acrescentar ao fim de `utils/revelacaoInstantanea.ts`:

```ts
export type FaseCarta = 'suspense' | 'verso' | 'girando' | 'bicho' | 'rolando' | 'aberta';

const FASES_COMUM: { fase: FaseCarta; ms: number }[] = [
  { fase: 'verso', ms: 300 },
  { fase: 'girando', ms: 900 },
  { fase: 'bicho', ms: 300 },
  { fase: 'rolando', ms: 700 },
  { fase: 'aberta', ms: 400 },
];

/** 1º prêmio: escurece com rufar, gira mais devagar e trava os dígitos com mais suspense. */
const FASES_PRIMEIRO: { fase: FaseCarta; ms: number }[] = [
  { fase: 'suspense', ms: 800 },
  { fase: 'verso', ms: 300 },
  { fase: 'girando', ms: 1500 },
  { fase: 'bicho', ms: 300 },
  { fase: 'rolando', ms: 1250 },
  { fase: 'aberta', ms: 400 },
];

export const fasesDaCarta = (posicao: number) => (posicao === 1 ? FASES_PRIMEIRO : FASES_COMUM);

export const voltasDaCarta = (posicao: number): number => (posicao === 1 ? 3 : 2);

export type TelaRevelacao = 'cartas' | 'resumo' | 'fechamento';

/** Onde a revelação está: item, carta (índice em `cartas`) e fase (índice em `fasesDaCarta`). */
export interface PassoRevelacao {
  tela: TelaRevelacao;
  item: number;
  carta: number;
  fase: number;
}

export const inicioRevelacao = (modo: ModoRevelacao): PassoRevelacao => ({
  tela: modo === 'A' ? 'cartas' : 'resumo',
  item: 0,
  carta: 0,
  fase: 0,
});

const cartaDoPasso = (p: PassoRevelacao, roteiro: RoteiroRevelacao): CartaRevelacao | undefined =>
  roteiro.itens[p.item]?.cartas[p.carta];

export const faseAtual = (p: PassoRevelacao, roteiro: RoteiroRevelacao): FaseCarta | null => {
  const carta = cartaDoPasso(p, roteiro);
  if (p.tela !== 'cartas' || !carta) return null;
  return fasesDaCarta(carta.posicao)[p.fase].fase;
};

/** Tique do timer: próxima fase; depois da última, próxima carta; depois da última carta, resumo. */
export const avancarFase = (p: PassoRevelacao, roteiro: RoteiroRevelacao): PassoRevelacao => {
  const carta = cartaDoPasso(p, roteiro);
  if (p.tela !== 'cartas' || !carta) return p;
  if (p.fase < fasesDaCarta(carta.posicao).length - 1) return { ...p, fase: p.fase + 1 };
  if (p.carta < roteiro.itens[p.item].cartas.length - 1) return { ...p, carta: p.carta + 1, fase: 0 };
  return { ...p, tela: 'resumo', fase: 0 };
};

/** Toque na tela: a carta atual vai direto para aberta. */
export const acelerar = (p: PassoRevelacao, roteiro: RoteiroRevelacao): PassoRevelacao => {
  const carta = cartaDoPasso(p, roteiro);
  if (p.tela !== 'cartas' || !carta) return p;
  return { ...p, fase: fasesDaCarta(carta.posicao).length - 1 };
};

/** Botão do resumo: próximo item ou fechamento. */
export const proximoItem = (p: PassoRevelacao, roteiro: RoteiroRevelacao, modo: ModoRevelacao): PassoRevelacao =>
  p.item < roteiro.itens.length - 1
    ? { ...inicioRevelacao(modo), item: p.item + 1 }
    : { tela: 'fechamento', item: p.item, carta: 0, fase: 0 };

export type Som = 'giro' | 'tique' | 'trava' | 'acerto' | 'rufar' | 'fanfarra' | 'vitoria' | 'neutro';

/** Som ao entrar na fase. Carta premiada fecha com acerto (inclusive a do 1º). */
export const somDaFase = (fase: FaseCarta, carta: CartaRevelacao): Som | null => {
  switch (fase) {
    case 'suspense':
      return 'rufar';
    case 'girando':
      return 'giro';
    case 'rolando':
      return 'tique';
    case 'aberta':
      if (carta.premiada) return 'acerto';
      return carta.posicao === 1 ? 'fanfarra' : 'trava';
    default:
      return null;
  }
};
```

- [x] **Step 4: rodar e ver passar**, com cobertura do arquivo ≥ 90% (comando do Task 4 Step 5).

- [x] **Step 5: commit**

```bash
git add utils/revelacaoInstantanea.ts __tests__/utils/revelacaoInstantanea.test.ts
git commit -m "feat(instantaneo): fases e navegação da revelação"
```

### Task 6: app — dependências, mocks, tokens e efeitos

**Files:**
- Modify: `package.json` (via `npx expo install`)
- Modify: `__tests__/setup.ts`
- Modify: `assets/styles/colors.ts`
- Create: `components/revelacao/efeitos.ts`
- Create: `assets/revelacao/LICENCAS.md`
- Test: `__tests__/components/revelacao/efeitos.test.ts`

**Interfaces:**
- Consome: `Som` (Task 5), `PrinterService.isInternalPrinterAvailable()`.
- Produz:
  - `colors.revelacao` (`fundo`, `fundoEscuro`, `dourado`, `douradoClaro`, `madeira`, `pergaminho`, `ciano`, `textoCarta`)
  - `IMAGEM_BICHO: Partial<Record<number, ImageSourcePropType>>`, `IMAGEM_VERSO`, `IMAGEM_FUNDO`
    (`ImageSourcePropType | null`), `LOTTIE_MOEDAS`, `LOTTIE_RAIOS` (`object | null`)
  - `ehModoLeve(): Promise<boolean>`
  - `useSonsRevelacao(): (som: Som) => void`
  - `vibrar(forte: boolean): void`

- [x] **Step 1: instalar e conferir a API**

```bash
npx expo install expo-audio lottie-react-native
```

Antes de codar, conferir no Context7 (`expo-audio` do SDK 54 e `lottie-react-native`): nome de
`createAudioPlayer`, `player.seekTo`, `player.play`, `player.remove`, `setAudioModeAsync({ playsInSilentMode })`
e props de `LottieView` (`source`, `autoPlay`, `loop`). Se algum nome mudou, usar o atual nos
passos abaixo e registrar no Log de progresso.

- [x] **Step 2: mocks globais** — fim de `__tests__/setup.ts`:

```ts
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ play: jest.fn(), seekTo: jest.fn(), remove: jest.fn() })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('lottie-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { __esModule: true, default: (props: { testID?: string }) => React.createElement(View, { testID: props.testID ?? 'lottie' }) };
});

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success' },
}));
```

Run: `npm test -- --silent`. Esperado: suíte inteira verde (nenhum teste antigo depende do
Reanimated real). Se o mock do Reanimated 4 reclamar de `react-native-worklets`, acrescentar
`jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'))`
(conferir o caminho em `node_modules/react-native-worklets/`) e registrar no Log.

- [x] **Step 3: tokens** — em `assets/styles/colors.ts`, antes de `} as const;`:

```ts
  /** Revelação em cartas do instantâneo (selva noturna, madeira, dourado). */
  revelacao: {
    fundo: '#0B1E3F',
    fundoEscuro: '#050D1F',
    dourado: '#F5B301',
    douradoClaro: '#FFE08A',
    madeira: '#7A4A22',
    pergaminho: '#F3E3C3',
    ciano: '#38E1F2',
    textoCarta: '#3B2410',
  },
```

- [x] **Step 4: teste que falha** — `__tests__/components/revelacao/efeitos.test.ts`:

```ts
import { renderHook } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { PrinterService } from '@/services/PrinterService';
import { ehModoLeve, useSonsRevelacao, vibrar } from '@/components/revelacao/efeitos';

jest.mock('@/services/PrinterService', () => ({
  PrinterService: { isInternalPrinterAvailable: jest.fn() },
}));

describe('efeitos da revelação', () => {
  it('modo leve = maquineta com impressora interna', async () => {
    (PrinterService.isInternalPrinterAvailable as jest.Mock).mockResolvedValueOnce(true);
    await expect(ehModoLeve()).resolves.toBe(true);
    (PrinterService.isInternalPrinterAvailable as jest.Mock).mockResolvedValueOnce(false);
    await expect(ehModoLeve()).resolves.toBe(false);
  });

  it('som sem arquivo não toca e não quebra', () => {
    const { result, unmount } = renderHook(() => useSonsRevelacao());
    expect(() => result.current('giro')).not.toThrow();
    unmount();
  });

  it('sem arquivo de som não cria player', () => {
    const { result } = renderHook(() => useSonsRevelacao());
    result.current('vitoria');
    expect(createAudioPlayer).not.toHaveBeenCalled();
  });

  it('vibração leve e forte', () => {
    vibrar(false);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    vibrar(true);
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });
});
```

Run: `npx jest __tests__/components/revelacao/efeitos.test.ts`. Esperado: FAIL (módulo não existe).

- [x] **Step 5: implementação** — `components/revelacao/efeitos.ts`:

```ts
import { PrinterService } from '@/services/PrinterService';
import type { Som } from '@/utils/revelacaoInstantanea';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef } from 'react';
import type { ImageSourcePropType } from 'react-native';

/**
 * Assets da revelação. Todos opcionais: sem o arquivo, a carta cai no texto, o fundo na cor e o
 * efeito no brilho estático. A arte entra acrescentando o `require` aqui (origem e licença em
 * assets/revelacao/LICENCAS.md).
 */
export const IMAGEM_BICHO: Partial<Record<number, ImageSourcePropType>> = {};
export const IMAGEM_VERSO: ImageSourcePropType | null = null;
export const IMAGEM_FUNDO: ImageSourcePropType | null = null;
export const LOTTIE_MOEDAS: object | null = null;
export const LOTTIE_RAIOS: object | null = null;
const SONS: Partial<Record<Som, number>> = {};

/** Maquineta POS (impressora interna CloudPOS): revelação sem Lottie nem sombra animada. */
export const ehModoLeve = (): Promise<boolean> => PrinterService.isInternalPrinterAvailable();

/** Toca os sons da revelação; falha de áudio nunca interrompe a animação. */
export function useSonsRevelacao(): (som: Som) => void {
  const players = useRef<Partial<Record<Som, ReturnType<typeof createAudioPlayer>>>>({});

  useEffect(() => {
    // Modo silencioso do aparelho vale.
    setAudioModeAsync({ playsInSilentMode: false }).catch(() => {});
    const atuais = players.current;
    return () => {
      Object.values(atuais).forEach((p) => {
        try {
          p?.remove();
        } catch {
          // player já liberado
        }
      });
    };
  }, []);

  return useCallback((som: Som) => {
    const arquivo = SONS[som];
    if (arquivo === undefined) return;
    try {
      const player = players.current[som] ?? createAudioPlayer(arquivo);
      players.current[som] = player;
      player.seekTo(0);
      player.play();
    } catch {
      // sem som: segue a animação
    }
  }, []);
}

export function vibrar(forte: boolean): void {
  const promessa = forte
    ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  promessa.catch(() => {});
}
```

Enquanto `SONS` estiver vazio, o caminho do player (e o `catch`) não roda; o teste dele entra na
Task 11, junto dos sons reais. `components/revelacao/` está só no gate global (80%/70%).

- [x] **Step 6: `assets/revelacao/LICENCAS.md`**

```markdown
# Assets da revelação em cartas

Cada arquivo desta pasta com origem, autor e licença de uso comercial. Arquivo sem linha aqui não
entra no app. Mapa dos arquivos em `components/revelacao/efeitos.ts`.

| Arquivo | Origem | Autor | Licença |
|---|---|---|---|
```

- [x] **Step 7: rodar e ver passar** — `npx jest __tests__/components/revelacao/efeitos.test.ts`, depois `npm run typecheck`.

- [x] **Step 8: commit**

```bash
git add package.json package-lock.json __tests__/setup.ts assets/styles/colors.ts components/revelacao/efeitos.ts assets/revelacao/LICENCAS.md __tests__/components/revelacao/efeitos.test.ts
git commit -m "feat(instantaneo): efeitos, sons e tokens da revelação"
```

### Task 7: app — carta e hook de fases

**Files:**
- Create: `components/revelacao/useRevelacao.ts`
- Create: `components/revelacao/CartaResultado.tsx`
- Test: `__tests__/components/revelacao/CartaResultado.test.tsx`
- Test: `__tests__/components/revelacao/useRevelacao.test.ts`

**Interfaces:**
- Consome: Task 5 (`fasesDaCarta`, `avancarFase`, `acelerar`, `proximoItem`, `inicioRevelacao`,
  `faseAtual`, `voltasDaCarta`, `partesDoNumero`), Task 6 (`IMAGEM_BICHO`, `IMAGEM_VERSO`, `colors.revelacao`).
- Produz:
  - `useRevelacao(roteiro: RoteiroRevelacao, modo: ModoRevelacao): { passo: PassoRevelacao; fase: FaseCarta | null; acelerar(): void; proximoItem(): void }`
  - `<CartaResultado carta destaque fase animada leve pequena? />` com `testID="carta-{posicao}"`,
    número em `testID="carta-numero-{posicao}"`, selo `testID="carta-premiada-{posicao}"`.

- [x] **Step 1: teste do hook que falha** — `__tests__/components/revelacao/useRevelacao.test.ts`:

```ts
import { act, renderHook } from '@testing-library/react-native';
import { useRevelacao } from '@/components/revelacao/useRevelacao';
import type { RoteiroRevelacao } from '@/utils/revelacaoInstantanea';

const carta = (posicao: number) => ({
  posicao, numero: '1234', numeroValido: true, grupo: 9, grupoDescricao: 'Cobra', premiada: false,
});
const roteiro: RoteiroRevelacao = {
  itens: [{ modalidade: 'Milhar Instantânea', sigla: 'MINST', palpites: ['1234'], destaque: 'milhar', cartas: [carta(2), carta(1)] }],
  premioTotal: 0,
  ganhou: false,
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('roda as fases pelo tempo de cada uma até o resumo', () => {
  const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
  expect(result.current.fase).toBe('verso');
  act(() => jest.advanceTimersByTime(300));
  expect(result.current.fase).toBe('girando');
  act(() => jest.advanceTimersByTime(900 + 300 + 700 + 400));
  expect(result.current.passo.carta).toBe(1);
  expect(result.current.fase).toBe('suspense');
  act(() => jest.advanceTimersByTime(4550));
  expect(result.current.passo.tela).toBe('resumo');
});

it('acelerar e próximo item', () => {
  const { result } = renderHook(() => useRevelacao(roteiro, 'A'));
  act(() => result.current.acelerar());
  expect(result.current.fase).toBe('aberta');
  act(() => jest.advanceTimersByTime(400 + 4550));
  act(() => result.current.proximoItem());
  expect(result.current.passo.tela).toBe('fechamento');
});

it('modo C não tem timer', () => {
  const { result } = renderHook(() => useRevelacao(roteiro, 'C'));
  expect(result.current.passo.tela).toBe('resumo');
  act(() => jest.advanceTimersByTime(10000));
  expect(result.current.passo.tela).toBe('resumo');
});
```

- [x] **Step 2: rodar e ver falhar** — `npx jest __tests__/components/revelacao/useRevelacao.test.ts`.

- [x] **Step 3: hook** — `components/revelacao/useRevelacao.ts`:

```ts
import {
  acelerar as acelerarPasso,
  avancarFase,
  faseAtual,
  fasesDaCarta,
  inicioRevelacao,
  proximoItem as proximoItemPasso,
  type ModoRevelacao,
  type RoteiroRevelacao,
} from '@/utils/revelacaoInstantanea';
import { useEffect, useState } from 'react';

/** Roda as fases da revelação com timers; a lógica de navegação é pura (utils). */
export function useRevelacao(roteiro: RoteiroRevelacao, modo: ModoRevelacao) {
  const [passo, setPasso] = useState(() => inicioRevelacao(modo));
  const fase = faseAtual(passo, roteiro);

  useEffect(() => {
    if (fase === null) return;
    const carta = roteiro.itens[passo.item].cartas[passo.carta];
    const t = setTimeout(() => setPasso((p) => avancarFase(p, roteiro)), fasesDaCarta(carta.posicao)[passo.fase].ms);
    return () => clearTimeout(t);
  }, [passo, fase, roteiro]);

  return {
    passo,
    fase,
    acelerar: () => setPasso((p) => acelerarPasso(p, roteiro)),
    proximoItem: () => setPasso((p) => proximoItemPasso(p, roteiro, modo)),
  };
}
```

- [x] **Step 4: rodar e ver passar.**

- [x] **Step 5: teste da carta que falha** — `__tests__/components/revelacao/CartaResultado.test.tsx`:

```tsx
import { render } from '@testing-library/react-native';
import React from 'react';
import CartaResultado from '@/components/revelacao/CartaResultado';

const carta = { posicao: 1, numero: '2545', numeroValido: true, grupo: 12, grupoDescricao: 'Elefante', premiada: true };

it('aberta mostra posição, número, grupo e selo da premiada', () => {
  const { getByTestId, getByText } = render(
    <CartaResultado carta={carta} destaque="centena" fase="aberta" animada={false} leve={false} />,
  );
  expect(getByText('1º')).toBeTruthy();
  expect(getByTestId('carta-numero-1')).toHaveTextContent('2545');
  expect(getByText('12 · Elefante')).toBeTruthy();
  expect(getByTestId('carta-premiada-1')).toBeTruthy();
});

it('sem premiação não tem selo; sem imagem cai no texto do grupo', () => {
  const { queryByTestId, getByTestId } = render(
    <CartaResultado carta={{ ...carta, premiada: false }} destaque="milhar" fase="aberta" animada={false} leve />,
  );
  expect(queryByTestId('carta-premiada-1')).toBeNull();
  expect(getByTestId('carta-bicho-texto-1')).toHaveTextContent('12');
});

it('antes de rolar não mostra o número; selo só quando aberta', () => {
  const { queryByTestId } = render(
    <CartaResultado carta={carta} destaque="milhar" fase="bicho" animada leve={false} />,
  );
  expect(queryByTestId('carta-numero-1')).toBeNull();
  expect(queryByTestId('carta-premiada-1')).toBeNull();
});

it('número fora do formato aparece como veio, mesmo rolando', () => {
  const { getByTestId } = render(
    <CartaResultado carta={{ ...carta, numero: '12a', numeroValido: false }} destaque="milhar" fase="rolando" animada leve={false} />,
  );
  expect(getByTestId('carta-numero-1')).toHaveTextContent('12a');
});
```

- [x] **Step 6: rodar e ver falhar.**

- [x] **Step 7: carta** — `components/revelacao/CartaResultado.tsx`:

```tsx
import { colors } from '@/assets/styles/colors';
import { fontFamily } from '@/assets/styles/fontFamily';
import { IMAGEM_BICHO, IMAGEM_VERSO } from '@/components/revelacao/efeitos';
import {
  fasesDaCarta,
  partesDoNumero,
  voltasDaCarta,
  type CartaRevelacao,
  type Destaque,
  type FaseCarta,
} from '@/utils/revelacaoInstantanea';
import { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  carta: CartaRevelacao;
  destaque: Destaque;
  fase: FaseCarta;
  /** false = modo C, reduzir animações ou carta já pousada na faixa. */
  animada: boolean;
  /** Maquineta POS: sem tremor nem brilho animado. */
  leve: boolean;
  pequena?: boolean;
};

const ORDEM: FaseCarta[] = ['suspense', 'verso', 'girando', 'bicho', 'rolando', 'aberta'];
const chegou = (fase: FaseCarta, alvo: FaseCarta) => ORDEM.indexOf(fase) >= ORDEM.indexOf(alvo);
const ALTURA_DIGITO = 44;

/** Uma carta do resultado: verso, giro, bicho, milhar rolando e frente aberta. */
export default function CartaResultado({ carta, destaque, fase, animada, leve, pequena = false }: Props) {
  const voltas = voltasDaCarta(carta.posicao);
  const giroFinal = voltas * 360 + 180;
  const rot = useSharedValue(animada ? 0 : giroFinal);
  const tremor = useSharedValue(0);
  const msGiro = fasesDaCarta(carta.posicao).find((f) => f.fase === 'girando')?.ms ?? 0;

  useEffect(() => {
    if (!animada) {
      rot.value = giroFinal;
      return;
    }
    if (fase === 'girando') {
      rot.value = withTiming(giroFinal, { duration: msGiro, easing: Easing.out(Easing.cubic) });
    } else if (chegou(fase, 'bicho')) {
      rot.value = giroFinal;
    } else {
      rot.value = 0;
    }
    if (fase === 'suspense' && !leve) {
      tremor.value = withRepeat(withSequence(withTiming(-3, { duration: 50 }), withTiming(3, { duration: 50 })), 8, true);
    } else {
      tremor.value = 0;
    }
  }, [fase, animada, leve, giroFinal, msGiro, rot, tremor]);

  const versoStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { translateX: tremor.value }, { rotateY: `${rot.value}deg` }],
  }));
  const frenteStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${rot.value + 180}deg` }],
  }));

  const aberta = fase === 'aberta';
  const imagem = carta.grupo !== null ? IMAGEM_BICHO[carta.grupo] : undefined;
  const { antes, marcado } = partesDoNumero(carta.numero, destaque);
  const rolar = animada && fase === 'rolando' && carta.numeroValido;

  return (
    <View testID={`carta-${carta.posicao}`} style={[styles.carta, pequena && styles.pequena]}>
      <Animated.View style={[styles.face, styles.verso, versoStyle]}>
        {IMAGEM_VERSO ? <Image source={IMAGEM_VERSO} style={styles.imagem} /> : <Text style={styles.interrogacao}>?</Text>}
      </Animated.View>

      <Animated.View
        style={[styles.face, styles.frente, aberta && carta.premiada && styles.premiada, frenteStyle]}
      >
        <View style={styles.placa}>
          <Text style={styles.placaTexto}>{carta.posicao}º</Text>
        </View>

        {chegou(fase, 'bicho') && (
          <View style={styles.bicho}>
            {imagem ? (
              <Image source={imagem} style={styles.imagem} resizeMode="contain" />
            ) : (
              <Text testID={`carta-bicho-texto-${carta.posicao}`} style={styles.bichoTexto}>
                {carta.grupo ?? '—'}
              </Text>
            )}
          </View>
        )}

        {chegou(fase, 'rolando') &&
          (rolar ? (
            <View style={styles.digitos}>
              {carta.numero.split('').map((d, i) => (
                <DigitoRolante key={i} digito={Number(d)} atraso={i * (carta.posicao === 1 ? 250 : 120)} />
              ))}
            </View>
          ) : (
            <Text testID={`carta-numero-${carta.posicao}`} style={[styles.numero, pequena && styles.numeroPequeno]}>
              {antes}
              <Text style={styles.marcado}>{marcado}</Text>
            </Text>
          ))}

        {chegou(fase, 'bicho') && (
          <Text style={styles.grupo} numberOfLines={1}>
            {carta.grupo !== null ? `${carta.grupo} · ${carta.grupoDescricao ?? ''}` : (carta.grupoDescricao ?? '')}
          </Text>
        )}

        {aberta && carta.premiada && (
          <View testID={`carta-premiada-${carta.posicao}`} style={styles.selo}>
            <Text style={styles.seloTexto}>PREMIADO</Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

/** Coluna 0–9 repetida três vezes que rola até o dígito sorteado. */
function DigitoRolante({ digito, atraso }: { digito: number; atraso: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(atraso, withTiming(-(20 + digito) * ALTURA_DIGITO, { duration: 450, easing: Easing.out(Easing.back(1.2)) }));
  }, [digito, atraso, y]);
  const estilo = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={styles.janelaDigito}>
      <Animated.View style={estilo}>
        {Array.from({ length: 30 }, (_, i) => (
          <Text key={i} style={styles.digito}>
            {i % 10}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  carta: { width: 200, height: 280 },
  pequena: { width: 64, height: 90 },
  face: {
    ...StyleSheet.absoluteFillObject,
    backfaceVisibility: 'hidden',
    borderRadius: 14,
    borderWidth: 4,
    borderColor: colors.revelacao.madeira,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  verso: { backgroundColor: colors.revelacao.fundoEscuro },
  frente: { backgroundColor: colors.revelacao.pergaminho, paddingVertical: 8 },
  premiada: { borderColor: colors.revelacao.dourado, borderWidth: 6 },
  interrogacao: { fontSize: 72, color: colors.revelacao.ciano, fontFamily: fontFamily.bold },
  imagem: { width: '80%', height: '45%' },
  placa: {
    position: 'absolute',
    top: 6,
    backgroundColor: colors.revelacao.madeira,
    borderRadius: 6,
    paddingHorizontal: 10,
  },
  placaTexto: { color: colors.revelacao.ciano, fontFamily: fontFamily.bold, fontSize: 16 },
  bicho: { height: '45%', width: '100%', alignItems: 'center', justifyContent: 'center' },
  bichoTexto: { fontSize: 56, color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold },
  digitos: { flexDirection: 'row' },
  janelaDigito: { height: ALTURA_DIGITO, overflow: 'hidden' },
  digito: {
    height: ALTURA_DIGITO,
    fontSize: 36,
    lineHeight: ALTURA_DIGITO,
    color: colors.revelacao.textoCarta,
    fontFamily: fontFamily.bold,
  },
  numero: { fontSize: 36, color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold, opacity: 0.55 },
  numeroPequeno: { fontSize: 14 },
  marcado: { opacity: 1, color: colors.revelacao.textoCarta },
  grupo: { marginTop: 4, color: colors.revelacao.textoCarta, fontFamily: fontFamily.medium, fontSize: 14 },
  selo: {
    position: 'absolute',
    bottom: 8,
    backgroundColor: colors.revelacao.dourado,
    borderRadius: 4,
    paddingHorizontal: 8,
  },
  seloTexto: { color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold, fontSize: 12 },
});
```

Observação para o executor: `opacity: 0.55` no número inteiro e `opacity: 1` no trecho marcado
não sobrescreve a opacidade do pai no React Native. Se o destaque não aparecer no aparelho, trocar
por cor: `numero` com `colors.gray[500]` e `marcado` com `colors.revelacao.textoCarta`. Decidir no
smoke (Task 11) e registrar no Log.

- [x] **Step 8: rodar e ver passar** — `npx jest __tests__/components/revelacao/`.

- [x] **Step 9: commit**

```bash
git add components/revelacao/useRevelacao.ts components/revelacao/CartaResultado.tsx __tests__/components/revelacao/
git commit -m "feat(instantaneo): carta do resultado e hook das fases"
```

### Task 8: app — tela da revelação

**Files:**
- Create: `components/revelacao/LimiteErro.tsx`
- Create: `components/revelacao/RevelacaoInstantanea.tsx`
- Test: `__tests__/components/revelacao/RevelacaoInstantanea.test.tsx`

**Interfaces:**
- Consome: Tasks 5–7; `formatarMoeda` (`@/utils/bilheteHelpers`).
- Produz: `<RevelacaoInstantanea roteiro modo onConcluir />` (default export do arquivo
  `RevelacaoInstantanea.tsx`, já envolvido pelo `LimiteErro`). TestIDs: `revelacao-pular`,
  `revelacao-toque`, `revelacao-proximo`, `revelacao-ver-pule`, `revelacao-fechamento`,
  `revelacao-premio`, `revelacao-efeito-1` (Lottie do 1º).

- [x] **Step 1: testes que falham**

```tsx
import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { BackHandler } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import RevelacaoInstantanea from '@/components/revelacao/RevelacaoInstantanea';
import { ehModoLeve } from '@/components/revelacao/efeitos';
import type { RoteiroRevelacao } from '@/utils/revelacaoInstantanea';

jest.mock('@/components/revelacao/efeitos', () => ({
  ...jest.requireActual('@/components/revelacao/efeitos'),
  ehModoLeve: jest.fn(() => Promise.resolve(false)),
  useSonsRevelacao: () => mockTocar,
  vibrar: jest.fn(),
  LOTTIE_MOEDAS: { fake: true },
  LOTTIE_RAIOS: { fake: true },
}));
const mockTocar = jest.fn();

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: jest.fn(() => false),
}));

const carta = (posicao: number, premiada = false) => ({
  posicao, numero: String(1000 + posicao), numeroValido: true, grupo: posicao, grupoDescricao: 'Bicho', premiada,
});
const roteiro = (premioTotal = 0): RoteiroRevelacao => ({
  itens: [
    { modalidade: 'Milhar Instantânea', sigla: 'MINST', palpites: ['2545', '6545'], destaque: 'milhar', cartas: [carta(2), carta(1, true)] },
    { modalidade: 'Grupo Instantâneo', sigla: 'GINST', palpites: ['15'], destaque: 'grupo', cartas: [carta(1)] },
  ],
  premioTotal,
  ganhou: premioTotal > 0,
});

beforeEach(() => {
  jest.useFakeTimers();
  mockTocar.mockClear();
  (useReducedMotion as jest.Mock).mockReturnValue(false);
  (ehModoLeve as jest.Mock).mockResolvedValue(false);
});
afterEach(() => jest.useRealTimers());

it('modo C abre o primeiro item com tudo visível e navega até o fechamento', async () => {
  const onConcluir = jest.fn();
  const { getByText, getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro(12.5)} modo="C" onConcluir={onConcluir} />);
  expect(getByText('Milhar Instantânea — 2545, 6545')).toBeTruthy();
  expect(getByText('Item 1/2')).toBeTruthy();
  expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  expect(getByTestId('carta-premiada-1')).toBeTruthy();
  expect(getByTestId('revelacao-proximo')).toHaveTextContent('Próximo item (2/2)');

  fireEvent.press(getByTestId('revelacao-proximo'));
  expect(getByText('Grupo Instantâneo — 15')).toBeTruthy();
  expect(getByTestId('revelacao-proximo')).toHaveTextContent('Ver resultado');

  fireEvent.press(getByTestId('revelacao-proximo'));
  expect(getByText('Parabéns!')).toBeTruthy();
  act(() => jest.advanceTimersByTime(1000));
  expect(getByTestId('revelacao-premio')).toHaveTextContent('R$ 12,50');
  expect(mockTocar).toHaveBeenCalledWith('vitoria');

  fireEvent.press(getByTestId('revelacao-ver-pule'));
  expect(onConcluir).toHaveBeenCalledTimes(1);
});

it('sem prêmio: "Não foi desta vez!"', () => {
  const { getByTestId, getByText } = render(<RevelacaoInstantanea roteiro={roteiro(0)} modo="C" onConcluir={jest.fn()} />);
  fireEvent.press(getByTestId('revelacao-proximo'));
  fireEvent.press(getByTestId('revelacao-proximo'));
  expect(getByText('Não foi desta vez! Tente a sorte novamente!')).toBeTruthy();
  expect(mockTocar).toHaveBeenCalledWith('neutro');
});

it('modo A revela carta a carta, com som por fase, e toque acelera', () => {
  const { getByTestId, queryByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  expect(queryByTestId('carta-numero-2')).toBeNull();
  act(() => jest.advanceTimersByTime(300));
  expect(mockTocar).toHaveBeenCalledWith('giro');
  fireEvent.press(getByTestId('revelacao-toque'));
  expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  act(() => jest.advanceTimersByTime(400));
  expect(mockTocar).toHaveBeenCalledWith('rufar'); // 1º prêmio começa com suspense
  expect(queryByTestId('revelacao-efeito-1')).toBeNull();
  act(() => jest.advanceTimersByTime(800 + 300)); // suspense + verso: começa o giro
  expect(getByTestId('revelacao-efeito-1')).toBeTruthy();
  act(() => jest.advanceTimersByTime(1500 + 300 + 1250 + 400));
  expect(getByTestId('revelacao-proximo')).toBeTruthy();
});

it('pular duas vezes chama onConcluir uma vez; voltar do Android também pula', () => {
  const onConcluir = jest.fn();
  const remove = jest.fn();
  let voltar: () => boolean = () => false;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, fn) => {
    voltar = fn as () => boolean;
    return { remove };
  });
  const { getByTestId, unmount } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={onConcluir} />);
  fireEvent.press(getByTestId('revelacao-pular'));
  fireEvent.press(getByTestId('revelacao-pular'));
  expect(voltar()).toBe(true);
  expect(onConcluir).toHaveBeenCalledTimes(1);
  unmount();
  expect(remove).toHaveBeenCalled();
});

it('POS: sem Lottie no 1º prêmio', async () => {
  (ehModoLeve as jest.Mock).mockResolvedValue(true);
  const { queryByTestId, getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  await act(async () => {});
  fireEvent.press(getByTestId('revelacao-toque'));
  act(() => jest.advanceTimersByTime(400 + 800 + 300)); // pousa a 2ª, suspense e verso do 1º
  expect(queryByTestId('revelacao-efeito-1')).toBeNull();
});

it('reduzir animações transforma A em C', () => {
  (useReducedMotion as jest.Mock).mockReturnValue(true);
  const { getByTestId } = render(<RevelacaoInstantanea roteiro={roteiro()} modo="A" onConcluir={jest.fn()} />);
  expect(getByTestId('carta-numero-2')).toHaveTextContent('1002');
  expect(getByTestId('revelacao-proximo')).toBeTruthy();
});

it('erro de render cai no onConcluir', () => {
  const onConcluir = jest.fn();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const quebrado = { ...roteiro(), itens: [{ ...roteiro().itens[0], cartas: null as never }] };
  render(<RevelacaoInstantanea roteiro={quebrado} modo="C" onConcluir={onConcluir} />);
  expect(onConcluir).toHaveBeenCalledTimes(1);
});
```

- [x] **Step 2: rodar e ver falhar** — `npx jest __tests__/components/revelacao/RevelacaoInstantanea.test.tsx`.

- [x] **Step 3: error boundary** — `components/revelacao/LimiteErro.tsx`:

```tsx
import { Component, type ReactNode } from 'react';

type Props = { onErro: () => void; children: ReactNode };

/** Falha na revelação nunca segura a venda: avisa e não renderiza nada (o pule assume). */
export default class LimiteErro extends Component<Props, { falhou: boolean }> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  componentDidCatch() {
    this.props.onErro();
  }

  render() {
    return this.state.falhou ? null : this.props.children;
  }
}
```

- [x] **Step 4: tela** — `components/revelacao/RevelacaoInstantanea.tsx`:

```tsx
import { colors } from '@/assets/styles/colors';
import { fontFamily } from '@/assets/styles/fontFamily';
import CartaResultado from '@/components/revelacao/CartaResultado';
import LimiteErro from '@/components/revelacao/LimiteErro';
import {
  IMAGEM_FUNDO,
  LOTTIE_MOEDAS,
  LOTTIE_RAIOS,
  ehModoLeve,
  useSonsRevelacao,
  vibrar,
} from '@/components/revelacao/efeitos';
import { useRevelacao } from '@/components/revelacao/useRevelacao';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { somDaFase, type ModoRevelacao, type RoteiroRevelacao } from '@/utils/revelacaoInstantanea';
import LottieView from 'lottie-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ImageBackground, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

type Props = { roteiro: RoteiroRevelacao; modo: ModoRevelacao; onConcluir: () => void };

/** Revelação em cartas do resultado instantâneo (spec 2026-12-08). Sempre termina no pule. */
export default function RevelacaoInstantanea(props: Props) {
  const concluido = useRef(false);
  const concluir = useCallback(() => {
    if (concluido.current) return;
    concluido.current = true;
    props.onConcluir();
  }, [props]);

  return (
    <LimiteErro onErro={concluir}>
      <Revelacao {...props} onConcluir={concluir} />
    </LimiteErro>
  );
}

function Revelacao({ roteiro, modo, onConcluir }: Props) {
  const reduzir = useReducedMotion();
  const modoEfetivo: ModoRevelacao = reduzir ? 'C' : modo;
  const animada = modoEfetivo === 'A';
  const { passo, fase, acelerar, proximoItem } = useRevelacao(roteiro, modoEfetivo);
  const [leve, setLeve] = useState(false);
  const tocar = useSonsRevelacao();

  useEffect(() => {
    let vivo = true;
    ehModoLeve()
      .then((v) => vivo && setLeve(v))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onConcluir();
      return true;
    });
    return () => sub.remove();
  }, [onConcluir]);

  const item = roteiro.itens[passo.item];
  const cartaAtual = item.cartas[passo.carta];

  // Som e vibração ao entrar em cada fase.
  useEffect(() => {
    if (!fase || !cartaAtual) return;
    const som = somDaFase(fase, cartaAtual);
    if (som) tocar(som);
    if (fase === 'bicho') vibrar(false);
    if (fase === 'aberta' && cartaAtual.premiada) vibrar(true);
  }, [fase, cartaAtual, tocar]);

  useEffect(() => {
    if (passo.tela === 'fechamento') tocar(roteiro.ganhou ? 'vitoria' : 'neutro');
  }, [passo.tela, roteiro.ganhou, tocar]);

  const conteudo =
    passo.tela === 'fechamento' ? (
      <Fechamento roteiro={roteiro} animada={animada && !leve} onVerPule={onConcluir} />
    ) : (
      <>
        <View style={styles.cabecalho}>
          <Text style={styles.titulo}>{`${item.modalidade} — ${item.palpites.join(', ')}`}</Text>
          <Text style={styles.subtitulo}>{`Item ${passo.item + 1}/${roteiro.itens.length}`}</Text>
        </View>

        {passo.tela === 'cartas' && fase ? (
          <Pressable testID="revelacao-toque" style={styles.palco} onPress={acelerar}>
            {fase === 'suspense' && <Text style={styles.placaPrimeiro}>1º PRÊMIO</Text>}
            {cartaAtual.posicao === 1 && !leve && LOTTIE_RAIOS && (fase === 'girando' || fase === 'aberta') && (
              <LottieView testID="revelacao-efeito-1" source={LOTTIE_RAIOS} autoPlay loop={false} style={styles.efeito} />
            )}
            <CartaResultado carta={cartaAtual} destaque={item.destaque} fase={fase} animada={animada} leve={leve} />
          </Pressable>
        ) : (
          <View style={styles.grade}>
            {[...item.cartas].reverse().map((c) => (
              <CartaResultado key={c.posicao} carta={c} destaque={item.destaque} fase="aberta" animada={false} leve={leve} pequena />
            ))}
          </View>
        )}

        {passo.tela === 'cartas' && (
          <View style={styles.faixa}>
            {item.cartas.slice(0, passo.carta).map((c) => (
              <CartaResultado key={c.posicao} carta={c} destaque={item.destaque} fase="aberta" animada={false} leve={leve} pequena />
            ))}
          </View>
        )}

        {passo.tela === 'resumo' && (
          <TouchableOpacity testID="revelacao-proximo" style={styles.botao} onPress={proximoItem}>
            <Text style={styles.botaoTexto}>
              {passo.item < roteiro.itens.length - 1
                ? `Próximo item (${passo.item + 2}/${roteiro.itens.length})`
                : 'Ver resultado'}
            </Text>
          </TouchableOpacity>
        )}
      </>
    );

  const Fundo = IMAGEM_FUNDO ? ImageBackground : View;
  return (
    <Fundo source={IMAGEM_FUNDO ?? undefined} style={styles.fundo}>
      <TouchableOpacity testID="revelacao-pular" style={styles.pular} onPress={onConcluir}>
        <Text style={styles.pularTexto}>Pular</Text>
      </TouchableOpacity>
      {conteudo}
    </Fundo>
  );
}

function Fechamento({ roteiro, animada, onVerPule }: { roteiro: RoteiroRevelacao; animada: boolean; onVerPule: () => void }) {
  const [valor, setValor] = useState(0);

  // O valor só sobe até o premio_total do backend (efeito visual).
  useEffect(() => {
    if (!roteiro.ganhou) return;
    const passos = 20;
    let i = 0;
    const t = setInterval(() => {
      i += 1;
      setValor(i >= passos ? roteiro.premioTotal : (roteiro.premioTotal * i) / passos);
      if (i >= passos) clearInterval(t);
    }, 1000 / passos);
    return () => clearInterval(t);
  }, [roteiro]);

  return (
    <View testID="revelacao-fechamento" style={styles.fechamento}>
      {roteiro.ganhou && animada && LOTTIE_MOEDAS && (
        <LottieView source={LOTTIE_MOEDAS} autoPlay loop={false} style={styles.efeito} />
      )}
      {roteiro.ganhou ? (
        <>
          <Text style={styles.parabens}>Parabéns!</Text>
          <Text testID="revelacao-premio" style={styles.premio}>{formatarMoeda(valor)}</Text>
        </>
      ) : (
        <Text style={styles.naoFoi}>Não foi desta vez! Tente a sorte novamente!</Text>
      )}
      <TouchableOpacity testID="revelacao-ver-pule" style={styles.botao} onPress={onVerPule}>
        <Text style={styles.botaoTexto}>Ver pule</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: colors.revelacao.fundo, paddingTop: 48, alignItems: 'center' },
  pular: { position: 'absolute', top: 12, right: 16, padding: 8, zIndex: 2 },
  pularTexto: { color: colors.revelacao.ciano, fontFamily: fontFamily.bold, fontSize: 16 },
  cabecalho: { alignItems: 'center', paddingHorizontal: 16 },
  titulo: { color: colors.text.inverse, fontFamily: fontFamily.bold, fontSize: 18, textAlign: 'center' },
  subtitulo: { color: colors.revelacao.ciano, fontFamily: fontFamily.medium, fontSize: 14, marginTop: 4 },
  palco: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  placaPrimeiro: {
    position: 'absolute',
    top: 24,
    backgroundColor: colors.revelacao.madeira,
    color: colors.revelacao.douradoClaro,
    fontFamily: fontFamily.bold,
    fontSize: 24,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  efeito: { ...StyleSheet.absoluteFillObject },
  grade: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', gap: 8 },
  faixa: { flexDirection: 'row', gap: 6, paddingBottom: 16, minHeight: 106 },
  botao: {
    backgroundColor: colors.revelacao.dourado,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginBottom: 24,
  },
  botaoTexto: { color: colors.revelacao.textoCarta, fontFamily: fontFamily.bold, fontSize: 16 },
  fechamento: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 16 },
  parabens: { color: colors.revelacao.douradoClaro, fontFamily: fontFamily.bold, fontSize: 36 },
  premio: { color: colors.text.inverse, fontFamily: fontFamily.bold, fontSize: 32 },
  naoFoi: { color: colors.text.inverse, fontFamily: fontFamily.bold, fontSize: 20, textAlign: 'center', paddingHorizontal: 24 },
});
```

No teste "erro de render", `cartas: null` faz `item.cartas[...]` lançar dentro de `Revelacao`; o
`LimiteErro` chama `concluir` uma vez.

- [x] **Step 5: rodar e ver passar** — `npx jest __tests__/components/revelacao/`. Ajustar os
  tempos dos testes só se a soma das fases (Task 5) mudar.

- [x] **Step 6: commit**

```bash
git add components/revelacao/LimiteErro.tsx components/revelacao/RevelacaoInstantanea.tsx __tests__/components/revelacao/RevelacaoInstantanea.test.tsx
git commit -m "feat(instantaneo): tela de revelação em cartas"
```

### Task 9: app — revelação no carrinho, antes do pule

**Files:**
- Modify: `app/aposta/preview.tsx` (`mostrarRecibo` e o bloco `if (reciboData)`)
- Test: `__tests__/app/preview.test.tsx` (`describe('PreviewScreen — jogo instantâneo')` e o mock de `ApostaService`)

**Interfaces:**
- Consome: `ApostaService.modoResultadoInstantaneo()` (Task 3), `deveRevelar`, `montarRoteiro`,
  `ModoRevelacao`, `RoteiroRevelacao` (Task 4), `RevelacaoInstantanea` (Task 8).

- [x] **Step 1: testes que falham** — no mock de `@/services/apostaService` do arquivo,
  acrescentar `modoResultadoInstantaneo: jest.fn(() => 'N'),`. Junto dos outros `jest.mock`:

```ts
jest.mock('@/components/revelacao/RevelacaoInstantanea', () => {
  const React = require('react');
  const { Text, TouchableOpacity } = require('react-native');
  return ({ roteiro, modo, onConcluir }: any) =>
    React.createElement(
      TouchableOpacity,
      { testID: 'revelacao', onPress: onConcluir },
      React.createElement(Text, null, `REVELACAO ${modo} ${roteiro.itens.length}`),
    );
});
```

No `describe('PreviewScreen — jogo instantâneo')`:

```ts
  const BILHETE_INST = {
    jb_id: 80,
    premio_total: 0,
    sorteios: [
      {
        instantanea: true,
        modalidade_apresentacao: 'Milhar Instantânea',
        modalidade_sigla: 'MINST',
        palpites: ['2545'],
        numeros_sorteados: [{ posicao: 1, numero: '2545', grupo: 12, grupo_descricao: 'Elefante' }],
        sorteado_colocacao: '0',
      },
    ],
  };

  const vender = async () => {
    const tela = renderPreview();
    await tela.findByText(/sorteio é feito na hora/);
    await act(async () => {
      fireEvent.press(tela.getByTestId('confirmar-aposta'));
    });
    return tela;
  };

  it('modo A: revela e depois mostra o pule; carrinho já limpo', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText, getByTestId, queryByText } = await vender();
    expect(await findByText('REVELACAO A 1')).toBeTruthy();
    expect(queryByText('PULE 80')).toBeNull();
    expect(mockCarrinho.limparCarrinho).toHaveBeenCalled();
    fireEvent.press(getByTestId('revelacao'));
    expect(await findByText('PULE 80')).toBeTruthy();
  });

  it('modo C também revela', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('C');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText } = await vender();
    expect(await findByText('REVELACAO C 1')).toBeTruthy();
  });

  it('modo N: pule direto', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('N');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: BILHETE_INST });
    const { findByText, queryByTestId } = await vender();
    expect(await findByText('PULE 80')).toBeTruthy();
    expect(queryByTestId('revelacao')).toBeNull();
  });

  it('pendente reenviada e confirmada revela', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    (carregarVendaPendente as jest.Mock).mockResolvedValue({
      chave: 'v-inst-123456',
      payload: { data: { terminal_id: 7, chave_idempotencia: 'v-inst-123456', jogos: [] } },
      itens: [MILHAR_INST],
      em: 1,
    });
    svc.enviarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { ...BILHETE_INST, reenvio: true } });
    const { findByTestId, findByText } = renderPreview();
    const botao = await findByTestId('reenviar-venda');
    await act(async () => {
      fireEvent.press(botao);
    });
    expect(await findByText('REVELACAO A 1')).toBeTruthy();
  });
```

No `describe('PreviewScreen — confirmar')` (venda JB), acrescentar:

```ts
  it('venda JB nunca revela, mesmo com modo A', async () => {
    svc.modoResultadoInstantaneo.mockReturnValue('A');
    svc.iniciarVenda.mockResolvedValue({ status: 'confirmada', bilhete: { jb_id: 90, sorteios: [{ instantanea: false }] } });
    const { findByText, getByTestId, queryByTestId } = renderPreview();
    await findByText('Extração PT 10:40');
    await act(async () => {
      fireEvent.press(getByTestId('confirmar-aposta'));
    });
    expect(await findByText('PULE 90')).toBeTruthy();
    expect(queryByTestId('revelacao')).toBeNull();
  });
```

No `beforeEach` global do arquivo (onde `carregarVendaPendente` volta para `null`, perto da linha
140), acrescentar `svc.modoResultadoInstantaneo.mockReturnValue('N');` para um teste não vazar o
modo para o outro.

- [x] **Step 2: rodar e ver falhar** — `npx jest __tests__/app/preview.test.tsx`.

- [x] **Step 3: implementação** — em `app/aposta/preview.tsx`:

Imports:

```ts
import RevelacaoInstantanea from '@/components/revelacao/RevelacaoInstantanea';
import {
  deveRevelar,
  montarRoteiro,
  type ModoRevelacao,
  type RoteiroRevelacao,
} from '@/utils/revelacaoInstantanea';
```

Estado, ao lado de `reciboData`:

```ts
  // Revelação em cartas do instantâneo (modo da banca), mostrada antes do pule.
  const [revelacao, setRevelacao] = useState<{ roteiro: RoteiroRevelacao; modo: ModoRevelacao } | null>(null);
```

`mostrarRecibo`:

```ts
  const mostrarRecibo = (bilhete: unknown, daVenda: ApostaItem[]) => {
    setPendente(null);
    const modo = ApostaService.modoResultadoInstantaneo();
    const b = bilhete as BilheteRegistroResponse;
    setRevelacao(deveRevelar(b, modo) ? { roteiro: montarRoteiro(b), modo } : null);
    setReciboData(bilhete);
    if (carrinhoEhDaVenda(daVenda)) limparCarrinho();
  };
```

(importar `BilheteRegistroResponse` de `@/types/aposta`.)

No bloco `if (reciboData)`, dentro do `<Screen>`, trocar o `<PuleTermica .../>` por:

```tsx
            {revelacao ? (
              <RevelacaoInstantanea
                roteiro={revelacao.roteiro}
                modo={revelacao.modo}
                onConcluir={() => setRevelacao(null)}
              />
            ) : (
              <PuleTermica
                data={reciboData}
                onFechar={() => {
                  setReciboData(null);
                  router.dismissAll();
                }}
                onRepetir={repetirVenda}
              />
            )}
```

Se o `Screen` com `contentStyle={styles.reciboScreen}` limitar a largura ou o fundo da revelação,
renderizar a revelação fora do `Screen` (direto no `SafeAreaProvider`) e anotar no Log.

- [x] **Step 4: rodar e ver passar** — `npx jest __tests__/app/preview.test.tsx --coverage --collectCoverageFrom=app/aposta/preview.tsx`.
  Esperado: PASS e 90%+ no `preview.tsx`.

- [x] **Step 5: commit**

```bash
git add app/aposta/preview.tsx __tests__/app/preview.test.tsx
git commit -m "feat(instantaneo): revelação em cartas antes do pule"
```

### Task 10: docs e fechamento do código

**Files:**
- Modify: `docs/product-specs/fluxo-app.md` (§ 5.1)
- Modify: `docs/exec-plans/tech-debt.md`, `docs/exec-plans/README.md`, `docs/exec-plans/roadmap.md`
- Modify: `docs/QUALITY_SCORE.md` (se tiver linha da venda instantânea)

- [x] **Step 1: fluxo-app.md § 5.1** — depois do parágrafo de "Aguarde o sorteio...":

```markdown
Com o modo de resultado da banca em `C` ou `A` (`ModalidadeRestService::jogos`, item 5), o pule
vem depois de uma revelação em cartas: um item por vez, cartas do 5º ao 1º com bicho e milhar,
premiadas (`sorteado_colocacao`) com selo, fechamento "Parabéns!" com o `premio_total` ou "Não foi
desta vez!", e só então o pule. `A` anima (giro, rolagem, efeito no 1º, som e vibração); `C` mostra
as cartas abertas. "Pular" e o voltar do Android vão direto ao pule. Maquineta POS sem Lottie;
"reduzir animações" vira `C`. Reimpressão e detalhe não revelam.
Spec: [[2026-12-08-revelacao-cartas-instantaneo]].
```

- [x] **Step 2: tech-debt.md** — itens novos:

```markdown
- **Arte e sons da revelação em cartas** (2026-12-08): a v1 usa carta em texto, fundo em cor e
  nenhum som/Lottie até os assets chegarem (pedido no spec
  [2026-12-08-revelacao-cartas-instantaneo](../design-docs/2026-12-08-revelacao-cartas-instantaneo.md) § Arte).
  Entram só acrescentando arquivos e `require` em `components/revelacao/efeitos.ts`.
- **Cobertura do `catch` do player de som**: só exercitada quando houver som em `SONS`.
```

- [x] **Step 3: README e roadmap** — em `README.md` (Ativos), linha:
  `- [2026-12-08-revelacao-cartas-instantaneo](active/2026-12-08-revelacao-cartas-instantaneo.md) — resultado instantâneo em cartas (modos N/C/A da banca); backend primeiro`.
  No `roadmap.md`, coluna "Em Andamento": `- [ ] Revelação em cartas do instantâneo [[2026-12-08-revelacao-cartas-instantaneo]] #fase/4`.

- [x] **Step 4: gate completo**

Run: `npm run check`
Esperado: lint, typecheck, testes (com cobertura) e docs:check verdes. No backend,
`composer check` verde.

- [x] **Step 5: commit**

```bash
git add docs/
git commit -m "docs(instantaneo): revelação em cartas no fluxo, dívidas e roadmap"
```

### Task 11: assets v1 e smoke em aparelho (com o usuário)

Não é código; precisa de decisão humana (origem e licença) e de aparelho.

- [x] **Step 1: sons** — escolher com o usuário 8 sons de licença comercial livre (giro, tique,
  trava, acerto, rufar, fanfarra, vitória, neutro), salvar em `assets/revelacao/sons/*.mp3`,
  registrar em `LICENCAS.md` e preencher `SONS` em `efeitos.ts`:

```ts
const SONS: Partial<Record<Som, number>> = {
  giro: require('@/assets/revelacao/sons/giro.mp3'),
  // ... um por som escolhido
};
```

  Acrescentar ao `efeitos.test.ts` o teste do `catch` do player (agora há arquivo), e tirar a
  linha correspondente do `tech-debt.md`.
- [x] **Step 2: Lottie** (trocado por efeitos em código, ver Log) — moedas e raios (LottieFiles, licença livre) em `assets/revelacao/lottie/`,
  `LOTTIE_MOEDAS`/`LOTTIE_RAIOS` com `require`, linha em `LICENCAS.md`.
- [x] **Step 3: APK** — dependências nativas novas:
  `cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a`.
- [x] **Step 4: smoke** — aplicar a migration no backend de teste, ligar o instantâneo e:
  - [x] modo `N`: pule direto, igual antes;
  - [x] modo `C` em celular: cartas abertas, navegação, fechamento, pule;
  - [x] modo `A` em celular médio: fluido, ≤ 15 s por item, som no volume real, vibração;
  - [ ] modo `A` na CloudPOS: sem Lottie, sem travar (**NÃO TESTADO**: sem a maquineta; A32);
  - [x] "Pular" e voltar do Android em cada fase (por amostra no aparelho; "Pular" em todas as fases
    também em teste automático; o voltar usa um caminho só, sem depender da fase);
  - [x] venda com dois itens (Centena + Grupo) e venda premiada;
  - [x] "reduzir animações" ligado no Android;
  - [x] destaque da centena/dezena legível (ver observação da Task 7);
  - [x] som: segue o volume de mídia do aparelho. No silencioso do Android ele toca, e o dono aceitou em 2026-12-26 (ver Log).
- [x] **Step 5: fechar** — `status: concluido`, `git mv` para `completed/`, mover no roadmap e no
  README, Log de progresso com o resultado do smoke.

## Referências

- [[AGENTS]]
- [[golden-principles]]
- [[2026-12-08-revelacao-cartas-instantaneo]]
- [[2026-12-05-jogos-instantaneos]]

## Log de progresso

- 2026-12-08: spec aprovado e plano escrito. Backend primeiro (Tasks 1–2), depois app (3–10),
  assets e smoke com o usuário (11).
- 2026-12-08: Tasks 1–10 implementadas (subagentes em lotes, revisão final da branch inteira +
  uma rodada de correção: voltar do Android via `onRequestClose` do `Modal` e venda isolada de
  erro na revelação). Backend `../zooloo` branch `feat/revelacao-cartas` (`33a1f91`, `61ef222`).
  `npm run check` verde (815 testes; exige Node 22 — o Node 16 do PATH não roda o `jest-expo`).
  `composer check` estoura o timeout de 300 s do Composer: os scripts rodados direto passam.
  Falta a Task 11 (assets, APK, smoke). Beats de animação adiados estão no `tech-debt.md`.
  **Deploy:** aplicar a migration `2026-12-08_cfg_parametros_modo_resultado_instantaneo.sql`
  antes de publicar o backend (sem a coluna, `jogos` falha e a Home fica vazia).
- 2026-12-08: Task 11 Step 1 (sons) feito: 8 cortes de efeitos do Pixabay em
  `assets/revelacao/sons/`, origem e licença em `LICENCAS.md`, pré-carregados na abertura.
  Step 2 trocado: em vez de Lottie, vagalumes (`Vagalumes.tsx`), raios (`RaiosLuz.tsx`) e moedas
  (`ChuvaMoedas.tsx`) em Reanimated, sem arquivo nem licença; `LOTTIE_*` continuam opcionais.
  Entraram também: carta caindo com mola, bicho e selo com zoom, tela escura e placa descendo no
  1º prêmio, tranco na premiada, pulso das premiadas, pouso na faixa, moldura dourada no 1º,
  emoji do bicho. `npm run check` verde (822 testes). Faltam Steps 3–5 (APK, smoke, fechar).
- 2026-12-26: smoke da Task 11 no Samsung A71 (Android 13, app debug) pelo plano
  [2026-12-22-dt-instantaneos](../completed/2026-12-22-dt-instantaneos.md). OK: modos `N`, `C` e `A`, "Pular" e voltar no meio, venda com cinco
  itens, venda premiada (simulada) e arte dos 25 bichos. Sons ouvidos e
  aprovados pelo dono. Faltam: APK release, CloudPOS (o dono testa depois),
  "reduzir animações" e pular ou voltar em cada uma das fases.
- 2026-12-26: segunda sessão no A71 (Android 13), backend de dev, modo `A` trocado por um proxy local, sem mexer no
  parâmetro da banca. Bilhetes de teste `jb_id` 55 a 60 e 62. OK: dois itens (Centena + Grupo) com prêmio real de R$ 36,00 (2º e 4º
  premiados, igual ao `sorteado_colocacao` do banco), venda sem prêmio, números do pule iguais aos das cartas, voltar no giro do
  1º prêmio e no fechamento, "Pular" com toque duplo, "reduzir animações" (abre no resumo, sem animar) e destaque legível.
  Corrigido nesta sessão:
  - Home relê `jogos` ao focar (A74), e resposta antiga não troca o modo da mais nova;
  - o item levava 16,2 s em build release: o atraso de render de cada fase somava. `useRevelacao` agora desconta o atraso
    (até 200 ms por fase, nunca na rolagem nem na carta premiada aberta) e o item leva cerca de 14,7 s;
  - revelação em tela cheia, sem a margem branca do pule (previsto na Task 9);
  - `sorteado_colocacao` com lixo depois do número ("1abc") não marca carta;
  - painel: o combo do modo não tem mais opção vazia, que travava o salvar com o campo escondido.
  Raios do 1º prêmio: a pedido do dono, os traços desenhados em código (`RaiosLuz.tsx`) deram lugar a `raios.webp`, gerada
  pelo Codex (`gpt-6.3-astra`). Giro mais lento (24 s por volta); na maquineta a imagem fica parada. Conferido no A71 (bilhete 60).
  A tela escura do 1º prêmio saiu, também a pedido do dono: escondia a floresta atrás da luz (bilhete 62).
  APK release 1.0.0 (versionCode 4) gerado antes da troca dos raios, e assinado com a chave própria; não instalado no A71, que tem o app debug com outra
  assinatura. Ele aponta para o `apiBaseUrl` de desenvolvimento do `app.json`: não distribuir.
  Som no silencioso do Android (A75): decisão do dono em 2026-12-26, fica como está. Baixar o volume do aparelho já baixa o
  som do jogo. Design ajustado.
  Pendência: CloudPOS (A32), que o dono testa depois.
  Revisão do Codex: 9 apontamentos em duas rodadas, 6 corrigidos, 1 encerrado por decisão do dono (A75) e 2 descartados: Home mantém a lista quando a
  releitura vem vazia ou falha (já era assim, e o backend recusa a venda de jogo desligado) e formato exótico em
  `sorteado_colocacao` ("0x02"; o valor vem do banco). A troca dos raios e da tela escura veio depois e não passou pelo Codex.
- 2026-12-26: plano fechado.
