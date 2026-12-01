import { simNao, validarTrocaSenha } from '@/utils/contaHelpers';

describe('validarTrocaSenha', () => {
  it('exige os três campos', () => {
    expect(validarTrocaSenha({ atual: '', nova: '9876', confirmacao: '9876' })).toBe('Preencha todos os campos.');
    expect(validarTrocaSenha({ atual: '1234', nova: '', confirmacao: '' })).toBe('Preencha todos os campos.');
    expect(validarTrocaSenha({ atual: '1234', nova: '9876', confirmacao: '' })).toBe('Preencha todos os campos.');
  });

  it('confirmação precisa ser igual à nova', () => {
    expect(validarTrocaSenha({ atual: '1234', nova: '9876', confirmacao: '9875' })).toBe(
      'A confirmação não confere com a nova senha.',
    );
  });

  it('não aplica regra de senha (fica com o backend)', () => {
    expect(validarTrocaSenha({ atual: '1234', nova: '1', confirmacao: '1' })).toBeNull();
  });
});

describe('simNao', () => {
  it('converte S/N do cadastro', () => {
    expect(simNao('S')).toBe('Sim');
    expect(simNao('N')).toBe('Não');
    expect(simNao(null)).toBe('Não');
  });
});
