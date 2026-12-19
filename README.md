# Civics Star — Ciudadanía USA

App para prepararse para el **examen de cívica de la naturalización (versión 2025)**: las 128 preguntas oficiales de USCIS en inglés, con traducción y explicaciones en español, y el **mismo álbum de stickers de Star Boy** como premio.

- Funciona **sin internet** y guarda todo **en el teléfono** (IndexedDB), igual que Star Boy. Sin cuentas ni datos personales.
- Español o inglés (botón ES/EN en el inicio o en Ajustes).
- Lista para Android (Capacitor) y para publicarse en Google Play.

## Cómo enseña

| Modo | Qué hace |
|---|---|
| **Práctica del día** | Repasa lo que toca hoy (repetición espaciada) y agrega hasta 5 preguntas nuevas. |
| **Aprender por tema** | Lecciones de 5 preguntas nuevas: tarjeta con respuesta, traducción, voz y explicación → luego examen. |
| **Preguntas difíciles** | Las que has fallado. Cada una hay que acertarla **3 veces seguidas** escribiéndola; si fallas, vuelve la explicación completa. |
| **Simulacro de entrevista** | 20 preguntas al azar, se escuchan en inglés con el texto oculto. Apruebas con 12; termina si fallas 9 (en modo 65/20: 10 preguntas, 6 para aprobar). |
| **Ver las 128** | Buscar en inglés o español, filtrar por tema, difíciles, sin ver o ★65/20. |

**Reglas de aprendizaje** (`src/core/srs.ts`):

- Cada pregunta sube de "caja" (0 → 5) al acertarla. La caja decide cuándo se repasa: al instante, 10 min, 1 día, 3 días, 7 días, 21 días.
- Con **opciones** solo se llega a la caja 2. Para "dominarla" (caja 4+) hay que **escribir** o **decir** la respuesta, como en la entrevista.
- El ejercicio sube solo: opciones → escribir → oral (escuchar y responder en voz alta, calificándose con honestidad).
- Lo que se falla **vuelve 3 preguntas después** y la sesión no termina hasta acertarlo. Solo la primera respuesta cuenta para el progreso.
- El inicio muestra la **probabilidad de aprobar hoy** (binomial: 12 de 20 con lo que sabes).

La corrección escrita (`src/core/grade.ts`) acepta mayúsculas, acentos, artículos, partes opcionales "(…)", números en letra o cifra y errores de dedo. Si aun así se equivoca, el botón **"Mi respuesta era correcta"** la cuenta bien.

## Recompensas (igual que Star Boy)

Los stickers se copian de Star Boy en cada `npm run build` (`tools/sync-stickers.mjs`): mismos ids, nombres, datos y dibujos. Si no encuentra `../star-boy`, usa la copia guardada en `src/data/`.

- Estrellas por sesión (más por acertar a la primera, por sesiones perfectas, por difíciles y por aprobar simulacros).
- Páginas del álbum que se abren por etapas, legendarios al completar una página, stickers dorados.
- 🎁 Regalo cada 5 sesiones. 🏅 8 medallas de bronce/plata/oro.
- Al ganar un sticker: "Pregúntale a tu hijo: ¿ya tiene este sticker en Star Boy?"

## Respuestas que cambian (funcionarios)

USCIS pide decir **quién ocupa el cargo el día de tu entrevista**. Están en `src/data/officials.ts` **con fechas**, así los cambios ya conocidos aparecen solos:

| Cargo | Hoy (18 dic 2026) | Cambio programado |
|---|---|---|
| Presidente | Donald J. Trump | — |
| Vicepresidente | JD Vance | — |
| Speaker | Mike Johnson | **Hakeem Jeffries desde el 3 ene 2027** (marcado "por confirmar": falta la votación formal) |
| Chief Justice | John Roberts | — |
| Senadores FL | Rick Scott, Ashley Moody | — |
| Gobernador FL | Ron DeSantis | **Byron Donalds desde el 5 ene 2027** |
| Capital FL | Tallahassee | — |
| Representante | lo escribe cada usuario en Ajustes (depende del distrito) | — |

## Actualizaciones por GitHub (como Control Horario)

Repositorio: https://github.com/marcos050122/civics-star — en el teléfono, **Ajustes → 🔄 Buscar actualizaciones** revisa las dos cosas (y la app también revisa sola al abrir).

