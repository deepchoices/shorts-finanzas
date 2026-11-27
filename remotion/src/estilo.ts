// Compone brand.json + cadena de presets (base -> específico) en un estilo final.
// Los colores "$nombre" se resuelven contra brand.paleta.

export type Fuente = { familia: string; archivo?: string | null; google?: boolean; peso: number };

export type Estilo = {
  fuentes: Record<string, Fuente>;
  logo: { archivo: string | null; posicion: string; ancho: number; opacidad: number };
  zonaSegura: { arriba: number; abajo: number; izquierda: number; derecha: number };
  posiciones: { gancho: number; subtitulos: number };
  subtitulo: {
    fuente: string;
    tamano: number;
    mayusculas: boolean;
    interlineado: number;
    espaciadoLetras: number;
    colorTexto: string;
    contorno: { ancho: number; color?: string };
    sombra: string;
    palabrasPorPagina: number;
    maxLineas: number;
    pausaCorteMs: number;
    aparicion: "pagina" | "palabra";
    entrada: { tipo: "pop" | "deslizar" | "desvanecer" | "maquina"; duracionMs: number; escalonadoMs?: number };
    salida: { tipo: "desvanecer" | "deslizar" | "ninguna"; duracionMs?: number };
    resalte: {
      tipo: "color" | "pildora" | "escala" | "karaoke" | "ninguno";
      color: string;
      fondo?: string;
      escala?: number;
      transicionMs?: number;
    };
  };
  gancho: {
    estilo: "caja" | "contorno";
    fuente?: string;
    tamano: number;
    tamano2: number;
    duracionS: number;
    color: string;
    fondo: string;
    color2: string;
    fondo2: string;
  };
  extras: {
    barraProgreso: { activo: boolean; color: string; alto: number; posicion: "arriba" | "abajo" };
    logo: boolean;
  };
};

type Obj = Record<string, unknown>;
const esObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const fusionar = (a: Obj, b: Obj): Obj => {
  const r: Obj = { ...a };
  for (const [k, v] of Object.entries(b)) r[k] = esObj(v) && esObj(a[k]) ? fusionar(a[k] as Obj, v) : v;
  return r;
};

const resolver = (v: unknown, paleta: Record<string, string>): unknown => {
  if (typeof v === "string" && v.startsWith("$")) {
    const c = paleta[v.slice(1)];
    if (!c) throw new Error(`Color "${v}" no existe en brand.paleta`);
    return c;
  }
  if (Array.isArray(v)) return v.map((x) => resolver(x, paleta));
  if (esObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolver(x, paleta)]));
  return v;
};

export const componerEstilo = (marca: Obj, presets: Obj[]): Estilo => {
  const preset = presets.reduce((acc, p) => fusionar(acc, p), {} as Obj);
  const paleta = (marca.paleta ?? {}) as Record<string, string>;
  return resolver(
    {
      fuentes: marca.fuentes,
      logo: marca.logo,
      zonaSegura: marca.zonaSegura,
      posiciones: marca.posiciones,
      subtitulo: preset.subtitulo,
      gancho: preset.gancho,
      extras: preset.extras,
    },
    paleta,
  ) as Estilo;
};

export const familiaCSS = (e: Estilo, clave: string) => {
  const f = e.fuentes[clave] ?? e.fuentes.principal;
  return { fontFamily: `'${f.familia}', sans-serif`, fontWeight: f.peso };
};
