# 🧉 Torneo Matero — Cumple de Nacho

Aplicación web progresiva (PWA / Mobile-First) en tiempo real para dirigir y jugar todas las etapas del Torneo Matero del cumpleaños de Nacho.

## Stack Tecnológico

- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS + Lucide React
- **Realtime & Base de datos:** Supabase (`@supabase/supabase-js` v2 + PostgreSQL + Realtime)
- **Deploy:** Vercel (`vercel.json` incluido con rewrite SPA)

## Configuración rápida en Supabase

1. Creá un proyecto nuevo en [Supabase](https://supabase.com/).
2. Abrí **SQL Editor** en el panel de Supabase, pegá todo el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y ejecutalo (**Run**).
   - Esto crea las tablas `players`, `matches`, `game_state` (con la fila inicial `id = 1`) y `votes` (con restricción `UNIQUE(match_id, voter_id)`).
   - Configura las políticas RLS abiertas para el evento y habilita `supabase_realtime` en todas las tablas.
3. En **Project Settings -> API**, copiá:
   - **Project URL**
   - **Publishable key** (o `anon public` key)

## Variables de entorno

Copiá `.env.example` a `.env` en la raíz del proyecto y completá tus credenciales:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=tu-publishable-key
```

*(También es compatible con `VITE_SUPABASE_ANON_KEY` como fallback.)*

## Correr localmente

```bash
npm install
npm run dev
```

## Panel Administrador (Nacho y Anita)

- Tocá el botón del **candado** en la esquina superior derecha.
- Ingresá el PIN: **`0512`**.
- Desde ahí podés avanzar etapas, poner duelos en mesa, controlar el cronómetro de velocidad (`3 - 2 - 1 - ¡YA!`), definir desempates, asignar comodines/repescas o reiniciar el torneo.
