#!/usr/bin/env node
// Render de shorts con la marca y un preset.
//   node render.mjs --trabajo DIR [--preset limpio] [--ids 1,3] [--muestra]
// DIR contiene: segmentos_snap.json, transcript_limpio.json, clips/clip_XX.mp4
// Salida: DIR/render/short_XX.mp4  (o DIR/muestras/*.png con --muestra)
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import path from "path";
import fs from "fs";
import os from "os";
import http from "http";
import { fileURLToPath } from "url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const MARCA = path.resolve(AQUI, "../marca");

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i].replace(/^--/, "");
  const v = process.argv[i + 1];
  if (v === undefined || v.startsWith("--")) args[k] = true;
  else (args[k] = v), i++;
}
if (!args.trabajo) {
  console.error("Uso: node render.mjs --trabajo DIR [--preset limpio] [--ids 1,3] [--muestra]");
  process.exit(1);
}
const dir = path.resolve(args.trabajo);
const leer = (p) => JSON.parse(fs.readFileSync(p, "utf-8"));

// cadena base -> preset
const cadena = [];
for (let n = args.preset || "limpio"; n; ) {
  const p = leer(path.join(MARCA, "presets", `${n}.json`));
  cadena.unshift(p);
  n = p.base;
}
const marca = leer(path.join(MARCA, "brand.json"));
const captions = leer(path.join(dir, "transcript_limpio.json")).captions;
let segmentos = leer(path.join(dir, "segmentos_snap.json")).segments;
if (args.ids) {
  const ids = String(args.ids).split(",").map(Number);
  segmentos = segmentos.filter((s) => ids.includes(s.id));
}

const clipsDir = path.join(dir, "clips");
const servidor = http.createServer((req, res) => {
  const f = path.join(clipsDir, path.basename(decodeURIComponent(req.url)));
  if (!fs.existsSync(f)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": "video/mp4" });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${servidor.address().port}`;

const serveUrl = await bundle({ entryPoint: path.join(AQUI, "src/index.ts"), publicDir: MARCA });
const browser = await openBrowser("chrome");
const salida = path.join(dir, args.muestra ? "muestras" : "render");
fs.mkdirSync(salida, { recursive: true });
const nombrePreset = args.preset || "limpio";

try {
  for (const seg of segmentos) {
    const id = String(seg.id).padStart(2, "0");
    const inputProps = {
      clipSrc: `${base}/clip_${id}.mp4`,
      captions: captions
        .filter((c) => c.startMs >= seg.start * 1000 && c.endMs <= seg.end * 1000)
        .map((c) => ({ text: c.text, startMs: c.startMs - seg.start * 1000, endMs: c.endMs - seg.start * 1000 })),
      hookLine1: seg.hook_line1 || "",
      hookLine2: seg.hook_line2 || "",
      durationInSeconds: seg.end - seg.start,
      marca,
      presets: cadena,
    };
    const composition = await selectComposition({ serveUrl, id: "ShortVideo", inputProps, puppeteerInstance: browser });
    const t0 = Date.now();
    if (args.muestra) {
      // 1.2 s: gancho visible; 6 s y 15 s: subtítulos
      for (const s of [1.2, 6, 15].filter((s) => s < inputProps.durationInSeconds)) {
        const out = path.join(salida, `short_${id}_${nombrePreset}_${s}s.png`);
        await renderStill({ composition, serveUrl, inputProps, frame: Math.round(s * 30), output: out, puppeteerInstance: browser });
        console.log(JSON.stringify({ muestra: out }));
      }
      continue;
    }
    const out = path.join(salida, `short_${id}.mp4`);
    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      crf: 18,
      outputLocation: out,
      inputProps,
      puppeteerInstance: browser,
      concurrency: Math.max(2, os.cpus().length - 2),
      timeoutInMilliseconds: 180000,
    });
    console.log(JSON.stringify({ short: out, segundos: ((Date.now() - t0) / 1000).toFixed(0) }));
  }
} finally {
  await browser.close({ silent: true });
  servidor.close();
}
