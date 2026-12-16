# Modelo de Juego - DT Gabriel Martínez

Pizarra táctica para planificar planes de partido: 5 sistemas propios (4-3-3, 4-4-2, 4-3-1-2, 4-2-3-1, 4-2-2-2) × 9 sistemas rivales = 45 enfrentamientos, cada uno con cuatro pizarras (**Salida desde el arco propio**, **Presión a la salida rival**, **Fase defensiva** y **Fase ofensiva**) y notas.

## Usar en local
```bash
npm install
npm run dev
```

## Publicar con un clic
- **Vercel**: importar el repo → detecta Vite (`vercel.json` incluido) → Deploy.
- **Netlify**: importar el repo (`netlify.toml` incluido) → Deploy.
- **Archivo único**: `npm run build:single` genera `dist-single/index.html` autocontenido (se puede subir a cualquier hosting estático).

## Datos
- Guardado automático en `localStorage` (clave `modelo-de-juego:dt-gabriel-martinez:v1`).
- Exportar / Importar todo en JSON desde el encabezado.
- Esquema en `src/lib/types.ts` (`AppData` → `matchups["4-3-3__vs__4-4-2"].boards.salida|presion|defensiva|ofensiva`). Coordenadas en metros (cancha 105×68, el equipo propio ataca hacia la derecha).
- Para sincronizar entre dispositivos: implementar `StorageAdapter` (`src/lib/storage.ts`) con Supabase/Firebase — ejemplo listo en `src/lib/cloudAdapter.example.ts` — y cambiar `storage` en `src/App.tsx`.

## Grilla
4 × 4 = 16 zonas. Cada columna es un cuarto de cancha (4 zonas), cada mitad 8 zonas. Z1–Z4 = cuarto propio (arriba → abajo) … Z13–Z16 = último cuarto.

## Atajos
Ctrl/⌘+Z deshacer · Ctrl/⌘+Shift+Z rehacer · Supr borrar trazo/texto seleccionado · Esc salir de pantalla completa.

## Video-análisis (en cada sistema propio → pestaña "Video-análisis")
Todo se procesa en el navegador: el video no se sube a ningún servidor.

| Fase | Estado | Qué hace |
|---|---|---|
| 1. Video y calibración | ✅ | Reproductor (cuadro a cuadro, velocidades), calibración por homografía con puntos reglamentarios, lupa de precisión, calco de las líneas sobre el video, coordenadas en metros al pasar el mouse, medidas de cancha configurables. |
| 2. Seguimiento de jugadores | ✅ | Marcar jugadores (clic en los pies) de uno o ambos equipos y seguirlos automáticamente (10 posiciones/s) con corrección manual: arrastrar o reubicar y volver a seguir. |
| 3. Pizarra 2D y métricas | ✅ | Pizarra 2D sincronizada con el video: líneas del equipo, espacios entre líneas (con rivales infiltrados), sistema actual detectado, largo/ancho/altura del bloque y distancias en metros entre líneas y entre jugadores seleccionados. |

Archivos:
- `src/lib/video/homography.ts` — cálculo de la homografía (DLT normalizado), inversa, error de reproyección.
- `src/lib/video/landmarks.ts` — puntos de referencia y líneas de la cancha según sus medidas.
- `src/lib/video/videoStore.ts` — guarda la calibración por sistema y por video (nombre + tamaño) en `localStorage`.
- `src/components/video/VideoAnalysis.tsx` — pantalla de video-análisis.
- `src/components/video/VideoStage.tsx` — reproductor + capa de calibración + lupa.
- `src/components/video/CalibrationPitch.tsx` — cancha 2D para elegir los puntos de referencia (y ver a los jugadores).
- `src/lib/video/tracker.ts` — seguimiento por plantilla (correlación normalizada en color) con predicción de velocidad.
- `src/lib/video/runTracking.ts` — recorre el video cuadro a cuadro y sigue a todos los jugadores; tolera cruces de líneas blancas y marca como "perdido" ante cruces dudosos.
- `src/lib/video/tracks.ts` — datos de los recorridos, interpolación y guardado en IndexedDB (por sistema y video).
- `src/components/video/PlayersPanel.tsx` — panel de jugadores: marcar, seguir, corregir.
- `src/lib/video/tactics.ts` — análisis táctico: arquero, líneas (agrupamiento natural de Jenks), sistema, bloque y jugadores entre líneas.
- `src/components/video/LiveBoard.tsx` — pizarra 2D en vivo y tarjetas de métricas.
