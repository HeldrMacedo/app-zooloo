import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { AtualizacaoBanner } from '@/components/AtualizacaoBanner';
import { AvisosBanca } from '@/components/AvisosBanca';
import { IndicadorConexao } from '@/components/IndicadorConexao';
import { Casas } from '@/components/ui/casas';
import { Icone } from '@/components/ui/icone';
import { Simbolo } from '@/components/ui/logotipo';
import { Screen } from '@/components/ui/screen';
import { useAppVersao } from '@/context/AppVersaoContext';
import { useAuth } from '@/context/AuthContext';
import { jogoDoItem, useCarrinho } from '@/context/CarrinhoContext';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { ApostaService } from '@/services/apostaService';
import { aoMudarPendencia, carregarVendaPendente } from '@/services/vendaPendente';
import type { JogoDisponivel } from '@/types/aposta';
import { casasDaData } from '@/utils/casasDaData';
import { FILTRO_BANCA_INSTANTANEO, ehJogoInstantaneo } from '@/utils/jogoInstantaneo';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, ScrollView, Text, TouchableOpacity, View } from 'react-native';

const JOGO_DO_BICHO: JogoDisponivel = { filtro_banca: 1, sigla: 'JB', nome: 'JB Zooloo' };

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const SUBTITULOS: Record<number, string> = {
  1: 'Milhar, centena, grupo e mais',
  2: 'Cartela de dezenas',
  3: 'Cartela de dezenas',
  4: 'Cartela de dezenas',
  [FILTRO_BANCA_INSTANTANEO]: 'Sorteio na hora',
};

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

/** Data do aparelho, relida ao focar a tela e ao voltar para o app. */
function useHoje() {
  const [hoje, setHoje] = useState(() => new Date());
  useFocusEffect(useCallback(() => setHoje(new Date()), []));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') setHoje(new Date());
    });
    return () => sub.remove();
  }, []);
  return hoje;
}

export default function HomeScreen() {
  const styles = useStyles();
  const { cores } = useTema();
  const hoje = useHoje();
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

  const principal = jogos.find((jogo) => jogo.filtro_banca === 1);
  const demais = jogos.filter((jogo) => jogo.filtro_banca !== 1);

  if (isLoading) {
    return (
      <Screen safe="withTabBar" contentStyle={styles.loadingContent}>
        <ActivityIndicator size="large" color={cores.texto} />
      </Screen>
    );
  }

  return (
    <Screen safe="withTabBar">
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerInfo}>
            <Text style={styles.greeting} numberOfLines={1} accessibilityRole="header">
              {primeiroNome ? `Olá, ${primeiroNome}` : 'Olá'}
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              O que deseja fazer hoje?
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleLogout}
            style={styles.logoutButton}
            accessibilityRole="button"
            accessibilityLabel="Sair"
          >
            <Icone nome="sair" />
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
            <Ionicons name="cloud-offline" size={20} color={cores.erro} />
            <Text style={styles.avisoPendenciaTexto}>Há uma venda não confirmada. Toque para resolver.</Text>
          </TouchableOpacity>
        )}

        {principal && (
          <TouchableOpacity
            onPress={() => escolherJogo(principal)}
            style={styles.principal}
            activeOpacity={0.85}
            accessibilityRole="button"
            testID={`jogo-${principal.sigla}`}
          >
            <View style={styles.principalTopo}>
              <View style={styles.principalInfo}>
                <Text style={styles.principalNome}>{principal.nome}</Text>
                <Text style={styles.principalSubtitulo}>{SUBTITULOS[1]}</Text>
              </View>
              <Simbolo tamanho={128} sobreEscuro />
            </View>
            <Casas valores={casasDaData(hoje)} sobreEscuro rotulo={`Hoje, ${hoje.getDate()} de ${MESES[hoje.getMonth()]}`} />
          </TouchableOpacity>
        )}

        <View style={styles.grade}>
          {demais.map((jogo) => (
            <TouchableOpacity
              key={jogo.filtro_banca}
              onPress={() => escolherJogo(jogo)}
              style={styles.jogo}
              activeOpacity={0.85}
              accessibilityRole="button"
              testID={`jogo-${jogo.sigla}`}
            >
              <Icone nome={ehJogoInstantaneo(jogo.filtro_banca) ? 'instantanea' : 'cartela'} tamanho={34} />
              <View style={styles.jogoInfo}>
                <Text style={styles.jogoNome}>{jogo.nome}</Text>
                <Text style={styles.jogoSubtitulo}>{SUBTITULOS[jogo.filtro_banca] ?? 'Faça sua aposta'}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const useStyles = criarEstilos((cores) => ({
  loadingContent: { justifyContent: 'center', alignItems: 'center' },
  container: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  headerInfo: { flex: 1, marginRight: 12 },
  greeting: { ...tipografia.titulo, color: cores.texto },
  subtitle: { ...tipografia.texto, color: cores.textoApoio },
  logoutButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avisoPendencia: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 16,
    borderRadius: 14,
    backgroundColor: cores.erroFundo,
    borderWidth: 1,
    borderColor: cores.erro,
  },
  avisoPendenciaTexto: { ...tipografia.apoio, fontFamily: fontFamily.forte, flex: 1, color: cores.erro },
  principal: {
    // Mínima, não fixa: com a fonte do aparelho ampliada o card cresce.
    minHeight: 232,
    borderRadius: 28,
    padding: 20,
    gap: 12,
    justifyContent: 'space-between',
    backgroundColor: cores.marca,
  },
  principalTopo: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  principalInfo: { flex: 1, gap: 4 },
  principalNome: { fontFamily: fontFamily.titulo, fontSize: 27, lineHeight: 32, color: cores.branco },
  principalSubtitulo: { ...tipografia.apoio, color: cores.branco },
  // 48%: duas colunas sem depender da largura da tela; o último sozinho não estica.
  grade: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginTop: 12 },
  jogo: {
    width: '48%',
    minHeight: 142,
    borderRadius: 24,
    padding: 16,
    gap: 12,
    justifyContent: 'space-between',
    backgroundColor: cores.superficie,
  },
  jogoInfo: { gap: 2 },
  jogoNome: { ...tipografia.texto, fontFamily: fontFamily.forte, color: cores.texto },
  jogoSubtitulo: { ...tipografia.apoio, color: cores.textoApoio },
}));
