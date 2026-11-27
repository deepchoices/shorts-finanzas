#!/usr/bin/env bash
# Pipeline de shorts con marca propia. Guía completa: .claude/skills/shorts-marca/SKILL.md
#
#   shorts.sh transcribir VIDEO NOMBRE [DESDE_S DURACION_S]   -> trabajo/NOMBRE/ (transcripción + limpieza)
#   shorts.sh limpiar NOMBRE                                  -> rehace la limpieza (tras editar correcciones/ajustes)
#   shorts.sh preparar NOMBRE                                 -> cortes + clips 9:16 (requiere segmentos.json)
#   shorts.sh muestra NOMBRE [PRESET] [IDS]                   -> PNG de prueba en trabajo/NOMBRE/muestras/
#   shorts.sh render NOMBRE [PRESET] [IDS]                    -> trabajo/NOMBRE/render/short_XX.mp4
#   shorts.sh exportar NOMBRE [instagram|tiktok|youtube|all]  -> shorts/NOMBRE/
set -euo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PY="${SHORTS_PY:-$RAIZ/.venv/bin/python3}"
cmd="${1:-}"
shift || true
T="$RAIZ/trabajo/${1:-}"

case "$cmd" in
  transcribir)
    video="$(realpath "$1")"; T="$RAIZ/trabajo/$2"; mkdir -p "$T"
    if [ -n "${3:-}" ]; then
      ffmpeg -nostdin -hide_banner -loglevel error -y -ss "$3" -t "$4" -i "$video" -c copy "$T/fuente.mp4"
    else
      ln -sfn "$video" "$T/fuente.mp4"
    fi
    WHISPER_LANG=es "$PY" "$RAIZ/pipeline/transcribe.py" "$T/fuente.mp4" \
      --model "${WHISPER_MODEL:-medium}" --output "$T/transcript.json" | tail -4
    "$PY" "$RAIZ/pipeline/hablantes.py" "$T" 2>/dev/null
    "$PY" "$RAIZ/pipeline/limpiar.py" "$T" ;;
  limpiar)  "$PY" "$RAIZ/pipeline/limpiar.py" "$T" ;;
  preparar) "$PY" "$RAIZ/pipeline/preparar.py" "$T" ;;
  muestra)  node "$RAIZ/remotion/render.mjs" --trabajo "$T" --preset "${2:-limpio}" --muestra ${3:+--ids "$3"} ;;
  render)   node "$RAIZ/remotion/render.mjs" --trabajo "$T" --preset "${2:-limpio}" ${3:+--ids "$3"} ;;
  exportar) bash "$RAIZ/pipeline/export.sh" --input-dir "$T/render" --platform "${2:-instagram}" --output-dir "$RAIZ/shorts/$1" ;;
  *) sed -n 2,10p "$0"; exit 1 ;;
esac
