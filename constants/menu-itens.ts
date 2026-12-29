import type { Href } from 'expo-router';
import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';

export type MenuItem = {
  id: string;
  titulo: string;
  /** `caixa` é ícone próprio; os outros são do Ionicons, em peso cheio. */
  icone: ComponentProps<typeof Ionicons>['name'] | 'caixa';
  /** Sem rota = tela ainda não existe; o item aparece desabilitado ("Em breve"). */
  rota?: Href;
};

export type MenuSecao = {
  titulo: string;
  itens: MenuItem[];
  /** Só o coletor/gerente (`coletor` do login) vê a seção. O backend também recusa os demais. */
  somenteColetor?: boolean;
};

/**
 * Itens do menu hambúrguer. Para adicionar uma tela: crie a rota e preencha `rota`.
 * Novas seções entram aqui — o componente `MenuPrincipal` não muda.
 */
export const MENU_SECOES: MenuSecao[] = [
  {
    titulo: 'Conta',
    itens: [
      {
        id: 'perfil',
        titulo: 'Meu perfil',
        icone: 'person-circle',
        rota: '/conta/perfil',
      },
      {
        id: 'trocar-senha',
        titulo: 'Trocar senha',
        icone: 'key',
        rota: '/conta/senha',
      },
    ],
  },
  {
    titulo: 'Coleta',
    somenteColetor: true,
    itens: [
      {
        id: 'coleta-lote',
        titulo: 'Lançamento em lote',
        icone: 'layers',
        rota: '/coleta/lote',
      },
      {
        id: 'coleta-lancamentos',
        titulo: 'Lançamentos do dia',
        icone: 'receipt',
        rota: '/coleta/lancamentos',
      },
      {
        id: 'coleta-saldos',
        titulo: 'Saldos dos pontos',
        icone: 'people',
        rota: '/coleta',
      },
    ],
  },
  {
    titulo: 'Relatórios',
    itens: [
      {
        id: 'caixa',
        titulo: 'Caixa',
        icone: 'caixa',
        rota: '/relatorios/caixa',
      },
      {
        id: 'movimento-dia',
        titulo: 'Movimento',
        icone: 'calendar',
        rota: '/relatorios/movimento',
      },
      {
        id: 'fechamento-dia',
        titulo: 'Fechamento do dia',
        icone: 'lock-closed',
        rota: '/relatorios/fechamento',
      },
      {
        id: 'comissao',
        titulo: 'Comissão',
        icone: 'wallet',
        rota: '/relatorios/comissao',
      },
      {
        id: 'resultados',
        titulo: 'Resultados',
        icone: 'trophy',
        rota: '/relatorios/resultados',
      },
    ],
  },
];

/** Seções que o usuário pode ver: as `somenteColetor` só aparecem para o coletor. */
export function secoesVisiveis(secoes: MenuSecao[], ehColetor: boolean): MenuSecao[] {
  return secoes.filter((secao) => ehColetor || !secao.somenteColetor);
}

const porTitulo = (a: { titulo: string }, b: { titulo: string }) =>
  a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' });

/** Seções e itens em ordem alfabética (pt-BR). Sem mutar a entrada. */
export function ordenarSecoes(secoes: MenuSecao[]): MenuSecao[] {
  return [...secoes]
    .sort(porTitulo)
    .map((secao) => ({ ...secao, itens: [...secao.itens].sort(porTitulo) }));
}
