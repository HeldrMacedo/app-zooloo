import { colors } from '@/assets/styles/colors';
import { Screen } from '@/components/ui/screen';
import { useAuth } from '@/context/AuthContext';
import { ContaService } from '@/services/contaService';
import type { PerfilVendedor } from '@/types/conta';
import { formatarMoeda } from '@/utils/bilheteHelpers';
import { simNao } from '@/utils/contaHelpers';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const Linha = ({ rotulo, valor }: { rotulo: string; valor: string }) => (
  <View style={styles.linha}>
    <Text style={styles.rotulo}>{rotulo}</Text>
    <Text style={styles.valor}>{valor}</Text>
  </View>
);

export default function PerfilScreen() {
  const { user, terminal } = useAuth();
  const [perfil, setPerfil] = useState<PerfilVendedor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requisicao = useRef(0);

  const carregar = useCallback(async () => {
    const id = ++requisicao.current;
    setLoading(true);
    setError(null);
    try {
      const p = await ContaService.perfil();
      if (id === requisicao.current) setPerfil(p);
    } catch (e) {
      if (id === requisicao.current) {
        setError(e instanceof Error ? e.message : 'Erro ao carregar o perfil.');
      }
    } finally {
      if (id === requisicao.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Screen safe="withHeader" contentStyle={styles.content}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.cartao}>
          <Linha rotulo="Usuário" valor={user?.login ?? '—'} />
          <Linha rotulo="Terminal" valor={terminal?.serial ?? '—'} />
        </View>

        {loading ? (
          <View style={styles.center} testID="loading-indicator">
            <ActivityIndicator size="large" color={colors.blue[600]} />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Ionicons name="alert-circle-outline" size={40} color={colors.red[500]} />
            <Text style={styles.texto}>{error}</Text>
            <TouchableOpacity
              style={styles.botaoSecundario}
              onPress={carregar}
              accessibilityRole="button"
            >
              <Text style={styles.botaoSecundarioTexto}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : perfil ? (
          <View style={styles.cartao}>
            <Linha rotulo="Vendedor" valor={perfil.nome} />
            <Linha rotulo="Área" valor={perfil.area_descricao || '—'} />
            {perfil.exibe_comissao === 'S' ? (
              <Linha rotulo="Comissão" valor={perfil.comissao === null ? '—' : `${perfil.comissao}%`} />
            ) : null}
            {perfil.limite_venda > 0 ? (
              <Linha rotulo="Limite de venda" valor={formatarMoeda(perfil.limite_venda)} />
            ) : null}
            <Linha rotulo="Pode cancelar" valor={simNao(perfil.pode_cancelar)} />
            <Linha rotulo="Pode reimprimir" valor={simNao(perfil.pode_reimprimir)} />
            <Linha rotulo="Pode pagar prêmio" valor={simNao(perfil.pode_pagar)} />
            {perfil.treinamento === 'S' ? (
              <Linha rotulo="Modo" valor="Treinamento" />
            ) : null}
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.botao}
          onPress={() => router.push('/conta/senha')}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Ionicons name="key-outline" size={20} color={colors.white} />
          <Text style={styles.botaoTexto}>Trocar senha</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { backgroundColor: colors.gray[50] },
  scroll: { padding: 16, gap: 16 },
  cartao: {
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border.light,
    paddingHorizontal: 16,
  },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
  },
  rotulo: { fontSize: 15, color: colors.gray[600] },
  valor: { flexShrink: 1, fontSize: 15, fontWeight: '600', color: colors.gray[900], textAlign: 'right' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 24 },
  texto: { fontSize: 15, color: colors.gray[600], textAlign: 'center' },
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: colors.blue[600],
  },
  botaoTexto: { color: colors.white, fontSize: 16, fontWeight: '600' },
  botaoSecundario: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.blue[600],
  },
  botaoSecundarioTexto: { color: colors.blue[600], fontSize: 15, fontWeight: '600' },
});
