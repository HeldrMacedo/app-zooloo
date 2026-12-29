import { criarEstilos } from '@/hooks/use-tema';
import { trechosEscuros } from '@/utils/qrCode';
import { memo } from 'react';
import { View } from 'react-native';

interface QrCodeViewProps {
  /** Matriz de `matrizQr` (uma string por linha, `1` = escuro), já com a margem. */
  matriz: string[];
  /** Lado do QR em pontos de tela. */
  tamanho?: number;
  testID?: string;
}

/**
 * Desenha o QR com Views (um retângulo por trecho escuro de cada linha), sem SVG nem módulo
 * nativo: sai igual na tela e na imagem do comprovante (`captureRef`).
 */
function QrCodeView({ matriz, tamanho = 160, testID }: QrCodeViewProps) {
  const styles = useStyles();
  const modulo = tamanho / matriz.length;
  return (
    <View testID={testID} style={[styles.fundo, { width: tamanho, height: tamanho }]}>
      {matriz.map((linha, y) =>
        trechosEscuros(linha).map(([x, largura]) => (
          <View
            key={`${y}-${x}`}
            style={[
              styles.escuro,
              { top: y * modulo, left: x * modulo, width: largura * modulo, height: modulo },
            ]}
          />
        )),
      )}
    </View>
  );
}

export default memo(QrCodeView);

// Preto no branco nos dois temas: é o que o leitor espera.
const useStyles = criarEstilos((cores) => ({
  fundo: { backgroundColor: cores.branco, alignSelf: 'center' },
  // Um fio a mais na altura evita linhas brancas entre módulos por arredondamento.
  escuro: { position: 'absolute', backgroundColor: cores.preto, marginBottom: -0.5 },
}));
