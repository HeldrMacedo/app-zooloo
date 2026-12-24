# Autenticação — App Zooloo

Documento operacional da camada de autenticação do app móvel e do backend Adianti.
Reflete o estado **pós-Etapas 1–4** (correções críticas, refresh-token rotativo, refresh
proativo no app, suíte de testes).

---

## 1. Visão geral do fluxo

```
┌────────────┐  1.login(user,pass,serial) ┌────────────────────────┐
│   App RN   │ ─────────────────────────▶ │  rest.php → Auth REST  │
│            │                            │  (rate-limit + Adianti │
│            │ ◀────────────────────────  │   authenticate +       │
│            │  access + refresh + user   │   cad_terminal)        │
│            │  + vendedor + permissoes   └────────────────────────┘
│            │  + terminal                             │
│            │                       persiste jti em mob_auth_token
│            │
│  Tokens:   │
│  • access  │ → SecureStore (zooloo.auth.token)        TTL 24 h
│  • refresh │ → SecureStore (zooloo.auth.refresh)      TTL 30 dias
│  • user    │ → AsyncStorage (zooloo.auth.user)
│  • terminal│ → SecureStore (zooloo.auth.terminal)
│  • vendedor│ → AsyncStorage (zooloo.auth.vendedor)
│  • permiss.│ → SecureStore (zooloo.auth.permissoes)
└────────────┘

Pré-requisito operacional:
  1. No app: engrenagem no login → copiar serial do device
  2. No back-office Zooloo: Cadastros → Terminal → cadastrar serial + vendedor
  3. Só então o login com usuário/senha funciona neste aparelho

Em cada chamada protegida:
  1. apiClient injeta Authorization: Bearer <access>
  2. Se access expira em < 60s → dispara refreshToken antes
  3. Se servidor responder 401 → tenta refresh + retry 1x
  4. Refresh rotaciona AMBOS os tokens; refresh antigo fica revogado
  5. Reuso de refresh já rotacionado → revoga toda a árvore (replay detection)
```

### Tempos de vida (configuráveis em `ApplicationAuthenticationRestService.php`)

| Token   | TTL       | Onde fica no app                 | Onde fica no backend             |
| ------- | --------- | -------------------------------- | -------------------------------- |
| access  | 24 h      | SecureStore (Keychain/Keystore)  | JWT stateless + `mob_auth_token` |
| refresh | 30 dias   | SecureStore                      | JWT stateless + `mob_auth_token` |

**Por que dois tokens?** Access curto limita a janela de exposição se for roubado;
refresh longo permite UX sem reloggar todo dia, e revogação server-side de
sessões individuais (botão "sair de todos os dispositivos" → `logoutAll`).

### Troca de operador no mesmo aparelho

- Carrinho: só memória, por usuário. Logout, sessão encerrada ou outro usuário zeram; a renovação
  do token preserva. Resposta que chega depois da troca é ignorada.
- Venda pendente: fica no aparelho, por banca e vendedor, e sobrevive ao logout. Só o dono a vê,
  reenvia ou descarta ([ADR-003](adr/ADR-003-pendencia-por-operador.md)).
- Refresh recusado pelo servidor desautentica o app: as telas do operador saem do histórico de
  navegação (`Stack.Protected` em `app/_layout.tsx`) e o login volta. Falha de rede, `5xx` ou
  `429` no refresh não apagam os tokens.
- O login apaga a sessão anterior antes de gravar a nova e grava o access token por último.
- O logout apaga o aparelho primeiro e revoga no servidor depois, com o próprio access no Bearer: servidor
  lento não segura a saída. Se o access foi recusado (`401`), o app troca o par e revoga o novo, menos quando
  o refresh já tinha sido enviado (o reuso derrubaria os outros aparelhos).
- Par novo que chega e é descartado (refresh, login ou troca de senha de sessão anterior) também é revogado.
- Chamada recusada com `401` só é repetida se o token renovado for do mesmo usuário, e um refresh
  atrasado não grava nem apaga os tokens de uma sessão nova.

### Formato do login e último usuário (A12)

Decisão do dono do produto em 2026-12-24:

- **Formato livre.** O login não passa a ter 8 dígitos nem a senha 4, como no legado. O usuário
  alfanumérico existente continua entrando sem mudança. O login é tratado como texto: `00012345` e
  `12345` são usuários diferentes.
