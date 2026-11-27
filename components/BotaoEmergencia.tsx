import AppText from "@/components/AppText";
import { Colors, Fonts, GlobalFontSize } from "@/constants/GlobalStyles";
import DenunciaService from "@/service/DenunciaService";
import { obterEnderecoDenuncia } from "@/service/LocalizacaoDenunciaService";
import PopupService from "@/utils/PopupService";
import React, { useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";

const COR_ALERTA = "#F0384F";
const TEMPO_PRESS = 3000;
const TEMPO_COOLDOWN = 10000;

type Props = {
  onAtivar?: () => void;
  tempoMs?: number;
};

export default function BotaoEmergencia({ onAtivar, tempoMs = TEMPO_PRESS }: Props) {
  const segundos = Math.round(tempoMs / 1000);
  const [pressionando, setPressionando] = useState(false);
  const [contagem, setContagem] = useState<number | null>(null);
  const [emCooldown, setEmCooldown] = useState(false);
  const [contagemCooldown, setContagemCooldown] = useState(0);
  const [enviando, setEnviando] = useState(false);

  const enviandoRef = useRef(false);
  const tentativaRef = useRef<{ cancelada: boolean } | null>(null);
  const sonarAnim = useRef(new Animated.Value(0)).current;
  const pressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const contagemTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cooldownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const contagemCooldownRef = useRef<NodeJS.Timeout | null>(null);

  const iniciarAnimacaoSonar = () => {
    sonarAnim.setValue(0);
    
    Animated.loop(
      Animated.sequence([
        Animated.timing(sonarAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: false,
        }),
        Animated.timing(sonarAnim, {
          toValue: 0,
          duration: 100,
          useNativeDriver: false,
        }),
      ])
    ).start();
  };

  const pararAnimacaoSonar = () => {
    sonarAnim.setValue(0);
  };

  const iniciarContagem = () => {
    let tempoRestante = segundos;
    setContagem(tempoRestante);

    contagemTimerRef.current = setInterval(() => {
      tempoRestante -= 1;
      setContagem(tempoRestante);

      if (tempoRestante <= 0) {
        if (contagemTimerRef.current) {
          clearInterval(contagemTimerRef.current);
        }
      }
    }, 1000);
  };

  const handlePressIn = () => {
    if (emCooldown || enviandoRef.current || tentativaRef.current) return;

    const tentativa = { cancelada: false };
    tentativaRef.current = tentativa;
    const enderecoPromise = obterEnderecoDenuncia(tentativa);
    setPressionando(true);
    iniciarAnimacaoSonar();
    iniciarContagem();

    pressTimerRef.current = setTimeout(async () => {
      pararAnimacaoSonar();
      setPressionando(false);
      setContagem(null);
      tentativaRef.current = null;
      enviandoRef.current = true;
      setEnviando(true);

      try {
        const { endereco, aviso } = await enderecoPromise;
        await DenunciaService.criarDenuncia(endereco);
        if (endereco) {
          PopupService.success("Denúncia enviada com sucesso!");
        } else {
          PopupService.info(`Denúncia enviada sem endereço. ${aviso ?? "Não foi possível obter a localização."}`);
        }

        // Ativar cooldown
        setEmCooldown(true);
        let tempoRestanteCooldown = Math.round(TEMPO_COOLDOWN / 1000);
        setContagemCooldown(tempoRestanteCooldown);

        contagemCooldownRef.current = setInterval(() => {
          tempoRestanteCooldown -= 1;
          setContagemCooldown(tempoRestanteCooldown);

          if (tempoRestanteCooldown <= 0) {
            if (contagemCooldownRef.current) {
              clearInterval(contagemCooldownRef.current);
            }
            setEmCooldown(false);
            setContagemCooldown(0);
          }
        }, 1000);

        cooldownTimerRef.current = setTimeout(() => {
          setEmCooldown(false);
          setContagemCooldown(0);
        }, TEMPO_COOLDOWN);
      } catch {
        PopupService.error("Erro ao enviar denúncia. Tente novamente.");
      } finally {
        enviandoRef.current = false;
        setEnviando(false);
      }
    }, tempoMs);
  };

  const handlePressOut = () => {
    if (!tentativaRef.current) return;
    tentativaRef.current.cancelada = true;
    tentativaRef.current = null;

    setPressionando(false);

    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }

    if (contagemTimerRef.current) {
      clearInterval(contagemTimerRef.current);
      contagemTimerRef.current = null;
    }

    setContagem(null);
    pararAnimacaoSonar();
  };

  const sonarScale = sonarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.8],
  });

  const sonarOpacity = sonarAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 0],
  });

  return (
    <View style={styles.wrapper}>
      <View style={styles.sonarContainer}>
        {pressionando && (
          <Animated.View
            style={[
              styles.sonar,
              {
                transform: [{ scale: sonarScale }],
                opacity: sonarOpacity,
              },
            ]}
          />
        )}
      </View>

      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={emCooldown || enviando}
        accessibilityRole="button"
        accessibilityLabel={`Emergência. Pressione por ${segundos} segundos.`}
        style={({ pressed }) => [
          styles.circulo,
          pressed && !emCooldown && styles.pressionado,
          pressionando && !emCooldown && styles.pressionandoAtivo,
          emCooldown && styles.desabilitado,
        ]}
      >
        {contagem !== null && pressionando ? (
          <AppText style={styles.contagem}>{contagem}</AppText>
        ) : (
          <View style={styles.losango}>
            <AppText style={[
              styles.exclamacao,
              emCooldown && styles.exclamacaoCinza
            ]}>
              !
            </AppText>
          </View>
        )}
      </Pressable>

      <AppText style={styles.titulo}>Emergência</AppText>
      <AppText style={[styles.subtitulo, emCooldown && styles.subtituloCooldown]}>
        {enviando
          ? "Enviando denúncia..."
          : emCooldown
          ? `Aguarde ${contagemCooldown}${contagemCooldown > 0 ? '...' : ''} segundos para fazer outra denúncia`
          : pressionando
          ? `Segure por mais tempo...`
          : `Pressione por ${segundos} segundos`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: "center",
    position: "relative",
  },
  sonarContainer: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    alignItems: "center",
    justifyContent: "center",
    top: -65,
  },
  sonar: {
    position: "absolute",
    width: 250,
    height: 250,
    borderRadius: 125,
    borderWidth: 2,
    borderColor: COR_ALERTA,
  },
  circulo: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: Colors.branco,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: Colors.grafite,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  pressionado: {
    transform: [{ scale: 0.96 }],
  },
  pressionandoAtivo: {
    backgroundColor: "#FFE6E6",
  },
  desabilitado: {
    backgroundColor: "#E8E8E8",
    opacity: 0.6,
  },
  losango: {
    width: 62,
    height: 62,
    borderWidth: 8,
    borderColor: COR_ALERTA,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "45deg" }],
  },
  exclamacao: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: Fonts.bold,
    color: COR_ALERTA,
    transform: [{ rotate: "-45deg" }],
  },
  exclamacaoCinza: {
    color: Colors.cinzaClaro,
  },
  contagem: {
    fontSize: 50,
    lineHeight: 60,
    fontFamily: Fonts.bold,
    color: COR_ALERTA,
    textAlign: "center",
  },
  titulo: {
    fontSize: GlobalFontSize.subtitle,
    fontFamily: Fonts.bold,
    color: Colors.grafite,
  },
  subtitulo: {
    fontSize: GlobalFontSize.text,
    color: Colors.cinzaClaro,
    textAlign: "center",
    maxWidth: 280,
  },
  subtituloCooldown: {
    color: Colors.cinzaClaro,
    fontFamily: Fonts.semibold,
  },
});
