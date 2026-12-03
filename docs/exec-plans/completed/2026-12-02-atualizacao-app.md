---
created: 2026-12-02
updated: 2026-12-03
fase: Fase 6
status: concluido
branch: feat/atualizacao-app
tags: [tarefa, status/concluido, sistema]
---

# Atualização do app e versão mínima — plano de implementação

> **Para agentes:** use `superpowers:subagent-driven-development` (recomendado) ou
> `superpowers:executing-plans` para executar tarefa a tarefa. Passos com checkbox (`- [ ]`).

**Objetivo:** o app sabe quando está desatualizado, só vende na versão mínima ou acima (o
backend garante) e baixa e instala o APK novo sozinho.

**Arquitetura:** a versão mínima, a versão atual e a URL do APK ficam em `cfg_parametros`
(editadas no painel) e saem pelo endpoint público `AppVersaoRestService::info`. Todo request do
app leva `X-App-Version` (versionCode); `BilheteRestService::registrar` recusa a venda abaixo da
mínima. No app, um provider checa a versão (montagem + volta ao foreground, no máximo a cada
30 min), mostra banner e leva à tela `atualizar`, que baixa o APK e abre o instalador do Android.

**Stack:** PHP 8.2 / Adianti 8.1 / Postgres 15; Expo SDK 54 (`expo-file-system/legacy`,
`expo-intent-launcher`, `expo-application`), Jest.

**Spec:** [atualizacao-app](../../design-docs/atualizacao-app.md). Sub-projeto A de
[[2026-11-26-observabilidade-atualizacao]].

## Restrições globais

- O app não é publicado na Play Store; toda instalação e atualização é por APK próprio.
- Versão = `versionCode` inteiro (`Application.nativeBuildVersion`), nunca `versionName`.
- `app_versao_minima` `NULL` = sem bloqueio.
- Mensagem do bloqueio (exata): `Versão do app desatualizada. Atualize o app para continuar vendendo.`
- Só a venda bloqueia; consulta, 2ª via, caixa e pagamento seguem liberados.
- Header: `X-App-Version`. Campo injetado no backend: `$request['_app_versao']` (int|null).
- Release sem as quatro propriedades `ZOOLOO_*` de assinatura **falha**; nunca cai na debug.
- Backend: comandos no container (`docker exec -i applications_www sh -lc "cd /var/www/html && ..."`).
- App: Node 22 (`export PATH="/c/Users/Israel/AppData/Local/nvm/v22.16.0:$PATH"`).

## Foco de revisão

Casos que a spec implica e que mais tendem a quebrar; cada um tem teste na tarefa indicada.

- Header `X-App-Version` com lixo (`abc`, `-1`, `1.0.0`, vazio) é tratado como ausente →
  venda recusada quando há mínima (Tarefa 2, `lerHeader`).
- `cfg_parametros` sem linha (banco `teste` hoje) → `info` devolve tudo `null` e a venda passa
  (Tarefa 3).
- Sem rede no início → nenhum banner, venda liberada pelo app; o backend continua decidindo
  (Tarefa 6).
- `url_apk` vazio com versão obrigatória → tela de atualização mostra orientação e o botão fica
  desabilitado, sem crash (Tarefa 8).
- Download com HTTP 404 → erro com opção de abrir no navegador; nada de abrir instalador com
  arquivo inválido (Tarefa 8).

---

## Backend (`../zooloo`)

### Tarefa 1: colunas em `cfg_parametros` e campos no painel

**Arquivos:**
- Criar: `../zooloo/app/migrations/2026-12-02_cfg_parametros_app_versao.sql`
- Modificar: `../zooloo/app/model/entities/Parametros.php`
- Modificar: `../zooloo/app/control/parametros/ParametrosForm.php`

**Interfaces:** produz as colunas `app_versao_minima int`, `app_versao_atual int`,
`app_url_apk varchar(255)` usadas pela Tarefa 2.

- [ ] **Passo 1: migration**

```sql
-- Atualização do app por APK próprio (o app não está na Play Store): o painel informa a versão
-- mínima para vender, a versão atual e a URL do APK. Versões são o versionCode do Android.
-- app_versao_minima NULL = sem bloqueio. As colunas legadas versao_id/versao_app não são usadas.
-- Spec: ../app-zooloo/docs/design-docs/atualizacao-app.md
--
-- Idempotente. Rodar nos bancos "applications" e "teste":
-- psql -h postgres -U postgres -d applications -v ON_ERROR_STOP=1 -f 2026-12-02_cfg_parametros_app_versao.sql

ALTER TABLE cfg_parametros ADD COLUMN IF NOT EXISTS app_versao_minima integer;
ALTER TABLE cfg_parametros ADD COLUMN IF NOT EXISTS app_versao_atual integer;
ALTER TABLE cfg_parametros ADD COLUMN IF NOT EXISTS app_url_apk varchar(255);
```

- [ ] **Passo 2: aplicar nos dois bancos**

```bash
for db in applications teste; do
  docker exec -i applications_db psql -U postgres -d $db -v ON_ERROR_STOP=1 \
    < ../zooloo/app/migrations/2026-12-02_cfg_parametros_app_versao.sql
done
docker exec applications_db psql -U postgres -d teste -c "\d cfg_parametros" | grep app_
```
Esperado: as três colunas listadas.

- [ ] **Passo 3: entidade** — em `Parametros::__construct`, depois de `coleta_data_inicio`:

```php
        parent::addAttribute('app_versao_minima');
        parent::addAttribute('app_versao_atual');
        parent::addAttribute('app_url_apk');
```

- [ ] **Passo 4: formulário** — em `ParametrosForm`:
  - junto da criação dos campos (depois de `$coleta_data_inicio`):

```php
        // Atualização do app (versionCode do Android). Mínima vazia = sem bloqueio de venda.
        $app_versao_minima = new TEntry('app_versao_minima');
        $app_versao_atual  = new TEntry('app_versao_atual');
        $app_url_apk       = new TEntry('app_url_apk');
        $app_url_apk->placeholder = 'https://.../download/zooloo-12.apk';
```

  - nas validações: `$app_versao_minima->addValidation('Versão mínima do app', new TNumericValidator);`
    e o mesmo para `$app_versao_atual` (`'Versão atual do app'`);
  - nos tamanhos: `setSize('100%')` nos três;
  - no layout, depois da linha de `coleta_data_inicio`:

```php
        $this->form->addFields([new TLabel('Versão mínima do app (bloqueia venda)')], [$app_versao_minima], [new TLabel('Versão atual do app')], [$app_versao_atual]);
        $this->form->addFields([new TLabel('URL do APK')], [$app_url_apk]);
```

  - em `onSave`, antes de `$object = new Parametros;`, para gravar `NULL` em vez de `''`:

```php
            foreach (['app_versao_minima', 'app_versao_atual', 'app_url_apk'] as $campo) {
                if (isset($data->$campo) && trim((string) $data->$campo) === '') $data->$campo = null;
            }
            if (!empty($data->app_versao_minima) && !empty($data->app_versao_atual)
                && (int) $data->app_versao_minima > (int) $data->app_versao_atual) {
                throw new Exception('A versão mínima do app não pode ser maior que a versão atual.');
            }
```

  Confirme que `TNumericValidator` aceita vazio (campo opcional) em `lib/adianti/validator/`;
  se não aceitar, troque por checagem `ctype_digit` no `onSave`.

- [ ] **Passo 5: conferir no painel** — `http://localhost` → Parâmetros do Sistema: os três
  campos aparecem, salvam e recarregam; vazio grava `NULL`
  (`select app_versao_minima, app_url_apk from cfg_parametros` no banco `applications`).

- [ ] **Passo 6: commit**

```bash
cd ../zooloo && git add app/migrations/2026-12-02_cfg_parametros_app_versao.sql app/model/entities/Parametros.php app/control/parametros/ParametrosForm.php
git commit -m "feat(app-versao): versão mínima, atual e URL do APK em cfg_parametros"
```

