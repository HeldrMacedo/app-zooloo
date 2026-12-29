import { fontFamily } from '@/assets/styles/fontFamily';
import { MenuPrincipal } from '@/components/MenuPrincipal';
import { Icone, type NomeIcone } from '@/components/ui/icone';
import { TabBarBackground } from '@/components/ui/tab-bar-background';
import { MENU_SECOES, secoesVisiveis } from '@/constants/menu-itens';
import { useAuth } from '@/context/AuthContext';
import { useTema } from '@/hooks/use-tema';
import { PlatformPressable } from '@react-navigation/elements';
import { Tabs } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ALTURA_ABA = 58;
const MARGEM = 8;

const icone = (nome: NomeIcone) =>
  function IconeDaAba({ color }: { color: string }) {
    return <Icone nome={nome} tamanho={22} cor={color} />;
  };

export default function TabLayout() {
  const { cores, escuro } = useTema();
  const insets = useSafeAreaInsets();
  const [menuAberto, setMenuAberto] = useState(false);
  const { coletor } = useAuth();
  const secoes = useMemo(() => secoesVisiveis(MENU_SECOES, coletor !== null), [coletor]);

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: cores.abaAtivaTexto,
          tabBarInactiveTintColor: cores.textoApoio,
          tabBarActiveBackgroundColor: cores.abaAtiva,
          headerShown: false,
          tabBarBackground: () => <TabBarBackground />,
          // A chave recria o botão na troca de tema: no Android o fundo da aba ativa ficava com a cor do tema anterior.
          tabBarButton: (props) => <PlatformPressable key={escuro ? 'escuro' : 'claro'} {...props} />,
          tabBarLabelPosition: 'below-icon',
          tabBarLabel: ({ color, children }) => (
            // A pílula tem altura fixa: acima de 1,2 o texto não caberia.
            <Text style={[styles.rotulo, { color }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {children}
            </Text>
          ),
          tabBarIconStyle: styles.icone,
          tabBarItemStyle: styles.aba,
          tabBarStyle: {
            height: MARGEM + ALTURA_ABA + MARGEM + insets.bottom,
            paddingTop: MARGEM,
            paddingBottom: MARGEM + insets.bottom,
            paddingHorizontal: 10,
            backgroundColor: 'transparent',
            borderTopWidth: 0,
            elevation: 0,
          },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icone('inicio') }} />
        <Tabs.Screen name="bilhetes" options={{ title: 'Bilhetes', tabBarIcon: icone('bilhetes') }} />
        <Tabs.Screen name="configuracoes" options={{ title: 'Ajustes', tabBarIcon: icone('ajustes') }} />
        <Tabs.Screen
          name="menu"
          options={{ title: 'Menu', tabBarIcon: icone('menu') }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              setMenuAberto(true);
            },
          }}
        />
      </Tabs>
      <MenuPrincipal visivel={menuAberto} onFechar={() => setMenuAberto(false)} secoes={secoes} />
    </>
  );
}

const styles = StyleSheet.create({
  // `overflow` recorta o fundo da aba ativa, que a biblioteca desenha quadrado.
  aba: { height: ALTURA_ABA, marginHorizontal: 2, borderRadius: ALTURA_ABA / 2, overflow: 'hidden' },
  icone: { height: 22, marginTop: 3 },
  rotulo: { fontFamily: fontFamily.forte, fontSize: 14, lineHeight: 18, marginTop: 3, includeFontPadding: false },
});
