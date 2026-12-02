// @ts-nocheck
import * as Application from 'expo-application';
import { apiCall } from '@/services/apiClient';
import { consultarVersao, situacao, versionCodeInstalado } from '@/services/appVersao';

jest.mock('@/services/apiClient', () => ({ apiCall: jest.fn() }));

const info = (versao_minima, versao_atual) => ({ versao_minima, versao_atual, url_apk: 'https://x/z.apk' });

describe('versionCodeInstalado', () => {
  afterEach(() => { Application.nativeBuildVersion = '5'; });

  it('converte o versionCode nativo', () => {
    expect(versionCodeInstalado()).toBe(5);
  });

  it('devolve null sem versão nativa (web, testes)', () => {
    Application.nativeBuildVersion = null;
    expect(versionCodeInstalado()).toBeNull();
  });
});

describe('situacao', () => {
  it.each([
    [5, info(6, 7), 'obrigatoria'],
    [5, info(5, 7), 'disponivel'],
    [5, info(null, 6), 'disponivel'],
    [5, info(5, 5), 'ok'],
    [5, info(null, null), 'ok'],
    [null, info(9, 9), 'ok'],
    [5, null, 'ok'],
  ])('instalada %p com %j = %p', (instalada, i, esperado) => {
    expect(situacao(instalada, i)).toBe(esperado);
  });
});

describe('consultarVersao', () => {
  it('chama o endpoint público sem auth', async () => {
    apiCall.mockResolvedValueOnce(info(1, 2));
    await expect(consultarVersao()).resolves.toEqual(info(1, 2));
    expect(apiCall).toHaveBeenCalledWith({ class: 'AppVersaoRestService', method: 'info' }, { skipAuth: true });
  });
});
