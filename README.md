# Shorts de finanzas

Convierte las asesorías grabadas en video (en español) en shorts verticales para Reels, TikTok y YouTube Shorts. Los clips llevan subtítulos animados con la estética de la marca. Claude Code hace el trabajo con la skill del proyecto [`shorts-marca`](.claude/skills/shorts-marca/SKILL.md).

Pasos del pipeline:

1. Transcribe el video.
2. Comprueba que solo se oiga la voz de la presentadora.
3. Quita las muletillas.
4. Propone los mejores fragmentos con su puntaje y un gancho.
5. Recorta los clips a vertical, centrados en la cara.
6. Renderiza los subtítulos animados.

## Instalación en Windows (una sola vez)

1. **WSL 2 con Ubuntu.** Abre PowerShell como administrador y ejecuta:
   ```powershell
   wsl --install -d Ubuntu-24.04
   ```
   Reinicia el PC, abre «Ubuntu» desde el menú Inicio y crea tu usuario y contraseña.
2. **GPU NVIDIA (opcional, transcribe mucho más rápido).** Basta con tener el driver de NVIDIA para Windows al día; WSL lo usa directamente. No instales drivers dentro de Ubuntu.
3. **Claude Code dentro de Ubuntu.** Sigue https://docs.claude.com/en/docs/claude-code/setup (sección Linux/WSL).
4. **Clonar el proyecto e instalarlo.** En la terminal de Ubuntu:
   ```bash
   git clone https://github.com/deepchoices/shorts-finanzas.git
   cd shorts-finanzas
   bash setup.sh
   ```
   Tarda unos 10-20 minutos, porque descarga PyTorch y otras dependencias grandes.

Los videos de Windows están dentro de Ubuntu en `/mnt/c/Users/TU_USUARIO/...`. Por ejemplo, `/mnt/c/Users/Ana/Videos/asesoria.mp4`.

## Uso

Desde la carpeta del proyecto, abre `claude` y pídelo con tus palabras:

> haz shorts del video /mnt/c/Users/Ana/Videos/asesoria.mp4
>
> primero un piloto con 5 minutos desde el minuto 10
>
> cambia el color de resalte a morado y usa el estilo píldora

Claude transcribe el video y te muestra una tabla de candidatos con puntaje, gancho y justificación. Tú eliges los segmentos, el estilo y la plataforma. Antes de renderizar te enseña imágenes de muestra. Los shorts terminados quedan en `shorts/NOMBRE/`.

Cada short tarda unos 10 minutos en renderizarse. El render corre en segundo plano.

## Estética

- [`marca/brand.json`](marca/brand.json): define la identidad de la marca.
  - fuentes;
  - colores;
  - logo;
  - zona segura, que es el área que no tapan los botones y textos de Instagram o TikTok;
  - posición del gancho y de los subtítulos.
- [`marca/presets/`](marca/presets/): estilos de subtítulo. Vienen cuatro: `limpio`, `pildora`, `karaoke` e `impacto`. Un preset nuevo puede heredar de otro con `"base"`.

## Reglas del proyecto

- **Solo ella en los clips.** El pipeline reconoce las voces con huellas de voz. Si un corte incluye la voz del interlocutor de la videollamada, no lo genera.
- **Muletillas fuera, sentido intacto.** Se quitan «eh», «este», «o sea», «bueno», «¿no?» y «¿sí?» sin cambiar lo que se dijo.
- **Videos privados.** Los videos y todo lo generado (`trabajo/`, `shorts/`) nunca se suben a git.

## Créditos

Los scripts de transcripción, ajuste de cortes y exportación vienen de [claude-shorts](https://github.com/AgriciDaniel/claude-shorts) (licencia MIT, ver `pipeline/LICENSE-claude-shorts`). Las fuentes Montserrat e Inter tienen licencia SIL OFL (`marca/fuentes/OFL.txt`).