- **O app não lembra o último usuário**, porque o terminal pode ser compartilhado. Na troca de
  operador a tela de login volta vazia, então não há o que apagar. A senha nunca é persistida.

### Quem grava credenciais: fila e geração

Login, logout, refresh, troca de senha, sessão recusada, perfil de coletor revogado, `vendedor_id`
consultado e a migração do token antigo gravam ou apagam a sessão. Todos passam pela fila única `naFila`
(`services/secureStorage.ts`): um termina antes do outro começar.

- **Rede fica fora da fila.** Só a gravação entra nela. Não espere refresh nem chame `naFila` (ou
  `getToken`, que pode migrar o token antigo) de dentro da fila: trava. Lá dentro use `lerToken`.
- **Geração:** login, logout, troca de senha e queda mudam `geracaoDaSessao()` na hora. Quem espera a rede
  guarda a geração antes e descarta a resposta se ela mudou.
- **Gravação que falha no meio** apaga tudo e encerra a sessão; nunca sobra par misto nem o par anterior,
  que o servidor já trocou. No refresh, o refresh novo é gravado antes do access: se o app fechar entre os
  dois, a sessão ainda se renova.
- **Um refresh por vez e por sessão** (`performRefresh`): o reuso de um refresh derruba todas as sessões do
  usuário no backend. O operador novo não espera o refresh do anterior.
- **Troca de senha** roda em `semRenovar`: espera o refresh em voo e suspende novos até gravar o par, porque a
  troca revoga o refresh atual. Em `401` renova e tenta de novo uma vez.
- `apiCall` que ainda não saiu quando a sessão mudou falha com `401` local e não é enviada.
- `AuthContext` publica usuário, terminal, coletor e permissões num estado só, e ignora resposta de uma
  operação anterior à última.

### Perfil de coletor revogado

O perfil vem no login. Ao abrir o app e a cada volta para ele, quem tem o perfil consulta
`ColetaRestService::lancamentos` (sem parâmetros): `422` = não é mais coletor, e o menu e as rotas
`/coleta/*` somem; o operador segue logado. Rede, `5xx` e `429` não decidem nada: o perfil fica como
estava. Perfil **novo** só aparece no próximo login. A autorização final é sempre do backend.

### Por que o app abre offline

`isAuthenticated()` decodifica o JWT **localmente** (sem rede). Se `exp` ainda
está no futuro (folga de 30 s), assume válido — maquinetas POS Android conseguem ligar e operar
sem internet. Com o token vencido e sem rede, o app pede login, mas não apaga o refresh. A duração nunca é
fixa no app: só o `exp` conta. Com rede, a abertura confere o token (`validateToken`): recusado
com `401`, tenta o refresh; se ele também for recusado, pede login.

---

## 2. Endpoints do backend

Todos via `POST /rest.php` com body JSON Adianti `{ class, method, ...data }`.

| Endpoint        | Bearer? | Body                                                 | Retorno                                                                 |
| --------------- | ------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `login`         | Não     | `{data:{login,password,serial}}`                     | `{success, token, refresh_token, expires_at, refresh_expires_at, user, vendedor, permissoes, terminal}` |
| `refreshToken`  | Não     | `{refresh_token}`                                    | `{success, token, refresh_token, expires_at, refresh_expires_at}`       |
| `validateToken` | Sim¹    | `{token}` (ou Bearer)                                | `{success, user, expires_at}`                                           |
| `logout`        | Sim     | `{token, refresh_token}`                             | `{success}`                                                             |
| `logoutAll`     | Sim     | `{}`                                                 | `{success}` — revoga todos os tokens ativos do usuário                  |
| `trocarSenha`   | Sim     | `{senha_atual, nova_senha}`                          | `{success, token, refresh_token, expires_at, refresh_expires_at}` — revoga **todos** os tokens do usuário (`password_change`) e emite par novo com o mesmo terminal; exige token de login mobile |

**Validação de terminal no login** (`cad_terminal` via `TerminalAuthHelper`):

| Caso | Mensagem |
| ---- | -------- |
| `serial` vazio | `Serial do terminal é obrigatório.` |
| serial não cadastrado | `Terminal não cadastrado. Informe o serial ao administrador.` |
| `ativo = N` | `Terminal bloqueado.` |
| `multi_usuario = N` e vendedor ≠ dono | `Terminal vinculado a outro vendedor.` |
| `multi_usuario = S` | Qualquer vendedor ativo pode usar |

