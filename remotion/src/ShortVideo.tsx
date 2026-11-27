import { useMemo } from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { VideoFrame } from "./components/VideoFrame";
import { Subtitulos } from "./components/Subtitulos";
import { Gancho } from "./components/Gancho";
import { componerEstilo } from "./estilo";
import { useFuentes } from "./useFuentes";
import type { ShortVideoProps } from "./types";

export const ShortVideo: React.FC<ShortVideoProps> = ({ clipSrc, captions, hookLine1, hookLine2, durationInSeconds, marca, presets }) => {
  const estilo = useMemo(() => componerEstilo(marca, presets), [marca, presets]);
  const listo = useFuentes(estilo.fuentes);
  const frame = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  const barra = estilo.extras.barraProgreso;
  const logo = estilo.logo;
  const zs = estilo.zonaSegura;

  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <VideoFrame clipSrc={clipSrc} />
      {listo && <Subtitulos captions={captions} estilo={estilo} />}
      {listo && (hookLine1 || hookLine2) && <Gancho linea1={hookLine1 ?? ""} linea2={hookLine2 ?? ""} estilo={estilo} />}
      {estilo.extras.logo && logo.archivo && (
        <Img
          src={staticFile(logo.archivo)}
          style={{
            position: "absolute",
            width: logo.ancho,
            opacity: logo.opacidad,
            ...(logo.posicion.startsWith("arriba") ? { top: zs.arriba - logo.ancho - 20 } : { bottom: zs.abajo }),
            ...(logo.posicion.endsWith("izquierda") ? { left: zs.izquierda } : { right: zs.derecha }),
          }}
        />
      )}
      {barra.activo && (
        <div style={{ position: "absolute", [barra.posicion === "arriba" ? "top" : "bottom"]: 0, left: 0, width, height: barra.alto, background: "rgba(255,255,255,0.2)" }}>
          <div style={{ width: width * Math.min(1, frame / (durationInSeconds * fps)), height: "100%", background: barra.color }} />
        </div>
      )}
    </AbsoluteFill>
  );
};
