import { Match, MatchRound, Player } from '../types/tournament';

export function sortPlayersByRanking(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    const aFinished = Boolean(a.quiz_finished_at);
    const bFinished = Boolean(b.quiz_finished_at);

    if (aFinished !== bFinished) {
      return aFinished ? -1 : 1;
    }

    if (b.quiz_score !== a.quiz_score) {
      return b.quiz_score - a.quiz_score;
    }

    const aTime = a.quiz_time_ms ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.quiz_time_ms ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) {
      return aTime - bTime;
    }

    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

export function sortPlayersByLeaguePoints(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    const aPoints = a.points ?? 0;
    const bPoints = b.points ?? 0;
    if (bPoints !== aPoints) {
      return bPoints - aPoints;
    }

    if (b.quiz_score !== a.quiz_score) {
      return b.quiz_score - a.quiz_score;
    }

    const aTime = a.quiz_time_ms ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.quiz_time_ms ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) {
      return aTime - bTime;
    }

    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

export function buildLeaguePollMatch(
  round: 'ROUND_MONTANA' | 'ROUND_SONORIDAD'
): DraftMatch {
  return {
    round,
    match_order: 1,
    player1_id: null,
    player2_id: null,
    player3_id: null,
    participant_ids: [],
    is_bye: false,
    is_poll: true,
    winner_id: null,
    status: 'ACTIVE',
  };
}

export function buildLeagueSpeedMatches(orderedPlayers: Player[]): DraftMatch[] {
  return orderedPlayers.map((player, index) => ({
    round: 'ROUND_VELOCIDAD',
    match_order: index + 1,
    player1_id: player.id,
    player2_id: null,
    player3_id: null,
    participant_ids: [player.id],
    is_bye: false,
    is_poll: false,
    winner_id: null,
    status: 'PENDING',
  }));
}

export function formatSeconds(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '--';
  return `${(ms / 1000).toFixed(2)}s`;
}

export function getEffectiveSpeedTimeMs(
  baseMs: number | null,
  penaltyMs: number
): number | null {
  if (baseMs === null || baseMs === undefined) return null;
  return baseMs + (penaltyMs || 0);
}

export interface DraftMatch {
  round: MatchRound;
  match_order: number;
  player1_id: string | null;
  player2_id: string | null;
  player3_id: string | null;
  participant_ids: string[];
  is_bye: boolean;
  is_poll: boolean;
  winner_id: string | null;
  status: 'PENDING' | 'ACTIVE' | 'COMPLETED';
}

/**
 * Empareja 1° vs Último, 2° vs Anteúltimo, etc.
 * Si la cantidad es impar, el 1° del orden pasa directo con Bye / Pase libre.
 */
export function buildSeededMatchups(
  orderedPlayers: Player[],
  round: MatchRound
): DraftMatch[] {
  if (orderedPlayers.length === 0) return [];

  const pool = [...orderedPlayers];
  const drafts: DraftMatch[] = [];
  let order = 1;

  if (pool.length === 1) {
    const solo = pool[0];
    return [
      {
        round,
        match_order: 1,
        player1_id: solo.id,
        player2_id: null,
        player3_id: null,
        participant_ids: [solo.id],
        is_bye: true,
        is_poll: false,
        winner_id: solo.id,
        status: 'COMPLETED',
      },
    ];
  }

  if (pool.length % 2 === 1) {
    const topSeed = pool.shift()!;
    drafts.push({
      round,
      match_order: order++,
      player1_id: topSeed.id,
      player2_id: null,
      player3_id: null,
      participant_ids: [topSeed.id],
      is_bye: true,
      is_poll: false,
      winner_id: topSeed.id,
      status: 'COMPLETED',
    });
  }

  let left = 0;
  let right = pool.length - 1;
  while (left < right) {
    const p1 = pool[left];
    const p2 = pool[right];
    drafts.push({
      round,
      match_order: order++,
      player1_id: p1.id,
      player2_id: p2.id,
      player3_id: null,
      participant_ids: [p1.id, p2.id],
      is_bye: false,
      is_poll: false,
      winner_id: null,
      status: 'PENDING',
    });
    left++;
    right--;
  }

  return drafts;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Arma duplas al azar para el Desafío Sensorial + una fila de encuesta global (is_poll = true)
 * para garantizar UNIQUE(match_id, voter_id) al votar por la mejor dupla.
 */
export function buildSensorialDuplas(qualifiers: Player[]): DraftMatch[] {
  if (qualifiers.length === 0) return [];

  const shuffled = shuffleArray(qualifiers);
  const drafts: DraftMatch[] = [];

  // Fila de votación única para toda la ronda sensorial
  drafts.push({
    round: 'ROUND_SENSORIAL',
    match_order: 0,
    player1_id: null,
    player2_id: null,
    player3_id: null,
    participant_ids: [],
    is_bye: false,
    is_poll: true,
    winner_id: null,
    status: 'ACTIVE',
  });

  let order = 1;
  let i = 0;
  while (i < shuffled.length) {
    const remaining = shuffled.length - i;
    if (remaining === 3) {
      const p1 = shuffled[i];
      const p2 = shuffled[i + 1];
      const p3 = shuffled[i + 2];
      drafts.push({
        round: 'ROUND_SENSORIAL',
        match_order: order++,
        player1_id: p1.id,
        player2_id: p2.id,
        player3_id: p3.id,
        participant_ids: [p1.id, p2.id, p3.id],
        is_bye: false,
        is_poll: false,
        winner_id: null,
        status: 'PENDING',
      });
      break;
    }

    if (remaining === 1) {
      const solo = shuffled[i];
      drafts.push({
        round: 'ROUND_SENSORIAL',
        match_order: order++,
        player1_id: solo.id,
        player2_id: null,
        player3_id: null,
        participant_ids: [solo.id],
        is_bye: false,
        is_poll: false,
        winner_id: null,
        status: 'PENDING',
      });
      break;
    }

    const p1 = shuffled[i];
    const p2 = shuffled[i + 1];
    drafts.push({
      round: 'ROUND_SENSORIAL',
      match_order: order++,
      player1_id: p1.id,
      player2_id: p2.id,
      player3_id: null,
      participant_ids: [p1.id, p2.id],
      is_bye: false,
      is_poll: false,
      winner_id: null,
      status: 'PENDING',
    });
    i += 2;
  }

  return drafts;
}

export function getRoundWinners(
  matches: Match[],
  round: MatchRound,
  rankedPlayers: Player[]
): Player[] {
  const roundMatches = matches.filter((m) => m.round === round && !m.is_poll);
  const winnerIds = new Set<string>();

  for (const m of roundMatches) {
    if (round === 'ROUND_SENSORIAL') {
      // Si se marcó ganadora la dupla, todos sus integrantes pasan a la final
      if (m.winner_id) {
        const members =
          m.participant_ids.length > 0
            ? m.participant_ids
            : [m.player1_id, m.player2_id, m.player3_id].filter(
                (id): id is string => Boolean(id)
              );
        members.forEach((id) => winnerIds.add(id));
      }
    } else if (m.winner_id) {
      winnerIds.add(m.winner_id);
    }
  }

  // Preservar orden de ranking para armar cruces balanceados en la ronda siguiente
  return rankedPlayers.filter((p) => winnerIds.has(p.id));
}

export function getMatchParticipantIds(match: Match): string[] {
  if (match.participant_ids && match.participant_ids.length > 0) {
    return match.participant_ids;
  }
  return [match.player1_id, match.player2_id, match.player3_id].filter(
    (id): id is string => Boolean(id)
  );
}