Resposta `terminal` em sucesso:

```json
{
  "terminal_id": 12,
  "serial": "abc123",
  "tipo": "APP",
  "multi_usuario": "N"
}
```

O access JWT inclui `terminal_id` e `serial`. O refresh preserva o binding na rotação e,
desde 2026-12-23, reconfere `cad_terminal` com a regra acima: terminal bloqueado, excluído, com serial
trocado ou de outro vendedor responde `success: false` e o app volta ao login.


¹ `validateToken` é chamado internamente por `rest.php` em cada Bearer; também é exposto.

**Códigos HTTP:**
- `200` — sucesso (success/error vem no envelope `{status,data}`)
- `401` — sem Bearer, token expirado/revogado
- `429` — rate-limit excedido
- `404` — método/classe inexistente
- `500` — erro interno (mensagem em claro só com `debug=1`)

---

## 3. Onde estão os arquivos

### Frontend
```
services/
  apiConfig.ts        baseURL + enforcement HTTPS em produção
  apiClient.ts        fetch wrapper (Bearer, refresh proativo, retry 401)
  auth.ts             AuthService (login+serial, logout, refresh, isAuthenticated)
  deviceSerial.ts     serial estável do device (Android ID / iOS vendor / UUID)
  secureStorage.ts    wrappers SecureStore/AsyncStorage (tokens, user, terminal)
context/
  AuthContext.tsx     React context (useAuth) — sessão + terminal
app/
  login.tsx           login + ícone engrenagem → /terminal
  terminal.tsx        exibe/copia serial (rota pública)
  _layout.tsx         guard de navegação (rotas públicas: login, terminal)
```

### Backend (`../zooloo/zooloo/` ou `zooloo/zooloo/`)
```
rest.php                                  router REST (CORS, Bearer guard, error envelope)
app/service/auth/
  ApplicationAuthenticationRestService.php  login(+serial)/refresh/validate/logout/logoutAll
  TerminalAuthHelper.php                    validação cad_terminal (login + bilhete)
  AuthRateLimiter.php                       rate-limit file-based (tmp/ratelimit/)
app/service/rest/
  TerminalRestService.php                   confirma serial (sem autocadastro)
  BilheteRestService.php                    exige terminal_id válido (multi_usuario)
app/control/terminal/
  TerminalList.php / TerminalForm.php       CRUD back-office (Cadastros → Terminal)
app/model/entities/MobAuthToken.php         TRecord do token revogável
app/model/entities/Terminal.php             TRecord de cad_terminal
app/migrations/etapa2_auth.sql              cria tabela mob_auth_token
app/config/application.php                  config: security.cors_allowed_origins, rate_limit
```

---

## 4. Setup inicial

### 4.1 Banco
```bash
psql -h <host> -U postgres -d applications -f app/migrations/etapa2_auth.sql
```
Idempotente — pode rodar de novo sem efeito.

### 4.2 Backend — ambiente e `application.php`
Segredos, debug e CORS vêm de variáveis de ambiente (`APP_ENV`, `APP_SEED`, `REST_KEY`,
`CORS_ALLOWED_ORIGINS`): `../zooloo/docs/design-docs/configuracao-ambiente.md`.
```php
'rate_limit' => [
    'login_max' => 5, 'login_window' => 300, 'login_lockout' => 900,
    'ip_max'    => 20, 'ip_window'   => 300,
],
```

**Trocar o `APP_SEED`** antes de subir em produção — é a chave HMAC dos JWTs.
Rotacionar o seed invalida **todos** os tokens emitidos. Faça com janela de manutenção.

### 4.3 Frontend — `app.json`
```json
"expo": {
  "extra": {
    "apiBaseUrl": "https://api.zooloo.com.br"
  }
}
```
Sem `apiBaseUrl`, o app auto-detecta o host do Metro (dev). Em build de produção, **HTTP
gera throw** salvo se `extra.allowInsecureHttp: true` for explicitamente setado.

### 4.4 Dependências
```bash
# frontend
npx expo install expo-secure-store expo-application expo-clipboard
npm install        # baixa devDeps: jest, jest-expo, @testing-library/react-native...

# backend
composer install   # já cobre firebase/php-jwt
```

