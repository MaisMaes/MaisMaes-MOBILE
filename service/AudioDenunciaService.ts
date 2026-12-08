import api from "@/api";

const TEMPO_LIMITE_UPLOAD_MS = 30000;

export type ParteAudioDenuncia = {
  uri: string;
  sequencia: number;
  duracaoMs?: number;
};

export default class AudioDenunciaService {
  // Reenviar a mesma sequência é seguro: a API ignora pedaços que já recebeu.
  static async enviarParte(denunciaId: number, parte: ParteAudioDenuncia): Promise<void> {
    const formData = new FormData();
    formData.append("file", {
      uri: parte.uri,
      name: `parte_${parte.sequencia}.aac`,
      type: "audio/aac",
    } as any);
    formData.append("sequencia", String(parte.sequencia));
    if (parte.duracaoMs !== undefined) {
      formData.append("duracaoMs", String(Math.round(parte.duracaoMs)));
    }

    await api.post(`denuncias/${denunciaId}/audios/partes`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: TEMPO_LIMITE_UPLOAD_MS,
    });
  }

  static async finalizar(denunciaId: number): Promise<void> {
    await api.post(`denuncias/${denunciaId}/audios/finalizar`, undefined, {
      timeout: TEMPO_LIMITE_UPLOAD_MS,
    });
  }
}