### Tarefa 2: `AppVersao` (leitura do header, configuração, bloqueio)

**Arquivos:**
- Criar: `../zooloo/app/service/jb/AppVersao.php`
- Criar: `../zooloo/tests/app-versao.test.php`
- Modificar: `../zooloo/tests/coverage-targets.php`

**Interfaces:**
- Consome: colunas da Tarefa 1.
- Produz:
  - `AppVersao::lerHeader(array $headers): ?int`
  - `AppVersao::config(PDO $conn): array` → `['versao_minima' => ?int, 'versao_atual' => ?int, 'url_apk' => ?string]`
  - `AppVersao::verificar(?int $instalada, ?int $minima): void` (lança `BusinessException`)
  - `AppVersao::exigirMinima(PDO $conn, ?int $instalada): void`
  - `AppVersao::MENSAGEM_DESATUALIZADA`

- [ ] **Passo 1: teste que falha** — `tests/app-versao.test.php`:

```php
<?php

declare(strict_types=1);

require_once __DIR__ . '/../app/lib/util/BusinessException.php';
require_once __DIR__ . '/../app/service/jb/AppVersao.php';

test('app versão: lerHeader aceita versionCode inteiro, em qualquer caixa do nome', function () {
    assertSameValue(12, AppVersao::lerHeader(['X-App-Version' => '12']));
    assertSameValue(7, AppVersao::lerHeader(['x-app-version' => '7']));
    assertSameValue(3, AppVersao::lerHeader(['X-APP-VERSION' => ' 3 ']));
});

test('app versão: lerHeader trata ausente ou lixo como null', function () {
    assertSameValue(null, AppVersao::lerHeader([]));
    foreach (['', 'abc', '-1', '1.0.0', '0', '12a'] as $valor) {
        assertSameValue(null, AppVersao::lerHeader(['X-App-Version' => $valor]), "valor '{$valor}'");
    }
});

test('app versão: sem mínima configurada não bloqueia nada', function () {
    AppVersao::verificar(null, null);
    AppVersao::verificar(1, null);
    assertTrue(true);
});

test('app versão: igual ou acima da mínima passa', function () {
    AppVersao::verificar(5, 5);
    AppVersao::verificar(6, 5);
    assertTrue(true);
});

test('app versão: abaixo da mínima ou sem header recusa com BusinessException', function () {
    foreach ([4, null] as $instalada) {
        $e = null;
        try {
            AppVersao::verificar($instalada, 5);
        } catch (Throwable $t) {
            $e = $t;
        }
        assertTrue($e instanceof BusinessException, 'BusinessException para ' . var_export($instalada, true));
        assertSameValue(AppVersao::MENSAGEM_DESATUALIZADA, $e->getMessage());
    }
});
```

- [ ] **Passo 2: rodar e ver falhar**

```bash
docker exec -i applications_www sh -lc "cd /var/www/html && php -r \"require 'tests/bootstrap.php'; require 'tests/app-versao.test.php'; exit(runTests());\""
```
Esperado: erro de arquivo `AppVersao.php` inexistente.

- [ ] **Passo 3: implementação** — `app/service/jb/AppVersao.php`:

```php
<?php

/**
 * Versão do app mobile (versionCode do Android) contra a configuração do painel.
 *
 * O app não está na Play Store: cada request leva o header `X-App-Version` e a venda é recusada
 * abaixo de `cfg_parametros.app_versao_minima`. Quem bloqueia é o backend; o app só antecipa
 * para a UX. Spec: ../app-zooloo/docs/design-docs/atualizacao-app.md
 */
class AppVersao
{
    const HEADER = 'x-app-version';
    const MENSAGEM_DESATUALIZADA = 'Versão do app desatualizada. Atualize o app para continuar vendendo.';

    /** versionCode do header (inteiro positivo) ou null se ausente/ inválido. */
    public static function lerHeader(array $headers): ?int
    {
        foreach ($headers as $nome => $valor) {
            if (strtolower((string) $nome) !== self::HEADER) continue;
            $valor = trim((string) $valor);
            return ctype_digit($valor) && (int) $valor > 0 ? (int) $valor : null;
        }
        return null;
    }

    /** @return array{versao_minima: ?int, versao_atual: ?int, url_apk: ?string} */
    public static function config(PDO $conn): array
    {
        $r = $conn->query(
            'SELECT app_versao_minima, app_versao_atual, app_url_apk FROM cfg_parametros ORDER BY parametros_id LIMIT 1'
        )->fetch(PDO::FETCH_ASSOC) ?: [];

        $url = trim((string) ($r['app_url_apk'] ?? ''));
        return [
            'versao_minima' => isset($r['app_versao_minima']) ? (int) $r['app_versao_minima'] : null,
            'versao_atual'  => isset($r['app_versao_atual']) ? (int) $r['app_versao_atual'] : null,
            'url_apk'       => $url !== '' ? $url : null,
        ];
    }

    /** Recusa a venda quando há mínima e o app não informou versão ou está abaixo dela. */
    public static function verificar(?int $instalada, ?int $minima): void
    {
        if ($minima === null) return;
        if ($instalada === null || $instalada < $minima) {
            throw new BusinessException(self::MENSAGEM_DESATUALIZADA);
        }
    }

    public static function exigirMinima(PDO $conn, ?int $instalada): void
    {
        self::verificar($instalada, self::config($conn)['versao_minima']);
    }
}
```

- [ ] **Passo 4: rodar e ver passar** (mesmo comando do passo 2). Esperado: 5 testes passando.

- [ ] **Passo 5: gate de cobertura** — em `tests/coverage-targets.php`, acrescente
  `'app/service/jb/AppVersao.php',`.

- [ ] **Passo 6: commit**

```bash
cd ../zooloo && git add app/service/jb/AppVersao.php tests/app-versao.test.php tests/coverage-targets.php
git commit -m "feat(app-versao): leitura do X-App-Version e bloqueio abaixo da versão mínima"
```

### Tarefa 3: endpoint público, header no `rest.php` e bloqueio no `registrar`

**Arquivos:**
- Criar: `../zooloo/app/service/rest/AppVersaoRestService.php`
- Modificar: `../zooloo/rest.php` (CORS, `unset`, whitelist, injeção de `_app_versao`)
- Modificar: `../zooloo/app/service/rest/BilheteRestService.php:62` (depois do `TTransaction::open`)
- Modificar: `../zooloo/tests/rest-endpoints-contract.test.php`
- Modificar: `../zooloo/tests/coverage-targets.php` (`'app/service/rest/AppVersaoRestService.php',`)
- Criar: `../zooloo/tests/integration/app-versao.test.php`

**Interfaces:**
- Consome: `AppVersao::config`, `AppVersao::exigirMinima`, `AppVersao::lerHeader`.
- Produz: `AppVersaoRestService::info($param)` →
  `{ versao_minima: int|null, versao_atual: int|null, url_apk: string|null }` (contrato usado
  pela Tarefa 5).

- [ ] **Passo 1: testes que falham**

Em `tests/rest-endpoints-contract.test.php`, novo teste:

```php
test('rest.php: info de versão é público e X-App-Version só vem do header', function () {
    $content = file_get_contents(__DIR__ . '/../rest.php');
    assertContainsText("\$class === 'AppVersaoRestService' && \$method === 'info'", $content);
    assertContainsText("\$request['_app_versao'] = AppVersao::lerHeader(\$headers);", $content);
    assertContainsText("unset(\$request['_auth'], \$request['_app_versao']);", $content, '_app_versao do corpo deve ser descartado');
    assertContainsText('X-App-Version', $content, 'CORS Allow-Headers');
});
```

`tests/integration/app-versao.test.php`:

