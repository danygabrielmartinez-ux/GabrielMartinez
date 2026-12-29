# Staff Room - CT Gabriel Martínez

Pizarra táctica para planificar planes de partido: 5 sistemas propios (4-3-3, 4-4-2, 4-3-1-2, 4-2-3-1, 4-2-2-2) × 10 sistemas rivales (4-4-2, 4-3-3, 4-2-3-1, 4-3-1-2, 4-2-2-2, 3-5-2, 3-4-3, 3-4-1-2, 3-4-2-1, 3-3-1-3) = 50 enfrentamientos, cada uno con cuatro pizarras (**Salida desde el arco propio**, **Presión a la salida rival**, **Fase defensiva** y **Fase ofensiva**) y notas.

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

## Diseñador de Ejercicios (pestaña "Ejercicios")
Biblioteca única de tareas de entrenamiento. Se construye por módulos:

| Módulo | Estado | Qué hace |
|---|---|---|
| 1. Modelo de datos, biblioteca y formulario | ✅ | Crear, guardar, editar, duplicar, eliminar, favoritos; buscador y filtros (MD, fase, jugadores, etiquetas); formulario con MD, RPE, volumen, fase, nivel, jugadores (detecta impares y sugiere comodines), espacio con m²/jugador en vivo, material y sistema de referencia. |
| 2. Motor de generación y alertas de carga | ✅ | Botón Generar: estructura (series × trabajo / pausa, rotación), reglas de provocación (numéricas, espaciales con zonas Z1–Z16, temporales y de toques) y consignas (qué observar, cuándo intervenir, frases), según MD, fase, nivel y sistema. Todo editable. Panel Control de carga con alertas y arreglos en un clic. |
| 3. Pizarra a medida | ✅ | Cancha a escala real (largo × ancho editables) con m²/jugador en vivo; fichas ubicadas automáticamente según sistema, equipos, comodines (según la fase) y arqueros, con colores de pecheras; equipos que esperan afuera; arrastrar fichas; flechas de pase, conducción, desmarque y cobertura; zonas Z1–Z16 (resalta las de las reglas) y pintado de zonas; deshacer. Se adapta sola al cambiar la configuración. |
| 4. Variantes en un clic | ✅ | − / + Complejidad (toques, comodines, espacio, tiempo de las reglas) y Regresión / Progresión física (series, trabajo, pausa, densidad, con orden propio de cada MD). Un cambio por clic, rotando recursos; deshacer; opción de crear la variante como ejercicio nuevo; historial. |
| 5. Constructor de sesión | ✅ | Sección Sesiones: fecha, MD y bloques Activación → Principal → Reducido → Vuelta a la calma con ejercicios de la biblioteca (primero los del mismo MD) o bloques libres; minutos y RPE por bloque; tiempo total, carga (UA), RPE medio y perfil de carga; alertas según el MD; duplicar, reordenar, notas. |
| 6. Modo Campo + cronómetro | ✅ | Pantalla completa desde el ejercicio o la sesión: cronómetro grande por series (trabajo / pausa / bloques libres), silbato, cuenta 3-2-1 y vibración, pantalla siempre encendida, modo Sol (alto contraste), consignas, reglas y pizarra; en sesiones espera entre bloques. Reloj basado en la hora real. |
| 7. Evaluación post-entreno | ✅ | En cada ejercicio: ¿funcionó? (sí / a medias / no), 1–5 estrellas, RPE real del grupo, ajustes rápidos y escritos, notas escritas o dictadas por voz; resumen (valoración, % funcionó, RPE real vs objetivo con sugerencia de variante); botón «Evaluar ahora» al terminar el Modo Campo; evaluación rápida por ejercicio desde la sesión; valoración visible en la biblioteca. |
| 8. Ficha A4 y WhatsApp | ✅ | Botón «Ficha A4 · WhatsApp» en ejercicios y sesiones: vista previa en claro de la hoja A4 (datos, pizarra, reglas, consignas, observaciones) lista para imprimir o guardar como PDF; la sesión imprime su planilla de bloques y, opcionalmente, la ficha de cada ejercicio. Resumen con formato de WhatsApp para copiar o abrir directo en WhatsApp. |

Los ejercicios se guardan en `AppData.ejercicios` (autoguardado, incluidos en Exportar/Importar).

