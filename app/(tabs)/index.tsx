import { colors } from '@/assets/styles/colors';
import { AtualizacaoBanner } from '@/components/AtualizacaoBanner';
import { AvisosBanca } from '@/components/AvisosBanca';
import { IndicadorConexao } from '@/components/IndicadorConexao';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { useAuth } from '@/context/AuthContext';
import { jogoDoItem, useCarrinho } from '@/context/CarrinhoContext';
import { ApostaService } from '@/services/apostaService';
import { aoMudarPendencia, carregarVendaPendente } from '@/services/vendaPendente';
import type { JogoDisponivel } from '@/types/aposta';
import { FILTRO_BANCA_INSTANTANEO, ehJogoInstantaneo } from '@/utils/jogoInstantaneo';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const JOGO_DO_BICHO: JogoDisponivel = { filtro_banca: 1, sigla: 'JB', nome: 'Jogo do Bicho' };

const SUBTITULOS: Record<number, string> = {
  1: 'Milhar, centena, grupo e mais',
  2: 'Cartela de dezenas',
  3: 'Cartela de dezenas',
  4: 'Cartela de dezenas',
  [FILTRO_BANCA_INSTANTANEO]: 'Milhar, centena, dezena e grupo na hora',
};

/** Ícone do card: dado no JB, raio no instantâneo, cartela nos jogos de dezenas. */
const iconeDoJogo = (filtroBanca: number) =>
  filtroBanca === 1 ? 'dice-outline' : ehJogoInstantaneo(filtroBanca) ? 'flash-outline' : 'grid-outline';

const abrirJogo = (filtroBanca: number) => {
  if (filtroBanca === 1) {
    router.push('/aposta/modalidades');
  } else if (ehJogoInstantaneo(filtroBanca)) {
    // Mesmo fluxo do JB (modalidades -> palpites -> prêmios), sem escolha de sorteio no carrinho.
    router.push({ pathname: '/aposta/modalidades', params: { filtroBanca: String(filtroBanca) } });
  } else {
    router.push({ pathname: '/aposta/dezenas', params: { filtroBanca: String(filtroBanca) } });
  }
};

