import AudioDenunciaService, { ParteAudioDenuncia } from "@/service/AudioDenunciaService";
import {
  RecordingOptions,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from "expo-audio";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";

const INTERVALO_PADRAO_S = 15;
const DURACAO_MAXIMA_PADRAO_S = 60;
const INTERVALO_REENVIO_MS = 5000;
const MAX_FALHAS_SEGUIDAS = 12;
const TAG_TELA_LIGADA = "gravacao-emergencia";

// AAC em ADTS: cada trecho é um arquivo válido e a API monta o áudio completo
// apenas concatenando os bytes dos trechos. Mono e 64 kbps bastam para voz.
const OPCOES_GRAVACAO: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  extension: ".aac",
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  android: {
    ...RecordingPresets.HIGH_QUALITY.android,
    extension: ".aac",
    outputFormat: "aac_adts",
    audioEncoder: "aac",
  },
};

function lerSegundos(nome: string, valor: string | undefined, padrao: number, minimo: number, maximo: number): number {
  if (valor === undefined || valor === "") return padrao;

  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < minimo || numero > maximo) {
    console.log(`${nome} deve ser um inteiro entre ${minimo} e ${maximo}; usando ${padrao}.`);
    return padrao;
  }
  return numero;
}

// process.env.EXPO_PUBLIC_* precisa ser acessado de forma literal para o Expo substituir o valor.
const INTERVALO_TRECHO_S = lerSegundos(
  "EXPO_PUBLIC_AUDIO_INTERVALO_SEGUNDOS",
  process.env.EXPO_PUBLIC_AUDIO_INTERVALO_SEGUNDOS,
  INTERVALO_PADRAO_S,
  5,
  60,
);
const DURACAO_MAXIMA_S = lerSegundos(
  "EXPO_PUBLIC_AUDIO_DURACAO_MAXIMA_SEGUNDOS",
  process.env.EXPO_PUBLIC_AUDIO_DURACAO_MAXIMA_SEGUNDOS,
  DURACAO_MAXIMA_PADRAO_S,
  10,
  600,
);

type Sessao = {
  obterDenunciaId: () => Promise<number>;
  denunciaId: number | null;
  criandoDenuncia: Promise<number> | null;
  fila: ParteAudioDenuncia[];
  proximaSequencia: number;
  inicio: number;
  inicioTrecho: number;
  encerrada: boolean;
  finalizada: boolean;
  processando: boolean;
  reprocessar: boolean;
  falhasSeguidas: number;
  enviados: number;
  total: number;
  timers: ReturnType<typeof setTimeout>[];
  timerReenvio: ReturnType<typeof setTimeout> | null;
};

export type EnvioAudio = {
  enviados: number;
  total: number;
};

type Opcoes = {
  onEncerrar?: () => void;
};

/**
 * Grava o áudio da denúncia de emergência em trechos de INTERVALO_TRECHO_S segundos e envia
 * cada trecho para a API assim que ele fica pronto. A gravação para sozinha após
 * DURACAO_MAXIMA_S segundos ou quando {@link encerrar} é chamado.
 *
 * Os trechos gravados antes de a denúncia ser criada ficam na fila e são enviados depois;
 * falhas de rede são reenviadas periodicamente.
 */
