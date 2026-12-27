# Homologação móvel em campo • 27/12/2026

Plano ativo de Opus 5.6. Revisão independente por Astra 6.3 em Medium. Plano principal obrigatório em `../zooloo/docs/exec-plans/active/2026-12-27-homologacao-campo-zooloo-app.md` a partir da raiz móvel. Usar sua ficha, massa, critérios de bloqueio e registros de aprovação. Cada linha e variante começa em **Não executado**. Rodada de ensaio R1 feita em 27/12/2026, sem aprovação; status, defeitos e evidências na ficha central do plano principal.

## Escopo atual

Executar J0 do principal em C e P. Após cadastro e ativação pelo painel, atualizar a sessão, verificar cada modalidade elegível por ID, vender, consultar o resultado e comparar prêmio e faixa no detalhe e comprovante digital com o backend. Registrar qualquer problema com DEF-ID e retestar após correção. Falta de cadastro exige preparação pelo executor.

Impressão térmica adiada. M02, M03 e M04-T permanecem em Não executado, fora da aprovação atual. Não exigir impressora, papel ou foto nesta rodada. Validar QR a partir de outra tela e segunda via digital sem acionar a impressão.

## Bancada

Base e2ac41b92001bcc211c704e47759844cb56d19f3, app.json 1.0.0 (5), com.anonymous.appzooloo. Conferir pacote real no artefato, assinatura, versionName/Code, SHA-256, ABI e URL HTTPS de apiBaseUrl do release. Registrar commit, diferenças locais, modelo, Android/API, firmware, bateria, rede, navegador de checkout, câmera, papel, modelo e interface de impressão por C (celular) e P (CloudPOS/WizarPOS). Separar leitor L e terminal compartilhado de teste. Só aparelhos dedicados, com consentimento, sem apagar dados ou desinstalar APK com pendências. Fonte em ARCHITECTURE.md, docs/design-docs/autenticacao.md, docs/product-specs/fluxo-app.md, docs/references/backend-zooloo.md, planos ativos dt-pos, cadastro-terminal e observabilidade-atualizacao e completed/2026-08-04-printer-hardening.md Task 9.

1. Antes da rodada aprovada, conferir npm run check e rest:check contra o backend da rodada (B100). Preferir APK assinado fornecido. Para build autorizado, conferir configuração do ambiente e executar na raiz do app `(cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a)`. Caminho android/app/build/outputs/apk/release/app-release.apk. Não usar Expo Go para homologar o módulo nativo.
2. [Presencial] Ativar depuração USB no aparelho de teste, conectar e aceitar a chave do host. Repetir abaixo por dispositivo, definindo D localmente com o serial ADB, APK com o arquivo, PKG com o pacote verificado e CASO com o ID + aparelho. Serial ADB não substitui o serial mostrado pela engrenagem. Trabalhar em pasta privada fora do Git. Em conflito de assinatura, parar e obter APK compatível.

```bash
umask 077
adb devices -l
adb -s "$D" shell getprop ro.product.model
adb -s "$D" shell getprop ro.build.version.release
adb -s "$D" shell getprop ro.product.cpu.abilist
sha256sum "$APK"
apksigner verify --print-certs "$APK"
adb -s "$D" install -r "$APK"
adb -s "$D" shell dumpsys package "$PKG" | grep -E 'versionCode|versionName'
adb -s "$D" shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
adb -s "$D" exec-out screencap -p > "$CASO.png"
adb -s "$D" logcat --pid="$(adb -s "$D" shell pidof -s "$PKG")" -d -t 200 > "$CASO.log"
```

3. Usar `adb -s "$D" shell input tap X Y` após identificar o botão na captura atual e `input keyevent BACK` pelo mesmo shell. Digitar segredos manualmente. Para reinício usar `adb -s "$D" shell am force-stop "$PKG"` e abrir de novo. Recolher logs antes e depois com PID novo. Sanitizar inclusive QR e permissões antes de anexar. [Presencial] alternar Wi-Fi, dados móveis e modo avião, verificar conectividade efetiva, restaurar ao fim, desligar depuração e revogar autorização de teste.

## Casos móveis complementares

Em cada caso executar com ADB em C e P, vendedor V1 salvo indicação, anexar tela antes/depois, logs filtrados, foto e identificação da via quando houver papel. Aplicar verificação de API e banco do caso indicado no principal. Ações locais não criam movimento. Usar uma ficha por combinação, inclusive por falha.

