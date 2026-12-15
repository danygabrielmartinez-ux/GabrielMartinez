# Modelo de Juego - DT Gabriel Martínez

Pizarra táctica para planificar planes de partido: 2 sistemas propios (3-4-3, 4-3-3) × 9 sistemas rivales = 18 enfrentamientos, cada uno con cuatro pizarras (**Salida desde el arco propio**, **Presión a la salida rival**, **Fase defensiva** y **Fase ofensiva**) y notas.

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
- Esquema en `src/lib/types.ts` (`AppData` → `matchups["3-4-3__vs__4-4-2"].boards.salida|presion|defensiva|ofensiva`). Coordenadas en metros (cancha 105×68, el equipo propio ataca hacia la derecha).
- Para sincronizar entre dispositivos: implementar `StorageAdapter` (`src/lib/storage.ts`) con Supabase/Firebase — ejemplo listo en `src/lib/cloudAdapter.example.ts` — y cambiar `storage` en `src/App.tsx`.

## Grilla
4 × 4 = 16 zonas. Cada columna es un cuarto de cancha (4 zonas), cada mitad 8 zonas. Z1–Z4 = cuarto propio (arriba → abajo) … Z13–Z16 = último cuarto.

## Atajos
Ctrl/⌘+Z deshacer · Ctrl/⌘+Shift+Z rehacer · Supr borrar trazo/texto seleccionado · Esc salir de pantalla completa.