```php
<?php

declare(strict_types=1);

/**
 * Versão mínima do app: `info` público e recusa da venda abaixo da mínima.
 * O banco `teste` pode não ter linha em cfg_parametros: o helper cria e remove.
 */

/** Roda $fn com cfg_parametros configurado; restaura o estado anterior no fim. */
function av_com_config(?int $minima, ?int $atual, ?string $url, callable $fn): void
{
    $pdo = fx_pdo();
    $id = $pdo->query('SELECT parametros_id FROM cfg_parametros ORDER BY parametros_id LIMIT 1')->fetchColumn();
    $criou = false;
    if ($id === false) {
        $id = (int) $pdo->query("INSERT INTO cfg_parametros (nome_banca) VALUES ('Teste app versão') RETURNING parametros_id")->fetchColumn();
        $criou = true;
    }
    $antes = $pdo->query("SELECT app_versao_minima, app_versao_atual, app_url_apk FROM cfg_parametros WHERE parametros_id = {$id}")->fetch(PDO::FETCH_ASSOC);
    $upd = $pdo->prepare('UPDATE cfg_parametros SET app_versao_minima = ?, app_versao_atual = ?, app_url_apk = ? WHERE parametros_id = ?');
    try {
        $upd->execute([$minima, $atual, $url, $id]);
        $fn();
    } finally {
        if ($criou) {
            $pdo->exec("DELETE FROM cfg_parametros WHERE parametros_id = {$id}");
        } else {
            $upd->execute([$antes['app_versao_minima'], $antes['app_versao_atual'], $antes['app_url_apk'], $id]);
        }
    }
}

test('app versão: info devolve mínima, atual e URL do painel', function () {
    av_com_config(5, 7, 'https://exemplo/download/zooloo-7.apk', function () {
        $r = AppVersaoRestService::info([]);
        assertSameValue(['versao_minima' => 5, 'versao_atual' => 7, 'url_apk' => 'https://exemplo/download/zooloo-7.apk'], $r);
    });
});

test('app versão: info sem nada configurado devolve nulls', function () {
    av_com_config(null, null, '', function () {
        $r = AppVersaoRestService::info([]);
        assertSameValue(['versao_minima' => null, 'versao_atual' => null, 'url_apk' => null], $r);
    });
});

test('app versão: registrar recusa venda abaixo da mínima antes de tocar no bilhete', function () {
    // A recusa vem antes de carregar o vendedor: qualquer usuário serve.
    av_com_config(5, 5, null, function () {
        foreach ([4, null] as $versao) {
            $e = null;
            try {
                BilheteRestService::registrar([
                    '_auth'       => ['id' => 1],
                    '_app_versao' => $versao,
                    'data'        => ['terminal_id' => 1, 'jogos' => [['sorteio_id' => 0]]],
                ]);
            } catch (Throwable $t) {
                $e = $t;
            }
            assertTrue($e instanceof BusinessException, 'BusinessException para ' . var_export($versao, true));
            assertSameValue(AppVersao::MENSAGEM_DESATUALIZADA, $e->getMessage());
        }
    });
});
```

- [ ] **Passo 2: rodar e ver falhar**

```bash
docker exec -i applications_www sh -lc "cd /var/www/html && composer test && composer test:integration"
```
Esperado: falham o teste de contrato (textos ausentes no `rest.php`) e os três de integração
(`AppVersaoRestService` inexistente; `registrar` não recusa).

- [ ] **Passo 3: `AppVersaoRestService`**

```php
<?php

use Adianti\Database\TTransaction;

/**
 * Versão do app para a checagem de atualização. Público (sem Bearer, whitelist no rest.php):
 * o app consulta já na tela de login. Não expõe nada além do que o painel publica.
 */
class AppVersaoRestService
{
    public static function info($param)
    {
        try
        {
            TTransaction::open('permission');
            $config = AppVersao::config(TTransaction::get());
            TTransaction::close();
            return $config;
        }
        catch (Exception $e)
        {
            TTransaction::rollback();
            throw $e;
        }
    }
}
```

- [ ] **Passo 4: `rest.php`**
  - `Access-Control-Allow-Headers`: `Content-Type, Authorization, X-Requested-With, X-App-Version`.
  - Troque `unset($request['_auth']);` e o comentário acima por:

```php
        // `_auth` e `_app_versao` só podem vir do servidor (token validado, header); nunca do corpo.
        unset($request['_auth'], $request['_app_versao']);
```

  - Depois da linha `$headers['Authorization'] = ...`:

```php
        $request['_app_versao'] = AppVersao::lerHeader($headers);
```

  - No bloco público:

```php
            $is_versao   = ($class === 'AppVersaoRestService' && $method === 'info');

            if ($is_login || $is_refresh || $is_versao) {
```

- [ ] **Passo 5: `registrar`** — em `BilheteRestService::registrar`, logo depois do bloco
  `if ($jb_existente) { ... return ...; }` (o reenvio de venda já gravada devolve o bilhete
  mesmo de app desatualizado; só venda nova é recusada — decisão da revisão da Tarefa 3):

```php
            // APK abaixo da versão mínima do painel não vende (o app só antecipa para a UX).
            AppVersao::exigirMinima(TTransaction::get(), $param['_app_versao'] ?? null);
```

- [ ] **Passo 6: rodar e ver passar** (comando do passo 2). Esperado: tudo verde, inclusive as
  suítes de bilhete já existentes (o banco `teste` não tem mínima configurada).

- [ ] **Passo 7: smoke HTTP**

```bash
curl -s -X POST http://localhost/rest.php -H 'Content-Type: application/json' \
  -d '{"class":"AppVersaoRestService","method":"info"}'
```
Esperado: `{"status":"success","data":{"versao_minima":...}}` sem `Authorization`.

- [ ] **Passo 8: commit**

```bash
cd ../zooloo && git add app/service/rest/AppVersaoRestService.php rest.php app/service/rest/BilheteRestService.php tests/rest-endpoints-contract.test.php tests/integration/app-versao.test.php
git commit -m "feat(app-versao): endpoint público de versão e venda recusada abaixo da mínima"
```

### Tarefa 4: hospedagem do APK e docs do backend

**Arquivos:**
- Criar: `../zooloo/download/.gitkeep`
- Modificar: `../zooloo/.gitignore`
- Modificar: `../zooloo/docs/references/api-contract.md`, `../zooloo/docs/references/schema-banco.md`
- Criar: `../zooloo/docs/exec-plans/active/2026-12-02-atualizacao-app.md`

- [ ] **Passo 1:** `.gitignore` ganha `download/*.apk`; criar `download/.gitkeep`. Conferir o
  MIME servido: copie um arquivo qualquer para `download/teste.apk` e rode
  `curl -sI http://localhost/download/teste.apk | grep -i content-type`. Esperado
  `application/vnd.android.package-archive`. Se vier outro, criar `download/.htaccess` com
  `AddType application/vnd.android.package-archive .apk`. Apague o `teste.apk`.
- [ ] **Passo 2: `api-contract.md`**:
  - linha `AppVersaoRestService | info | sim (público, sem Bearer)` na tabela de serviços;
  - parágrafo na seção de segurança do `rest.php`: header `X-App-Version` (versionCode) vira
    `_app_versao`; o do corpo é descartado; `registrar` responde 422 com a mensagem exata da
    restrição global quando falta ou está abaixo de `app_versao_minima`.
- [ ] **Passo 3: `schema-banco.md`**: item da migration `2026-12-02_cfg_parametros_app_versao.sql`
  no padrão dos outros (colunas, `NULL` = sem bloqueio, aplicada em `applications` e `teste`).
- [ ] **Passo 4: plano no backend** — `docs/exec-plans/active/2026-12-02-atualizacao-app.md`
  curto: aponta para este plano e para a spec, lista as Tarefas 1–4 como backend.
- [ ] **Passo 5:** `composer check` verde:

```bash
docker exec -i applications_www sh -lc "cd /var/www/html && composer check"
```

