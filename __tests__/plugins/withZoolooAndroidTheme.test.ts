// @ts-nocheck
const { semVeuNaBarraDeNavegacao } = require('@/plugins/withZoolooAndroidTheme');

const ACTIVITY = `class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }
}
`;

describe('semVeuNaBarraDeNavegacao', () => {
  it('desliga o contraste depois do super.onCreate, que o religa, e uma vez só', () => {
    const saida = semVeuNaBarraDeNavegacao(ACTIVITY);
    expect(saida).toMatch(/super\.onCreate\(null\)[\s\S]*window\.isNavigationBarContrastEnforced = false/);
    expect(semVeuNaBarraDeNavegacao(saida)).toBe(saida);
  });

  it('MainActivity sem onCreate interrompe o prebuild', () => {
    expect(() => semVeuNaBarraDeNavegacao('class MainActivity')).toThrow();
  });
});
