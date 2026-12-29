import { fontFamily } from '@/assets/styles/fontFamily';
import { tipografia } from '@/assets/styles/tipografia';
import { Icone } from '@/components/ui/icone';
import { MENU_SECOES, ordenarSecoes, secoesVisiveis, type MenuSecao } from '@/constants/menu-itens';
import { criarEstilos, useTema } from '@/hooks/use-tema';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Respiro entre o último item e a barra de navegação do sistema. */
const MARGEM_INFERIOR = 16;

type Props = {
  visivel: boolean;
  onFechar: () => void;
  /** Padrão: seções de quem não é coletor. A aba passa `secoesVisiveis(MENU_SECOES, true)` ao coletor. */
  secoes?: MenuSecao[];
};

export function MenuPrincipal({ visivel, onFechar, secoes = secoesVisiveis(MENU_SECOES, false) }: Props) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { cores } = useTema();
  const ordenadas = useMemo(() => ordenarSecoes(secoes), [secoes]);

  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={onFechar}>
      <Pressable style={styles.fundo} onPress={onFechar} />
      <View
        testID="menu-folha"
        style={[styles.folha, { paddingBottom: insets.bottom + MARGEM_INFERIOR }]}
      >
        <View style={styles.cabecalho}>
          <Text style={styles.titulo} accessibilityRole="header">
            Menu
          </Text>
          <Pressable
            onPress={onFechar}
            accessibilityLabel="Fechar menu"
            accessibilityRole="button"
            hitSlop={12}
          >
            <Icone nome="fechar" tamanho={20} />
          </Pressable>
        </View>
        <ScrollView>
          {ordenadas.map((secao) => (
            <View key={secao.titulo} style={styles.secao}>
              <Text style={styles.secaoTitulo}>{secao.titulo}</Text>
              {secao.itens.map((item) => {
                const rota = item.rota;
                const habilitado = rota !== undefined;
                return (
                  <Pressable
                    key={item.id}
                    testID={`menu-item-${item.id}`}
                    disabled={!habilitado}
                    accessibilityRole="button"
                    accessibilityLabel={habilitado ? item.titulo : `${item.titulo}, em breve`}
                    accessibilityState={{ disabled: !habilitado }}
                    onPress={() => {
                      if (!rota) return;
                      onFechar();
                      router.push(rota);
                    }}
                    style={({ pressed }) => [
                      styles.item,
                      pressed && styles.itemPressionado,
                      !habilitado && styles.itemDesabilitado,
                    ]}
                  >
                    {item.icone === 'caixa' ? (
                      <Icone nome="caixa" tamanho={22} cor={cores.link} />
                    ) : (
                      <Ionicons name={item.icone} size={22} color={cores.link} />
                    )}
                    <Text style={styles.itemTexto}>{item.titulo}</Text>
                    {!habilitado && <Text style={styles.emBreve}>Em breve</Text>}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const useStyles = criarEstilos((cores) => ({
  fundo: { flex: 1, backgroundColor: cores.veu },
  folha: {
    backgroundColor: cores.superficie,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '70%',
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  titulo: { ...tipografia.secao, color: cores.texto },
  secao: { paddingTop: 12 },
  secaoTitulo: {
    ...tipografia.apoio,
    fontFamily: fontFamily.forte,
    paddingHorizontal: 20,
    paddingBottom: 4,
    color: cores.textoApoio,
  },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  itemPressionado: { backgroundColor: cores.superficieApoio },
  itemDesabilitado: { opacity: 0.5 },
  itemTexto: { ...tipografia.texto, flex: 1, color: cores.texto },
  emBreve: { ...tipografia.apoio, color: cores.textoApoio },
}));
