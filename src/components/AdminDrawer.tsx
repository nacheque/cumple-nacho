import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Crown,
  Gift,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Timer,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ADMIN_PIN, PHASE_STEPS } from '../data/quizQuestions';
import { supabase } from '../lib/supabase';
import { SorteoCamisetaModal } from './SorteoCamisetaModal';
import {
  buildLeaguePollMatch,
  buildLeagueSpeedMatches,
  buildSensorialDuplas,
  DraftMatch,
  formatSeconds,
  getEffectiveSpeedTimeMs,
  getMatchParticipantIds,
  sortPlayersByLeaguePoints,
} from '../lib/tournamentUtils';
import { GameState, Match, MatchRound, Phase, Player, Vote } from '../types/tournament';

interface AdminDrawerProps {
  isOpen: boolean;
  isUnlocked: boolean;
  onUnlock: () => void;
  onClose: () => void;
  gameState: GameState;
  players: Player[];
  matches: Match[];
  votes: Vote[];
  onRefresh: () => Promise<void>;
}

export const AdminDrawer: React.FC<AdminDrawerProps> = ({
  isOpen,
  isUnlocked,
  onUnlock,
  onClose,
  gameState,
  players,
  matches,
  votes,
  onRefresh,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmResetMode, setConfirmResetMode] = useState<
    null | 'keep_players' | 'wipe_all'
  >(null);
  const [adminCountdownNum, setAdminCountdownNum] = useState<number | null>(null);
  const [adminLiveMs, setAdminLiveMs] = useState<number>(0);
  const [isRaffleOpen, setIsRaffleOpen] = useState(false);

  // Selecciones manuales/ajustables de Top 3 para Montaña/Sonoridad y Top 2 duplas para Sensorial
  const [top1Id, setTop1Id] = useState<string>('');
  const [top2Id, setTop2Id] = useState<string>('');
  const [top3Id, setTop3Id] = useState<string>('');
  const [dupla1Id, setDupla1Id] = useState<string>('');
  const [dupla2Id, setDupla2Id] = useState<string>('');

  const leaguePlayers = useMemo(
    () => sortPlayersByLeaguePoints(players),
    [players]
  );
  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const finishedQuizCount = useMemo(
    () => players.filter((p) => Boolean(p.quiz_finished_at)).length,
    [players]
  );

  const currentRoundPoll = useMemo(() => {
    if (
      gameState.phase !== 'ROUND_MONTANA' &&
      gameState.phase !== 'ROUND_SONORIDAD'
    ) {
      return null;
    }
    return (
      matches.find((m) => m.round === gameState.phase && m.is_poll) || null
    );
  }, [matches, gameState.phase]);

  const votingRanking = useMemo(() => {
    const pollVotes = currentRoundPoll
      ? votes.filter((v) => v.match_id === currentRoundPoll.id)
      : [];
    return [...leaguePlayers]
      .map((p) => ({
        player: p,
        votesCount: pollVotes.filter((v) => v.voted_for_id === p.id).length,
      }))
      .sort((a, b) => b.votesCount - a.votesCount);
  }, [leaguePlayers, currentRoundPoll, votes]);

  const speedEntries = useMemo(
    () =>
      matches
        .filter(
          (m) => m.round === 'ROUND_VELOCIDAD' && !m.is_poll && m.player1_id
        )
        .sort((a, b) => a.match_order - b.match_order),
    [matches]
  );

  const sensorialPollMatch = useMemo(
    () => matches.find((m) => m.round === 'ROUND_SENSORIAL' && m.is_poll) || null,
    [matches]
  );

  const sensorialDuplasSorted = useMemo(() => {
    const duplas = matches
      .filter((m) => m.round === 'ROUND_SENSORIAL' && !m.is_poll)
      .sort((a, b) => a.match_order - b.match_order);
    const pollVotes = sensorialPollMatch
      ? votes.filter((v) => v.match_id === sensorialPollMatch.id)
      : [];
    return duplas
      .map((d) => ({
        dupla: d,
        votesCount: pollVotes.filter((v) => v.voted_for_id === d.id).length,
      }))
      .sort((a, b) => b.votesCount - a.votesCount);
  }, [matches, sensorialPollMatch, votes]);

  // Pre-poblar Top 3 de votación al cambiar de fase o llegar votos (si no fue elegido manualmente)
  useEffect(() => {
    if (
      gameState.phase === 'ROUND_MONTANA' ||
      gameState.phase === 'ROUND_SONORIDAD'
    ) {
      setTop1Id(votingRanking[0]?.player.id ?? '');
      setTop2Id(votingRanking[1]?.player.id ?? '');
      setTop3Id(votingRanking[2]?.player.id ?? '');
    }
  }, [gameState.phase, votingRanking]);

  useEffect(() => {
    if (gameState.phase === 'ROUND_SENSORIAL') {
      setDupla1Id(sensorialDuplasSorted[0]?.dupla.id ?? '');
      setDupla2Id(sensorialDuplasSorted[1]?.dupla.id ?? '');
    }
  }, [gameState.phase, sensorialDuplasSorted]);

  // Reloj en vivo dentro del AdminDrawer en ROUND_VELOCIDAD
  useEffect(() => {
    if (!isOpen || !isUnlocked || gameState.phase !== 'ROUND_VELOCIDAD') {
      return;
    }

    if (gameState.timer_status === 'IDLE') {
      setAdminCountdownNum(null);
      setAdminLiveMs(0);
      return;
    }

    if (gameState.timer_status === 'STOPPED') {
      setAdminCountdownNum(null);
      setAdminLiveMs(gameState.timer_final_ms ?? 0);
      return;
    }

    if (gameState.timer_status === 'RUNNING' && gameState.timer_started_at) {
      const startMs = new Date(gameState.timer_started_at).getTime();

      const tick = () => {
        const diffMs = Date.now() - startMs;
        if (diffMs < 0) {
          setAdminCountdownNum(Math.ceil(Math.abs(diffMs) / 1000));
          setAdminLiveMs(0);
        } else {
          setAdminCountdownNum(null);
          setAdminLiveMs(diffMs);
        }
      };

      tick();
      const interval = window.setInterval(tick, 30);
      return () => window.clearInterval(interval);
    }
  }, [
    isOpen,
    isUnlocked,
    gameState.phase,
    gameState.timer_status,
    gameState.timer_started_at,
    gameState.timer_final_ms,
  ]);

  if (!isOpen) return null;

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      setPinError(null);
      setPinInput('');
      onUnlock();
    } else {
      setPinError('PIN incorrecto. Probá de nuevo.');
    }
  };

  const runAction = async (label: string, fn: () => Promise<boolean | void>) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const outcome = await fn();
      if (outcome === false) {
        setStatusMsg('Acción cancelada.');
        return;
      }
      await onRefresh();
      setStatusMsg(label);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? `Error: ${err.message}` : 'Error al actualizar'
      );
    } finally {
      setBusy(false);
    }
  };

  const setPhase = async (phase: Phase, extra?: Partial<GameState>) => {
    const { error } = await supabase
      .from('game_state')
      .update({
        phase,
        timer_status: 'IDLE',
        timer_started_at: null,
        timer_player_id: null,
        timer_final_ms: null,
        updated_at: new Date().toISOString(),
        ...extra,
      })
      .eq('id', 1);
    if (error) throw error;
  };

  const replaceRoundMatches = async (
    round: MatchRound,
    drafts: DraftMatch[]
  ): Promise<{ cancelled: boolean; firstId: string | null }> => {
    const existingRoundMatchIds = new Set(
      matches.filter((m) => m.round === round).map((m) => m.id)
    );
    const existingVotesCount = votes.filter((v) =>
      existingRoundMatchIds.has(v.match_id)
    ).length;

    if (existingVotesCount > 0) {
      const confirmed = window.confirm(
        `Ya hay ${existingVotesCount} ${
          existingVotesCount === 1 ? 'voto registrado' : 'votos registrados'
        } en esta ronda. Si regenerás la ronda se borrarán esos votos. ¿Querés continuar?`
      );
      if (!confirmed) {
        return { cancelled: true, firstId: null };
      }
    }

    const { error: delError } = await supabase
      .from('matches')
      .delete()
      .eq('round', round);
    if (delError) throw delError;

    if (drafts.length === 0) return { cancelled: false, firstId: null };

    const { data, error: insError } = await supabase
      .from('matches')
      .insert(drafts)
      .select('*')
      .order('match_order', { ascending: true });
    if (insError) throw insError;

    const inserted = (data || []) as Match[];
    const firstActive =
      inserted.find((m) => !m.is_bye && !m.is_poll) || inserted[0] || null;

    return { cancelled: false, firstId: firstActive?.id ?? null };
  };

  const awardPointsToAllPlayers = async (
    bonusByPlayerId: Map<string, number>,
    defaultBonus = 25
  ): Promise<Map<string, number>> => {
    const updatedTotals = new Map<string, number>();
    await Promise.all(
      players.map(async (p) => {
        const delta = bonusByPlayerId.get(p.id) ?? defaultBonus;
        const nextPoints = (p.points ?? 0) + delta;
        updatedTotals.set(p.id, nextPoints);
        const { error } = await supabase
          .from('players')
          .update({ points: nextPoints })
          .eq('id', p.id);
        if (error) throw error;
      })
    );
    return updatedTotals;
  };

  const generateMontana = async () => {
    const result = await replaceRoundMatches('ROUND_MONTANA', [
      buildLeaguePollMatch('ROUND_MONTANA'),
    ]);
    if (result.cancelled) return false;
    await setPhase('ROUND_MONTANA', { active_match_id: result.firstId });
  };

  const generateSonoridad = async () => {
    const result = await replaceRoundMatches('ROUND_SONORIDAD', [
      buildLeaguePollMatch('ROUND_SONORIDAD'),
    ]);
    if (result.cancelled) return false;
    await setPhase('ROUND_SONORIDAD', { active_match_id: result.firstId });
  };

  const generateVelocidad = async () => {
    const drafts = buildLeagueSpeedMatches(leaguePlayers);
    const result = await replaceRoundMatches('ROUND_VELOCIDAD', drafts);
    if (result.cancelled) return false;
    await setPhase('ROUND_VELOCIDAD', { active_match_id: result.firstId });
  };

  const generateSensorial = async () => {
    const drafts = buildSensorialDuplas(leaguePlayers);
    const result = await replaceRoundMatches('ROUND_SENSORIAL', drafts);
    if (result.cancelled) return false;
    await setPhase('ROUND_SENSORIAL', { active_match_id: result.firstId });
  };

  const generateFinal = async (updatedPointsMap?: Map<string, number>) => {
    const playersWithLatestPoints = players.map((p) => ({
      ...p,
      points: updatedPointsMap?.get(p.id) ?? p.points ?? 0,
    }));
    const topTwo = sortPlayersByLeaguePoints(playersWithLatestPoints).slice(
      0,
      2
    );
    const finalistIds = topTwo.map((p) => p.id);

    const drafts: DraftMatch[] = [
      {
        round: 'ROUND_FINAL',
        match_order: 1,
        player1_id: finalistIds[0] ?? null,
        player2_id: finalistIds[1] ?? null,
        player3_id: null,
        participant_ids: finalistIds,
        is_bye: false,
        is_poll: false,
        winner_id: null,
        status: 'ACTIVE',
      },
    ];

    const result = await replaceRoundMatches('ROUND_FINAL', drafts);
    if (result.cancelled) return false;
    await setPhase('ROUND_FINAL', {
      active_match_id: result.firstId,
      final_hold_started_at: null,
    });
  };

  const handleCloseVotingAndAdvance = (
    round: 'ROUND_MONTANA' | 'ROUND_SONORIDAD'
  ) =>
    runAction('Puntos sumados y siguiente ronda lista.', async () => {
      const bonus = new Map<string, number>();
      if (top1Id) bonus.set(top1Id, 100);
      if (top2Id && !bonus.has(top2Id)) bonus.set(top2Id, 70);
      if (top3Id && !bonus.has(top3Id)) bonus.set(top3Id, 50);

      await awardPointsToAllPlayers(bonus, 25);

      if (currentRoundPoll) {
        const { error } = await supabase
          .from('matches')
          .update({
            winner_id: top1Id || null,
            status: 'COMPLETED',
          })
          .eq('id', currentRoundPoll.id);
        if (error) throw error;
      }

      if (round === 'ROUND_MONTANA') {
        return generateSonoridad();
      }
      return generateVelocidad();
    });

  const handleCloseVelocidadAndAdvance = () =>
    runAction('Puntos de Velocidad sumados y duplas sorteadas.', async () => {
      const sortedEntries = [...speedEntries].sort((a, b) => {
        const ta =
          getEffectiveSpeedTimeMs(a.player1_time_ms, a.player1_penalty_ms) ??
          Number.MAX_SAFE_INTEGER;
        const tb =
          getEffectiveSpeedTimeMs(b.player1_time_ms, b.player1_penalty_ms) ??
          Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });

      const bonus = new Map<string, number>();
      const awards = [100, 70, 50];
      sortedEntries.forEach((entry, idx) => {
        if (idx < 3 && entry.player1_id) {
          bonus.set(entry.player1_id, awards[idx]);
        }
      });

      await awardPointsToAllPlayers(bonus, 25);

      const firstEntry = sortedEntries[0];
      if (firstEntry && firstEntry.player1_id) {
        await supabase
          .from('matches')
          .update({ winner_id: firstEntry.player1_id, status: 'COMPLETED' })
          .eq('id', firstEntry.id);
      }

      return generateSensorial();
    });

  const handleCloseSensorialAndAdvance = () =>
    runAction('Puntos de Sensorial sumados. ¡Gran Final lista!', async () => {
      const bonus = new Map<string, number>();
      const d1 = sensorialDuplasSorted.find(
        (item) => item.dupla.id === dupla1Id
      )?.dupla;
      const d2 = sensorialDuplasSorted.find(
        (item) => item.dupla.id === dupla2Id
      )?.dupla;

      if (d1) {
        getMatchParticipantIds(d1).forEach((id) => bonus.set(id, 100));
        await supabase
          .from('matches')
          .update({ winner_id: d1.player1_id, status: 'COMPLETED' })
          .eq('id', d1.id);
      }
      if (d2 && d2.id !== d1?.id) {
        getMatchParticipantIds(d2).forEach((id) => {
          if (!bonus.has(id)) bonus.set(id, 50);
        });
      }

      const updatedPoints = await awardPointsToAllPlayers(bonus, 25);
      return generateFinal(updatedPoints);
    });

  const syncQuizPointsIfMissing = async () => {
    const missing = players.filter(
      (p) =>
        Boolean(p.quiz_finished_at) &&
        (p.points ?? 0) === 0 &&
        p.quiz_score > 0
    );
    if (missing.length === 0) return;

    await Promise.all(
      missing.map(async (p) => {
        const { error } = await supabase
          .from('players')
          .update({ points: p.quiz_score * 10 })
          .eq('id', p.id);
        if (error) throw error;
      })
    );
  };

  const handleManualPhaseChange = (targetPhase: Phase, shortLabel: string) =>
    runAction(`Fase cambiada a ${shortLabel}.`, async () => {
      if (targetPhase === 'RANKING') {
        await syncQuizPointsIfMissing();
      }

      const matchRounds: MatchRound[] = [
        'ROUND_MONTANA',
        'ROUND_SONORIDAD',
        'ROUND_VELOCIDAD',
        'ROUND_SENSORIAL',
        'ROUND_FINAL',
      ];

      if (matchRounds.includes(targetPhase as MatchRound)) {
        const round = targetPhase as MatchRound;
        if (round === 'ROUND_MONTANA') {
          const hasPoll = matches.some((m) => m.round === round && m.is_poll);
          if (!hasPoll) return generateMontana();
        } else if (round === 'ROUND_SONORIDAD') {
          const hasPoll = matches.some((m) => m.round === round && m.is_poll);
          if (!hasPoll) return generateSonoridad();
        } else if (round === 'ROUND_VELOCIDAD') {
          const hasQueue = matches.some(
            (m) =>
              m.round === round &&
              !m.is_poll &&
              m.player1_id &&
              !m.player2_id
          );
          if (!hasQueue) return generateVelocidad();
        } else {
          const existing = matches.filter((m) => m.round === round);
          if (existing.length === 0) {
            if (round === 'ROUND_SENSORIAL') return generateSensorial();
            if (round === 'ROUND_FINAL') return generateFinal();
          }
        }

        const existing = matches.filter((m) => m.round === round);
        const firstActive =
          existing.find((m) => !m.is_bye && !m.is_poll) || existing[0] || null;
        await setPhase(targetPhase, {
          active_match_id: firstActive?.id ?? null,
        });
        return;
      }

      await setPhase(targetPhase);
    });

  const handleStartSpeedCountdown = (matchId: string, playerId: string) =>
    runAction('Cuenta regresiva iniciada.', async () => {
      const { error } = await supabase
        .from('game_state')
        .update({
          active_match_id: matchId,
          timer_player_id: playerId,
          timer_status: 'RUNNING',
          timer_started_at: new Date(Date.now() + 3000).toISOString(),
          timer_final_ms: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);
      if (error) throw error;
    });

  const handleStopSpeedTimer = () =>
    runAction('Tiempo oficial registrado.', async () => {
      if (gameState.timer_status !== 'RUNNING' || !gameState.timer_started_at) {
        return false;
      }

      const diffMs = Date.now() - new Date(gameState.timer_started_at).getTime();
      if (diffMs < 0) return false;

      const targetEntry =
        speedEntries.find((m) => m.player1_id === gameState.timer_player_id) ||
        speedEntries.find((m) => m.id === gameState.active_match_id);
      if (!targetEntry || !gameState.timer_player_id) return false;

      const elapsedMs = Math.max(100, Math.round(diffMs));

      const [matchRes, stateRes] = await Promise.all([
        supabase
          .from('matches')
          .update({ player1_time_ms: elapsedMs, status: 'COMPLETED' })
          .eq('id', targetEntry.id),
        supabase
          .from('game_state')
          .update({
            timer_status: 'STOPPED',
            timer_final_ms: elapsedMs,
            updated_at: new Date().toISOString(),
          })
          .eq('id', 1),
      ]);
      if (matchRes.error) throw matchRes.error;
      if (stateRes.error) throw stateRes.error;
    });

  const handleResetSpeedTimer = () =>
    runAction('Reloj reiniciado.', async () => {
      const { error } = await supabase
        .from('game_state')
        .update({
          timer_status: 'IDLE',
          timer_started_at: null,
          timer_player_id: null,
          timer_final_ms: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);
      if (error) throw error;
    });

  const handleToggleSpeedPenalty = (match: Match) =>
    runAction('Penalización actualizada.', async () => {
      const nextPenalty = match.player1_penalty_ms > 0 ? 0 : 5000;
      const { error } = await supabase
        .from('matches')
        .update({ player1_penalty_ms: nextPenalty })
        .eq('id', match.id);
      if (error) throw error;
    });

  const handleCrownChampion = (playerId: string) =>
    runAction('¡Gran Campeón Matero coronado!', async () => {
      const finalMatch = matches.find(
        (m) => m.round === 'ROUND_FINAL' && !m.is_poll
      );
      const prevChampionId =
        gameState.champion_id || finalMatch?.winner_id || null;
      const finalistIds = finalMatch ? getMatchParticipantIds(finalMatch) : [];

      if (prevChampionId !== playerId) {
        const deltaById = new Map<string, number>();
        const addDelta = (id: string, delta: number) => {
          deltaById.set(id, (deltaById.get(id) ?? 0) + delta);
        };

        // Revertir puntaje previo de la Final si ya había un campeón coronado
        if (prevChampionId) {
          addDelta(prevChampionId, -500);
          finalistIds.forEach((fid) => {
            if (fid !== prevChampionId) addDelta(fid, -250);
          });
        }

        // Asignar +500 pts al campeón y +250 pts al subcampeón
        addDelta(playerId, 500);
        finalistIds.forEach((fid) => {
          if (fid !== playerId) addDelta(fid, 250);
        });

        await Promise.all(
          Array.from(deltaById.entries()).map(async ([id, delta]) => {
            if (delta === 0) return;
            const p = playerMap.get(id);
            if (!p) return;
            const nextPoints = Math.max(0, (p.points ?? 0) + delta);
            const { error } = await supabase
              .from('players')
              .update({ points: nextPoints })
              .eq('id', id);
            if (error) throw error;
          })
        );
      }

      if (finalMatch) {
        await supabase
          .from('matches')
          .update({ winner_id: playerId, status: 'COMPLETED' })
          .eq('id', finalMatch.id);
      }
      await setPhase('PODIUM', { champion_id: playerId });
    });

  const handleDeletePlayer = (player: Player) =>
    runAction(`Eliminado ${player.alias}.`, async () => {
      const { error } = await supabase
        .from('players')
        .delete()
        .eq('id', player.id);
      if (error) throw error;
    });

  const handleResetTournament = (mode: 'keep_players' | 'wipe_all') =>
    runAction(
      mode === 'wipe_all'
        ? 'Torneo y jugadores borrados desde cero.'
        : 'Torneo reiniciado manteniendo los jugadores.',
      async () => {
        await supabase
          .from('votes')
          .delete()
          .neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase
          .from('matches')
          .delete()
          .neq('id', '00000000-0000-0000-0000-000000000000');

        if (mode === 'wipe_all') {
          await supabase
            .from('players')
            .delete()
            .neq('id', '00000000-0000-0000-0000-000000000000');
        } else {
          await supabase
            .from('players')
            .update({
              quiz_started_at: null,
              quiz_finished_at: null,
              quiz_time_ms: null,
              quiz_score: 0,
              points: 0,
              is_eliminated: false,
            })
            .neq('id', '00000000-0000-0000-0000-000000000000');
        }

        await setPhase('LOBBY', {
          active_match_id: null,
          champion_id: null,
          final_hold_started_at: null,
        });
        setConfirmResetMode(null);
      }
    );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center p-0 sm:p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border-2 border-cuero bg-pergamino shadow-2xl">
        {/* Header del Drawer */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-cuero bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            {isUnlocked ? (
              <ShieldCheck className="h-5 w-5 text-yerba" />
            ) : (
              <Lock className="h-5 w-5 text-bombilla" />
            )}
            <div>
              <h3 className="font-display text-base font-bold text-tinta">
                Control de Nacho y Anita
              </h3>
              <p className="text-[11px] font-medium text-calabaza">
                Panel de administración • Formato Liga
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-cuero bg-pergamino text-tinta hover:bg-cuero/30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {!isUnlocked ? (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="rounded-2xl border border-cuero bg-white p-4 text-center">
                <p className="text-sm font-bold text-tinta">
                  Ingresá el PIN de Administrador
                </p>
                <p className="mt-0.5 text-xs text-calabaza">
                  Solo para quienes manejan el flujo del torneo
                </p>

                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError(null);
                  }}
                  placeholder="PIN"
                  autoFocus
                  className="mx-auto mt-4 block w-40 rounded-2xl border-2 border-cuero bg-pergamino/60 px-4 py-3 text-center font-mono text-2xl font-extrabold tracking-widest text-tinta focus:border-yerba focus:bg-white focus:outline-none"
                />

                {pinError && (
                  <p className="mt-2 text-xs font-bold text-red-600">{pinError}</p>
                )}

                <button
                  type="submit"
                  className="btn-tactile mt-4 w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja"
                >
                  Desbloquear Panel
                </button>
              </div>
            </form>
          ) : (
            <>
              {statusMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-yerba/30 bg-yerba-suave px-3.5 py-2.5 text-xs font-bold text-yerba">
                  <Check className="h-4 w-4 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {/* Acción principal según la fase actual */}
              <div className="rounded-3xl border-2 border-yerba bg-white p-4 shadow-card space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-calabaza">
                    Etapa Actual: {gameState.phase}
                  </span>
                  <span className="rounded-full bg-yerba-suave px-2.5 py-0.5 text-xs font-bold text-yerba">
                    {players.length} cebadores
                  </span>
                </div>

                {gameState.phase === 'LOBBY' && (
                  <button
                    type="button"
                    disabled={busy || players.length === 0}
                    onClick={() =>
                      runAction('¡Trivia Matera iniciada!', () => setPhase('QUIZ'))
                    }
                    className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3.5 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                  >
                    Iniciar Trivia Matera
                  </button>
                )}

                {gameState.phase === 'QUIZ' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-calabaza">
                      Terminaron la trivia:{' '}
                      <strong className="text-tinta">
                        {finishedQuizCount} de {players.length}
                      </strong>
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction('Mostrando Tabla de Posiciones.', async () => {
                          await syncQuizPointsIfMissing();
                          await setPhase('RANKING');
                        })
                      }
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3.5 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      Finalizar Trivia y Ver Tabla
                    </button>
                  </div>
                )}

                {gameState.phase === 'RANKING' && (
                  <button
                    type="button"
                    disabled={busy || players.length < 2}
                    onClick={() =>
                      runAction('Votación de Montaña abierta.', generateMontana)
                    }
                    className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3.5 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                  >
                    Abrir Votación: Competencia de Montaña
                  </button>
                )}

                {(gameState.phase === 'ROUND_MONTANA' ||
                  gameState.phase === 'ROUND_SONORIDAD') && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-cuero bg-pergamino/50 p-3 space-y-2">
                      <p className="text-xs font-extrabold text-tinta">
                        Votos en vivo ({votingRanking.reduce((s, r) => s + r.votesCount, 0)} totales):
                      </p>
                      <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                        {votingRanking.map(({ player, votesCount }) => (
                          <div
                            key={player.id}
                            className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1 border border-cuero/60"
                          >
                            <span className="font-bold text-tinta">
                              {player.avatar} {player.alias}
                            </span>
                            <span className="font-extrabold text-yerba">
                              {votesCount} {votesCount === 1 ? 'voto' : 'votos'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-bombilla/60 bg-bombilla-claro/40 p-3 space-y-2">
                      <p className="text-xs font-extrabold text-calabaza">
                        Confirmar o desempatar Top 3 (resto suma +25 pts):
                      </p>
                      {[
                        { label: '🥇 1° (+100 pts)', value: top1Id, setter: setTop1Id },
                        { label: '🥈 2° (+70 pts)', value: top2Id, setter: setTop2Id },
                        { label: '🥉 3° (+50 pts)', value: top3Id, setter: setTop3Id },
                      ].map((slot) => (
                        <div key={slot.label} className="flex items-center gap-2">
                          <span className="w-28 shrink-0 text-xs font-bold text-tinta">
                            {slot.label}
                          </span>
                          <select
                            value={slot.value}
                            onChange={(e) => slot.setter(e.target.value)}
                            className="w-full rounded-xl border border-cuero bg-white px-2.5 py-1.5 text-xs font-semibold text-tinta"
                          >
                            <option value="">Sin asignar</option>
                            {votingRanking.map(({ player, votesCount }) => (
                              <option key={player.id} value={player.id}>
                                {player.avatar} {player.alias} ({votesCount} v.)
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={busy || !top1Id}
                      onClick={() =>
                        handleCloseVotingAndAdvance(
                          gameState.phase as 'ROUND_MONTANA' | 'ROUND_SONORIDAD'
                        )
                      }
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      {gameState.phase === 'ROUND_MONTANA'
                        ? 'Cerrar Votación, Sumar Puntos y Pasar a Sonoridad'
                        : 'Cerrar Votación, Sumar Puntos y Pasar a Velocidad'}
                    </button>
                  </div>
                )}

                {gameState.phase === 'ROUND_VELOCIDAD' && (
                  <div className="space-y-3">
                    {/* Control global del cronómetro desde el Drawer */}
                    <div className="rounded-2xl border-2 border-yerba bg-yerba-oscuro p-4 text-center text-white space-y-3">
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-bombilla-claro">
                        <Timer className="h-3.5 w-3.5 text-bombilla" />
                        {gameState.timer_player_id &&
                        playerMap.get(gameState.timer_player_id)
                          ? `Turno de: ${playerMap.get(gameState.timer_player_id)?.avatar} ${playerMap.get(gameState.timer_player_id)?.alias}`
                          : 'Cronómetro Oficial'}
                      </div>

                      <div className="py-1">
                        {gameState.timer_status === 'RUNNING' &&
                        adminCountdownNum !== null ? (
                          <div className="font-display text-3xl font-extrabold text-bombilla">
                            {`Preparados: ${adminCountdownNum}...`}
                          </div>
                        ) : (
                          <div className="font-mono text-4xl font-extrabold tracking-tight text-white">
                            {(adminLiveMs / 1000).toFixed(2)}
                            <span className="ml-1 text-xl text-bombilla">s</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        {gameState.timer_status === 'RUNNING' && (
                          <button
                            type="button"
                            disabled={busy || adminCountdownNum !== null}
                            onClick={handleStopSpeedTimer}
                            className="btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-4 py-3.5 text-sm font-extrabold text-white shadow-stamp hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Square className="h-4 w-4 fill-current" />
                            <span>
                              {adminCountdownNum !== null
                                ? 'Preparados...'
                                : '¡RUIDO DE MATE! (Frenar)'}
                            </span>
                          </button>
                        )}
                        {gameState.timer_status !== 'IDLE' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleResetSpeedTimer}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-yerba-suave hover:bg-white/20"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reiniciar Reloj
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                      {speedEntries.map((entry) => {
                        const player = entry.player1_id
                          ? playerMap.get(entry.player1_id)
                          : undefined;
                        if (!player) return null;
                        const effectiveMs = getEffectiveSpeedTimeMs(
                          entry.player1_time_ms,
                          entry.player1_penalty_ms
                        );
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl border border-cuero bg-pergamino/50 p-2.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-extrabold text-tinta">
                                #{entry.match_order} {player.avatar}{' '}
                                {player.alias}
                              </span>
                              <span className="font-mono font-extrabold text-yerba">
                                {formatSeconds(effectiveMs)}
                                {entry.player1_penalty_ms > 0 ? ' (+5s)' : ''}
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={
                                  busy || gameState.timer_status === 'RUNNING'
                                }
                                onClick={() =>
                                  handleStartSpeedCountdown(entry.id, player.id)
                                }
                                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-yerba px-2 py-1.5 text-[11px] font-bold text-white hover:bg-yerba-hoja disabled:opacity-50"
                              >
                                <Play className="h-3 w-3" />
                                Cuenta Regresiva
                              </button>

                              {entry.player1_time_ms !== null && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleToggleSpeedPenalty(entry)}
                                  className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-[10px] font-bold ${
                                    entry.player1_penalty_ms > 0
                                      ? 'border-red-300 bg-red-50 text-red-700'
                                      : 'border-cuero bg-white text-calabaza hover:border-bombilla'
                                  }`}
                                >
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  {entry.player1_penalty_ms > 0
                                    ? 'Quitar +5s'
                                    : '+5s'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={busy || speedEntries.length === 0}
                      onClick={handleCloseVelocidadAndAdvance}
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      Cerrar Velocidad y Sumar Puntos
                    </button>
                  </div>
                )}

                {gameState.phase === 'ROUND_SENSORIAL' && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-cuero bg-pergamino/50 p-3 space-y-1.5 text-xs">
                      <p className="font-extrabold text-tinta">
                        Votos por Dupla:
                      </p>
                      {sensorialDuplasSorted.map(({ dupla, votesCount }) => {
                        const members = getMatchParticipantIds(dupla)
                          .map((id) => playerMap.get(id))
                          .filter((p): p is Player => Boolean(p));
                        return (
                          <div
                            key={dupla.id}
                            className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1 border border-cuero/60"
                          >
                            <span className="font-bold text-tinta">
                              Dupla #{dupla.match_order}:{' '}
                              {members.map((m) => m.alias).join(' & ')}
                            </span>
                            <span className="font-extrabold text-yerba">
                              {votesCount} {votesCount === 1 ? 'voto' : 'votos'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-2xl border border-bombilla/60 bg-bombilla-claro/40 p-3 space-y-2">
                      <p className="text-xs font-extrabold text-calabaza">
                        Confirmar duplas ganadoras (resto +25 pts):
                      </p>
                      {[
                        { label: '🥇 Dupla 1° (+100 c/u)', value: dupla1Id, setter: setDupla1Id },
                        { label: '🥈 Dupla 2° (+50 c/u)', value: dupla2Id, setter: setDupla2Id },
                      ].map((slot) => (
                        <div key={slot.label} className="flex items-center gap-2">
                          <span className="w-32 shrink-0 text-xs font-bold text-tinta">
                            {slot.label}
                          </span>
                          <select
                            value={slot.value}
                            onChange={(e) => slot.setter(e.target.value)}
                            className="w-full rounded-xl border border-cuero bg-white px-2.5 py-1.5 text-xs font-semibold text-tinta"
                          >
                            <option value="">Sin asignar</option>
                            {sensorialDuplasSorted.map(({ dupla, votesCount }) => {
                              const names = getMatchParticipantIds(dupla)
                                .map((id) => playerMap.get(id)?.alias)
                                .filter(Boolean)
                                .join(' & ');
                              return (
                                <option key={dupla.id} value={dupla.id}>
                                  Dupla #{dupla.match_order}: {names} ({votesCount} v.)
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={busy || !dupla1Id}
                      onClick={handleCloseSensorialAndAdvance}
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      Sumar Puntos y Pasar a la Gran Final
                    </button>
                  </div>
                )}

                {gameState.phase === 'ROUND_FINAL' && (
                  <div className="space-y-3">
                    {(() => {
                      const finalMatch = matches.find(
                        (m) => m.round === 'ROUND_FINAL' && !m.is_poll
                      );
                      if (!finalMatch) return null;
                      const finalists = getMatchParticipantIds(finalMatch)
                        .map((id) => playerMap.get(id))
                        .filter((p): p is Player => Boolean(p));
                      const finalVotes = votes.filter(
                        (v) => v.match_id === finalMatch.id
                      );

                      return (
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-calabaza">
                            Elegí al Gran Campeón Matero para coronar en el Podio:
                          </p>
                          {finalists.map((f) => {
                            const fVotes = finalVotes.filter(
                              (v) => v.voted_for_id === f.id
                            ).length;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                disabled={busy}
                                onClick={() => handleCrownChampion(f.id)}
                                className="btn-tactile flex w-full items-center justify-between rounded-2xl border-2 border-bombilla bg-bombilla-claro px-4 py-3 text-sm font-extrabold text-tinta hover:bg-bombilla hover:text-white"
                              >
                                <span>
                                  <Crown className="mr-1.5 inline h-4 w-4 text-bombilla" />
                                  Coronar a {f.avatar} {f.alias}
                                </span>
                                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs text-calabaza">
                                  {fVotes} votos • {f.points ?? 0} pts
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {gameState.phase === 'PODIUM' && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-calabaza">
                      ¿Necesitás corregir al Gran Campeón?
                    </p>
                    <select
                      value={gameState.champion_id || ''}
                      onChange={(e) => {
                        if (e.target.value) handleCrownChampion(e.target.value);
                      }}
                      className="w-full rounded-xl border border-cuero bg-pergamino px-3 py-2 text-xs font-bold text-tinta"
                    >
                      <option value="">Elegir campeón...</option>
                      {leaguePlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.avatar} {p.alias} ({p.points ?? 0} pts)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Sorteos y Regalos */}
              <div className="rounded-3xl border-2 border-[#264E28] bg-[#F8F5EE] p-4 shadow-card space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-[#231A12]">
                    <Gift className="h-4 w-4 text-[#264E28]" />
                    Sorteos y Regalos
                  </h4>
                  <span className="rounded-full bg-[#C89D3C]/25 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#231A12]">
                    En vivo
                  </span>
                </div>
                <p className="text-xs text-[#4A7C59]">
                  Elegí participantes y girá la ruleta matera para regalar la camiseta del cumple.
                </p>
                <button
                  type="button"
                  onClick={() => setIsRaffleOpen(true)}
                  className="btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl bg-[#264E28] px-4 py-3 text-sm font-extrabold text-[#F8F5EE] shadow-stamp transition hover:bg-[#4A7C59]"
                >
                  <Gift className="h-4 w-4 text-[#C89D3C]" />
                  <span>Sorteo de Camiseta</span>
                </button>
              </div>

              {/* Cambio manual de fase & Jugadores */}
              <div className="rounded-3xl border border-cuero bg-white p-4 space-y-4">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-calabaza">
                    <Sparkles className="h-3.5 w-3.5 text-bombilla" />
                    Cambiar Fase Manualmente
                  </h4>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {PHASE_STEPS.map((s) => (
                      <button
                        key={s.phase}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleManualPhaseChange(s.phase, s.shortLabel)
                        }
                        className={`rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                          gameState.phase === s.phase
                            ? 'bg-yerba text-white'
                            : 'border border-cuero bg-pergamino/60 text-tinta hover:border-yerba'
                        }`}
                      >
                        {s.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gestión de cebadores */}
                <div className="border-t border-cuero/70 pt-3">
                  <div className="flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-calabaza">
                      <UserPlus className="h-3.5 w-3.5 text-yerba" />
                      Cebadores Conectados ({players.length})
                    </h4>
                    <button
                      type="button"
                      onClick={onRefresh}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-yerba hover:underline"
                    >
                      <RefreshCw className="h-3 w-3" /> Refrescar
                    </button>
                  </div>

                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {leaguePlayers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-cuero/80 bg-pergamino/40 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-bold text-tinta">
                          {p.avatar} {p.alias}{' '}
                          <span className="font-semibold text-yerba">
                            ({p.points ?? 0} pts)
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeletePlayer(p)}
                          title={`Eliminar a ${p.alias}`}
                          className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reinicio del Torneo */}
                <div className="border-t border-cuero/70 pt-3 space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-red-700">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Reiniciar Torneo
                  </h4>

                  {confirmResetMode ? (
                    <div className="rounded-2xl border border-red-200 bg-red-50 p-3 space-y-2">
                      <p className="text-xs font-bold text-red-800">
                        {confirmResetMode === 'wipe_all'
                          ? '¿Seguro? Se borrarán todos los jugadores, rondas y votos.'
                          : '¿Seguro? Se reinician puntos, trivia, rondas y votos, pero quedan los jugadores.'}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleResetTournament(confirmResetMode)}
                          className="flex-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-extrabold text-white hover:bg-red-700"
                        >
                          Confirmar Reinicio
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetMode(null)}
                          className="rounded-xl border border-cuero bg-white px-3 py-2 text-xs font-bold text-tinta"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmResetMode('keep_players')}
                        className="flex items-center justify-center gap-1 rounded-xl border border-cuero bg-pergamino px-2.5 py-2 text-[11px] font-bold text-tinta hover:border-calabaza"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Rejugar (Mismos Alias)
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetMode('wipe_all')}
                        className="flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-bold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Borrar Todo de Cero
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <SorteoCamisetaModal
        isOpen={isRaffleOpen}
        onClose={() => setIsRaffleOpen(false)}
        players={players}
      />
    </div>
  );
};