---

## 5. Como rodar os testes

### Frontend
```bash
npm test                # roda toda a suíte
npm test -- --watch     # modo watch
npm run test:coverage   # relatório (threshold 80% lines/statements/functions)
```

**Cobertura alvo (`jest.coverageThreshold`):**
- statements / lines / functions: **80%**
- branches: **70%**

Cobertos em `__tests__/`:
- `services/secureStorage.test.ts` — persistência, migração legada, terminal
- `services/apiConfig.test.ts` — resolução de URL, enforcement HTTPS
- `services/apiClient.test.ts` — decode JWT, retry 401, refresh single-flight
- `services/auth.test.ts` — login+serial, terminal, logout, refresh, offline
- `services/authConcorrencia.test.ts` — respostas atrasadas, gravação que falha, limite do `exp`, coletor revogado
- `services/deviceSerial.test.ts` — Android ID / iOS / fallback UUID
- `context/AuthContext.test.tsx` — estado, login/logout, terminal no contexto
- `app/login.test.tsx` — render, engrenagem, validação, submit, alertas
- `app/terminal.test.tsx` — exibe serial, copiar, voltar ao login

### Backend
```bash
composer test
# equivale a: php tests/run.php
```

Cobertos em `tests/`:
- `auth-rest-service.test.php` — login (credenciais + serial/terminal/multi_usuario/JWT),
  validateToken, refreshToken (rotação/replay), logout, logoutAll
- `terminal-auth-helper.test.php` — regras de cad_terminal (ativo, multi_usuario, bilhete)
- `auth-rate-limiter.test.php` — limites por login e IP, lockout, sanitização de chaves

O harness é caseiro (`tests/bootstrap.php`) — `test(nome, fn)` + `assertSameValue`,
`assertTrue`, `assertContainsText`, `assertThrows`. Não usa PHPUnit; sem nova
dependência.

---

## 6. Como adicionar uma nova rota protegida

### Backend
1. Criar a classe REST em `app/service/<dominio>/<MeuService>.php`:
   ```php
   class MeuService implements AdiantiRestService {
       public static function listar($param) {
           $userid = $param['_auth']['id'] ?? null;  // injetado por rest.php
           if (!$userid) return ['error' => 'não autenticado'];
           // ... regra de negócio
       }
   }
   ```
2. Adicionar permissão Adianti (se aplicável).
3. Não precisa mexer em `rest.php` — qualquer classe com Bearer válido funciona.

### Frontend
```ts
import { apiCall } from '@/services/apiClient';

const dados = await apiCall<MinhaResposta>({
  class: 'MeuService',
  method: 'listar',
  data: { /* filtros */ },
});
```
`apiCall` já injeta Bearer, faz refresh proativo e retry em 401. Em erro
estruturado, lança `ApiError` com `httpStatus` + `message`.

---

## 7. Configurações específicas para maquinetas POS

| Aspecto              | Configuração                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Storage do token     | SecureStore com `AFTER_FIRST_UNLOCK` — disponível após primeiro desbloqueio do device       |
| Auto-login pós-reboot| `AuthContext.checkAuthStatus` roda no mount; refresh proativo se access expirou             |
| Operação offline     | `isAuthenticated` confia no JWT local quando rede falha; refresh tentado oportunisticamente |
| Timeout HTTP         | 15s (`REQUEST_TIMEOUT_MS` em `apiConfig.ts`); evita freeze em 4G fraco                      |
| Binding ao terminal  | Login exige `serial` pré-cadastrado; JWT carrega `terminal_id`/`serial`; app persiste terminal |

---

## 8. Checklist de produção (antes de buildar APK final)

- [ ] `APP_SEED` trocado para valor aleatório forte (rotacionar invalida sessões)
- [ ] `APP_ENV` ausente ou `production` (esconde mensagens de erro internas)
- [ ] `CORS_ALLOWED_ORIGINS` só com hosts explícitos, se houver cliente web
- [ ] `REST_KEY` rotacionada (também é credencial de Basic auth legada)
- [ ] `app.json` com `extra.apiBaseUrl` em `https://`
- [ ] `app/login.tsx` sem defaults de credenciais (já está)
- [ ] Terminais dos dispositivos de produção cadastrados em **Cadastros → Terminal**
- [ ] Rodar `npm run test:coverage` e `composer test` / `php tests/run.php` — verde
- [ ] Backend atrás de HTTPS; nginx/apache forçando TLS 1.2+
- [ ] Migração `etapa2_auth.sql` aplicada
- [ ] `tmp/ratelimit/` com permissão de escrita do usuário do PHP
- [ ] Verificar `php.ini`: `expose_php=Off`, `display_errors=Off` em prod

