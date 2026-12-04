export type Phase =
  | 'LOBBY'
  | 'QUIZ'
  | 'RANKING'
  | 'ROUND_MONTANA'
  | 'ROUND_SONORIDAD'
  | 'ROUND_VELOCIDAD'
  | 'ROUND_SENSORIAL'
  | 'ROUND_FINAL'
  | 'PODIUM';

export type MatchRound =
  | 'ROUND_MONTANA'
  | 'ROUND_SONORIDAD'
  | 'ROUND_VELOCIDAD'
  | 'ROUND_SENSORIAL'
  | 'ROUND_FINAL';

export type TimerStatus = 'IDLE' | 'COUNTDOWN' | 'RUNNING' | 'STOPPED';

export type MatchStatus = 'PENDING' | 'ACTIVE' | 'COMPLETED';

export interface Player {
  id: string;
  alias: string;
  avatar: string;
  quiz_started_at: string | null;
  quiz_finished_at: string | null;
  quiz_time_ms: number | null;
  quiz_score: number;
  points: number;
  is_eliminated: boolean;
  created_at: string;
}

export interface Match {
  id: string;
  round: MatchRound;
  match_order: number;
  player1_id: string | null;
  player2_id: string | null;
  player3_id: string | null;
  participant_ids: string[];
  is_bye: boolean;
  is_poll: boolean;
  player1_time_ms: number | null;
  player2_time_ms: number | null;
  player1_penalty_ms: number;
  player2_penalty_ms: number;
  winner_id: string | null;
  status: MatchStatus;
  created_at: string;
}

export interface GameState {
  id: number;
  phase: Phase;
  active_match_id: string | null;
  timer_status: TimerStatus;
  timer_started_at: string | null;
  timer_player_id: string | null;
  timer_final_ms: number | null;
  final_hold_started_at: string | null;
  champion_id: string | null;
  updated_at: string;
}

export interface Vote {
  id: string;
  match_id: string;
  voter_id: string;
  voted_for_id: string;
  created_at: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}