- [ ] **Passo 6: commit**

```bash
cd ../zooloo && git add .gitignore download/.gitkeep docs/
git commit -m "docs(app-versao): contrato, schema e pasta de download do APK"
```

---

## App (`app-zooloo`)

### Tarefa 5: header `X-App-Version` e serviço de versão

**Arquivos:**
- Modificar: `services/apiClient.ts:122-126`
- Criar: `services/appVersao.ts`
- Modificar: `__tests__/setup.ts` (mock de `expo-application`)
- Modificar: `__tests__/services/apiClient.test.ts`
- Criar: `__tests__/services/appVersao.test.ts`

**Interfaces:**
- Consome: contrato `AppVersaoRestService::info` (Tarefa 3).
- Produz (em `@/services/appVersao`):
  - `interface InfoVersao { versao_minima: number | null; versao_atual: number | null; url_apk: string | null }`
  - `type SituacaoVersao = 'ok' | 'disponivel' | 'obrigatoria'`
  - `versionCodeInstalado(): number | null`
  - `consultarVersao(): Promise<InfoVersao>`
  - `situacao(instalada: number | null, info: InfoVersao | null): SituacaoVersao`

- [ ] **Passo 1: mock** — em `__tests__/setup.ts`, no mock de `expo-application`, acrescente
  `nativeBuildVersion: '5',`.

- [ ] **Passo 2: testes que falham**

Em `__tests__/services/apiClient.test.ts`:

```ts
describe('apiCall — versão do app', () => {
  it('envia X-App-Version com o versionCode instalado', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      status: 200,
      json: async () => ({ status: 'success', data: null }),
    });
    await apiCall({ class: 'X', method: 'y' }, { skipAuth: true });
    expect((global.fetch as jest.Mock).mock.calls[0][1].headers['X-App-Version']).toBe('5');
  });
});
```

`__tests__/services/appVersao.test.ts`:

```ts
// @ts-nocheck
import * as Application from 'expo-application';
import { apiCall } from '@/services/apiClient';
import { consultarVersao, situacao, versionCodeInstalado } from '@/services/appVersao';

jest.mock('@/services/apiClient', () => ({ apiCall: jest.fn() }));

const info = (versao_minima, versao_atual) => ({ versao_minima, versao_atual, url_apk: 'https://x/z.apk' });

describe('versionCodeInstalado', () => {
  afterEach(() => { Application.nativeBuildVersion = '5'; });

  it('converte o versionCode nativo', () => {
    expect(versionCodeInstalado()).toBe(5);
  });

  it('devolve null sem versão nativa (web, testes)', () => {
    Application.nativeBuildVersion = null;
    expect(versionCodeInstalado()).toBeNull();
  });
});

describe('situacao', () => {
  it.each([
    [5, info(6, 7), 'obrigatoria'],
    [5, info(5, 7), 'disponivel'],
    [5, info(null, 6), 'disponivel'],
    [5, info(5, 5), 'ok'],
    [5, info(null, null), 'ok'],
    [null, info(9, 9), 'ok'],
    [5, null, 'ok'],
  ])('instalada %p com %j = %p', (instalada, i, esperado) => {
    expect(situacao(instalada, i)).toBe(esperado);
  });
});

describe('consultarVersao', () => {
  it('chama o endpoint público sem auth', async () => {
    apiCall.mockResolvedValueOnce(info(1, 2));
    await expect(consultarVersao()).resolves.toEqual(info(1, 2));
    expect(apiCall).toHaveBeenCalledWith({ class: 'AppVersaoRestService', method: 'info' }, { skipAuth: true });
  });
});
```

- [ ] **Passo 3: rodar e ver falhar**

```bash
export PATH="/c/Users/Israel/AppData/Local/nvm/v22.16.0:$PATH"
npx jest __tests__/services/apiClient.test.ts __tests__/services/appVersao.test.ts
```

- [ ] **Passo 4: implementação**

`services/appVersao.ts`:

```ts
import * as Application from 'expo-application';
import { apiCall } from './apiClient';

/** Configuração publicada no painel (`cfg_parametros`). Versões = versionCode do Android. */
export interface InfoVersao {
  versao_minima: number | null;
  versao_atual: number | null;
  url_apk: string | null;
}

export type SituacaoVersao = 'ok' | 'disponivel' | 'obrigatoria';

/** versionCode do APK instalado; null fora do Android nativo (web, testes). */
export function versionCodeInstalado(): number | null {
  const v = Number.parseInt(Application.nativeBuildVersion ?? '', 10);
  return Number.isFinite(v) ? v : null;
}

/** Endpoint público: funciona antes do login. */
export function consultarVersao(): Promise<InfoVersao> {
  return apiCall<InfoVersao>({ class: 'AppVersaoRestService', method: 'info' }, { skipAuth: true });
}

/**
 * `obrigatoria` abaixo da mínima (o backend recusa a venda), `disponivel` abaixo da atual.
 * Versão instalada desconhecida não bloqueia: quem decide a venda é o backend.
 */
export function situacao(instalada: number | null, info: InfoVersao | null): SituacaoVersao {
  if (instalada === null || !info) return 'ok';
  if (info.versao_minima !== null && instalada < info.versao_minima) return 'obrigatoria';
  if (info.versao_atual !== null && instalada < info.versao_atual) return 'disponivel';
  return 'ok';
}
```

`services/apiClient.ts`: `import * as Application from 'expo-application';` no topo (não importar
`appVersao`, que importa o `apiClient`) e, depois de montar `headers`:

```ts
  // Versão do APK (versionCode): o backend recusa a venda abaixo da versão mínima.
  if (Application.nativeBuildVersion) headers['X-App-Version'] = Application.nativeBuildVersion;
```

- [ ] **Passo 5: rodar e ver passar** (comando do passo 3).

- [ ] **Passo 6: commit**

```bash
git add services/appVersao.ts services/apiClient.ts __tests__/setup.ts __tests__/services/apiClient.test.ts __tests__/services/appVersao.test.ts
git commit -m "feat(atualizacao): header X-App-Version e consulta da versão mínima"
```

### Tarefa 6: `AppVersaoProvider` / `useAppVersao`

**Arquivos:**
- Criar: `context/AppVersaoContext.tsx`
- Criar: `__tests__/context/AppVersaoContext.test.tsx`

**Interfaces:**
- Consome: `consultarVersao`, `situacao`, `versionCodeInstalado` (Tarefa 5).
- Produz: `AppVersaoProvider`, `useAppVersao(): { info: InfoVersao | null; instalada: number | null; situacao: SituacaoVersao; verificar: (forcar?: boolean) => Promise<void> }`,
  `INTERVALO_VERIFICACAO_MS = 30 * 60 * 1000`.

- [ ] **Passo 1: teste que falha** — `__tests__/context/AppVersaoContext.test.tsx`:

