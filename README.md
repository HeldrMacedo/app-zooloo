# App Zooloo

PDV móvel (Expo / React Native) para registrar apostas de Jogo do Bicho, Lotinha, Quininha e
Seninha, no celular do vendedor ou em maquinetas POS Android com impressora térmica.
Backend: repositório `zooloo` (PHP/Adianti).

- **Agentes de IA:** comecem por [AGENTS.md](AGENTS.md).
- **Arquitetura:** [ARCHITECTURE.md](ARCHITECTURE.md).
- **Planos e progresso:** [docs/exec-plans/](docs/exec-plans/README.md).

## Rodar

```bash
npm install
npm start            # Expo dev server
npm run check        # lint + typecheck + rest:check + docs:check + testes
```

A CI (`.github/workflows/check.yml`) roda `npm run check` em todo PR. Para rodar o mesmo antes de cada
`git push`, ative o hook uma vez por clone:

```bash
git config core.hooksPath .githooks
```

## Estrutura da documentação (Obsidian)

O repositório é um vault do Obsidian. Os links `[[...]]` resolvem pelo nome do arquivo.

```
AGENTS.md                mapa para agentes (curto, só ponteiros)
ARCHITECTURE.md          camadas e pastas do código
docs/
  product-specs/         regras dos jogos, fluxo de telas
  design-docs/           plano técnico, autenticação, specs, princípios de ouro, adr/
  exec-plans/            active/, completed/, tech-debt.md, roadmap.md (Kanban)
  references/            banco de dados, backend, app legado
  QUALITY_SCORE.md       nota por área
templates/               Templater: nova-tarefa, novo-bug, nova-decisao-arquitetural
```

## Ferramentas de IA

- **[Graphify](https://github.com/Graphify-Labs/graphify)** — grafo de conhecimento do código em
  `graphify-out/`. `python -m graphify update .` atualiza de forma incremental;
  `python -m graphify tree` gera `graphify-out/GRAPH_TREE.html`.
- **[Superpowers](https://github.com/obra/superpowers)** — skills de processo (brainstorming,
  writing-plans, TDD, systematic-debugging, verification-before-completion) em `.agents/skills/`.

## APK para a maquininha

```bash
cd android
./gradlew assembleDebug                                                         # debug
./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a      # release 32+64-bit
adb install -r app/build/outputs/apk/release/app-release.apk
```

## Rodar no celular via USB

### Pré-requisitos

1. **Android SDK** instalado (o projeto espera `~/Android/Sdk`).
2. **Depuração USB** ativada no celular:
   - **Configurações → Sobre o telefone** → toque 7× em "Número da versão" para ativar
     as Opções do desenvolvedor.
   - **Configurações → Opções do desenvolvedor → Depuração USB** → ativar.

### Passo a passo

```bash
# 0. Backend no ar (repo zooloo, porta 80)
#    cd ../zooloo && docker compose up -d

# 1. Conecte o cabo USB e verifique se o celular aparece como "device"
adb devices
# Se aparecer "unauthorized", aceite o pop-up "Permitir depuração USB?" no celular.
# Se o pop-up não aparecer, reconecte o cabo ou rode:
#   adb kill-server && adb devices

# 2. Redirecione as portas via USB (refaça se reconectar o cabo ou reiniciar o adb)
adb reverse tcp:8081 tcp:8081   # Metro bundler
adb reverse tcp:8888 tcp:80     # backend: app.json usa apiBaseUrl http://localhost:8888

#no pc eco
#adb reverse tcp:8081 tcp:8081
#adb reverse tcp:8888 tcp:8080
#npx expo start --dev-client

# 3. Compile e instale o app no celular (só na primeira vez ou após mudar código nativo/app.json)
npx expo run:android

# 4. Nas próximas vezes, com o app já instalado, basta o Metro:
npx expo start --dev-client

# 5. Matar adb

# 1. Vá em Configurações → Opções do desenvolvedor → Depuração USB — confirme que está ativado.
# 2. Se já estava ativado, revogue as autorizações de depuração USB (tem uma opção lá mesmo: "Revogar autorizações de depuração USB").
# 3. Desconecte e reconecte o cabo USB.

adb kill-server
adb start-server
adb devices

# conexão via Wi-Fi

#Agora faça o pareamento e a conexão:

#1. No celular, toque em "Depuração sem fio" (no texto, não no botão) e depois em "Parear dispositivo com código de pareamento". Aparecem um código de 6 dígitos e um IP:PORTA.
#2. No PC, com essa tela ainda aberta:
adb pair 192.168.0.X:PORTA_DO_POPUP
#   Digite o código quando ele pedir. A resposta esperada é Successfully paired.
#3. Volte para a tela anterior no celular. Lá aparece "Endereço IP e porta", com uma porta diferente da do pareamento:
adb connect 192.168.0.X:PORTA_DA_TELA_PRINCIPAL
adb devices
#   O resultado deve ser 192.168.0.X:PORTA    device.
#4. Tire o cabo USB. Se ele continuar plugado, o Expo pode escolher o aparelho errado. Depois rode:
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8888 tcp:80
npx expo run:android

#O pareamento só precisa ser feito uma vez. Nas próximas vezes basta o adb connect, mas a porta muda quando a depuração sem fio é religada, então confira na tela.

```

> **Primeira vez:** o build Gradle leva ~3-5 min. Nas próximas, é incremental e bem mais rápido.

> **Mudou `app.json`?** `extra.apiBaseUrl` é embutido no APK. Reiniciar o Metro não basta:
> rode `npx expo run:android` de novo.

> **Login com "Não foi possível conectar ao servidor"?** Confira `adb reverse --list` (deve
> listar 8081 e 8888), se o backend responde (`curl -i http://localhost/rest.php` → 401 é ok)
> e se o APK foi recompilado após mudar `apiBaseUrl`.

### Dica: ANDROID_HOME

O build usa `android/local.properties` (`sdk.dir`). Se o Gradle não achar o SDK, adicione ao `~/.bashrc` (ou `~/.zshrc`):

```bash
export ANDROID_HOME=~/Android/Sdk
export PATH=$ANDROID_HOME/platform-tools:$PATH
```

Depois rode `source ~/.bashrc`.

### Alternativa: Wi-Fi (sem cabo)

```bash
npx expo start --dev-client   # celular e PC na mesma rede Wi-Fi
```