export function useGravacaoEmergencia({ onEncerrar }: Opcoes = {}) {
  const recorder = useAudioRecorder(OPCOES_GRAVACAO);
  const [gravando, setGravando] = useState(false);
  const [disfarceAtivo, setDisfarceAtivo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [envio, setEnvio] = useState<EnvioAudio>({ enviados: 0, total: 0 });

  const sessaoRef = useRef<Sessao | null>(null);
  const filaOperacoesRef = useRef<Promise<void>>(Promise.resolve());
  const onEncerrarRef = useRef(onEncerrar);

  useEffect(() => {
    onEncerrarRef.current = onEncerrar;
  }, [onEncerrar]);

  // O gravador não aceita stop/prepare/record simultâneos: as operações rodam uma de cada vez.
  const executarEmOrdem = (operacao: () => Promise<void>) => {
    const proxima = filaOperacoesRef.current.then(operacao).catch((erro) => {
      console.log("Erro na gravação de emergência:", erro);
    });
    filaOperacoesRef.current = proxima;
    return proxima;
  };

  const atualizarEnvio = (sessao: Sessao) => {
    if (sessaoRef.current === sessao) {
      setEnvio({ enviados: sessao.enviados, total: sessao.total });
    }
  };

  const garantirDenuncia = (sessao: Sessao): Promise<number> => {
    if (sessao.denunciaId !== null) return Promise.resolve(sessao.denunciaId);

    if (!sessao.criandoDenuncia) {
      sessao.criandoDenuncia = sessao
        .obterDenunciaId()
        .then((id) => {
          sessao.denunciaId = id;
          return id;
        })
        .finally(() => {
          sessao.criandoDenuncia = null;
        });
    }
    return sessao.criandoDenuncia;
  };

  const agendarReenvio = (sessao: Sessao) => {
    if (sessao.timerReenvio || sessao.falhasSeguidas >= MAX_FALHAS_SEGUIDAS) return;

    sessao.timerReenvio = setTimeout(() => {
      sessao.timerReenvio = null;
      void processarFila(sessao);
    }, INTERVALO_REENVIO_MS);
  };

  const processarFila = async (sessao: Sessao): Promise<void> => {
    if (sessao.processando) {
      sessao.reprocessar = true;
      return;
    }
    sessao.processando = true;
    sessao.reprocessar = false;

    try {
      const denunciaId = await garantirDenuncia(sessao);

      while (sessao.fila.length > 0) {
        const parte = sessao.fila[0];
        await AudioDenunciaService.enviarParte(denunciaId, parte);
        sessao.fila.shift();
        sessao.enviados += 1;
        sessao.falhasSeguidas = 0;
        atualizarEnvio(sessao);
      }

      if (sessao.encerrada && !sessao.finalizada) {
        await AudioDenunciaService.finalizar(denunciaId);
        sessao.finalizada = true;
        console.log("Gravação da denúncia", denunciaId, "finalizada.");
      }
    } catch (erro) {
      sessao.falhasSeguidas += 1;
      console.log(
        `Falha ao enviar o áudio da denúncia (${sessao.falhasSeguidas}/${MAX_FALHAS_SEGUIDAS}).`,
        erro,
      );
      agendarReenvio(sessao);
    } finally {
      sessao.processando = false;
    }

    if (sessao.reprocessar) {
      void processarFila(sessao);
    }
  };

  const girarTrecho = async (sessao: Sessao, ultimo: boolean) => {
    if (!ultimo && sessao.encerrada) return;

    const duracaoMs = recorder.getStatus().durationMillis || Date.now() - sessao.inicioTrecho;
    await recorder.stop();
    const uri = recorder.uri;

    if (uri) {
      console.log(`[Gravação] Trecho ${sessao.proximaSequencia} fechado com ${duracaoMs} ms.`);
      sessao.fila.push({ uri, sequencia: sessao.proximaSequencia, duracaoMs });
      sessao.proximaSequencia += 1;
      sessao.total += 1;
      atualizarEnvio(sessao);
    }

    if (!ultimo) {
      await recorder.prepareToRecordAsync();
      recorder.record();
      sessao.inicioTrecho = Date.now();
    }

    void processarFila(sessao);
  };

  const encerrar = async () => {
    const sessao = sessaoRef.current;
    if (!sessao || sessao.encerrada) return;

    sessao.encerrada = true;
    // clearInterval também cancela timers criados com setTimeout.
    sessao.timers.forEach((timer) => clearInterval(timer));
    sessao.timers = [];

    await executarEmOrdem(() => girarTrecho(sessao, true));

    try {
      await setAudioModeAsync({ allowsRecording: false });
    } catch {}
    deactivateKeepAwake(TAG_TELA_LIGADA).catch(() => {});

    setGravando(false);
    onEncerrarRef.current?.();
    void processarFila(sessao);
  };

  /**
   * Inicia a gravação e o modo disfarce. Retorna false quando não foi possível gravar
   * (ex.: permissão do microfone negada); nesse caso nada é iniciado.
   *
   * @param obterDenunciaId cria a denúncia e devolve o id. É chamada imediatamente e repetida
   *   em caso de falha, enquanto houver trechos para enviar.
   */
  const iniciar = async (obterDenunciaId: () => Promise<number>): Promise<boolean> => {
    if (sessaoRef.current && !sessaoRef.current.encerrada) return true;

    try {
      const permissao = await requestRecordingPermissionsAsync();
      if (!permissao.granted) return false;

      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (erro) {
      console.log("Não foi possível iniciar a gravação de emergência:", erro);
      return false;
    }

    const agora = Date.now();
    console.log(`[Gravação] Iniciada: trechos de ${INTERVALO_TRECHO_S}s, máximo de ${DURACAO_MAXIMA_S}s.`);
    const sessao: Sessao = {
      obterDenunciaId,
      denunciaId: null,
      criandoDenuncia: null,
      fila: [],
      proximaSequencia: 0,
      inicio: agora,
      inicioTrecho: agora,
      encerrada: false,
      finalizada: false,
      processando: false,
      reprocessar: false,
      falhasSeguidas: 0,
      enviados: 0,
      total: 0,
      timers: [],
      timerReenvio: null,
    };
    sessaoRef.current = sessao;

    setSegundos(0);
    setEnvio({ enviados: 0, total: 0 });
    setGravando(true);
    setDisfarceAtivo(true);
    activateKeepAwakeAsync(TAG_TELA_LIGADA).catch(() => {});

    sessao.timers.push(
      setInterval(() => void executarEmOrdem(() => girarTrecho(sessao, false)), INTERVALO_TRECHO_S * 1000),
      setInterval(() => setSegundos(Math.floor((Date.now() - sessao.inicio) / 1000)), 1000),
      setTimeout(() => void encerrar(), DURACAO_MAXIMA_S * 1000),
    );

    // Cria a denúncia em paralelo à gravação, sem esperar o primeiro trecho.
    garantirDenuncia(sessao)
      .then(() => processarFila(sessao))
      .catch(() => agendarReenvio(sessao));

    return true;
  };

  const sairDoDisfarce = () => setDisfarceAtivo(false);

  // Se a tela for desmontada durante a gravação, encerra para enviar o último trecho.
  useEffect(() => {
    return () => {
      void encerrar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    gravando,
    disfarceAtivo,
    segundos,
    duracaoMaximaSegundos: DURACAO_MAXIMA_S,
    envio,
    iniciar,
    encerrar,
    sairDoDisfarce,
  };
}
