import type { Href } from 'expo-router';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

export type MenuItem = {
  id: string;
  titulo: string;
  icone: ComponentProps<typeof Ionicons>['name'];
  /** Sem rota = tela ainda não existe; o item aparece desabilitado ("Em breve"). */
  rota?: Href;
};

export type MenuSecao = {
  titulo: string;
  itens: MenuItem[];
};

/**
 * Itens do menu hambúrguer. Para adicionar uma tela: crie a rota e preencha `rota`.
 * Novas seções entram aqui — o componente `MenuPrincipal` não muda.
 */
export const MENU_SECOES: MenuSecao[] = [
  {
    titulo: 'Relatórios',
    itens: [
      {
        id: 'caixa',
        titulo: 'Caixa',
        icone: 'cash-outline',
        rota: '/relatorios/caixa',
      },
      {
        id: 'movimento-dia',
        titulo: 'Movimento do dia',
        icone: 'calendar-outline',
        rota: '/relatorios/movimento',
      },
      {
        id: 'fechamento-dia',
        titulo: 'Fechamento do dia',
        icone: 'lock-closed-outline',
        rota: '/relatorios/fechamento',
      },
      {
        id: 'comissao',
        titulo: 'Comissão',
        icone: 'wallet-outline',
        rota: '/relatorios/comissao',
      },
    ],
  },
];

const porTitulo = (a: { titulo: string }, b: { titulo: string }) =>
  a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' });

/** Seções e itens em ordem alfabética (pt-BR). Sem mutar a entrada. */
export function ordenarSecoes(secoes: MenuSecao[]): MenuSecao[] {
  return [...secoes]
    .sort(porTitulo)
    .map((secao) => ({ ...secao, itens: [...secao.itens].sort(porTitulo) }));
}
