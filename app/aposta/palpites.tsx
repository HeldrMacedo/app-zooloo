import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Icone } from '@/components/ui/icone';
import { Screen } from '@/components/ui/screen';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import type { PalpitesRouteParams } from '@/types/aposta';
import {
  buscarPalpitesCotados,
  descreverPalpiteCotado,
  formatarEntradaPalpite,
  palpiteIndisponivel,
  regraDaModalidade,
  totalDigitosPalpite,
  validarPalpite,
  type RegraPalpite,
} from '@/utils/palpiteRegras';
import { numberParam, palpitesCotadosParam, stringParam } from '@/utils/routeParams';
import { gerarSurpresinha } from '@/utils/surpresinha';
import { excedeLimitePalpites, mensagemLimitePalpites } from '@/utils/jogoInstantaneo';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const instrucao = (regra: RegraPalpite): string => {
  switch (regra.tipo) {
    case 'grupo':
      return 'Digite o grupo (01 a 25). O palpite é adicionado automaticamente.';
    case 'invertida':
      return `Digite de ${regra.minDigitos} a ${regra.maxDigitos} números e toque em Adicionar.`;
    case 'combinacao':
      return `Digite ${regra.partes} ${regra.faixa === 'grupo' ? 'grupos (01 a 25)' : 'dezenas'} seguidos. O palpite é adicionado automaticamente.`;
    default:
      return `Digite ${regra.maxDigitos} números para formar seu palpite. O palpite é adicionado automaticamente.`;
  }
};