```tsx
// @ts-nocheck
import React from 'react';
import { AppState, Text } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import { AppVersaoProvider, INTERVALO_VERIFICACAO_MS, useAppVersao } from '@/context/AppVersaoContext';
import { consultarVersao } from '@/services/appVersao';

jest.mock('@/services/appVersao', () => ({
  ...jest.requireActual('@/services/appVersao'),
  consultarVersao: jest.fn(),
  versionCodeInstalado: () => 5,
}));

let mudarEstado;
function Mostra() {
  const { situacao } = useAppVersao();
  return <Text testID="situacao">{situacao}</Text>;
}
const montar = () => render(<AppVersaoProvider><Mostra /></AppVersaoProvider>);

describe('AppVersaoProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
      mudarEstado = fn;
      return { remove: jest.fn() };
    });
  });

  it('checa ao montar e expõe a situação', async () => {
    consultarVersao.mockResolvedValue({ versao_minima: 6, versao_atual: 6, url_apk: 'u' });
    const { getByTestId } = montar();
    await waitFor(() => expect(getByTestId('situacao').props.children).toBe('obrigatoria'));
  });

  it('sem rede fica ok e não quebra', async () => {
    consultarVersao.mockRejectedValue(new Error('offline'));
    const { getByTestId } = montar();
    await waitFor(() => expect(consultarVersao).toHaveBeenCalledTimes(1));
    expect(getByTestId('situacao').props.children).toBe('ok');
  });

  it('volta ao foreground checa no máximo uma vez a cada 30 min', async () => {
    const agora = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    consultarVersao.mockResolvedValue({ versao_minima: null, versao_atual: null, url_apk: null });
    montar();
    await waitFor(() => expect(consultarVersao).toHaveBeenCalledTimes(1));

    await act(async () => mudarEstado('active'));
    expect(consultarVersao).toHaveBeenCalledTimes(1);

    agora.mockReturnValue(1_000_000 + INTERVALO_VERIFICACAO_MS);
    await act(async () => mudarEstado('active'));
    expect(consultarVersao).toHaveBeenCalledTimes(2);
    agora.mockRestore();
  });

  it('falha de rede libera nova tentativa no próximo foreground', async () => {
    consultarVersao.mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ versao_minima: 6, versao_atual: 6, url_apk: 'u' });
    const { getByTestId } = montar();
    await waitFor(() => expect(consultarVersao).toHaveBeenCalledTimes(1));
    await act(async () => mudarEstado('active'));
    await waitFor(() => expect(getByTestId('situacao').props.children).toBe('obrigatoria'));
  });
});
```

- [ ] **Passo 2: rodar e ver falhar** — `npx jest __tests__/context/AppVersaoContext.test.tsx`.

- [ ] **Passo 3: implementação** — `context/AppVersaoContext.tsx`:

```tsx
import {
  InfoVersao,
  SituacaoVersao,
  consultarVersao,
  situacao as calcularSituacao,
  versionCodeInstalado,
} from '@/services/appVersao';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

export const INTERVALO_VERIFICACAO_MS = 30 * 60 * 1000;

interface AppVersaoValor {
  info: InfoVersao | null;
  instalada: number | null;
  situacao: SituacaoVersao;
  /** `forcar` ignora o intervalo mínimo (botão "Verificar de novo"). */
  verificar: (forcar?: boolean) => Promise<void>;
}

const AppVersaoContext = createContext<AppVersaoValor | null>(null);

/** Checa a versão ao abrir o app e ao voltar ao foreground (no máximo a cada 30 min). */
export function AppVersaoProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<InfoVersao | null>(null);
  const ultimaVerificacao = useRef(0);

  const verificar = useCallback(async (forcar = false) => {
    if (!forcar && Date.now() - ultimaVerificacao.current < INTERVALO_VERIFICACAO_MS) return;
    ultimaVerificacao.current = Date.now();
    try {
      setInfo(await consultarVersao());
    } catch {
      // Sem rede: mantém o último resultado e tenta de novo no próximo foreground.
      ultimaVerificacao.current = 0;
    }
  }, []);

  useEffect(() => {
    verificar(true);
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') verificar();
    });
    return () => sub.remove();
  }, [verificar]);

  const instalada = versionCodeInstalado();
  const valor = useMemo(
    () => ({ info, instalada, situacao: calcularSituacao(instalada, info), verificar }),
    [info, instalada, verificar],
  );

  return <AppVersaoContext.Provider value={valor}>{children}</AppVersaoContext.Provider>;
}

export function useAppVersao(): AppVersaoValor {
  const valor = useContext(AppVersaoContext);
  if (!valor) throw new Error('useAppVersao precisa estar dentro de AppVersaoProvider');
  return valor;
}
```

- [ ] **Passo 4: rodar e ver passar.**

- [ ] **Passo 5: commit**

```bash
git add context/AppVersaoContext.tsx __tests__/context/AppVersaoContext.test.tsx
git commit -m "feat(atualizacao): provider que checa a versão mínima no início e no foreground"
```

### Tarefa 7: banner, bloqueio da venda na home e rota `atualizar`

**Arquivos:**
- Criar: `components/AtualizacaoBanner.tsx`
- Criar: `__tests__/components/AtualizacaoBanner.test.tsx`
- Modificar: `app/_layout.tsx` (provider, `Stack.Screen`, rota livre)
- Modificar: `app/(tabs)/index.tsx` (banner + bloqueio em `escolherJogo`)
- Modificar: `app/login.tsx` (banner acima do header)
- Modificar: `__tests__/app/home.test.tsx`, `__tests__/app/login.test.tsx` (mock do contexto)

**Interfaces:**
- Consome: `useAppVersao` (Tarefa 6).
- Produz: rota `/atualizar` (a tela nasce na Tarefa 8); `AtualizacaoBanner` sem props.

- [ ] **Passo 1: testes que falham**

`__tests__/components/AtualizacaoBanner.test.tsx`:

```tsx
// @ts-nocheck
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { AtualizacaoBanner } from '@/components/AtualizacaoBanner';
import { useAppVersao } from '@/context/AppVersaoContext';

jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

describe('AtualizacaoBanner', () => {
  it('não aparece com a versão em dia', () => {
    useAppVersao.mockReturnValue({ situacao: 'ok' });
    expect(render(<AtualizacaoBanner />).queryByTestId('banner-atualizacao')).toBeNull();
  });

  it('avisa versão disponível e abre a tela de atualização', () => {
    useAppVersao.mockReturnValue({ situacao: 'disponivel' });
    const { getByTestId, getByText } = render(<AtualizacaoBanner />);
    getByText('Nova versão disponível. Toque para atualizar.');
    fireEvent.press(getByTestId('banner-atualizacao'));
    expect(router.push).toHaveBeenCalledWith('/atualizar');
  });

  it('avisa atualização obrigatória', () => {
    useAppVersao.mockReturnValue({ situacao: 'obrigatoria' });
    render(<AtualizacaoBanner />).getByText('Atualização obrigatória. Toque para atualizar e voltar a vender.');
  });
});
```

Em `__tests__/app/home.test.tsx`: mock do contexto, controlado por variável, e o teste novo.

```tsx
const mockVersao = { situacao: 'ok' };
jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: () => mockVersao }));
// no beforeEach: mockVersao.situacao = 'ok';

it('com atualização obrigatória, tocar num jogo abre a tela de atualização', async () => {
  mockVersao.situacao = 'obrigatoria';
  const { findByTestId } = render(<HomeScreen />);
  fireEvent.press(await findByTestId('jogo-JB'));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/atualizar'));
  expect(router.push).not.toHaveBeenCalledWith('/aposta/modalidades');
});
```

Em `__tests__/app/login.test.tsx`: `jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: () => ({ situacao: 'ok' }) }));`.

- [ ] **Passo 2: rodar e ver falhar** —
  `npx jest __tests__/components/AtualizacaoBanner.test.tsx __tests__/app/home.test.tsx __tests__/app/login.test.tsx`.

- [ ] **Passo 3: implementação**

`components/AtualizacaoBanner.tsx`:

```tsx
import { colors } from '@/assets/styles/colors';
import { useAppVersao } from '@/context/AppVersaoContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

/** Aviso de versão nova; abaixo da mínima fica vermelho (o backend recusa a venda). */
export function AtualizacaoBanner() {
  const { situacao } = useAppVersao();
  if (situacao === 'ok') return null;

  const obrigatoria = situacao === 'obrigatoria';
  return (
    <TouchableOpacity
      testID="banner-atualizacao"
      accessibilityRole="button"
      style={[styles.banner, obrigatoria && styles.bannerObrigatoria]}
      onPress={() => router.push('/atualizar')}
    >
      <Ionicons
        name={obrigatoria ? 'alert-circle' : 'cloud-download-outline'}
        size={20}
        color={obrigatoria ? colors.white : colors.blue[700]}
      />
      <Text style={[styles.texto, obrigatoria && styles.textoObrigatoria]}>
        {obrigatoria
          ? 'Atualização obrigatória. Toque para atualizar e voltar a vender.'
          : 'Nova versão disponível. Toque para atualizar.'}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: colors.blue[50],
    borderWidth: 1,
    borderColor: colors.blue[200],
  },
  bannerObrigatoria: {
    backgroundColor: colors.danger.DEFAULT,
    borderColor: colors.danger.DEFAULT,
  },
  texto: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.blue[700],
  },
  textoObrigatoria: {
    color: colors.white,
  },
});
```

