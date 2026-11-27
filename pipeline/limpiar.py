#!/usr/bin/env python3
"""Quita muletillas en español del transcript sin tocar los tiempos.

Uso: limpiar.py DIR_TRABAJO
Lee  DIR/transcript.json, pipeline/correcciones.json y (opcional) DIR/ajustes_limpieza.json
     {"quitar": [idx...], "conservar": [idx...]}  <- índices de captions, para casos que las reglas no ven.
Escribe DIR/transcript_limpio.json, DIR/limpieza.log (qué se quitó y por qué), DIR/transcript.txt (para leer).
"""
import json
import re
import sys
from pathlib import Path

FIN = re.compile(r"[.?!…]$")
SONIDOS = {"eh", "ehh", "eeh", "em", "emm", "mm", "mmm", "um", "uhm"}


def norm(t):
    return re.sub(r"[^\wáéíóúüñ]", "", t.lower())


def motivo_muletilla(caps, i):
    t = caps[i]["text"].strip()
    n = norm(t)
    prev = caps[i - 1]["text"].strip() if i else ""
    inicio_oracion = i == 0 or bool(FIN.search(prev))
    if n in SONIDOS:
        return "sonido"
    if n == "o" and i + 1 < len(caps) and norm(caps[i + 1]["text"]) == "sea":
        return "o sea"
    if n == "sea" and norm(prev) == "o":
        return "o sea"
    # "¿sí?" / ", sí," / ", sí." como coletilla (no la respuesta "Sí." ni "eso sí")
    if n in ("sí", "si") and ("?" in t or (t[-1:] in ",." and prev.endswith(","))):
        return "¿sí?"
    if n == "no" and t.endswith("?") and not inicio_oracion:
        return "¿no?"
    if n == "bueno" and inicio_oracion:
        return "bueno"
    nxt = norm(caps[i + 1]["text"]) if i + 1 < len(caps) else ""
    if n == "este" and (t.endswith(",") or t.endswith("...") or nxt in SONIDOS):
        return "este"
    return None


def corregir(t, corr):
    n = norm(t)
    if n not in corr:
        return t
    nuevo = corr[n]
    pref, suf = re.match(r"^(\W*)", t).group(1), re.search(r"(\W*)$", t).group(1)
    core = t[len(pref):len(t) - len(suf)]
    if core[:1].isupper():
        nuevo = nuevo[:1].upper() + nuevo[1:]
    return pref + nuevo + suf


def limpiar(caps, corr, quitar=(), conservar=()):
    quita = {}
    for i in range(len(caps)):
        m = motivo_muletilla(caps, i)
        if m and i not in conservar:
            quita[i] = m
    for i in quitar:
        quita[i] = "manual"
    out, log, mayus = [], [], False
    for i, w in enumerate(caps):
        t = w["text"]
        if i in quita:
            ctx = "".join(c["text"] for c in caps[max(0, i - 4):i + 4]).strip()
            log.append(f"{i:5d}  {t.strip():12s} [{quita[i]}]  …{ctx}…")
            s = t.strip()
            if FIN.search(s):  # la muletilla cerraba la oración: el punto pasa a la palabra anterior
                if out and not FIN.search(out[-1]["text"].strip()):
                    out[-1]["text"] = re.sub(r"[,;:]?\s*$", ".", out[-1]["text"], count=1)
                mayus = True
            elif not out or FIN.search(out[-1]["text"].strip()):
                mayus = True
            continue
        t = corregir(t, corr)
        if mayus:
            t = re.sub(r"^(\W*)([a-záéíóúñ])", lambda m: m.group(1) + m.group(2).upper(), t)
            mayus = False
        out.append({**w, "text": t})
    return out, log


def a_texto(caps):
    lineas, cur = [], []
    for j, w in enumerate(caps):
        cur.append(w)
        sig = caps[j + 1] if j + 1 < len(caps) else None
        cambia = sig is not None and sig.get("hablante") != w.get("hablante")
        if sig is None or cambia or FIN.search(w["text"].strip()) or sig["startMs"] - w["endMs"] > 1200 or len(cur) >= 30:
            a, b = cur[0]["startMs"] / 1000, cur[-1]["endMs"] / 1000
            quien = "[OTRA PERSONA] " if w.get("hablante") == "otra" else ""
            lineas.append(f"[{a:7.2f}-{b:7.2f}] {quien}" + "".join(x["text"] for x in cur).strip())
            cur = []
    return "\n".join(lineas) + "\n"


def prueba():
    c = lambda *ws: [{"text": " " + x, "startMs": k * 100, "endMs": k * 100 + 90} for k, x in enumerate(ws)]
    out, _ = limpiar(c("Bueno,", "la", "cuenta", "bancaria,", "¿sí?", "Hoy", "hay", "plática,", "o", "sea,", "mucha.", "Sí.", "Este", "es"), {"plática": "plata"})
    assert "".join(w["text"] for w in out).strip() == "La cuenta bancaria. Hoy hay plata, mucha. Sí. Este es", out
    out, _ = limpiar(c("empezar,", "sí,", "dependiendo", "eh", "de", "eso,", "¿no?"), {})
    assert "".join(w["text"] for w in out).strip() == "empezar, dependiendo de eso.", out
    print("ok")


if __name__ == "__main__":
    if sys.argv[1:] == ["--prueba"]:
        prueba()
        sys.exit()
    d = Path(sys.argv[1])
    tr = json.loads((d / "transcript.json").read_text())
    corr = {k: v for k, v in json.loads((Path(__file__).parent / "correcciones.json").read_text()).items() if not k.startswith("_")}
    aj_p = d / "ajustes_limpieza.json"
    aj = json.loads(aj_p.read_text()) if aj_p.exists() else {}
    hab = d / "hablantes.json"
    if hab.exists():
        for c, quien in zip(tr["captions"], json.loads(hab.read_text())["etiquetas"]):
            c["hablante"] = quien
    out, log = limpiar(tr["captions"], corr, set(aj.get("quitar", [])), set(aj.get("conservar", [])))
    (d / "transcript_limpio.json").write_text(json.dumps({**tr, "captions": out}, ensure_ascii=False))
    (d / "limpieza.log").write_text("\n".join(log) + "\n")
    (d / "transcript.txt").write_text(a_texto(out))
    print(json.dumps({"palabras": len(tr["captions"]), "quitadas": len(log), "salida": str(d / "transcript_limpio.json")}))
