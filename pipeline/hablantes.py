#!/usr/bin/env python3
"""Marca quién dice cada palabra: "ella" (la presentadora) u "otra" (el interlocutor de la videollamada).

Uso: hablantes.py DIR_TRABAJO
Lee  DIR/transcript.json y DIR/fuente.mp4.  Escribe DIR/hablantes.json:
  {"etiquetas": ["ella"|"otra", ... una por caption], "similitud": float, "dos_voces": bool}

Huella de voz (ECAPA, speechbrain) por ventanas de 1,5 s, k-means de 2 grupos. "ella" = el grupo
con más palabras (en una asesoría ella habla la mayor parte). Si las dos huellas se parecen
demasiado, hay una sola voz y todo es "ella".
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import torch
from speechbrain.inference.speaker import EncoderClassifier

SR = 16000
VENTANA, PASO = 1.5, 0.75
UMBRAL_UNA_VOZ = 0.70  # ponytail: su propia voz varía hasta ~0.85 de similitud; dos personas suelen quedar < 0.6


def audio(video):
    raw = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(video), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def kmeans2(X, iters=30):
    sim = X @ X.T
    i, j = np.unravel_index(np.argmin(sim), sim.shape)  # arranca con el par más distinto
    C = X[[i, j]].copy()
    for _ in range(iters):
        lab = np.argmax(X @ C.T, axis=1)
        for k in (0, 1):
            if (lab == k).any():
                c = X[lab == k].mean(0)
                C[k] = c / np.linalg.norm(c)
    return lab, float(C[0] @ C[1])


def etiquetar(caps, wav, modelo):
    fin = len(wav) / SR
    inicios = np.arange(0, max(fin - VENTANA, 0) + 1e-6, PASO)
    mids = np.array([(c["startMs"] + c["endMs"]) / 2000 for c in caps])
    # solo ventanas con habla (alguna palabra dentro)
    inicios = [s for s in inicios if ((mids >= s) & (mids < s + VENTANA)).any()]
    lotes = [wav[int(s * SR):int((s + VENTANA) * SR)] for s in inicios]
    embs = []
    with torch.no_grad():
        for k in range(0, len(lotes), 64):
            b = torch.tensor(np.stack(lotes[k:k + 64]))
            embs.append(modelo.encode_batch(b).squeeze(1).cpu().numpy())
    X = np.concatenate(embs)
    X /= np.linalg.norm(X, axis=1, keepdims=True)
    lab, sim = kmeans2(X)
    centros = np.array(inicios) + VENTANA / 2
    por_palabra = lab[np.abs(mids[:, None] - centros[None, :]).argmin(1)]
    # suaviza saltos de una sola palabra
    suav = por_palabra.copy()
    for i in range(1, len(suav) - 1):
        if por_palabra[i - 1] == por_palabra[i + 1] != por_palabra[i]:
            suav[i] = por_palabra[i - 1]
    if sim > UMBRAL_UNA_VOZ:
        return ["ella"] * len(caps), sim, False
    ella = np.bincount(suav, minlength=2).argmax()
    return ["ella" if x == ella else "otra" for x in suav], sim, True


if __name__ == "__main__":
    d = Path(sys.argv[1])
    caps = json.loads((d / "transcript.json").read_text())["captions"]
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    modelo = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",
                                            savedir=str(Path.home() / ".cache/shorts-ecapa"), run_opts={"device": dev})
    etiquetas, sim, dos = etiquetar(caps, audio(d / "fuente.mp4"), modelo)
    (d / "hablantes.json").write_text(json.dumps({"etiquetas": etiquetas, "similitud": round(sim, 3), "dos_voces": dos}))
    print(json.dumps({"dos_voces": dos, "similitud": round(sim, 3), "palabras_otra": etiquetas.count("otra"), "palabras": len(etiquetas)}))
