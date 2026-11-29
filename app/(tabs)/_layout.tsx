import { colors } from '@/assets/styles/colors';
import { MenuPrincipal } from '@/components/MenuPrincipal';
import { MENU_SECOES, secoesVisiveis } from '@/constants/menu-itens';
import { useAuth } from '@/context/AuthContext';
import { TabBarBackground } from '@/components/ui/tab-bar-background';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [menuAberto, setMenuAberto] = useState(false);
  const { coletor } = useAuth();
  const secoes = useMemo(() => secoesVisiveis(MENU_SECOES, coletor !== null), [coletor]);

  return (
    <>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.blue[500],
          tabBarInactiveTintColor: colors.gray[500],
          headerShown: false,
          tabBarBackground: () => <TabBarBackground />,
          tabBarStyle: {
            backgroundColor: 'transparent',
            // Sem borderTopWidth a cor da borda era inerte.
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: colorScheme === 'dark' ? colors.gray[700] : colors.border.light,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="bilhetes"
          options={{
            title: 'Bilhetes',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="configuracoes"
          options={{
            title: 'Ajustes',
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'settings' : 'settings-outline'} size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="menu"
          options={{
            title: 'Menu',
            tabBarIcon: ({ color }) => <Ionicons name="menu" size={24} color={color} />,
          }}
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
