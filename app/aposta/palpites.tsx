import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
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
  StyleSheet,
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
  const canAdvance = palpitesAdicionados.length > 0 || palpite.length > 0;

  return (
    <Screen safe="withHeader">
      <KeyboardAvoidingView
        // No Android o manifest ja usa adjustResize; 'height' compensaria duas vezes.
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
                placeholderTextColor={colors.text.placeholder}
                autoFocus
                testID="palpite-input"
              />
              {!adicionaAutomatico && (
                <TouchableOpacity
                  onPress={() => tryAddPalpite(palpite)}
                  style={styles.addButton}
                  testID="adicionar-palpite"
                  accessibilityRole="button"
                >
                  <Text style={styles.addButtonText}>Adicionar</Text>
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              onPress={handleSurpresinha}
              style={styles.surpresinhaButton}
              testID="botao-surpresinha"
              accessibilityRole="button"
            >
              <Text style={styles.surpresinhaButtonText}>Surpresinha</Text>
            </TouchableOpacity>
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
                  >
                    <Text style={styles.chipText}>{p}</Text>
                    <Text style={styles.chipRemove}>X</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.flex} />

          <TouchableOpacity
            onPress={handleAvancar}
            style={[styles.nextButton, canAdvance ? styles.nextButtonActive : styles.nextButtonDisabled]}
            activeOpacity={0.85}
            testID="botao-proximo"
          >
            <Text style={styles.nextButtonText}>Próximo</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    flexGrow: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.gray[800],
    marginBottom: 8,
  },
  subtitle: {
    color: colors.gray[500],
    marginBottom: 24,
  },
  inputSection: {
    marginBottom: 16,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: 56,
  },
  input: {
    flex: 1,
    fontSize: 24,
    fontWeight: '700',
    color: colors.gray[800],
    letterSpacing: 4,
    textAlign: 'center',
  },
  error: {
    color: colors.red[500],
    marginTop: 8,
  },
  cotadoBanner: {
    backgroundColor: colors.yellow[50],
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  cotadoText: {
    color: colors.gray[800],
    fontSize: 13,
  },
  chipsSection: {
    marginTop: 16,
    marginBottom: 32,
  },
  chipsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.gray[600],
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    backgroundColor: colors.blue[50],
    borderWidth: 1,
    borderColor: colors.blue[200],
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    margin: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chipText: {
    color: colors.blue[800],
    fontWeight: '700',
    marginRight: 8,
    letterSpacing: 4,
  },
  addButton: {
    marginLeft: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: colors.blue[600],
  },
  addButtonText: {
    color: colors.white,
    fontWeight: '700',
  },
  surpresinhaButton: {
    alignSelf: 'flex-end',
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.blue[600],
  },
  surpresinhaButtonText: {
    color: colors.blue[600],
    fontWeight: '700',
  },
  chipRemove: {
    color: colors.red[400],
    fontWeight: '700',
    fontSize: 12,
  },
  nextButton: {
    minHeight: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  nextButtonActive: {
    backgroundColor: colors.blue[600],
  },
  nextButtonDisabled: {
    backgroundColor: colors.gray[300],
  },
  nextButtonText: {
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
  },
});