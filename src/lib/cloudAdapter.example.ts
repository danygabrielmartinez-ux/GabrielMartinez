/**
 * EJEMPLO (no se importa en la app): adaptador para Supabase.
 *
 *   npm i @supabase/supabase-js
 *
 *   -- SQL
 *   create table modelo_de_juego (
 *     id text primary key,
 *     data jsonb not null,
 *     updated_at timestamptz default now()
 *   );
 *
 * Luego, en App.tsx, reemplazar `localStorageAdapter` por `supabaseAdapter`.
 * Firebase/Firestore es análogo: doc('modelo-de-juego/dt-gabriel-martinez').
 */
// import { createClient } from '@supabase/supabase-js';
// import type { StorageAdapter } from './storage';
// import type { AppData } from './types';
//
// const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
// const ROW_ID = 'dt-gabriel-martinez';
//
// export const supabaseAdapter: StorageAdapter = {
//   async load() {
//     const { data } = await supabase.from('modelo_de_juego').select('data').eq('id', ROW_ID).maybeSingle();
//     return (data?.data as AppData) ?? null;
//   },
//   async save(payload: AppData) {
//     await supabase.from('modelo_de_juego').upsert({ id: ROW_ID, data: payload, updated_at: payload.updatedAt });
//   },
// };
export {};
