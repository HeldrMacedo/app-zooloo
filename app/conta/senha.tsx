import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import authService from '@/services/auth';
import { validarTrocaSenha } from '@/utils/contaHelpers';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

export default function TrocarSenhaScreen() {
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // Trava síncrona: dois toques antes do re-render não enviam duas vezes.
  const enviandoRef = useRef(false);

  const enviar = async () => {
    if (enviandoRef.current) return;
    const invalido = validarTrocaSenha({ atual, nova, confirmacao });
    if (invalido) {
      setErro(invalido);
      return;
    }
    enviandoRef.current = true;
    setEnviando(true);
    setErro(null);
    try {
      await authService.trocarSenha(atual, nova);
      setAtual('');
      setNova('');
      setConfirmacao('');
      Alert.alert(
        'Senha alterada',
        'Sua senha foi trocada. Os outros aparelhos com este usuário vão pedir login de novo.',
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível trocar a senha.');
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  const campo = (
    rotulo: string,
    valor: string,
    setValor: (v: string) => void,
    testID: string,
  ) => (
    <View style={styles.campo}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <TextInput
        style={styles.input}
        value={valor}
        onChangeText={(v) => {
          setValor(v);
          if (erro) setErro(null);
        }}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!enviando}
        accessibilityLabel={rotulo}
        testID={testID}
      />
    </View>
  );

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {campo('Senha atual', atual, setAtual, 'senha-atual')}
          {campo('Nova senha', nova, setNova, 'senha-nova')}
          {campo('Confirme a nova senha', confirmacao, setConfirmacao, 'senha-confirmacao')}

          <Text style={styles.dica}>Use pelo menos 4 caracteres.</Text>
          {erro ? (
            <Text style={styles.erro} accessibilityRole="alert">
              {erro}
            </Text>
          ) : null}

          <TouchableOpacity
            style={[styles.botao, enviando && styles.desabilitado]}
            onPress={enviar}
            disabled={enviando}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: enviando, busy: enviando }}
          >
            {enviando ? <ActivityIndicator color={colors.white} /> : null}
            <Text style={styles.botaoTexto}>{enviando ? 'Trocando...' : 'Trocar senha'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { backgroundColor: colors.gray[50] },
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 4 },
  campo: { marginBottom: 12 },
  rotulo: { fontSize: 14, fontWeight: '600', color: colors.gray[700], marginBottom: 6 },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.gray[900],
  },
  dica: { fontSize: 13, color: colors.gray[500] },
  erro: { fontSize: 14, color: colors.red[500], marginTop: 8 },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  desabilitado: { opacity: 0.6 },
});
