import { useMemo } from "react";
import { Easing, interpolate, interpolateColors, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { measureText } from "@remotion/layout-utils";
import { familiaCSS, type Estilo } from "../estilo";
import type { Caption } from "../types";

type Pagina = { palabras: Caption[]; inicio: number; fin: number };
const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Agrupa palabras en páginas: primero frases (fin de oración, coma o pausa), luego cada frase
// se reparte en páginas parejas (5 palabras con máximo 4 -> 3+2, nunca 4+1 con una huérfana).
export const paginar = (caps: Caption[], maxPal: number, pausaMs: number): Pagina[] => {
  const frases: Caption[][] = [];
  let cur: Caption[] = [];
  for (const w of caps) {
    const prev = cur[cur.length - 1]?.text.trim();
    const corte =
      prev !== undefined &&
      (/[.?!…:;]$/.test(prev) || (/,$/.test(prev) && cur.length >= 2) || w.startMs - cur[cur.length - 1].endMs > pausaMs);
    if (corte) {
      frases.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) frases.push(cur);
  const grupos = frases.flatMap((f) => {
    const k = Math.ceil(f.length / maxPal);
    const base = Math.floor(f.length / k);
    const extra = f.length % k;
    const out: Caption[][] = [];
    for (let j = 0, i = 0; j < k; j++) {
      const n = base + (j < extra ? 1 : 0);
      out.push(f.slice(i, i + n));
      i += n;
    }
    return out;
  });
  return grupos.map((g, i) => {
    const sig = grupos[i + 1]?.[0].startMs ?? Infinity;
    const natural = g[g.length - 1].endMs + 500;
    // si el hueco hasta la siguiente página es mínimo, se pega a ella (evita parpadeo)
    const fin = sig - natural < 250 ? sig : Math.min(sig, natural);
    return { palabras: g, inicio: g[0].startMs, fin };
  });
};

export const Subtitulos: React.FC<{ captions: Caption[]; estilo: Estilo }> = ({ captions, estilo }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const s = estilo.subtitulo;
  const zs = estilo.zonaSegura;
  const fam = familiaCSS(estilo, s.fuente);
  const ancho = width - zs.izquierda - zs.derecha;
  const pildora = s.resalte.tipo === "pildora";
  const escalaMax = s.resalte.tipo === "escala" ? s.resalte.escala ?? 1.1 : 1;
  // el hueco absorbe el contorno y el crecimiento de la palabra activa, para que nunca se peguen
  const hueco = (size: number) => size * (0.26 + (escalaMax - 1) * 2.5) + s.contorno.ancho / 2;

  const paginas = useMemo(
    () => paginar(captions, s.palabrasPorPagina, s.pausaCorteMs),
    [captions, s.palabrasPorPagina, s.pausaCorteMs],
  );

  const t = (frame / fps) * 1000;
  const pagina = paginas.find((p) => t >= p.inicio && t < p.fin);

  const textos = useMemo(
    () => (pagina ? pagina.palabras.map((w) => (s.mayusculas ? w.text.trim().toUpperCase() : w.text.trim())) : []),
    [pagina, s.mayusculas],
  );

  // Tamaño: reduce hasta que la página quepa en maxLineas dentro de la zona segura (nunca se sale a lo ancho).
  const tamano = useMemo(() => {
    let size = s.tamano;
    for (let k = 0; k < 15; k++) {
      const pad = (pildora ? size * 0.2 : 0) * 2 + s.contorno.ancho;
      const gap = hueco(size);
      let lineas = 1;
      let x = 0;
      let cabe = true;
      for (const txt of textos) {
        const w =
          (measureText({ text: txt, fontSize: size, fontFamily: fam.fontFamily, fontWeight: fam.fontWeight, letterSpacing: `${s.espaciadoLetras}px` }).width + pad) *
          escalaMax;
        if (w > ancho) {
          cabe = false;
          break;
        }
        const req = x === 0 ? w : x + gap + w;
        if (req > ancho) {
          lineas++;
          x = w;
        } else x = req;
      }
      if (cabe && lineas <= s.maxLineas) return size;
      size *= 0.92;
    }
    return size;
  }, [textos, s, fam.fontFamily, fam.fontWeight, ancho, pildora, escalaMax]);

  if (!pagina) return null;

  const aFrames = (ms: number) => (ms / 1000) * fps;
  const centroY = zs.arriba + estilo.posiciones.subtitulos * (height - zs.arriba - zs.abajo);

  // Salida de página
  const dSal = s.salida.tipo === "ninguna" ? 0 : s.salida.duracionMs ?? 150;
  const q = dSal ? interpolate(t, [pagina.fin - dSal, pagina.fin], [1, 0], { ...CLAMP, easing: Easing.in(Easing.cubic) }) : 1;
  const ySalida = s.salida.tipo === "deslizar" ? -(1 - q) * tamano * 0.3 : 0;

  return (
    <div
      style={{
        position: "absolute",
        left: zs.izquierda,
        width: ancho,
        top: centroY,
        transform: `translateY(calc(-50% + ${ySalida}px))`,
        opacity: q,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        columnGap: hueco(tamano),
        rowGap: tamano * 0.04,
        ...fam,
        fontSize: tamano,
        lineHeight: s.interlineado,
        letterSpacing: s.espaciadoLetras,
        textAlign: "center",
      }}
    >
      {pagina.palabras.map((w, i) => {
        const txt = textos[i];
        // --- entrada ---
        const porPalabra = s.aparicion === "palabra" || s.entrada.tipo === "maquina";
        const f0 = aFrames(porPalabra ? w.startMs : pagina.inicio + i * (s.entrada.escalonadoMs ?? 0));
        const rel = frame - f0;
        const p =
          s.entrada.tipo === "maquina"
            ? rel >= 0 ? 1 : 0
            : rel < 0
              ? 0
              : spring({
                  frame: rel,
                  fps,
                  durationInFrames: Math.max(2, aFrames(s.entrada.duracionMs)),
                  config: s.entrada.tipo === "pop" ? { damping: 13, mass: 0.6, stiffness: 160 } : { damping: 200 },
                });
        let opacidad = Math.min(1, p * 1.6);
        let escala = 1;
        let dy = 0;
        let blur = 0;
        if (s.entrada.tipo === "pop") escala = 0.55 + 0.45 * p;
        if (s.entrada.tipo === "deslizar") dy = (1 - p) * tamano * 0.45;
        if (s.entrada.tipo === "desvanecer") {
          opacidad = p;
          blur = (1 - p) * 8;
        }

        // --- resalte (transición suave entre palabra activa y la siguiente) ---
        const ini = w.startMs;
        const fin = Math.max(ini + 20, pagina.palabras[i + 1]?.startMs ?? w.endMs + 150);
        const h = Math.max(1, Math.min(s.resalte.transicionMs ?? 110, (fin - ini) * 0.9)) / 2;
        const a = interpolate(t, [ini - h, ini + h, fin - h, fin + h], [0, 1, 1, 0], CLAMP);
        const r = s.resalte;
        if (r.tipo === "escala") escala *= 1 + ((r.escala ?? 1.1) - 1) * a;

        let relleno: React.CSSProperties = { color: s.colorTexto };
        if (r.tipo === "karaoke") {
          const k = interpolate(t, [ini, Math.max(ini + 1, w.endMs)], [0, 100], CLAMP);
          relleno = {
            color: "transparent",
            backgroundImage: `linear-gradient(90deg, ${r.color} ${k}%, ${s.colorTexto} ${k}%)`,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
          };
        } else if (r.tipo !== "ninguno") {
          relleno = { color: interpolateColors(a, [0, 1], [s.colorTexto, r.color]) };
        }

        const padX = pildora ? tamano * 0.2 : 0;
        return (
          <span
            key={`${pagina.inicio}-${i}`}
            style={{
              position: "relative",
              display: "inline-block",
              padding: `${pildora ? tamano * 0.04 : 0}px ${padX}px`,
              opacity: opacidad,
              transform: `translateY(${dy}px) scale(${escala})`,
              filter: blur ? `blur(${blur}px)` : undefined,
            }}
          >
            {pildora && (
              <span
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: tamano * 0.22,
                  background: r.fondo,
                  opacity: a,
                  transform: `scale(${0.85 + 0.15 * a})`,
                }}
              />
            )}
            <span style={{ position: "relative", display: "inline-block" }}>
              {/* capa trasera: contorno + sombra; la delantera lleva el relleno, así el contorno queda solo por fuera */}
              <span
                aria-hidden
                style={{
                  position: "absolute",
                  inset: 0,
                  color: s.contorno.ancho ? s.contorno.color : "transparent",
                  WebkitTextStroke: s.contorno.ancho ? `${s.contorno.ancho}px ${s.contorno.color}` : undefined,
                  textShadow: s.sombra,
                }}
              >
                {txt}
              </span>
              <span style={{ position: "relative", ...relleno }}>{txt}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
};
