import { colors } from '@/assets/styles/colors';
import { ApiError } from '@/services/apiClient';
import { CircularService } from '@/services/circularService';
import type { Circular } from '@/types/circular';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

/**
 * Avisos não lidos da banca, um por vez, na home: ao entrar e ao voltar para o app. Nunca bloqueia a
 * venda: falha na consulta não mostra nada e "Depois" fecha até a próxima abertura.
 */
export function AvisosBanca() {
  const [avisos, setAvisos] = useState<Circular[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [foco, setFoco] = useState(false);
  const consultado = useRef(false);
  const fechado = useRef(false);
  const naHome = useRef(false);
  const vez = useRef(0);

  const consultar = useCallback(async () => {
    const minha = ++vez.current;
    fechado.current = false;
    const lista = await CircularService.pendentes().catch(() => null);
    // Fora da home (ou já com outra consulta), a resposta não abre sobre a venda.
    if (minha !== vez.current) return;
    consultado.current = lista !== null;
    setErro('');
    setAvisos(lista ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      naHome.current = true;
      setFoco(true);
      if (!consultado.current) consultar();
      return () => {
        naHome.current = false;
        setFoco(false);
        vez.current++;
      };
    }, [consultar]),
  );

  // Reabriu o app em outra tela: os avisos esperam a volta à home.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado !== 'active') return;
      consultado.current = false;
      if (naHome.current) consultar();
    });
    return () => sub.remove();
  }, [consultar]);

  const aviso = avisos[0];
  if (!aviso || !foco) return null;

  const fechar = () => {
    vez.current++;
    consultado.current = true;
    fechado.current = true;
    setAvisos([]);
  };

  const ler = async () => {
    setEnviando(true);
    setErro('');
    try {
      await CircularService.marcarLida(aviso);
      // Consulta feita antes da gravação traria o aviso lido de volta: descarta e refaz.
      if (naHome.current && !consultado.current) consultar();
      setAvisos((lista) => lista.filter((a) => a.circular_id !== aviso.circular_id));
    } catch (e) {
      if (fechado.current) return; // tocou em Depois enquanto enviava
      if (!naHome.current) {
        consultado.current = false; // a volta à home consulta de novo
        return;
      }
      // Recusado: a banca trocou ou retirou o aviso. Mostra o que vale agora.
      if (e instanceof ApiError && e.httpStatus === 422) await consultar();
      else setErro('Não foi possível registrar a leitura. Tente de novo ou toque em Depois.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={fechar}>
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>{aviso.titulo}</Text>
          <ScrollView key={`${aviso.circular_id}-${aviso.versao}`} style={styles.rolagem}>
            <Text style={styles.texto}>{aviso.mensagem}</Text>
          </ScrollView>
          {erro !== '' && <Text style={styles.erro}>{erro}</Text>}
          <TouchableOpacity testID="aviso-li" accessibilityRole="button" disabled={enviando} onPress={ler} style={styles.botao}>
            <Text style={styles.botaoTexto}>{enviando ? 'Registrando...' : 'Li'}</Text>
          </TouchableOpacity>
          <TouchableOpacity testID="aviso-depois" accessibilityRole="button" onPress={fechar} style={styles.depois}>
            <Text style={styles.depoisTexto}>Depois</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.overlay.escuro },
  caixa: { maxHeight: '85%', backgroundColor: colors.white, borderRadius: 12, padding: 20, gap: 12 },
  titulo: { fontSize: 18, fontWeight: '700', color: colors.gray[800], textAlign: 'center' },
  rolagem: { flexGrow: 0, flexShrink: 1 },
  texto: { fontSize: 16, lineHeight: 24, color: colors.gray[700] },
  erro: { fontSize: 14, color: colors.danger.DEFAULT, textAlign: 'center' },
  botao: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.blue[600] },
  botaoTexto: { fontSize: 18, fontWeight: '700', color: colors.white },
  depois: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  depoisTexto: { fontSize: 16, fontWeight: '600', color: colors.gray[600] },
});
