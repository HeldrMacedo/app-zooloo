import { tipografia } from '@/assets/styles/tipografia';
import { Botao } from '@/components/ui/botao';
import { ErroComRepetir } from '@/components/ui/erro-com-repetir';
import { Screen } from '@/components/ui/screen';
import { useAuth } from '@/context/AuthContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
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
  Text,
  View,
} from 'react-native';

const Linha = ({ rotulo, valor }: { rotulo: string; valor: string }) => {
  const styles = useStyles();
  return (
    <View style={styles.linha}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
};

export default function PerfilScreen() {
  const styles = useStyles();
  const { cores } = useTema();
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
    <Screen safe="withHeader">
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.cartao}>
          <Linha rotulo="Usuário" valor={user?.login ?? '—'} />
          <Linha rotulo="Terminal" valor={terminal?.serial ?? '—'} />
        </View>

        {loading ? (
          <View style={styles.center} testID="loading-indicator">
            <ActivityIndicator size="large" color={cores.texto} />
          </View>
        ) : error ? (
          <ErroComRepetir mensagem={error} onRepetir={carregar} />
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

        <Botao
          titulo="Trocar senha"
          onPress={() => router.push('/conta/senha')}
          icone={<Ionicons name="key" size={22} color={cores.botaoTexto} />}
        />
      </ScrollView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  scroll: { padding: 16, gap: 16 },
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: 16,
  },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  rotulo: { ...tipografia.texto, fontSize: 15, lineHeight: 20, flexShrink: 1, color: cores.textoApoio },
  valor: { ...tipografia.rotulo, flexShrink: 1, color: cores.texto, textAlign: 'right' },
  center: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
}));
