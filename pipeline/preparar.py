#!/usr/bin/env python3
"""Ajusta cortes a pausas naturales y genera clips 9:16 (1080x1920) centrados en la cara.

Uso: preparar.py DIR_TRABAJO
Lee  DIR/segmentos.json (los escribe Claude), DIR/transcript.json, DIR/fuente.mp4
Escribe DIR/segmentos_snap.json y DIR/clips/clip_XX.mp4

El giro del celular (metadato de rotación) lo aplica ffmpeg al recodificar, y OpenCV lee
los fotogramas ya girados, así que el recorte se calcula sobre la imagen tal como se ve.
"""
import json
import statistics
import subprocess
import sys
from pathlib import Path

import cv2
import mediapipe as mp

AQUI = Path(__file__).parent
CARA_Y = 0.36  # la cara queda al 36 % de alto: deja sitio al gancho arriba y a subtítulos abajo


def centro_cara(video, inicio, fin, muestras=7):
    cap = cv2.VideoCapture(str(video))
    cap.set(cv2.CAP_PROP_ORIENTATION_AUTO, 1)
    xs, ys, dims = [], [], None
    with mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.5) as det:
        for k in range(muestras):
            cap.set(cv2.CAP_PROP_POS_MSEC, (inicio + (fin - inicio) * (k + 0.5) / muestras) * 1000)
            ok, img = cap.read()
            if not ok:
                continue
            dims = img.shape[1], img.shape[0]
            r = det.process(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
            if r.detections:
                b = max(r.detections, key=lambda d: d.score[0]).location_data.relative_bounding_box
                xs.append(b.xmin + b.width / 2)
                ys.append(b.ymin + b.height / 2)
    cap.release()
    if not dims:
        sys.exit(f"No se pudo leer {video}")
    # ponytail: recorte fijo por clip (mediana); seguimiento de cara si alguien se mueve mucho
    return dims, (statistics.median(xs) if xs else 0.5), (statistics.median(ys) if ys else 0.4), len(xs)


def recorte(W, H, fx, fy):
    if W / H > 9 / 16:
        h, w = H, int(H * 9 / 16) // 2 * 2
    else:
        w, h = W, int(W * 16 / 9) // 2 * 2
    x = min(max(int(fx * W - w / 2), 0), W - w)
    y = min(max(int(fy * H - CARA_Y * h), 0), H - h)
    return w, h, x, y


if __name__ == "__main__":
    d = Path(sys.argv[1])
    fuente = d / "fuente.mp4"
    subprocess.run(
        [sys.executable, AQUI / "snap_boundaries.py", "--segments", d / "segmentos.json", "--transcript", d / "transcript.json",
         "--input-video", fuente, "--output", d / "segmentos_snap.json"],
        check=True, stdout=subprocess.DEVNULL,
    )
    segs = json.loads((d / "segmentos_snap.json").read_text())["segments"]

    # Regla del proyecto: los clips son solo de ella. Si un corte incluye la voz del interlocutor, no se genera nada.
    caps = json.loads((d / "transcript.json").read_text())["captions"]
    hab = d / "hablantes.json"
    etiquetas = json.loads(hab.read_text())["etiquetas"] if hab.exists() else ["ella"] * len(caps)
    malos = []
    for s in segs:
        otra = [c["text"] for c, q in zip(caps, etiquetas)
                if q == "otra" and s["start"] <= (c["startMs"] + c["endMs"]) / 2000 <= s["end"]]
        if otra:
            malos.append(f"  segmento {s['id']} ({s['start']:.1f}-{s['end']:.1f}s): habla la otra persona -> «{''.join(otra).strip()[:80]}»")
    if malos:
        sys.exit("ERROR: hay segmentos con la voz del interlocutor. Ajusta inicio/fin en segmentos.json:\n" + "\n".join(malos))

    (d / "clips").mkdir(exist_ok=True)
    for s in segs:
        (W, H), fx, fy, caras = centro_cara(fuente, s["start"], s["end"])
        w, h, x, y = recorte(W, H, fx, fy)
        out = d / "clips" / f"clip_{s['id']:02d}.mp4"
        subprocess.run(
            ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(s["start"]), "-to", str(s["end"]),
             "-i", fuente, "-vf", f"crop={w}:{h}:{x}:{y},scale=1080:1920:flags=lanczos,setsar=1",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-c:a", "aac", "-b:a", "192k", out],
            check=True,
        )
        print(json.dumps({"clip": out.name, "inicio": s["start"], "fin": s["end"], "caras_detectadas": caras, "recorte": [w, h, x, y]}))
