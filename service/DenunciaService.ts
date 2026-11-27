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

export default class DenunciaService {
  static async criarDenuncia(endereco?: EnderecoDenuncia): Promise<void> {
    console.log("Denúncia criada com sucesso. Endereço:", endereco);
    await api.post("denuncias/criar", endereco ? { endereco } : undefined);
  }
}