|ID / prioridade / referência|Roteiro e aceite|
|---|---|
|M01 P0 terminal-binding, S1|Instalar em aparelho livre e atualizar sobre versão anterior. Abrir login, engrenagem, copiar serial, cadastrar pelo painel, entrar, reiniciar e repetir. Identidade estável, perfil e terminal corretos, sem solicitação pública de cadastro.|
|M02 posterior Task 9, V1A|[Presencial] C com ESC/POS Bluetooth pareada. Negar e conceder permissão, atualizar lista, conectar, escolher preferida, reiniciar, desconectar, limpar e reconectar. Usar Imprimir Cupom de Teste. Testar Auto e seleção explícita oferecida, 32, 48 e ajuste 40 em papel compatível, limites 24/80. P em Auto com BT disponível usa interna, testar régua 47. Verificar acentos, margens, avanço, última linha e QR lido por L autorizado ou câmera do vendedor.|
|M03 posterior A40/A44/A76, V2|[Presencial] Sem papel antes e no meio, tampa aberta/ocupada se suportado, BT desligado e distância, impressão longa. Emitir B01 uma vez em cada réplica isolada, registrar aviso e saída parcial. Interna sem fallback silencioso. Repor bobina ou conexão, recuperar pelo detalhe e imprimir via permitida. Mesmo total, autorização e um registro, nenhuma nova venda. Repetir na falha de recibo de prêmio, coleta e fechamento sem repetir o débito.|
|M04-T posterior A42/A47/A48/A55, F1–F4|[Presencial] Comparar tela, PNG local quando oferecido e papel de venda, brinde, instantâneo completo (reduzido fora do escopo por B89), prêmio, caixa, comissão, resultados longos, fechamento e coleta original/segunda via. Conferir cabeçalho, rodapé, primeira/última extração, data, marca da via, operador, totais e ocultação de comissão também ao mudar permissão. |
|M04 P0 A45, F1–F4|Comparar tela e PNG quando oferecido com valores oficiais de venda, brinde, instantâneo, prêmio, caixa, comissão, resultados, fechamento e coleta. Conferir segunda via e ocultação de comissão. Abrir compartilhamento sem enviar. Conferir calendário, teclado e chips em tela estreita.|
|M05 P0 A32/A40/A77, V3/S2|Repetir perda de rede, reinício e troca de operador no POS e C, com retorno por outra rede. Diagnóstico deve identificar versão e conexão (impressora em M02), atualizar depois da retomada e não expor sessão anterior. Conferir indicador após 60 s na Home, segundo plano e volta, revelação instantânea sem travar na POS antiga.|
|M06 P1 AppVersao.info, plano observabilidade|Em ambientes preparados com versão atual, superior opcional e mínima superior, abrir home e tocar jogo. Confirmar acesso, aviso dispensável ou bloqueio respectivamente. Abrir atualizar, interromper download, retomar, [presencial] autorizar instalador somente do APK verificado. Conferir versão, serial e recuperação de pendência V3. Sentry condicionado a DSN de teste autorizado, validar evento sintético sanitizado e mapa da versão. GPS fora do produto (ADR-006).|
|M07 P0 X1–X4|[Presencial] Abrir checkout no navegador do POS e celular, usar L para leitura simulada, voltar, fechar e continuar. Confirmar transições e via somente após emissão. Sem navegador compatível registrar impedimento e modelo.|

Rodar ainda todos os casos móveis da etapa atual do principal em ambos os aparelhos. Não encerrar dt-pos por inferência. A41 (tamanho do AAR) requer análise de build separada. Registrar por ID na ficha central também observado, status, defeito e reteste. Log de 27/12/2026 — roteiro preparado, aparelhos e APK pendentes.

## Rodada R1 • ensaio de 27/12/2026

Só o Galaxy A71 (Android 13) estava conectado, com o APK debug. O POS ficou Bloqueado.

- **M01** Bloqueado: o release disponível aponta para o servidor publicado e tem outra assinatura; não foi instalado.
- **M04** Bloqueado pelo POS. No A71, venda, instantâneo, prêmio, caixa, comissão, movimento, resultados, fechamento e coleta bateram com o backend. Compartilhamento não foi testado.
- **M05** Bloqueado pelo POS. No A71, a venda foi testada com queda antes e depois da gravação; prêmio e coleta, só depois da gravação. Com reinício e troca de operador, nada foi duplicado nem perdido. A queda foi simulada por proxy local, não por troca de rede.
- **M06** e **M07** Bloqueados: sem ambientes de versão e sem Pix isolado.
- **M02**, **M03** e **M04-T** seguem Não executado.

Nenhum defeito exclusivo do app foi aberto. Observações: "Terminal: POS-MOBILE" no comprovante, porque a resposta não traz `terminal_id`, e instantâneos de outra área em Resultados. `docs/generated/rest-catalogo.json` foi reexportado porque faltava `CircularRestService`.

## Rodada R2 • correções de 27/12/2026

Por decisão do responsável, por enquanto o único aparelho é o Galaxy A71. As correções foram feitas no backend; o app não mudou. No A71, Milhar 5555 com R$ 0,02 rateado do 1º ao 10º abre "Revise a aposta", marca o item no carrinho com "Aumente o valor" e não grava venda (DEF-009). Os demais retestes estão no plano do backend, seção "Rodada R2". M01 a M10 não foram repetidos nesta rodada.
