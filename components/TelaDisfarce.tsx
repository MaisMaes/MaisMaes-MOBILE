import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

type Receita = {
  id: string;
  titulo: string;
  emoji: string;
  cor: string;
  tempo: string;
  porcoes: string;
  dificuldade: string;
  descricao: string;
  ingredientes: string[];
  preparo: string[];
};

const RECEITAS: Receita[] = [
  {
    id: "bolo-de-cenoura",
    titulo: "Bolo de cenoura com cobertura de chocolate",
    emoji: "🥕",
    cor: "#FFE8D6",
    tempo: "50 min",
    porcoes: "12 fatias",
    dificuldade: "Fácil",
    descricao:
      "O clássico bolo de cenoura fofinho, feito no liquidificador, com aquela cobertura de chocolate que endurece por cima.",
    ingredientes: [
      "3 cenouras médias picadas",
      "3 ovos",
      "1 xícara de óleo",
      "2 xícaras de açúcar",
      "2 e 1/2 xícaras de farinha de trigo",
      "1 colher (sopa) de fermento em pó",
      "Cobertura: 1 colher (sopa) de manteiga, 3 colheres (sopa) de chocolate em pó, 1 xícara de açúcar e 1/2 xícara de leite",
    ],
    preparo: [
      "Preaqueça o forno a 180 °C e unte uma forma com manteiga e farinha.",
      "Bata no liquidificador as cenouras, os ovos e o óleo até ficar homogêneo.",
      "Em uma tigela, misture o açúcar e a farinha, junte o creme do liquidificador e mexa bem.",
      "Acrescente o fermento, misture delicadamente e despeje na forma.",
      "Asse por cerca de 40 minutos, até o palito sair limpo.",
      "Para a cobertura, leve todos os ingredientes ao fogo baixo, mexendo até engrossar, e espalhe sobre o bolo ainda quente.",
    ],
  },
  {
    id: "macarrao-ao-alho-e-oleo",
    titulo: "Macarrão ao alho e óleo",
    emoji: "🍝",
    cor: "#FFF3C4",
    tempo: "20 min",
    porcoes: "2 porções",
    dificuldade: "Fácil",
    descricao: "Rápido, barato e saboroso. Perfeito para quando bate a fome e a geladeira está vazia.",
    ingredientes: [
      "250 g de espaguete",
      "4 dentes de alho fatiados",
      "4 colheres (sopa) de azeite",
      "Sal e salsinha a gosto",
    ],
    preparo: [
      "Cozinhe o macarrão em água fervente com sal até ficar al dente.",
      "Em uma frigideira, aqueça o azeite em fogo baixo e doure o alho sem deixar queimar.",
      "Escorra o macarrão, misture ao alho e finalize com salsinha picada.",
    ],
  },
  {
    id: "salada-de-grao-de-bico",
    titulo: "Salada de grão-de-bico",
    emoji: "🥗",
    cor: "#E3F4DD",
    tempo: "15 min",
    porcoes: "4 porções",
    dificuldade: "Fácil",
    descricao: "Uma salada fresca e nutritiva, ótima para o almoço ou para levar na marmita.",
    ingredientes: [
      "2 xícaras de grão-de-bico cozido",
      "1 tomate picado",
      "1/2 cebola roxa picada",
      "Suco de 1 limão",
      "Azeite, sal e cheiro-verde a gosto",
    ],
    preparo: [
      "Em uma tigela, junte o grão-de-bico, o tomate e a cebola.",
      "Tempere com limão, azeite, sal e cheiro-verde.",
      "Leve à geladeira por 10 minutos antes de servir.",
    ],
  },
  {
    id: "brigadeiro-de-colher",
    titulo: "Brigadeiro de colher",
    emoji: "🍫",
    cor: "#F1E3DA",
    tempo: "15 min",
    porcoes: "6 porções",
    dificuldade: "Fácil",
    descricao: "Cremoso e na medida certa para comer de colher, direto da panela ou em potinhos.",
    ingredientes: [
      "1 lata de leite condensado",
      "2 colheres (sopa) de chocolate em pó",
      "1 colher (sopa) de manteiga",
      "1/2 caixa de creme de leite",
    ],
    preparo: [
      "Leve o leite condensado, o chocolate e a manteiga ao fogo baixo, mexendo sempre.",
      "Quando começar a desgrudar do fundo da panela, desligue o fogo.",
      "Misture o creme de leite e sirva em potinhos.",
    ],
  },
];