export default function PalpitesScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const params = useLocalSearchParams<PalpitesRouteParams>();
  const modalidadeId = numberParam(params.modalidadeId, 2);
  const modalidadeNome = stringParam(params.modalidadeNome, 'MILHAR');
  const modalidadeSigla = stringParam(params.modalidadeSigla, 'M');
  const digitosReq = numberParam(params.digitos, 4);
  const qtdColocacao = numberParam(params.qtdColocacao, 1);
  // Repassados para prêmios (os dois primeiros só no instantâneo); `maxPalpites` ausente = sem limite.
  const filtroBanca = numberParam(params.filtroBanca, 1);
  const qtdPremios = numberParam(params.qtdPremios, 0);
  const maxPalpites = numberParam(params.maxPalpites, 0);

  const regra = useMemo(
    () =>
      regraDaModalidade({
        sigla: modalidadeSigla,
        digitos: digitosReq,
        qtd_colocacao_premio: qtdColocacao,
      }),
    [modalidadeSigla, digitosReq, qtdColocacao],
  );
  // Invertida tem tamanho variável: só o vendedor sabe quando o palpite terminou.
  const adicionaAutomatico = regra.tipo !== 'invertida';
  const tamanhoEntrada =
    regra.tipo === 'combinacao' ? regra.partes * 3 - 1 : Math.max(regra.maxDigitos, 1);

  const [palpite, setPalpite] = useState('');
  const [palpitesAdicionados, setPalpitesAdicionados] = useState<string[]>([]);
  const [error, setError] = useState('');

  const cotadosList = useMemo(
    () => palpitesCotadosParam(params.palpitesCotados),
    [params.palpitesCotados],
  );

  /** Motivo para o palpite não entrar na lista (formato ou cotação 0), ou `null`. */
  const motivoRecusa = (valor: string): string | null =>
    validarPalpite(valor, regra) ?? palpiteIndisponivel(valor, cotadosList, modalidadeSigla);

  const avisosCotados = useMemo(() => {
    if (cotadosList.length === 0) return [];
    // O palpite em digitação só conta quando completo (evita casar prefixos em compostas).
    const candidatos =
      palpite &&
      !palpitesAdicionados.includes(palpite) &&
      validarPalpite(palpite, regra) === null &&
      palpiteIndisponivel(palpite, cotadosList, modalidadeSigla) === null
        ? [...palpitesAdicionados, palpite]
        : palpitesAdicionados;
    const avisos = candidatos.flatMap((p) =>
      buscarPalpitesCotados(p, cotadosList, modalidadeSigla).map((c) => descreverPalpiteCotado(p, c)),
    );
    return [...new Set(avisos)];
  }, [cotadosList, palpitesAdicionados, palpite, regra, modalidadeSigla]);

  const tryAddPalpite = (valor: string): boolean => {
    const erro = motivoRecusa(valor);
    if (erro) {
      setError(erro);
      return false;
    }
    if (palpitesAdicionados.includes(valor)) {
      setError('Palpite já adicionado.');
      return false;
    }
    if (excedeLimitePalpites(palpitesAdicionados.length + 1, maxPalpites)) {
      setError(mensagemLimitePalpites(maxPalpites));
      return false;
    }

    setError('');
    setPalpitesAdicionados((prev) => [...prev, valor]);
    setPalpite('');
    return true;
  };

  // Um palpite aleatório por toque, no formato da modalidade e fora dos já adicionados.
  const handleSurpresinha = () => {
    if (excedeLimitePalpites(palpitesAdicionados.length + 1, maxPalpites)) {
      setError(mensagemLimitePalpites(maxPalpites));
      return;
    }
    const [novo] = gerarSurpresinha(
      regra,
      1,
      Math.random,
      palpitesAdicionados,
      (p) => palpiteIndisponivel(p, cotadosList, modalidadeSigla) === null,
    );
    if (!novo) {
      setError('Não há mais palpites possíveis nesta modalidade.');
      return;
    }
    setError('');
    setPalpitesAdicionados((prev) => [...prev, novo]);
  };

  const handleRemovePalpite = (p: string) => {
    setPalpitesAdicionados((prev) => prev.filter((item) => item !== p));
  };

  const handleAvancar = () => {
    // Palpite digitado e ainda não adicionado (invertida, ou o último antes de avançar) entra junto.
    if (palpite) {
      const erro = motivoRecusa(palpite);
      if (erro) {
        setError(erro);
        return;
      }
      if (!palpitesAdicionados.includes(palpite)) {
        if (excedeLimitePalpites(palpitesAdicionados.length + 1, maxPalpites)) {
          setError(mensagemLimitePalpites(maxPalpites));
          return;
        }
        avancarParaPremios([...palpitesAdicionados, palpite]);
        return;
      }
    }

    if (palpitesAdicionados.length === 0) {
      setError('Adicione pelo menos um palpite válido.');
      return;
    }

    avancarParaPremios(palpitesAdicionados);
  };

  const avancarParaPremios = (palpitesConfirmados: string[]) => {
    router.push({
      pathname: '/aposta/premios',
      params: {
        modalidadeId: String(modalidadeId),
        modalidadeNome,
        modalidadeSigla,
        // Sem repassar `digitos` a tela de premios gravava 4 fixo no carrinho.
        digitos: String(digitosReq),
        qtdColocacao: String(qtdColocacao),
        palpites: JSON.stringify(palpitesConfirmados),
        ...(filtroBanca !== 1 ? { filtroBanca: String(filtroBanca) } : {}),
        ...(qtdPremios > 0 ? { qtdPremios: String(qtdPremios) } : {}),
        ...(maxPalpites > 0 ? { maxPalpites: String(maxPalpites) } : {}),
      },
    });
  };

  const handleChangePalpite = (text: string) => {
    const formatado = formatarEntradaPalpite(text, regra);
    setError('');
    setPalpite(formatado);

    const completo = formatado.replace(/\D/g, '').length === totalDigitosPalpite(regra);
    if (adicionaAutomatico && completo) {
      tryAddPalpite(formatado);
    } else if (validarPalpite(formatado, regra) === null) {
      // Invertida só entra pelo botão: avisa a cotação 0 já na digitação.
      setError(palpiteIndisponivel(formatado, cotadosList, modalidadeSigla) ?? '');
    }
  };

  if (regra.tipo === 'nao_suportada') {
    return (
      <Screen safe="withHeader">
        <View style={styles.scrollContent}>
          <Text style={styles.title}>{modalidadeNome}</Text>
          <Text style={styles.error}>Esta modalidade ainda não está disponível no app.</Text>
        </View>
      </Screen>
    );
  }

  const placeholder =
    regra.tipo === 'combinacao'
      ? Array.from({ length: regra.partes }, () => '00').join('x')
      : '0'.repeat(regra.tipo === 'invertida' ? regra.minDigitos : tamanhoEntrada);

  return (
    <Screen safe="withHeader">
      <KeyboardAvoidingView
        // No Android quem encolhe a tela é o Screen; aqui compensaria duas vezes.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>
            {modalidadeNome} ({modalidadeSigla})
          </Text>
          <Text style={styles.subtitle}>{instrucao(regra)}</Text>

          <View style={styles.inputSection}>
            <View style={styles.inputWrap}>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                maxLength={tamanhoEntrada}
                value={palpite}
                onChangeText={handleChangePalpite}
                placeholder={placeholder}
                placeholderTextColor={cores.textoApoio}
                accessibilityLabel="Palpite"
                autoFocus
                testID="palpite-input"
              />
              {!adicionaAutomatico && (
                <Botao titulo="Adicionar" onPress={() => tryAddPalpite(palpite)} testID="adicionar-palpite" />
              )}
            </View>
            <Botao variante="suave" titulo="Surpresinha" onPress={handleSurpresinha} testID="botao-surpresinha" />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {avisosCotados.length > 0 && (
              <View style={styles.cotadoBanner} testID="aviso-palpite-cotado">
                <Text style={styles.cotadoText}>
                  {`Palpite cotado (regra da banca): ${avisosCotados.join('; ')}.`}
                </Text>
              </View>
            )}
          </View>

          {palpitesAdicionados.length > 0 && (
            <View style={styles.chipsSection}>
              <Text style={styles.chipsLabel}>Palpites Atuais:</Text>
              <View style={styles.chipsRow}>
                {palpitesAdicionados.map((p, idx) => (
                  <TouchableOpacity
                    key={`${p}-${idx}`}
                    onPress={() => handleRemovePalpite(p)}
                    style={styles.chip}
                    accessibilityRole="button"
                    accessibilityLabel={`Remover palpite ${p}`}
                  >
                    <Text style={styles.chipText}>{p}</Text>
                    <Icone nome="fechar" tamanho={16} cor={cores.botaoTexto} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.flex} />

          {/* Sempre tocável: sem palpite, o toque explica o que falta. */}
          <Botao titulo="Próximo" onPress={handleAvancar} testID="botao-proximo" />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  flex: { flex: 1 },
  scrollContent: { padding: 16, flexGrow: 1 },
  title: { ...tipografia.secao, color: cores.texto, marginBottom: 4 },
  subtitle: { ...tipografia.apoio, color: cores.textoApoio, marginBottom: 16 },
  inputSection: { gap: 12, marginBottom: 16 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    minHeight: 60,
    borderWidth: 1.5,
    borderColor: cores.bordaCampo,
    borderRadius: 14,
    paddingHorizontal: 12,
    backgroundColor: cores.superficie,
    color: cores.texto,
    fontFamily: fontFamily.forte,
    fontSize: 24,
    letterSpacing: 4,
    textAlign: 'center',
  },
  error: { ...tipografia.apoio, color: cores.erro },
  cotadoBanner: { backgroundColor: cores.alertaFundo, borderRadius: 14, padding: 12 },
  cotadoText: { ...tipografia.apoio, color: cores.alerta },
  chipsSection: { marginTop: 4, marginBottom: 24 },
  chipsLabel: { ...tipografia.rotulo, color: cores.texto, marginBottom: 8 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: cores.botao,
  },
  chipText: { ...tipografia.rotulo, fontSize: 18, lineHeight: 24, letterSpacing: 2, color: cores.botaoTexto },
}));
