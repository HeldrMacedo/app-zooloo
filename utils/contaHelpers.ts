export interface CamposTrocaSenha {
  atual: string;
  nova: string;
  confirmacao: string;
}

/**
 * Checagem da tela antes de enviar: campos preenchidos e confirmação igual à nova.
 * A regra da senha (tamanho, diferente da atual, senha atual correta) é do backend.
 */
export function validarTrocaSenha({ atual, nova, confirmacao }: CamposTrocaSenha): string | null {
  if (!atual || !nova || !confirmacao) return 'Preencha todos os campos.';
  if (nova !== confirmacao) return 'A confirmação não confere com a nova senha.';
  return null;
}

/** "S"/"N" do cadastro para exibição. */
export const simNao = (valor: string | null | undefined) => (valor === 'S' ? 'Sim' : 'Não');