const CATEGORIAS = ["Bolos", "Massas", "Saladas", "Doces", "Lanches"];

type Props = {
  visivel: boolean;
  onSair: () => void;
};

/**
 * Site de receitas falso exibido durante a gravação de emergência, para disfarçar o app caso
 * alguém olhe a tela. O único caminho de volta para o app é o "✕" da barra de endereço;
 * o botão voltar do Android só navega dentro do site.
 */
export default function TelaDisfarce({ visivel, onSair }: Props) {
  const [receitaAberta, setReceitaAberta] = useState<Receita | null>(null);

  const sair = () => {
    setReceitaAberta(null);
    onSair();
  };

  return (
    <Modal
      visible={visivel}
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => setReceitaAberta(null)}
    >
      <SafeAreaProvider>
        <SafeAreaView style={styles.tela} edges={["top", "bottom"]}>
          <StatusBar style="dark" />

          <View style={styles.barraNavegador}>
            <View style={styles.endereco}>
              <Text style={styles.cadeado}>🔒</Text>
              <Text style={styles.url} numberOfLines={1}>
                receitasdecasa.com.br{receitaAberta ? `/receita/${receitaAberta.id}` : ""}
              </Text>
            </View>
            <Pressable onPress={sair} hitSlop={12} style={styles.fechar} accessibilityLabel="Fechar">
              <Text style={styles.fecharTexto}>✕</Text>
            </Pressable>
          </View>

          <ScrollView key={receitaAberta?.id ?? "inicio"} contentContainerStyle={styles.conteudo}>
            {receitaAberta ? (
              <DetalheReceita receita={receitaAberta} onVoltar={() => setReceitaAberta(null)} />
            ) : (
              <ListaReceitas onAbrir={setReceitaAberta} />
            )}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function ListaReceitas({ onAbrir }: { onAbrir: (receita: Receita) => void }) {
  const [busca, setBusca] = useState("");

  return (
    <View>
      <Text style={styles.logo}>🍳 Receitas de Casa</Text>
      <Text style={styles.slogan}>Comida simples, feita com carinho.</Text>

      <TextInput
        style={styles.busca}
        placeholder="Buscar receitas..."
        placeholderTextColor="#B39C8A"
        value={busca}
        onChangeText={setBusca}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categorias}>
        {CATEGORIAS.map((categoria) => (
          <View key={categoria} style={styles.categoria}>
            <Text style={styles.categoriaTexto}>{categoria}</Text>
          </View>
        ))}
      </ScrollView>

      <Text style={styles.secao}>Mais acessadas da semana</Text>
      {RECEITAS.map((receita) => (
        <Pressable
          key={receita.id}
          style={({ pressed }) => [styles.cartao, pressed && styles.cartaoPressionado]}
          onPress={() => onAbrir(receita)}
        >
          <View style={[styles.miniatura, { backgroundColor: receita.cor }]}>
            <Text style={styles.miniaturaEmoji}>{receita.emoji}</Text>
          </View>
          <View style={styles.cartaoTexto}>
            <Text style={styles.cartaoTitulo}>{receita.titulo}</Text>
            <Text style={styles.cartaoInfo}>
              ⏱ {receita.tempo} · {receita.dificuldade}
            </Text>
          </View>
        </Pressable>
      ))}

      <Text style={styles.rodape}>© Receitas de Casa · Todas as receitas testadas na nossa cozinha</Text>
    </View>
  );
}

