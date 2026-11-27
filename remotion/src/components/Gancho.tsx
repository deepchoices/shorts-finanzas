import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { familiaCSS, type Estilo } from "../estilo";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Gancho inicial, dentro de la zona segura (debajo de la barra superior de Reels/TikTok).
export const Gancho: React.FC<{ linea1: string; linea2: string; estilo: Estilo }> = ({ linea1, linea2, estilo }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const g = estilo.gancho;
  const zs = estilo.zonaSegura;
  const t = frame / fps;
  if (t > g.duracionS) return null;

  const fam1 = familiaCSS(estilo, g.fuente ?? "principal");
  const fam2 = familiaCSS(estilo, "secundaria");
  const ancho = width - zs.izquierda - zs.derecha;
  // máximo 2 líneas por texto: si no cabe, se reduce la fuente
  const ajustar = (txt: string, base: number, f: { fontFamily: string; fontWeight: number }) => {
    if (!txt) return base;
    const w = measureText({ text: txt, fontSize: base, fontFamily: f.fontFamily, fontWeight: f.fontWeight }).width * 1.25;
    return w <= ancho * 1.85 ? base : base * ((ancho * 1.85) / w);
  };
  const t1 = ajustar(linea1, g.tamano, fam1);
  const t2 = ajustar(linea2, g.tamano2, fam2);

  const entra = (retrasoS: number) =>
    spring({ frame: frame - retrasoS * fps, fps, durationInFrames: Math.round(0.5 * fps), config: { damping: 200 } });
  const sale = interpolate(t, [g.duracionS - 0.35, g.duracionS], [1, 0], { ...CLAMP, easing: Easing.in(Easing.cubic) });

  const caja = g.estilo === "caja";
  const linea = (txt: string, size: number, f: typeof fam1, color: string, fondo: string, p: number) => (
    <div style={{ opacity: p * sale, transform: `translateY(${(1 - p) * -28 + (1 - sale) * -16}px)`, textAlign: "center" }}>
      <span
        style={{
          ...f,
          fontSize: size,
          lineHeight: 1.38,
          color,
          background: caja ? fondo : undefined,
          padding: caja ? "0.08em 0.34em" : undefined,
          borderRadius: size * 0.2,
          boxDecorationBreak: "clone",
          WebkitBoxDecorationBreak: "clone",
          WebkitTextStroke: caja ? undefined : `${size * 0.16}px ${estilo.subtitulo.contorno.color ?? "#000"}`,
          paintOrder: "stroke fill",
          boxShadow: caja ? "0 10px 30px rgba(0,0,0,0.25)" : undefined,
        }}
      >
        {txt}
      </span>
    </div>
  );

  return (
    <div
      style={{
        position: "absolute",
        top: zs.arriba + estilo.posiciones.gancho * (height - zs.arriba - zs.abajo),
        left: zs.izquierda,
        width: ancho,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 14,
      }}
    >
      {linea1 && linea(linea1, t1, fam1, g.color, g.fondo, entra(0.15))}
      {linea2 && linea(linea2, t2, fam2, g.color2, g.fondo2, entra(0.3))}
    </div>
  );
};
