import { Component, type ReactNode } from 'react';

type Props = { onErro: () => void; children: ReactNode };

/** Falha na revelação nunca segura a venda: avisa e não renderiza nada (o pule assume). */
export default class LimiteErro extends Component<Props, { falhou: boolean }> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  componentDidCatch() {
    this.props.onErro();
  }

  render() {
    return this.state.falhou ? null : this.props.children;
  }
}