Archivos:
- `src/lib/ejercicios/types.ts` — modelo de datos (ejercicio, sesión, evaluación).
- `src/lib/ejercicios/catalogos.ts` — textos y opciones de los selectores.
- `src/lib/ejercicios/biblioteca.ts` — crear, duplicar, buscar, filtrar, reparto de jugadores, m²/jugador y validación.
- `src/lib/ejercicios/metodologia.ts` — **criterios por día (MD): m²/jugador, RPE, volumen, series, trabajo y pausa. Se ajustan acá.**
- `src/lib/ejercicios/motor.ts` — arma estructura, reglas y consignas.
- `src/lib/ejercicios/alertas.ts` — alertas de carga y arreglos sugeridos.
- `src/lib/ejercicios/pizarra.ts` — ubicación automática y sincronización de fichas (coordenadas normalizadas 0–1).
- `src/components/ejercicios/PizarraTarea.tsx` — pizarra interactiva.
- `src/lib/ejercicios/variantes.ts` — reglas de las variantes.
- `src/components/ejercicios/PanelVariantes.tsx` — botones de variantes.
- `src/lib/ejercicios/sesiones.ts` — sesiones: bloques, totales y alertas (referencias por MD en `metodologia.ts`, `SESION_MD`).
- `src/components/ejercicios/ListaSesiones.tsx` y `EditorSesion.tsx` — pantallas de sesiones.
- `src/lib/ejercicios/campo.ts` — tramos del cronómetro y sonidos.
- `src/components/ejercicios/ModoCampo.tsx` — pantalla de Modo Campo.
- `src/lib/ejercicios/evaluacion.ts` — evaluaciones: resumen y validación.
- `src/components/ejercicios/PanelEvaluacion.tsx` y `BotonDictado.tsx` — evaluación y dictado por voz.
- `src/lib/ejercicios/figuras.ts` y `src/components/ejercicios/FiguraSvg.tsx` — figuras de la pizarra (zona, cuadrado, rectángulo, triángulo, círculo, pentágono, hexágono).
- `src/lib/ejercicios/exportar.ts` — textos de WhatsApp y datos de la ficha.
- `src/components/ejercicios/Compartir.tsx` — hojas A4 imprimibles y resumen de WhatsApp (estilos de impresión en `src/index.css`).
- `src/components/ejercicios/PanelAlertas.tsx` y `TareaGenerada.tsx` — pantalla de alertas y de la tarea.
- `src/components/ejercicios/Ejercicios.tsx` — contenedor (biblioteca ↔ editor).
- `src/components/ejercicios/Biblioteca.tsx` — buscador, filtros y tarjetas.
- `src/components/ejercicios/EditorEjercicio.tsx` — editor con resumen.
- `src/components/ejercicios/FormularioConfig.tsx` — formulario de configuración.
- `src/components/ejercicios/MiniCancha.tsx` — vista previa del espacio a escala.

## ABP · Acciones a balón parado (en cada sistema propio → pestaña "ABP · Balón parado")
Ocho pizarras completas (fichas, flechas, líneas, zonas, textos, notas, deshacer/rehacer, pantalla completa):
córner a favor / en contra, tiro libre lateral a favor / en contra, tiro libre frontal a favor / en contra y saque de banda a favor / en contra.
Cada una arranca con los 22 jugadores ubicados según la jugada (con roles: POR, LAN lanzador, ZON zonal, MAR marca, PAL palo, BAR barrera, REC rechace, EQU equilibrio, CTR contraataque, APO apoyo).
El equipo propio ataca hacia la derecha: las "a favor" se juegan sobre el arco rival y las "en contra" sobre el propio.
Se guardan en `AppData.abp[sistema]` (autoguardado e incluidas en Exportar/Importar). Archivo: `src/lib/setPieces.ts`.

## Video-análisis por momentos del juego (en cada sistema propio → pestaña "Video-análisis")
El video se reproduce en el navegador: no se sube a ningún servidor.

1. Subí un video local (MP4, MOV, WEBM). Controles: play/pausa, ±5 s, cuadro a cuadro, barra de tiempo, velocidad (0,25× a 2×), pantalla completa.
2. Cinco cajas, cada una con su cancha 2D: **Salidas desde arco propio**, **Presión a salida rival**, **Fase ofensiva**, **Fase defensiva** y **Acciones a balón parado (ABP)**.
3. Tocá la cancha de una caja → se coloca un punto en esa coordenada y se abre un formulario con el minuto y segundo del video (tomado automáticamente, editable) y una nota táctica.
4. Tocá un punto, una nota de la lista o una marca de la barra de tiempo → el video salta a esa acción (por defecto 3 s antes, configurable) y se reproduce mostrando la descripción.

Los datos (fase, coordenadas X/Y en metros sobre 105 × 68, segundo del video, nota) se guardan en `AppData.video[sistema][video]` junto con el resto del modelo de juego (autoguardado en `localStorage`, incluidos en Exportar/Importar). El video se reconoce por nombre y tamaño del archivo: al volver a abrir el mismo archivo aparecen sus acciones.

Archivos:
- `src/lib/moments.ts` — las 5 fases (títulos y colores), formato y lectura de tiempos, validación de datos guardados.
- `src/components/moments/VideoMoments.tsx` — pantalla: carga del video, videos ya analizados, salto a las jugadas.
- `src/components/moments/MomentPlayer.tsx` — reproductor con controles y marcas de las acciones en la línea de tiempo.
- `src/components/moments/PhaseBox.tsx` — caja de fase: cancha, formulario y lista de acciones.
