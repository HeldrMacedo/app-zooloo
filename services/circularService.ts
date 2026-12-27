import { apiCall } from '@/services/apiClient';
import type { Circular } from '@/types/circular';

/** Avisos da banca ao vendedor. Quem recebe e a vigência são decididos no backend. */
export const CircularService = {
  async pendentes(): Promise<Circular[]> {
    const { circulares } = await apiCall<{ circulares: Circular[] }>({ class: 'CircularRestService', method: 'pendentes' });
    return circulares;
  },

  /** Repetir é seguro: o servidor guarda só a primeira leitura. */
  async marcarLida({ circular_id, versao }: Circular): Promise<void> {
    await apiCall({ class: 'CircularRestService', method: 'marcarLida', circular_id, versao });
  },
};