---

## 9. Binding de terminal (device ↔ sessão)

### O que é o “serial” no app

`services/deviceSerial.ts` resolve um ID estável:

| Plataforma | Fonte |
| ---------- | ----- |
| Android | `expo-application` → `getAndroidId()` |
| iOS | `getIosIdForVendorAsync()` |
| Fallback (web/emulador) | UUID gerado 1× e salvo em SecureStore (`zooloo.device.serial`) |

Esse valor é o que o operador cadastra em `cad_terminal.serial` (máx. 60 chars).
Não é necessariamente o serial de fábrica Sunmi/PAX — se no futuro houver SDK nativo,
só `deviceSerial.ts` precisa mudar.

### Fluxo de cadastro

1. Vendedor/instalador abre o app → engrenagem ao lado do label **Login** → anota/copia o serial.
2. Operador no Zooloo web: **Cadastros → Terminal** → cria registro com serial + vendedor + `ativo=S`.
3. Login envia `{ login, password, serial }`; backend valida e devolve `terminal`.
4. Emissão de bilhete usa o `terminal_id` persistido (não mais valor fixo).

### Regras `multi_usuario`

- `N` (padrão): terminal só pode ser usado pelo `vendedor_id` dono.
- `S`: qualquer vendedor ativo pode logar e vender naquele aparelho.

`TerminalRestService::registrar` **não autocria** mais terminais — apenas confirma serial já cadastrado.

---

## 10. Pendências conhecidas (próximas etapas)

1. **Logout em todos os dispositivos via UI**: endpoint `logoutAll` já existe;
   falta botão na tela de configurações.
2. **Rotação automática do `seed`**: hoje é manual; considerar versionamento
   (`seed_v1`, `seed_v2`) com aceite de tokens da geração anterior por X horas.
3. **Rate-limit distribuído**: file-based funciona em 1 servidor; em deploy
   multi-instância migrar para Redis/APCu.
4. **Auditoria de login bloqueado**: refresh, reuso, recusa por terminal e `logoutAll` já saem no log
   do backend (`[auth]`, sem token). Falta registrar as tentativas de login bloqueadas.
5. **2FA opcional** (TOTP via `spomky-labs/otphp` já em `composer.json`).

---

## 11. Solução de problemas comuns

| Sintoma                                          | Causa provável                                              | Solução                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `Terminal não cadastrado` no login               | Serial do app não existe em `cad_terminal`                  | Copiar serial na engrenagem e cadastrar em Cadastros → Terminal                         |
| `Terminal bloqueado`                             | `ativo = N` no cadastro                                     | Reativar no back-office                                                                 |
| `Terminal vinculado a outro vendedor`            | `multi_usuario = N` e dono ≠ vendedor logando               | Ajustar vendedor do terminal ou marcar multi_usuario                                    |
| `Token revogado` em chamada que acabou de logar  | Migração `etapa2_auth.sql` não rodou — `MobAuthToken.find()` falha silenciosamente | Rodar a migração                                                                        |
| Login retorna 500 sem mensagem                   | `debug=0` em produção — mensagem suprimida                  | Olhar `tmp/log/error.log`                                                               |
| 401 em loop no app                               | Refresh-token também expirado/revogado                      | Forçar `await AuthService.logout()` + relogin                                           |
| 429 inesperado em dev                            | Buckets de rate-limit acumulados                            | `rm tmp/ratelimit/*.json`                                                               |
| App não abre offline                             | Token foi limpo no boot por algum motivo                    | Verificar logs do `checkAuthStatus`; SecureStore com `AFTER_FIRST_UNLOCK` exige unlock  |
| CORS bloqueando admin web                        | `cors_allowed_origins` não inclui o host                    | Adicionar a origem em `CORS_ALLOWED_ORIGINS`                   |
| Serial mudou após reset de fábrica               | Android ID / vendor ID regenerado                           | Cadastrar o novo serial e inativar o antigo                                             |
