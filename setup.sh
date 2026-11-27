#!/usr/bin/env bash
# Instala todo lo necesario en Ubuntu (también dentro de WSL 2 en Windows).
# Uso: bash setup.sh
set -euo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$RAIZ"

echo "== Paquetes del sistema (pide la contraseña de Ubuntu) =="
# ffmpeg/ffprobe, Python, Node, y librerías que necesita el Chrome interno de Remotion
sudo apt-get update -qq
sudo apt-get install -y -qq ffmpeg python3-venv python3-pip nodejs npm \
  libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2t64 libxrandr2 \
  libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 \
  || sudo apt-get install -y -qq ffmpeg python3-venv python3-pip nodejs npm libnss3 libgbm1 libasound2

node -e 'process.exit(+process.versions.node.split(".")[0] < 18)' || {
  echo "Node 18+ requerido (tienes $(node -v)). Instálalo con: curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs"
  exit 1
}

echo "== Entorno Python en .venv =="
[ -e .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
if command -v nvidia-smi >/dev/null && nvidia-smi -L >/dev/null 2>&1; then
  echo "GPU NVIDIA detectada: PyTorch con CUDA"
  .venv/bin/pip install -q torch torchaudio --index-url https://download.pytorch.org/whl/cu128
else
  echo "Sin GPU NVIDIA: PyTorch solo CPU (la transcripción será más lenta; usa WHISPER_MODEL=small si tarda mucho)"
  .venv/bin/pip install -q torch torchaudio --index-url https://download.pytorch.org/whl/cpu
fi
.venv/bin/pip install -q -r requirements.txt

echo "== Remotion (render de subtítulos) =="
(cd remotion && npm ci --silent)

chmod +x pipeline/*.sh pipeline/*.py
.venv/bin/python3 pipeline/limpiar.py --prueba
echo
echo "Listo. Abre Claude Code en esta carpeta y pide: \"haz shorts del video RUTA/AL/VIDEO.mp4\""
