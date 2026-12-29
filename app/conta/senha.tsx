import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { Campo } from '@/components/ui/campo';
import { Screen } from '@/components/ui/screen';
import { criarEstilos } from '@/hooks/use-tema';
import authService from '@/services/auth';
import { validarTrocaSenha } from '@/utils/contaHelpers';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
} from 'react-native';

export default function TrocarSenhaScreen() {
  const styles = useStyles();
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
    <Campo
      rotulo={rotulo}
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
  );

  return (
    <Screen safe="withHeader">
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

          <Botao titulo="Trocar senha" textoCarregando="Trocando..." onPress={enviar} carregando={enviando} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  flex: { flex: 1 },
  scroll: { padding: 16, gap: 16 },
  dica: { ...tipografia.apoio, color: cores.textoApoio },
  erro: { ...tipografia.apoio, color: cores.erro },
}));
