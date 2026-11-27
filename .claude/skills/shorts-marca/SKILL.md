---
name: shorts-marca
description: >
  Convierte videos largos en español (asesorías de finanzas personales) en shorts verticales
  con la marca propia: transcribe, quita muletillas, puntúa segmentos, escribe ganchos en español
  y renderiza con subtítulos animados configurables (marca/brand.json + marca/presets/*.json).
  Úsala cuando pidan "shorts", "reels", "clips", "tiktok", "cortar el video", "subtítulos",
  o cambiar la estética/estilo/colores/fuente de los subtítulos.
---

# Shorts con marca propia

Todo vive en este proyecto. Orquestador: `pipeline/shorts.sh`. Cada video tiene su carpeta
`trabajo/NOMBRE/` y los finales salen en `shorts/NOMBRE/`.

Idioma: **todo en español**. Ganchos, justificaciones, tablas y mensajes.

## Regla de oro: solo ella

Los videos son de la presentadora sentada en una videollamada de asesoría. **Los clips son solo de ella
hablando; nunca deben incluir la voz del interlocutor.** Esto no es negociable:
- Al transcribir, `pipeline/hablantes.py` etiqueta cada palabra como `ella` u `otra` con huellas de voz
  (`trabajo/NOMBRE/hablantes.json`). En `transcript.txt` las líneas del interlocutor llevan `[OTRA PERSONA]`.
- Al elegir candidatos, descarta cualquier tramo con `[OTRA PERSONA]` y también los intercambios de diálogo
  (preguntas que ella responde a alguien, "¿me escuchas?"), aunque no estén marcados.
- `preparar` se niega a generar clips si un segmento contiene palabras de `otra`. Si falla, ajusta inicio/fin;
  nunca desactives la comprobación.
- Si `hablantes.py` dice `dos_voces: false`, solo se oye a ella (lo normal: el interlocutor suena por sus audífonos).

## Pasos

### 1. Transcribir
```bash
pipeline/shorts.sh transcribir VIDEO.mp4 NOMBRE            # video completo
pipeline/shorts.sh transcribir VIDEO.mp4 NOMBRE 600 300    # piloto: 5 min desde el minuto 10
```
Whisper `medium` en español (con 4 GB de VRAM, `large-v3` no cabe; sin GPU usa `WHISPER_MODEL=small`).
Unos 2 min por cada 5 min de video con GPU. En Windows/WSL los videos están en `/mnt/c/Users/...`.
Ya deja hechas la detección de hablantes y la limpieza (paso 2).

### 2. Revisar la limpieza de muletillas
`pipeline/limpiar.py` quita automáticamente, sin tocar tiempos:
- sonidos: eh, em, mmm
- «o sea»
- «¿sí?» / «, sí,» / «, sí.» como coletilla (muletilla frecuente de la presentadora). Se conservan «Sí.» como respuesta y «eso sí».
- «¿no?» como coletilla
- «bueno» al inicio de oración
- «este» como relleno («este,», «este… eh»). Se conserva el demostrativo («este número»).
- correcciones de transcripción de `pipeline/correcciones.json` (plática→plata, sesantías→cesantías…)

Lee `trabajo/NOMBRE/limpieza.log` (qué quitó y su contexto) y `transcript.txt`. Si ves:
- una muletilla que se escapó o un quitado que cambia el sentido, escribe
  `trabajo/NOMBRE/ajustes_limpieza.json` → `{"quitar": [idx], "conservar": [idx]}` (índices de `captions` en
  `transcript.json`) y corre `pipeline/shorts.sh limpiar NOMBRE`;
- un error de transcripción que se repite (nombres de bancos, términos), agrégalo a `pipeline/correcciones.json`.
Regla: nunca cambiar el sentido de lo dicho.

### 3. Analizar y puntuar
Lee `trabajo/NOMBRE/transcript.txt` completo y `rubrica.md` (en esta carpeta). Puntúa 8-12 candidatos
(5-7 si es un piloto corto) de 15-55 s con las 5 dimensiones ponderadas. Descarta saludos, problemas
de conexión y "¿me ves la pantalla?". Prefiere segmentos que no se solapen.

Presenta una tabla **en español**:

| # | Tiempo | Dur | Puntaje | Gancho | Por qué |
|---|--------|-----|---------|--------|---------|

- **Gancho**: línea 1 de 3-7 palabras, línea 2 de 3-7 palabras. No repite lo primero que se dice; lo complementa. Lenguaje natural colombiano ("plata", no "dinero" si ella dice plata).
- **Por qué**: una frase con la razón del puntaje (gancho, autonomía, emoción, valor, cierre).

Luego pregunta con AskUserQuestion: segmentos, preset (lista `marca/presets/`), plataforma.

### 4. Preparar clips
Escribe `trabajo/NOMBRE/segmentos.json`:
```json
{"segments": [{"id": 1, "start": 113.61, "end": 161.97, "hook_line1": "¿Cuánta plata necesitas", "hook_line2": "para que tu dinero trabaje por ti?", "score": 75}]}
```
```bash
pipeline/shorts.sh preparar NOMBRE
```
Ajusta los cortes a fin de oración y pausas, y genera `clips/clip_XX.mp4` ya en 1080x1920. Aplica el giro del
celular y centra el recorte en la cara (queda al 36 % de alto).

### 5. Muestra antes de renderizar (rápido, ~20 s)
```bash
pipeline/shorts.sh muestra NOMBRE PRESET [IDS]
```
Genera PNG a 1,2 s (gancho), 6 s y 15 s en `trabajo/NOMBRE/muestras/`. **Míralos con Read** antes del render.
Comprueba que el gancho y los subtítulos estén dentro de la zona segura, que nada se salga a lo ancho y que no
tapen la cara. Si el usuario pide cambios de estética, edita el preset o el brand y repite la muestra.

### 6. Renderizar y exportar
```bash
pipeline/shorts.sh render NOMBRE PRESET [IDS]      # ~5-10 min por short en CPU: corre en segundo plano
pipeline/shorts.sh exportar NOMBRE instagram       # o tiktok | youtube | all
```
Verifica con `ffprobe` (1080x1920, h264, aac, duración). No uses `validate.sh` de claude-shorts: no sabe leer la salida de ffprobe 6.1.

## Estética: `marca/`

**`brand.json`** (identidad, común a todos los presets):
- `fuentes.principal` / `fuentes.secundaria`: `{familia, archivo, peso}` con .ttf en `marca/fuentes/`,
  o `{familia: "Poppins", google: true, peso: 800}` para Google Fonts (necesita internet al renderizar).
- `paleta`: colores con nombre. Los presets los usan como `"$resalte"`.
- `logo`: `archivo` (ruta dentro de `marca/`, p. ej. `"logo.png"`) o `null`; `posicion` arriba/abajo-izquierda/derecha.
- `zonaSegura` (px sobre 1080x1920): lo que tapan las apps. Arriba 270 (cabecera de Reels/TikTok), abajo 500
  (descripción, usuario, música), derecha 170 (botones de like/comentar/compartir), izquierda 80.
- `posiciones`: `gancho` y `subtitulos` como fracción (0 = borde superior y 1 = borde inferior de la zona segura).

**`presets/*.json`** (`"base": "limpio"` hereda y solo cambia lo indicado):
- `subtitulo`: `tamano` (se reduce solo si no cabe), `mayusculas`, `contorno {ancho, color}`, `sombra` (CSS),
  `palabrasPorPagina`, `maxLineas`, `pausaCorteMs`,
  `aparicion`: `pagina` (la frase entra completa) | `palabra` (cada palabra entra al decirse),
  `entrada.tipo`: `pop` | `deslizar` | `desvanecer` | `maquina`, con `duracionMs` y `escalonadoMs`,
  `salida.tipo`: `desvanecer` | `deslizar` | `ninguna`,
  `resalte.tipo`: `color` | `pildora` (fondo `resalte.fondo`) | `escala` | `karaoke` (relleno progresivo) | `ninguno`.
- `gancho`: `estilo` `caja` | `contorno`, `tamano`, `tamano2`, `duracionS`, colores.
- `extras`: `barraProgreso {activo, color, alto, posicion}`, `logo` (true/false).

Presets incluidos: `limpio` (sobrio, cambio de color), `pildora` (MAYÚSCULAS + píldora), `karaoke`, `impacto` (1-2 palabras grandes).
Para un estilo nuevo, crea `presets/NOMBRE.json` con `"base"` y solo los campos que cambian.

Código de la capa visual: `remotion/src/components/Subtitulos.tsx` y `Gancho.tsx`. Las animaciones usan `spring`
e interpolación por fotograma: sin saltos y con transición de color entre palabras.

## Entorno
- Instalación: `bash setup.sh` (Ubuntu o WSL 2). Crea `.venv` con las versiones de `requirements.txt` e instala Remotion.
- No actualizar `av` ni `mediapipe`: las versiones nuevas rompen faster-whisper y la detección de caras.
- Si `.venv` no existe, el pipeline falla: corre `bash setup.sh`. Para otro entorno Python: `SHORTS_PY=/ruta/python3`.
- Los videos y lo generado (`trabajo/`, `shorts/`) están en `.gitignore`; nunca los agregues a git.
- Scripts de transcribe/snap/export vienen de claude-shorts (MIT, `pipeline/LICENSE-claude-shorts`).