**Respuestas** (funcionarios, correcciones) — sin reinstalar:
1. Cambia `src/data/officials.ts` (o preguntas), sube `BUNDLED_VERSION` y la fecha `updated` en `src/core/content.ts`.
2. `npm run build` (regenera `public/content/latest.json`) y sube los cambios a `main`.
3. La app lo lee de `raw.githubusercontent.com/.../main/public/content/latest.json`. El progreso nunca se toca.

**App completa** (pantallas, funciones):
1. Sube `version` en `package.json` (ej. `1.2.0`) y agrega `## 1.2.0` con las novedades arriba en `CHANGELOG.md`.
2. Sube los cambios a `main`.
3. GitHub Actions (`.github/workflows/release.yml`) corre las pruebas, compila la APK firmada y crea el release `v1.2.0` con esas notas.
4. En el teléfono aparece "Hay una versión nueva" → **Descargar e instalar**. Se instala encima y conserva el progreso.

**Llave de firma**: `C:\Users\josel\CivicsStar-firma` (fuera del repo; haz copia de seguridad). En GitHub: secretos `KEYSTORE_BASE64` y `KEYSTORE_PASSWORD`. Todas las versiones usan la misma llave; si se pierde, habría que reinstalar desde cero.

**Página de descarga** (para compartir): https://marcos050122.github.io/civics-star/ — carpeta `docs/` (GitHub Pages). El botón usa `releases/latest/download/CivicsStar.apk`, así siempre baja la última versión.

**Canales**: la APK de GitHub se compila con `VITE_CHANNEL=github` (muestra "Descargar e instalar"). Para Play Store se compilará con `VITE_CHANNEL=play` (sin ese botón: Play no permite auto-actualizarse).

## Voz natural (Kokoro)

Todo el inglés que dice la app viene grabado en `public/voice-en/` (Opus, unos MB) con la voz neural **Kokoro** (`af_heart`), generada en esta PC, gratis y sin internet. Si cambias preguntas, respuestas, funcionarios o stickers:

```powershell
npm run voice
```

1. `tools/voice-catalog.ts` lista frases, palabras y letras (mismas reglas de texto que la app: `src/core/speechText.ts`).
2. `tools/tts/generate.py` genera solo lo nuevo: por frase `.n.ogg` (normal) y `.s.ogg` (A1, despacio y por frases cortas); por palabra o letra `.w.ogg`; y `manifest.json`.

Requisitos (una vez): `py -3.12 -m venv tools/.venv`, `tools/.venv/Scripts/pip install kokoro-onnx soundfile`, ffmpeg en el PATH y el modelo en `tools/voices/` (`gh release download model-files-v1.0 -R thewh1teagle/kokoro-onnx -p kokoro-v1.0.onnx -p voices-v1.0.bin`). Lo que no esté grabado (p. ej. el nombre del representante) lo dice la voz del teléfono.

## Comandos

```powershell
npm install
npm run dev            # http://localhost:5180
npm test               # pruebas: banco de 128, corrector, repetición espaciada, cargos por fecha
npm run build          # web + content/latest.json
npm run android:sync   # build + copia a android/
```

APK firmada en esta PC (usa la llave de `CivicsStar-firma`):

```powershell
$env:VITE_CHANNEL="github"; npm run build; npx cap sync android; cd android; .\gradlew.bat assembleRelease "-Dorg.gradle.java.home=C:/Program Files/Android/Android Studio/jbr"
```

## Google Play (pendiente)

- `appId`: `com.civicsstar.app` (no se puede cambiar después de publicar).
- Llave propia ya creada (`C:\Users\josel\CivicsStar-firma`). En Play Console elegir subir **nuestra** llave (no una generada por Google), para que la versión de Play pueda reemplazar a la de GitHub sin perder datos.
- Política de privacidad lista en `public/privacidad.html` (no recoge datos; único acceso a internet: descargar respuestas actualizadas).
- Pendiente: icono definitivo (PNG 512), capturas y ficha de la tienda.

## Fuente

USCIS, *128 Civics Questions and Answers (2025 version)*, M-1778 (09/25) — uscis.gov/citizenship. Esta app no pertenece a USCIS ni al gobierno.
