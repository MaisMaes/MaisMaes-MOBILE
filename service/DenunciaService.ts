import api from "@/api";

export type EnderecoDenuncia = {
  estado: string;
  bairro: string;
  rua: string;
  cep: string;
  numero: string;
  enderecoFormatado: string;
  latitude: number;
  longitude: number;
};

export type DenunciaCriada = {
  id: number;
  status: string;
};

export default class DenunciaService {
  static async criarDenuncia(endereco?: EnderecoDenuncia): Promise<DenunciaCriada> {
    const response = await api.post<DenunciaCriada>(
      "denuncias/criar",
      endereco ? { endereco } : undefined,
    );
    console.log("Denúncia criada com sucesso. ID:", response.data.id, "Endereço:", endereco);
    return response.data;
  }
}
