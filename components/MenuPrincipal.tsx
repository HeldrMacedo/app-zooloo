import { colors } from '@/assets/styles/colors';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { MENU_SECOES, ordenarSecoes, secoesVisiveis, type MenuSecao } from '@/constants/menu-itens';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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
  const escuro = useColorScheme() === 'dark';
  const ordenadas = useMemo(() => ordenarSecoes(secoes), [secoes]);

  return (
    <Modal visible={visivel} transparent animationType="slide" onRequestClose={onFechar}>
      <Pressable style={styles.fundo} onPress={onFechar} />
      <View
        testID="menu-folha"
        style={[
          styles.folha,
          escuro && styles.folhaEscura,
          { paddingBottom: insets.bottom + MARGEM_INFERIOR },
        ]}
      >
        <View style={[styles.cabecalho, escuro && styles.cabecalhoEscuro]}>
          <Text style={[styles.titulo, escuro && styles.textoEscuro]} accessibilityRole="header">
            Menu
          </Text>
          <Pressable
            onPress={onFechar}
            accessibilityLabel="Fechar menu"
            accessibilityRole="button"
            hitSlop={12}
          >
            <Ionicons name="close" size={24} color={escuro ? colors.gray[300] : colors.gray[600]} />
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
                      pressed && (escuro ? styles.itemPressionadoEscuro : styles.itemPressionado),
                      !habilitado && styles.itemDesabilitado,
                    ]}
                  >
                    <Ionicons name={item.icone} size={22} color={colors.blue[600]} />
                    <Text style={[styles.itemTexto, escuro && styles.textoEscuro]}>{item.titulo}</Text>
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

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: colors.overlay.claro },
  folha: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '70%',
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.gray[200],
  },
  folhaEscura: { backgroundColor: colors.gray[900] },
  cabecalhoEscuro: { borderBottomColor: colors.gray[700] },
  textoEscuro: { color: colors.gray[100] },
  itemPressionadoEscuro: { backgroundColor: colors.gray[800] },
  titulo: { fontSize: 18, fontWeight: '600', color: colors.gray[900] },
  secao: { paddingTop: 12 },
  secaoTitulo: {
    paddingHorizontal: 16,
    paddingBottom: 4,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    color: colors.gray[500],
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  itemPressionado: { backgroundColor: colors.gray[100] },
  itemDesabilitado: { opacity: 0.5 },
  itemTexto: { flex: 1, fontSize: 16, color: colors.gray[800] },
  emBreve: { fontSize: 12, color: colors.gray[500] },
});
