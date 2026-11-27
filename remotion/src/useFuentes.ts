import { useEffect, useState } from "react";
import { cancelRender, continueRender, delayRender, staticFile } from "remotion";
import { getAvailableFonts } from "@remotion/google-fonts";
import type { Fuente } from "./estilo";

// Carga .ttf locales (marca/fuentes) o Google Fonts por nombre. Bloquea el render hasta tenerlas,
// así measureText mide con la fuente real.
const cargar = async (f: Fuente) => {
  if (f.archivo) {
    const ff = new FontFace(f.familia, `url(${staticFile(f.archivo)})`, { weight: String(f.peso) });
    document.fonts.add(await ff.load());
    return;
  }
  const info = getAvailableFonts().find((x) => x.fontFamily === f.familia);
  if (!info) throw new Error(`Fuente "${f.familia}" no está en Google Fonts`);
  const mod = await info.load();
  await mod.loadFont("normal", { weights: [String(f.peso)], subsets: ["latin", "latin-ext"] } as never).waitUntilDone();
};

export const useFuentes = (fuentes: Record<string, Fuente>) => {
  const [handle] = useState(() => delayRender("Cargando fuentes"));
  const [listo, setListo] = useState(false);
  useEffect(() => {
    Promise.all(Object.values(fuentes).map(cargar))
      .then(() => {
        setListo(true);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return listo;
};
