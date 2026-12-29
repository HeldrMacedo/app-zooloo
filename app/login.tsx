import { tipografia } from '@/assets/styles/tipografia';
import { AtualizacaoBanner } from '@/components/AtualizacaoBanner';
import { Botao } from '@/components/ui/botao';
import { Campo } from '@/components/ui/campo';
import { Icone } from '@/components/ui/icone';
import { Logotipo } from '@/components/ui/logotipo';
import { Screen } from '@/components/ui/screen';
import { useAuth } from '@/context/AuthContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();
  const styles = useStyles();
  const { cores } = useTema();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // 264 na prancha (844 de altura); em tela baixa encolhe para o "Entrar" ficar mais perto da primeira dobra.
  const alturaTopo = Math.min(264, height * 0.32) - insets.top;

  const handleLogin = async () => {
    if (!loginInput.trim() || !password.trim()) {
      Alert.alert('Erro', 'Por favor, preencha todos os campos');
      return;
    }
    setIsSubmitting(true);
    try {
      await login({ login: loginInput.trim(), password: password.trim() });
    } catch (error) {
      Alert.alert('Erro no Login', error instanceof Error ? error.message : 'Erro desconhecido');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Screen systemBarColor={cores.marcaTopo} systemBarStyle="light">
      <KeyboardAvoidingView
        // No Android quem encolhe a tela é o Screen; aqui compensaria duas vezes.
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          style={styles.flex}
        >
          <View style={[styles.topo, { height: alturaTopo }]}>
            <Logotipo largura={286} sobreEscuro />
          </View>

          <View style={styles.corpo}>
            <View>
              <AtualizacaoBanner />
              <Text style={styles.titulo} accessibilityRole="header">
                Bem-vindo
              </Text>
              <Text style={styles.subtitulo}>Faça login para continuar</Text>
            </View>

            <Campo
              rotulo="Login"
              acao={
                <TouchableOpacity
                  onPress={() => router.push('/terminal')}
                  accessibilityRole="button"
                  accessibilityLabel="Configurações do terminal"
                  style={styles.engrenagem}
                  testID="login-gear-button"
                >
                  <Icone nome="ajustes" />
                </TouchableOpacity>
              }
              placeholder="Digite seu login"
              value={loginInput}
              onChangeText={setLoginInput}
              autoCapitalize="none"
              autoCorrect={false}
              testID="login-input"
            />

            <Campo
              rotulo="Senha"
              placeholder="Digite sua senha"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              testID="senha-input"
            />

            <Botao
              titulo="Entrar"
              onPress={handleLogin}
              carregando={isSubmitting}
              textoCarregando="Entrando..."
              testID="botao-entrar"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  topo: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    backgroundColor: cores.marcaTopo,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
  },
  corpo: { width: '100%', maxWidth: 480, alignSelf: 'center', padding: 28, gap: 20 },
  titulo: { ...tipografia.titulo, color: cores.texto },
  subtitulo: { ...tipografia.texto, color: cores.textoApoio, marginTop: 4 },
  // Toque de 44 sem empurrar a linha do rótulo.
  engrenagem: { width: 44, height: 44, margin: -10, alignItems: 'center', justifyContent: 'center' },
}));
