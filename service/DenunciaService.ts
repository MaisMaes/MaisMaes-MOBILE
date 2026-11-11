import api from "@/api";

export default class DenunciaService {
  static async criarDenuncia(): Promise<void> {
    try {
      const response = await api.post("/denuncias/criar");
      console.log("Denúncia criada com sucesso:", response.data);
    } catch (error) {
      console.error("Erro ao criar denúncia:", error);
      throw error;
    }
  }
}