export default function HomeScreen() {
  const { logout, isLoading, user } = useAuth();
  const primeiroNome = user?.name?.trim().split(/\s+/)[0];
  const { jogo: jogoDoCarrinho, itensQuantidade, limparCarrinho } = useCarrinho();
  const { situacao: situacaoVersao } = useAppVersao();
  // Sem resposta do backend, o Jogo do Bicho continua disponível.
  const [jogos, setJogos] = useState<JogoDisponivel[]>([JOGO_DO_BICHO]);

  // Relê ao focar: a banca pode ligar um jogo ou trocar o modo do resultado instantâneo.
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      ApostaService.listarJogos()
        .then((lista) => {
          if (ativo && lista.length > 0) setJogos(lista);
        })
        .catch(() => {});
      return () => {
        ativo = false;
      };
    }, []),
  );

  // Operador com venda sem confirmação. Guarda de quem é: o aviso de um não aparece para o seguinte.
  const operador = user?.id ?? null;
  const [comPendencia, setComPendencia] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!operador) {
        setComPendencia(null);
        return;
      }
      let ultima = 0;
      const reler = () => {
        const vez = ++ultima;
        carregarVendaPendente()
          .then((venda) => {
            if (vez === ultima) setComPendencia(venda ? operador : null);
          })
          // Não conseguir ler não prova que foi resolvida: fica o que já estava na tela.
          .catch(() => {});
      };
      reler();
      // O envio pode terminar com o vendedor já de volta à Home.
      const parar = aoMudarPendencia(reler);
      return () => {
        ultima = -1;
        parar();
      };
    }, [operador]),
  );

  /** Um jogo por carrinho: trocar de jogo esvazia o carrinho, depois de confirmar. */
  const escolherJogo = async (jogo: JogoDisponivel) => {
    // Abaixo da versão mínima o backend recusa a venda: vai direto para a atualização.
    if (situacaoVersao === 'obrigatoria') {
      router.push('/atualizar');
      return;
    }
    if (jogoDoCarrinho === jogo.filtro_banca) {
      abrirJogo(jogo.filtro_banca);
      return;
    }
    let pendente;
    try {
      pendente = await carregarVendaPendente();
    } catch {
      Alert.alert('Venda não confirmada', 'Não foi possível verificar se há venda sem confirmação.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Tentar novamente', onPress: () => escolherJogo(jogo) },
      ]);
      return;
    }
    if (jogoDoCarrinho === null) {
      // Carrinho vazio com venda não confirmada (ex.: app reiniciado): a venda volta ao carrinho
      // se não tiver sido registrada, então só o jogo dela pode ser aberto.
      const jogoPendente = pendente?.itens[0] ? jogoDoItem(pendente.itens[0]) : jogo.filtro_banca;
      if (jogoPendente !== jogo.filtro_banca) {
        // Jogo desligado ou lista que não carregou: não há card para abrir, então vai ao carrinho.
        if (!jogos.some((j) => j.filtro_banca === jogoPendente)) {
          router.push('/aposta/preview');
          return;
        }
        const nome = jogos.find((j) => j.filtro_banca === jogoPendente)?.nome ?? 'outro jogo';
        Alert.alert(
          'Venda não confirmada',
          `A última venda, de ${nome}, ficou sem confirmação. Abra ${nome} e resolva no carrinho antes de vender outro jogo.`,
        );
        return;
      }
      abrirJogo(jogo.filtro_banca);
      return;
    }
    if (pendente) {
      Alert.alert('Venda não confirmada', 'Resolva a venda não confirmada no carrinho antes de trocar de jogo.');
      return;
    }
    const nomeAtual = jogos.find((j) => j.filtro_banca === jogoDoCarrinho)?.nome ?? 'outro jogo';
    const apostas = itensQuantidade === 1 ? '1 aposta' : `${itensQuantidade} apostas`;
    Alert.alert('Trocar de jogo?', `O carrinho tem ${apostas} de ${nomeAtual}. Trocar de jogo esvazia o carrinho.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Esvaziar e trocar',
        style: 'destructive',
        onPress: () => {
          limparCarrinho();
          abrirJogo(jogo.filtro_banca);
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Deseja realmente sair do aplicativo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Sair',
        style: 'destructive',
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  if (isLoading) {
    return (
      <Screen safe="withTabBar" contentStyle={styles.loadingContent}>
        <ActivityIndicator size="large" color={colors.black} />
      </Screen>
    );
  }

  return (
    <Screen safe="withTabBar">
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerInfo}>
            <Text style={styles.greeting} numberOfLines={1}>
              {primeiroNome ? `Olá, ${primeiroNome}` : 'Olá'}
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              O que deseja fazer hoje?
            </Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color={colors.danger.DEFAULT} />
          </TouchableOpacity>
        </View>

        <IndicadorConexao />

        <AtualizacaoBanner />

        {operador !== null && <AvisosBanca key={operador} />}

        {operador !== null && comPendencia === operador && (
          <TouchableOpacity
            testID="aviso-pendencia"
            accessibilityRole="button"
            style={styles.avisoPendencia}
            onPress={() => router.push('/aposta/preview')}
          >
            <Ionicons name="cloud-offline-outline" size={20} color={colors.danger.DEFAULT} />
            <Text style={styles.avisoPendenciaTexto}>Há uma venda não confirmada. Toque para resolver.</Text>
          </TouchableOpacity>
        )}

        <ScrollView style={styles.actions} contentContainerStyle={styles.actionsContent}>
          {jogos.map((jogo) => (
            <TouchableOpacity
              key={jogo.filtro_banca}
              onPress={() => escolherJogo(jogo)}
              style={[styles.gameCard, jogo.filtro_banca !== 1 && styles.gameCardDezenas]}
              activeOpacity={0.85}
              testID={`jogo-${jogo.sigla}`}
            >
              <View style={styles.gameInfo}>
                <Text style={styles.gameTitle} numberOfLines={2}>
                  {jogo.nome}
                </Text>
                <Text style={styles.gameSubtitle} numberOfLines={2}>
                  {SUBTITULOS[jogo.filtro_banca] ?? 'Faça sua aposta'}
                </Text>
              </View>
              <View style={[styles.gameIconWrap, jogo.filtro_banca !== 1 && styles.gameIconWrapDezenas]}>
                <Ionicons
                  name={iconeDoJogo(jogo.filtro_banca)}
                  size={32}
                  color={colors.white}
                />
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    flex: 1,
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerInfo: {
    flex: 1,
    marginRight: 12,
  },
  gameInfo: {
    flex: 1,
    marginRight: 12,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.gray[900],
  },
  subtitle: {
    color: colors.text.muted,
    marginTop: 2,
  },
  logoutButton: {
    padding: 12,
    backgroundColor: colors.red[50],
    borderRadius: 999,
  },
  avisoPendencia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 16,
    borderRadius: 12,
    backgroundColor: colors.yellow[50],
    borderWidth: 1,
    borderColor: colors.danger.DEFAULT,
  },
  avisoPendenciaTexto: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.gray[800],
  },
  actions: {
    flex: 1,
  },
  actionsContent: {
    gap: 12,
    paddingBottom: 24,
  },
  gameCard: {
    backgroundColor: colors.blue[600],
    borderRadius: 16,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  gameCardDezenas: {
    backgroundColor: colors.brand.primary,
  },
  gameIconWrapDezenas: {
    backgroundColor: colors.blue[800],
  },
  gameTitle: {
    color: colors.white,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 4,
  },
  gameSubtitle: {
    color: colors.blue[100],
  },
  gameIconWrap: {
    backgroundColor: colors.blue[500],
    padding: 12,
    borderRadius: 999,
  },
});
