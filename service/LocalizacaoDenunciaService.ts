import * as Location from "expo-location";
import type { EnderecoDenuncia } from "./DenunciaService";

const TEMPO_LIMITE_MS = 5000;
const INTERVALO_TENTATIVAS_MS = 1000;
const RETENTATIVAS_PADRAO = 2;
const MAX_RETENTATIVAS = 5;

export type ResultadoLocalizacaoDenuncia =
  | { endereco: EnderecoDenuncia; aviso?: never }
  | { endereco?: never; aviso: string }
  | { endereco?: never; aviso?: never };

function obterRetentativas(): number {
  const valor = process.env.EXPO_PUBLIC_DENUNCIA_LOCATION_RETRIES;
  if (valor === undefined || valor === "") return RETENTATIVAS_PADRAO;

  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 0 || numero > MAX_RETENTATIVAS) {
    console.log(
      `EXPO_PUBLIC_DENUNCIA_LOCATION_RETRIES deve ser um inteiro entre 0 e ${MAX_RETENTATIVAS}; usando ${RETENTATIVAS_PADRAO}.`,
    );
    return RETENTATIVAS_PADRAO;
  }
  return numero;
}

function comTempoLimite<T>(promessa: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Tempo limite para obter a localização excedido.")),
      TEMPO_LIMITE_MS,
    );
    promessa.then(
      (valor) => {
        clearTimeout(timer);
        resolve(valor);
      },
      (erro) => {
        clearTimeout(timer);
        reject(erro);
      },
    );
  });
}

export async function obterEnderecoDenuncia(
  cancelamento: { cancelada: boolean },
): Promise<ResultadoLocalizacaoDenuncia> {
  try {
    const permissao = await comTempoLimite(Location.requestForegroundPermissionsAsync());
    if (cancelamento.cancelada) return {};
    if (permissao.status !== "granted") {
      return { aviso: "Permissão de localização não concedida." };
    }

    const retentativas = obterRetentativas();
    for (let tentativa = 0; tentativa <= retentativas; tentativa++) {
      if (cancelamento.cancelada) return {};

      try {
        const { coords } = await comTempoLimite(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        );
        if (cancelamento.cancelada) return {};

        const [endereco] = await comTempoLimite(
          Location.reverseGeocodeAsync({
            latitude: coords.latitude,
            longitude: coords.longitude,
          }),
        );
        if (cancelamento.cancelada) return {};
        if (!endereco?.region?.trim() || !endereco.district?.trim() || !endereco.street?.trim()) {
          throw new Error("Endereço incompleto ou não encontrado.");
        }
        console.log("Endereço obtido com sucesso:", endereco);
        return {
          endereco: {
            estado: endereco.region,
            bairro: endereco.district,
            rua: endereco.street,
            cep: endereco.postalCode?.trim() ?? "",
            numero: endereco.streetNumber?.trim() ?? "",
            enderecoFormatado: endereco.formattedAddress?.trim() ?? "",
            latitude: coords.latitude,
            longitude: coords.longitude,
          },
        };
      } catch {
        if (cancelamento.cancelada) return {};
        if (tentativa < retentativas) {
          await new Promise<void>((resolve) => setTimeout(resolve, INTERVALO_TENTATIVAS_MS));
        }
      }
    }
    return { aviso: "Não foi possível obter a localização completa após as tentativas." };
  } catch {
    if (cancelamento.cancelada) return {};
    return { aviso: "Não foi possível solicitar a localização." };
  }
}