`app/(tabs)/index.tsx`:
  - imports: `AtualizacaoBanner` e `useAppVersao`;
  - no componente: `const { situacao: situacaoVersao } = useAppVersao();`;
  - primeira linha de `escolherJogo`:

```tsx
    // Abaixo da versão mínima o backend recusa a venda: vai direto para a atualização.
    if (situacaoVersao === 'obrigatoria') {
      router.push('/atualizar');
      return;
    }
```

  - `<AtualizacaoBanner />` logo antes do `<ScrollView style={styles.actions} ...>`.

`app/login.tsx`: `<AtualizacaoBanner />` como primeiro filho de `<View style={styles.container}>`.

`app/_layout.tsx`:
  - `import { AppVersaoProvider } from '@/context/AppVersaoContext';` e envolver
    `<AuthProvider>` com `<AppVersaoProvider>`;
  - `const ROTAS_LIVRES = new Set(['atualizar']);` ao lado de `PUBLIC_ROUTES`, com comentário
    "Abertas logado ou não: sem redirecionamento.";
  - no `useEffect`, depois de `const root = ...`:

```tsx
    if (root != null && ROTAS_LIVRES.has(root)) {
      SplashScreen.hideAsync();
      return;
    }
```

  - `<Stack.Screen name="atualizar" options={{ headerShown: true, title: 'Atualizar app' }} />`.

- [ ] **Passo 4: rodar e ver passar** (comando do passo 2). A rota `/atualizar` ainda não
  existe: o `typecheck` só fecha na Tarefa 8.

- [ ] **Passo 5: commit**

```bash
git add components/AtualizacaoBanner.tsx __tests__/components/AtualizacaoBanner.test.tsx app/_layout.tsx "app/(tabs)/index.tsx" app/login.tsx __tests__/app/home.test.tsx __tests__/app/login.test.tsx
git commit -m "feat(atualizacao): banner de versão e venda bloqueada abaixo da mínima"
```

### Tarefa 8: tela `atualizar` (download e instalação do APK)

**Arquivos:**
- Modificar: `package.json` (via `npx expo install`), `app.json`
- Criar: `services/atualizacaoApk.ts`
- Criar: `__tests__/services/atualizacaoApk.test.ts`
- Criar: `app/atualizar.tsx`
- Criar: `__tests__/app/atualizar.test.tsx`

**Interfaces:**
- Consome: `useAppVersao` (Tarefa 6).
- Produz: `baixarEInstalar(url: string, onProgresso: (fracao: number) => void): Promise<void>`.

- [ ] **Passo 1: dependências e manifest**

```bash
export PATH="/c/Users/Israel/AppData/Local/nvm/v22.16.0:$PATH"
npx expo install expo-file-system expo-intent-launcher
```

`app.json`, em `expo.android`: `"versionCode": 2` e
`"permissions": ["android.permission.REQUEST_INSTALL_PACKAGES"]` (o 2 porque os APKs de teste
instalados são versionCode 1).

- [ ] **Passo 2: testes que falham**

`__tests__/services/atualizacaoApk.test.ts`:

```ts
// @ts-nocheck
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { baixarEInstalar } from '@/services/atualizacaoApk';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  createDownloadResumable: jest.fn(),
  getContentUriAsync: jest.fn(async () => 'content://zooloo/apk'),
}));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({})) }));

function download(status, progresso = []) {
  FileSystem.createDownloadResumable.mockImplementation((_url, _destino, _opts, cb) => ({
    downloadAsync: async () => {
      progresso.forEach((p) => cb(p));
      return { status, uri: 'file:///cache/zooloo-atualizacao.apk' };
    },
  }));
}

describe('baixarEInstalar', () => {
  beforeEach(() => jest.clearAllMocks());

  it('baixa, informa o progresso e abre o instalador com o APK', async () => {
    download(200, [{ totalBytesWritten: 50, totalBytesExpectedToWrite: 100 }]);
    const onProgresso = jest.fn();
    await baixarEInstalar('https://x/zooloo-7.apk', onProgresso);
    expect(FileSystem.createDownloadResumable.mock.calls[0][1]).toBe('file:///cache/zooloo-atualizacao.apk');
    expect(onProgresso).toHaveBeenCalledWith(0.5);
    expect(IntentLauncher.startActivityAsync).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://zooloo/apk',
      flags: 1,
      type: 'application/vnd.android.package-archive',
    });
  });

  it('download com erro HTTP não abre o instalador', async () => {
    download(404);
    await expect(baixarEInstalar('https://x/z.apk', jest.fn())).rejects.toThrow('HTTP 404');
    expect(IntentLauncher.startActivityAsync).not.toHaveBeenCalled();
  });

  it('sem tamanho total não informa progresso', async () => {
    download(200, [{ totalBytesWritten: 50, totalBytesExpectedToWrite: -1 }]);
    const onProgresso = jest.fn();
    await baixarEInstalar('https://x/z.apk', onProgresso);
    expect(onProgresso).not.toHaveBeenCalled();
  });
});
```

`__tests__/app/atualizar.test.tsx`:

```tsx
// @ts-nocheck
import React from 'react';
import { Alert, Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import AtualizarScreen from '../../app/atualizar';
import { useAppVersao } from '@/context/AppVersaoContext';
import { baixarEInstalar } from '@/services/atualizacaoApk';

jest.mock('@/context/AppVersaoContext', () => ({ useAppVersao: jest.fn() }));
jest.mock('@/services/atualizacaoApk', () => ({ baixarEInstalar: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const verificar = jest.fn(async () => {});
function versao(situacao, url_apk = 'https://x/zooloo-7.apk') {
  useAppVersao.mockReturnValue({
    situacao,
    instalada: 5,
    info: { versao_minima: 6, versao_atual: 7, url_apk },
    verificar,
  });
}

describe('AtualizarScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('mostra versões e baixa o APK publicado', async () => {
    versao('obrigatoria');
    baixarEInstalar.mockResolvedValue(undefined);
    const { getByText, getByTestId } = render(<AtualizarScreen />);
    getByText('Instalada: 5');
    getByText('Disponível: 7');
    fireEvent.press(getByTestId('btn-baixar'));
    await waitFor(() => expect(baixarEInstalar).toHaveBeenCalledWith('https://x/zooloo-7.apk', expect.any(Function)));
  });

  it('erro no download oferece abrir no navegador', async () => {
    versao('obrigatoria');
    baixarEInstalar.mockRejectedValue(new Error('Download falhou (HTTP 404)'));
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = render(<AtualizarScreen />);
    fireEvent.press(getByTestId('btn-baixar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    const botoes = Alert.alert.mock.calls[0][2];
    botoes.find((b) => b.text === 'Abrir no navegador').onPress();
    expect(abrir).toHaveBeenCalledWith('https://x/zooloo-7.apk');
  });

  it('sem URL publicada, botão desabilitado e orientação ao suporte', () => {
    versao('obrigatoria', null);
    const { getByTestId, getByText } = render(<AtualizarScreen />);
    expect(getByTestId('btn-baixar').props.accessibilityState.disabled).toBe(true);
    getByText('Link do APK não configurado. Fale com o suporte da banca.');
  });

  it('versão em dia avisa e permite verificar de novo', () => {
    versao('ok');
    const { getByText, getByTestId } = render(<AtualizarScreen />);
    getByText('O app está atualizado.');
    fireEvent.press(getByTestId('btn-verificar'));
    expect(verificar).toHaveBeenCalledWith(true);
  });
});
```

