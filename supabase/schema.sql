-- ============================================================================
-- TORNEO MATERO - CUMPLE DE NACHO
-- Schema SQL para Supabase (PostgreSQL + Realtime)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabla de Jugadores (Cebadores)
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alias text NOT NULL CHECK (char_length(trim(alias)) >= 1 AND char_length(trim(alias)) <= 24),
  avatar text NOT NULL DEFAULT '🧉',
  quiz_started_at timestamptz,
  quiz_finished_at timestamptz,
  quiz_time_ms integer CHECK (quiz_time_ms IS NULL OR quiz_time_ms >= 0),
  quiz_score integer NOT NULL DEFAULT 0 CHECK (quiz_score >= 0 AND quiz_score <= 11),
  points integer NOT NULL DEFAULT 0 CHECK (points >= 0),
  is_eliminated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Alias único sin importar mayúsculas/minúsculas o espacios laterales
CREATE UNIQUE INDEX IF NOT EXISTS players_alias_unique_idx
  ON public.players (lower(trim(alias)));

-- 2. Tabla de Cruces / Duelos / Duplas / Final
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round text NOT NULL CHECK (
    round IN (
      'ROUND_MONTANA',
      'ROUND_SONORIDAD',
      'ROUND_VELOCIDAD',
      'ROUND_SENSORIAL',
      'ROUND_FINAL'
    )
  ),
  match_order integer NOT NULL DEFAULT 1,
  player1_id uuid REFERENCES public.players(id) ON DELETE CASCADE,
  player2_id uuid REFERENCES public.players(id) ON DELETE CASCADE,
  player3_id uuid REFERENCES public.players(id) ON DELETE CASCADE,
  participant_ids uuid[] NOT NULL DEFAULT '{}',
  is_bye boolean NOT NULL DEFAULT false,
  is_poll boolean NOT NULL DEFAULT false,
  player1_time_ms integer,
  player2_time_ms integer,
  player1_penalty_ms integer NOT NULL DEFAULT 0,
  player2_penalty_ms integer NOT NULL DEFAULT 0,
  winner_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'COMPLETED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS matches_round_idx ON public.matches (round, match_order);

-- 3. Tabla de Estado Global del Torneo (1 sola fila activa id = 1)
CREATE TABLE IF NOT EXISTS public.game_state (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  phase text NOT NULL DEFAULT 'LOBBY' CHECK (
    phase IN (
      'LOBBY',
      'QUIZ',
      'RANKING',
      'ROUND_MONTANA',
      'ROUND_SONORIDAD',
      'ROUND_VELOCIDAD',
      'ROUND_SENSORIAL',
      'ROUND_FINAL',
      'PODIUM'
    )
  ),
  active_match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  timer_status text NOT NULL DEFAULT 'IDLE' CHECK (
    timer_status IN ('IDLE', 'COUNTDOWN', 'RUNNING', 'STOPPED')
  ),
  timer_started_at timestamptz,
  timer_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  timer_final_ms integer,
  final_hold_started_at timestamptz,
  champion_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Fila inicial única
INSERT INTO public.game_state (id, phase)
VALUES (1, 'LOBBY')
ON CONFLICT (id) DO NOTHING;

-- 4. Tabla de Votos en Vivo (1 voto por jugador por cruce/duelo)
CREATE TABLE IF NOT EXISTS public.votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  voter_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  voted_for_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_vote_per_match UNIQUE (match_id, voter_id)
);

CREATE INDEX IF NOT EXISTS votes_match_idx ON public.votes (match_id);

-- ============================================================================
-- Row Level Security (Políticas abiertas para acceso rápido en el evento)
-- ============================================================================

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read/write players" ON public.players;
CREATE POLICY "Public read/write players"
  ON public.players FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read/write matches" ON public.matches;
CREATE POLICY "Public read/write matches"
  ON public.matches FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read/write game_state" ON public.game_state;
CREATE POLICY "Public read/write game_state"
  ON public.game_state FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public read/write votes" ON public.votes;
CREATE POLICY "Public read/write votes"
  ON public.votes FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- Supabase Realtime (Replica Identity + Publication)
-- ============================================================================

ALTER TABLE public.players REPLICA IDENTITY FULL;
ALTER TABLE public.matches REPLICA IDENTITY FULL;
ALTER TABLE public.game_state REPLICA IDENTITY FULL;
ALTER TABLE public.votes REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_state;
ALTER PUBLICATION supabase_realtime ADD TABLE public.votes;