function DetalheReceita({ receita, onVoltar }: { receita: Receita; onVoltar: () => void }) {
  return (
    <View>
      <Pressable onPress={onVoltar} hitSlop={8}>
        <Text style={styles.linkVoltar}>‹ Todas as receitas</Text>
      </Pressable>

      <View style={[styles.banner, { backgroundColor: receita.cor }]}>
        <Text style={styles.bannerEmoji}>{receita.emoji}</Text>
      </View>

      <Text style={styles.titulo}>{receita.titulo}</Text>
      <View style={styles.metas}>
        <Text style={styles.meta}>⏱ {receita.tempo}</Text>
        <Text style={styles.meta}>🍽 {receita.porcoes}</Text>
        <Text style={styles.meta}>👩‍🍳 {receita.dificuldade}</Text>
      </View>
      <Text style={styles.descricao}>{receita.descricao}</Text>

      <Text style={styles.secao}>Ingredientes</Text>
      {receita.ingredientes.map((ingrediente) => (
        <Text key={ingrediente} style={styles.item}>
          •  {ingrediente}
        </Text>
      ))}

      <Text style={styles.secao}>Modo de preparo</Text>
      {receita.preparo.map((passo, indice) => (
        <View key={passo} style={styles.passo}>
          <Text style={styles.passoNumero}>{indice + 1}</Text>
          <Text style={styles.passoTexto}>{passo}</Text>
        </View>
      ))}

      <Text style={styles.rodape}>Gostou? Compartilhe com quem você ama. 🧡</Text>
    </View>
  );
}

const COR_PRINCIPAL = "#D9480F";
const COR_TEXTO = "#3D2C22";

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  barraNavegador: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F1F3F4",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  endereco: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
  },
  cadeado: {
    fontSize: 11,
  },
  url: {
    flex: 1,
    fontSize: 13,
    color: "#5F6368",
  },
  fechar: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  fecharTexto: {
    fontSize: 18,
    color: "#5F6368",
  },
  conteudo: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: "#FFFAF5",
    flexGrow: 1,
  },
  logo: {
    fontSize: 26,
    fontWeight: "800",
    color: COR_PRINCIPAL,
  },
  slogan: {
    fontSize: 14,
    color: "#8A6F5C",
    marginTop: 2,
    marginBottom: 16,
  },
  busca: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#F0DCCB",
    backgroundColor: "#FFFFFF",
    color: COR_TEXTO,
    fontSize: 14,
  },
  categorias: {
    gap: 8,
    paddingVertical: 16,
  },
  categoria: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#FFE8D6",
  },
  categoriaTexto: {
    fontSize: 13,
    fontWeight: "600",
    color: COR_PRINCIPAL,
  },
  secao: {
    fontSize: 18,
    fontWeight: "700",
    color: COR_TEXTO,
    marginTop: 20,
    marginBottom: 12,
  },
  cartao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    marginBottom: 12,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cartaoPressionado: {
    opacity: 0.7,
  },
  miniatura: {
    width: 64,
    height: 64,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  miniaturaEmoji: {
    fontSize: 32,
  },
  cartaoTexto: {
    flex: 1,
    gap: 4,
  },
  cartaoTitulo: {
    fontSize: 15,
    fontWeight: "700",
    color: COR_TEXTO,
  },
  cartaoInfo: {
    fontSize: 12,
    color: "#8A6F5C",
  },
  linkVoltar: {
    fontSize: 14,
    fontWeight: "600",
    color: COR_PRINCIPAL,
    marginBottom: 14,
  },
  banner: {
    height: 160,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  bannerEmoji: {
    fontSize: 72,
  },
  titulo: {
    fontSize: 22,
    fontWeight: "800",
    color: COR_TEXTO,
    marginTop: 16,
  },
  metas: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
    marginTop: 8,
  },
  meta: {
    fontSize: 13,
    color: "#8A6F5C",
  },
  descricao: {
    fontSize: 15,
    lineHeight: 22,
    color: "#5C4A3E",
    marginTop: 12,
  },
  item: {
    fontSize: 15,
    lineHeight: 22,
    color: COR_TEXTO,
    marginBottom: 6,
  },
  passo: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  passoNumero: {
    width: 26,
    height: 26,
    borderRadius: 13,
    overflow: "hidden",
    textAlign: "center",
    lineHeight: 26,
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
    backgroundColor: COR_PRINCIPAL,
  },
  passoTexto: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
    color: COR_TEXTO,
  },
  rodape: {
    fontSize: 12,
    color: "#B39C8A",
    textAlign: "center",
    marginTop: 28,
  },
});