- [ ] **Passo 3: rodar e ver falhar** —
  `npx jest __tests__/services/atualizacaoApk.test.ts __tests__/app/atualizar.test.tsx`.

- [ ] **Passo 4: implementação**

`services/atualizacaoApk.ts`:

```ts
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';

const MIME_APK = 'application/vnd.android.package-archive';
/** Intent.FLAG_GRANT_READ_URI_PERMISSION: o instalador lê o APK pelo content:// do app. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

/**
 * Baixa o APK para o cache e abre o instalador do Android (o app não está na Play Store).
 * O Android pede ao usuário, na primeira vez, para permitir instalar apps desta origem.
 */
export async function baixarEInstalar(url: string, onProgresso: (fracao: number) => void): Promise<void> {
  const destino = `${FileSystem.cacheDirectory}zooloo-atualizacao.apk`;
  const download = FileSystem.createDownloadResumable(url, destino, {}, (p) => {
    if (p.totalBytesExpectedToWrite > 0) onProgresso(p.totalBytesWritten / p.totalBytesExpectedToWrite);
  });

  const resultado = await download.downloadAsync();
  if (!resultado || resultado.status !== 200) {
    throw new Error(`Download falhou (HTTP ${resultado?.status ?? 'sem resposta'})`);
  }

  const contentUri = await FileSystem.getContentUriAsync(resultado.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: FLAG_GRANT_READ_URI_PERMISSION,
    type: MIME_APK,
  });
}
```

`app/atualizar.tsx`:

```tsx
import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { baixarEInstalar } from '@/services/atualizacaoApk';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const TITULOS = {
  obrigatoria: 'Atualização obrigatória',
  disponivel: 'Nova versão disponível',
  ok: 'O app está atualizado.',
} as const;

export default function AtualizarScreen() {
  const { situacao, instalada, info, verificar } = useAppVersao();
  const [progresso, setProgresso] = useState<number | null>(null);
  const url = info?.url_apk ?? null;
  const baixando = progresso !== null;

  const baixar = async () => {
    if (!url) return;
    setProgresso(0);
    try {
      await baixarEInstalar(url, setProgresso);
    } catch (e) {
      Alert.alert(
        'Não foi possível atualizar',
        e instanceof Error ? e.message : 'Erro ao baixar a atualização.',
        [
          { text: 'Fechar', style: 'cancel' },
          { text: 'Abrir no navegador', onPress: () => Linking.openURL(url) },
        ],
      );
    } finally {
      setProgresso(null);
    }
  };

  return (
    <Screen contentStyle={styles.container}>
      <View style={styles.card}>
        <Ionicons
          name={situacao === 'ok' ? 'checkmark-circle' : 'cloud-download-outline'}
          size={48}
          color={situacao === 'obrigatoria' ? colors.danger.DEFAULT : colors.blue[600]}
        />
        <Text style={styles.titulo}>{TITULOS[situacao]}</Text>
        {situacao === 'obrigatoria' && (
          <Text style={styles.texto}>
            Esta versão não pode mais vender. Consultas, 2ª via e caixa continuam funcionando.
          </Text>
        )}
        <Text style={styles.versao}>Instalada: {instalada ?? '—'}</Text>
        <Text style={styles.versao}>Disponível: {info?.versao_atual ?? '—'}</Text>
        {situacao !== 'ok' && !url && (
          <Text style={styles.texto}>Link do APK não configurado. Fale com o suporte da banca.</Text>
        )}
      </View>

      {situacao !== 'ok' && (
        <TouchableOpacity
          testID="btn-baixar"
          style={[styles.botao, (!url || baixando) && styles.botaoDesabilitado]}
          onPress={baixar}
          disabled={!url || baixando}
          accessibilityState={{ disabled: !url || baixando }}
        >
          {baixando ? <ActivityIndicator color={colors.white} /> : null}
          <Text style={styles.botaoTexto}>
            {baixando ? `Baixando... ${Math.round((progresso ?? 0) * 100)}%` : 'Baixar e instalar'}
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity testID="btn-verificar" style={styles.botaoSecundario} onPress={() => verificar(true)}>
        <Text style={styles.botaoSecundarioTexto}>Verificar de novo</Text>
      </TouchableOpacity>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    gap: 16,
    backgroundColor: colors.background.screen,
  },
  card: {
    alignItems: 'center',
    gap: 8,
    padding: 24,
    borderRadius: 16,
    backgroundColor: colors.background.card,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  titulo: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.gray[900],
    textAlign: 'center',
  },
  texto: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  versao: {
    fontSize: 15,
    color: colors.text.body,
  },
  botao: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.green[600],
  },
  botaoDesabilitado: {
    opacity: 0.6,
  },
  botaoTexto: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  botaoSecundario: {
    alignItems: 'center',
    padding: 12,
  },
  botaoSecundarioTexto: {
    color: colors.blue[600],
    fontSize: 15,
    fontWeight: '600',
  },
});
```

  Confira as props de `Screen` em `components/ui/screen.tsx` (`contentStyle`, `safe`) e ajuste.

- [ ] **Passo 5: rodar e ver passar**; depois regenerar as rotas tipadas e rodar `typecheck`:

```bash
CI=1 timeout 60 npx expo start --offline; npm run typecheck
```

- [ ] **Passo 6: commit**

```bash
git add package.json package-lock.json app.json services/atualizacaoApk.ts app/atualizar.tsx __tests__/services/atualizacaoApk.test.ts __tests__/app/atualizar.test.tsx
git commit -m "feat(atualizacao): tela que baixa o APK e abre o instalador"
```

### Tarefa 9: assinatura de release

**Arquivos:**
- Criar: `plugins/withReleaseSigning.js`
- Criar: `__tests__/plugins/withReleaseSigning.test.ts`
- Modificar: `app.json` (`plugins`)

**Interfaces:** produz `aplicarAssinaturaRelease(gradle: string): string` (exportada para teste)
e o plugin default.

- [ ] **Passo 1: teste que falha** — `__tests__/plugins/withReleaseSigning.test.ts`:

```ts
// @ts-nocheck
const { aplicarAssinaturaRelease } = require('../../plugins/withReleaseSigning');

const GRADLE = `
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
`;

describe('aplicarAssinaturaRelease', () => {
  const saida = aplicarAssinaturaRelease(GRADLE);

  it('cria signingConfigs.release lendo as propriedades ZOOLOO_*', () => {
    expect(saida).toContain('release {\n            // zooloo-release-signing');
    for (const p of ['ZOOLOO_STORE_FILE', 'ZOOLOO_STORE_PASSWORD', 'ZOOLOO_KEY_ALIAS', 'ZOOLOO_KEY_PASSWORD']) {
      expect(saida).toContain(p);
    }
    expect(saida).toContain('throw new GradleException');
  });

  it('build release usa a assinatura de release e o debug segue com a debug', () => {
    const [, buildTypes] = saida.split('buildTypes {');
    const [debug, release] = buildTypes.split('release {');
    expect(debug).toContain('signingConfig signingConfigs.debug');
    expect(release).toContain('signingConfig signingConfigs.release');
    expect(release).not.toContain('signingConfig signingConfigs.debug');
  });

  it('é idempotente', () => {
    expect(aplicarAssinaturaRelease(saida)).toBe(saida);
  });
});
```

- [ ] **Passo 2: rodar e ver falhar** — `npx jest __tests__/plugins/withReleaseSigning.test.ts`.

- [ ] **Passo 3: implementação** — `plugins/withReleaseSigning.js`:

