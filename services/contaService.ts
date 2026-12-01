import { apiCall } from '@/services/apiClient';
import type { PerfilVendedor } from '@/types/conta';

/** Dados da conta do operador. A troca de senha fica em `AuthService.trocarSenha` (mexe nos tokens). */
export const ContaService = {
  /** Perfil do vendedor logado (`VendedorRestService::me`). Coletor sem vendedor recebe erro. */
  perfil(): Promise<PerfilVendedor> {
    return apiCall<PerfilVendedor>({ class: 'VendedorRestService', method: 'me' });
  },
};
