import type { PermissoesPayload } from '@/services/auth';
import type { ColetorPayload } from '@/types/coleta';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'zooloo.auth.token';
const REFRESH_TOKEN_KEY = 'zooloo.auth.refresh';
const USER_KEY = 'zooloo.auth.user';
const TERMINAL_KEY = 'zooloo.auth.terminal';
const COLETOR_KEY = 'zooloo.auth.coletor';
const PERMISSOES_KEY = 'zooloo.auth.permissoes';
const VENDEDOR_KEY = 'zooloo.auth.vendedor';
const DEVICE_SERIAL_KEY = 'zooloo.device.serial';
const LEGACY_TOKEN_KEY = 'userToken';
const LEGACY_USER_KEY = 'userData';

const secureAvailable = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * Fila única de quem grava ou apaga credenciais: cada operação termina antes da próxima começar.
 * Nunca espere a rede nem chame `naFila` dentro de uma operação da fila (travaria).
 */
let fila: Promise<unknown> = Promise.resolve();

export function naFila<T>(operacao: () => Promise<T>): Promise<T> {
  const resultado = fila.then(operacao);
  fila = resultado.catch(() => {});
  return resultado;
}

/**
 * Geração da sessão: muda, na hora, em login, logout, troca de senha e sessão encerrada. Quem espera
 * a rede guarda a geração antes e descarta a resposta se ela mudou.
 */
let geracao = 0;

export function geracaoDaSessao(): number {
  return geracao;
}

export function novaGeracao(): number {
  return ++geracao;
}

async function setSecure(key: string, value: string): Promise<void> {
  if (secureAvailable) {
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
    });
  } else {
    await AsyncStorage.setItem(key, value);
  }
}

async function getSecure(key: string): Promise<string | null> {
  if (secureAvailable) {
    return SecureStore.getItemAsync(key);
  }
  return AsyncStorage.getItem(key);
}

async function deleteSecure(key: string): Promise<void> {
  if (secureAvailable) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await AsyncStorage.removeItem(key);
  }
}

export async function saveToken(token: string): Promise<void> {
  await setSecure(TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  const token = await getSecure(TOKEN_KEY);
  if (token || !(await AsyncStorage.getItem(LEGACY_TOKEN_KEY))) return token;
  return naFila(async () => {
    // Relê na fila: um logout pode ter apagado o token antigo enquanto esperava.
    const legado = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
    if (legado) {
      await setSecure(TOKEN_KEY, legado);
      await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
    }
    return getSecure(TOKEN_KEY);
  });
}

/** Como `getToken`, sem migrar o token antigo: para uso dentro da fila. */
export async function lerToken(): Promise<string | null> {
  return (await getSecure(TOKEN_KEY)) ?? AsyncStorage.getItem(LEGACY_TOKEN_KEY);
}

export async function clearToken(): Promise<void> {
  await deleteSecure(TOKEN_KEY);
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
}

export async function saveRefreshToken(token: string): Promise<void> {
  await setSecure(REFRESH_TOKEN_KEY, token);
}

export async function getRefreshToken(): Promise<string | null> {
  return getSecure(REFRESH_TOKEN_KEY);
}

export async function clearRefreshToken(): Promise<void> {
  await deleteSecure(REFRESH_TOKEN_KEY);
}

export async function saveUser<T>(user: T): Promise<void> {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function getUser<T>(): Promise<T | null> {
  const raw =
    (await AsyncStorage.getItem(USER_KEY)) ??
    (await AsyncStorage.getItem(LEGACY_USER_KEY));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function clearUser(): Promise<void> {
  await AsyncStorage.removeItem(USER_KEY);
  await AsyncStorage.removeItem(LEGACY_USER_KEY);
}

/** `vendedor_id` do login: dono da venda pendente. Não é segredo. */
export async function saveVendedorId(vendedorId: number): Promise<void> {
  await AsyncStorage.setItem(VENDEDOR_KEY, String(vendedorId));
}

export async function getVendedorId(): Promise<number | null> {
  return Number(await AsyncStorage.getItem(VENDEDOR_KEY)) || null;
}

export async function clearVendedorId(): Promise<void> {
  await AsyncStorage.removeItem(VENDEDOR_KEY);
}

export interface StoredTerminal {
  terminal_id: number;
  serial: string;
  tipo?: string;
  multi_usuario?: string;
}

export async function saveTerminal(terminal: StoredTerminal): Promise<void> {
  await setSecure(TERMINAL_KEY, JSON.stringify(terminal));
}

export async function getTerminal(): Promise<StoredTerminal | null> {
  const raw = await getSecure(TERMINAL_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredTerminal;
  } catch {
    return null;
  }
}

export async function clearTerminal(): Promise<void> {
  await deleteSecure(TERMINAL_KEY);
}

/**
 * Perfil de coletor da sessão (só decide o que o app mostra; o backend recusa quem não é coletor).
 * Fica em AsyncStorage como o usuário: não é segredo.
 */
export async function saveColetor(coletor: ColetorPayload): Promise<void> {
  await AsyncStorage.setItem(COLETOR_KEY, JSON.stringify(coletor));
}

export async function getColetor(): Promise<ColetorPayload | null> {
  const raw = await AsyncStorage.getItem(COLETOR_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ColetorPayload;
  } catch {
    return null;
  }
}

export async function clearColetor(): Promise<void> {
  await AsyncStorage.removeItem(COLETOR_KEY);
}

/** Permissões do vendedor (`S`/`N`): só decidem o que o app mostra; o backend recusa de novo. */
export async function savePermissoes(permissoes: PermissoesPayload): Promise<void> {
  await setSecure(PERMISSOES_KEY, JSON.stringify(permissoes));
}

export async function getPermissoes(): Promise<PermissoesPayload | null> {
  const raw = await getSecure(PERMISSOES_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PermissoesPayload;
  } catch {
    return null;
  }
}

export async function clearPermissoes(): Promise<void> {
  await deleteSecure(PERMISSOES_KEY);
}

/** Serial estável gerado/fallback do device (não é o terminal autenticado). */
export async function saveDeviceSerialStored(serial: string): Promise<void> {
  await setSecure(DEVICE_SERIAL_KEY, serial);
}

export async function getDeviceSerialStored(): Promise<string | null> {
  return getSecure(DEVICE_SERIAL_KEY);
}

/** Apaga toda a sessão, tokens primeiro. Tenta todas as chaves e só então lança, se alguma falhou. */
export async function apagarSessao(): Promise<void> {
  const resultados = [
    ...(await Promise.allSettled([clearToken(), clearRefreshToken()])),
    ...(await Promise.allSettled([
      clearUser(),
      clearVendedorId(),
      clearTerminal(),
      clearColetor(),
      clearPermissoes(),
    ])),
  ];
  const falha = resultados.find((r) => r.status === 'rejected');
  if (falha) throw falha.reason;
}