```js
const { withAppBuildGradle } = require('@expo/config-plugins');

const MARCA = '// zooloo-release-signing';

const SIGNING_RELEASE = `
        release {
            ${MARCA}
            // Keystore própria, fora do repo (ver ARCHITECTURE.md > Release e atualização). O
            // Android só instala update com a mesma assinatura: release nunca cai na debug.
            def props = ['ZOOLOO_STORE_FILE', 'ZOOLOO_STORE_PASSWORD', 'ZOOLOO_KEY_ALIAS', 'ZOOLOO_KEY_PASSWORD']
            if (props.every { project.hasProperty(it) }) {
                storeFile file(project.property('ZOOLOO_STORE_FILE'))
                storePassword project.property('ZOOLOO_STORE_PASSWORD')
                keyAlias project.property('ZOOLOO_KEY_ALIAS')
                keyPassword project.property('ZOOLOO_KEY_PASSWORD')
            } else if (gradle.startParameter.taskNames.any { it.toLowerCase().contains('release') }) {
                throw new GradleException('Assinatura de release ausente: defina ' + props.join(', ') + ' em ~/.gradle/gradle.properties.')
            }
        }`;

/**
 * Injeta signingConfigs.release e troca a assinatura do buildType release. Exportada para teste;
 * o android/ é gerado pelo `expo prebuild`, por isso a mudança vive num config plugin.
 */
function aplicarAssinaturaRelease(gradle) {
  if (gradle.includes(MARCA)) return gradle;
  const comConfig = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING_RELEASE}`);
  return comConfig.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release',
  );
}

const withReleaseSigning = (config) =>
  withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = aplicarAssinaturaRelease(mod.modResults.contents);
    return mod;
  });

module.exports = withReleaseSigning;
module.exports.aplicarAssinaturaRelease = aplicarAssinaturaRelease;
```

  Atenção à regex do buildType: ela pega o **primeiro** `release {` depois de `buildTypes {`,
  que é o do buildType (o de `signingConfigs` vem antes do `buildTypes`). O teste "build release
  usa a assinatura de release" garante isso.

- [ ] **Passo 4: rodar e ver passar.**

- [ ] **Passo 5: registrar o plugin** — `app.json`, em `plugins`, acrescentar
  `"./plugins/withReleaseSigning"` depois de `"./plugins/withCloudPosMavenRepo"`.

- [ ] **Passo 6: conferir no prebuild**

```bash
npx expo prebuild --platform android --no-install
grep -n "zooloo-release-signing\|signingConfig signingConfigs" android/app/build.gradle
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a; cd ..
```
Esperado: release usa `signingConfigs.release`; sem as propriedades, o `assembleRelease` falha
com "Assinatura de release ausente".

- [ ] **Passo 7: commit**

```bash
git add plugins/withReleaseSigning.js __tests__/plugins/withReleaseSigning.test.ts app.json
git commit -m "build(android): assinatura de release própria, sem fallback para a debug"
```

### Tarefa 10: docs, ADR e fechamento

**Arquivos:**
- Modificar: `ARCHITECTURE.md` (seção "Release e atualização")
- Criar: `docs/design-docs/adr/ADR-002-atualizacao-por-apk.md`
- Modificar: `docs/design-docs/adr/README.md`, `docs/references/backend-zooloo.md`
- Modificar: `docs/exec-plans/active/2026-11-26-observabilidade-atualizacao.md` (log),
  `docs/exec-plans/README.md`, `docs/exec-plans/roadmap.md`

- [ ] **Passo 1: `ARCHITECTURE.md` › Release e atualização** com:
  - keystore (uma vez):

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore zooloo-release.keystore \
  -alias zooloo -keyalg RSA -keysize 2048 -validity 10000
```

  - `~/.gradle/gradle.properties`: `ZOOLOO_STORE_FILE=<caminho absoluto>`,
    `ZOOLOO_STORE_PASSWORD`, `ZOOLOO_KEY_ALIAS=zooloo`, `ZOOLOO_KEY_PASSWORD`;
  - aviso: backup da keystore e das senhas fora da máquina; perder = nunca mais atualizar os
    aparelhos instalados;
  - roteiro: subir `expo.android.versionCode` → `npx expo prebuild --platform android` →
    `assembleRelease` → copiar para `../zooloo/download/zooloo-<versionCode>.apk` (no servidor)
    → painel: versão atual, URL e, se for o caso, mínima;
  - fluxo no app (provider → banner → `/atualizar` → instalador) e o header `X-App-Version`.
- [ ] **Passo 2: ADR-002** (template `templates/nova-decisao-arquitetural.md`): contexto (sem
  Play Store, debug keystore pública), decisão (APK no backend, versão mínima validada no
  `registrar`, versionCode, keystore própria), alternativas descartadas (`expo-updates`, só no
  app, bloqueio total), consequências (backup da keystore, build novo a cada versão, primeiro
  update pede "instalar apps desconhecidos"). Registrar no `adr/README.md`.
- [ ] **Passo 3: `backend-zooloo.md`**: `AppVersaoRestService::info` (público) e header
  `X-App-Version` + 422 no `registrar`.
- [ ] **Passo 4: plano-pai** — log em `2026-11-26-observabilidade-atualizacao.md`: decomposição
  em A (este plano), C+D, B; subtarefas 2 e 3 cobertas por este plano.
- [ ] **Passo 5: `npm run check` verde** (app) e `composer check` verde (backend).
- [ ] **Passo 6: commit**

```bash
git add ARCHITECTURE.md docs/
git commit -m "docs(atualizacao): release, ADR-002 e contrato da versão mínima"
```

### Tarefa 11: smoke no aparelho (usuário)

- [ ] Gerar a keystore e configurar `~/.gradle/gradle.properties`.
- [ ] Desinstalar o APK de teste antigo (assinado com a debug) e instalar o release
  `versionCode 2`.
- [ ] Painel: atual = 2, mínima vazia → sem banner, venda normal.
- [ ] Gerar `versionCode 3`, publicar em `download/`, painel: atual = 3 → banner azul; tela
  baixa e instala; app reabre na 3.
- [ ] Painel: mínima = 4 (sem APK 4) → banner vermelho, jogo leva à tela, botão baixa o 3 (não
  resolve) — conferir também que uma venda forçada (carrinho já aberto) volta 422 com a
  mensagem.
- [ ] Recusar "instalar apps desconhecidos" e conferir que o app segue utilizável.

## Log de progresso

<!-- AAAA-MM-DD: o que foi feito, o que falta, decisões tomadas -->
- 2026-12-02: spec aprovada ([atualizacao-app](../../design-docs/atualizacao-app.md)) e plano
  escrito. Branch `feat/atualizacao-app` criada nos dois repos.
- 2026-12-02: Tarefas 1–10 feitas (backend Tarefas 1–4, commits `8dbf4cb`, `6a10100`, `f8a160d`,
  `90b84d3`, `0f55d5b`, `0918c4c`; app Tarefas 5–9, commits `f936c67`, `6019c61`, `2a5f9d0`,
  `f8a9aa4`, `42d382b`, `5c1a38b`; Tarefa 10 — docs, ADR-002 e fechamento). `npm run check` e
  `composer check` verdes. Falta a Tarefa 11 (smoke no aparelho): instalar a versão N, publicar
  N+1 como mínima e confirmar bloqueio da venda no app e no backend, baixar e instalar pelo app,
  e conferir os três campos novos no painel (`ParametrosForm`). Plano continua `em-andamento` em
  `active/` até essa validação.
- 2026-12-02: revisão final da branch inteira. Correções: venda recusada por versão abaixo da
  mínima (422) leva direto para `/atualizar`, aviso de migration antes do deploy, `info` na lista
  de endpoints públicos, spec e ADR-002 sem afirmar proteção contra APK adulterado (o header é
  declarado pelo cliente) e restauração do mock de `Date.now` nos testes (app `15a98c7`, backend
  `9a26cb9`).
- 2026-12-03: Tarefa 11 (smoke no aparelho) feita pelo usuário, tudo ok. Plano concluído.
