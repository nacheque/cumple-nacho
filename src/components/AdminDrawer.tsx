import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Crown,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ADMIN_PIN, PHASE_STEPS } from '../data/quizQuestions';
import { supabase } from '../lib/supabase';
import {
  buildSeededMatchups,
  buildSensorialDuplas,
  formatSeconds,
  getEffectiveSpeedTimeMs,
  getMatchParticipantIds,
  getRoundWinners,
  sortPlayersByRanking,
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
  const [repescaPlayerId, setRepescaPlayerId] = useState<string>('');
  const [confirmResetMode, setConfirmResetMode] = useState<
    null | 'keep_players' | 'wipe_all'
  >(null);

  const rankedPlayers = useMemo(() => sortPlayersByRanking(players), [players]);
  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const finishedQuizCount = useMemo(
    () => players.filter((p) => Boolean(p.quiz_finished_at)).length,
    [players]
  );

  const currentRoundMatches = useMemo(() => {
    const r = gameState.phase as MatchRound;
    return matches
      .filter((m) => m.round === r && !m.is_poll)
      .sort((a, b) => a.match_order - b.match_order);
  }, [matches, gameState.phase]);

  const sensorialPollMatch = useMemo(
    () => matches.find((m) => m.round === 'ROUND_SENSORIAL' && m.is_poll) || null,
    [matches]
  );

  // Candidatos para Sensorial (ganadores de Velocidad) y posibles comodines
  const velocidadWinners = useMemo(
    () => getRoundWinners(matches, 'ROUND_VELOCIDAD', rankedPlayers),
    [matches, rankedPlayers]
  );

  const eliminatedForRepesca = useMemo(() => {
    const winnerSet = new Set(velocidadWinners.map((p) => p.id));
    return rankedPlayers.filter((p) => !winnerSet.has(p.id));
  }, [rankedPlayers, velocidadWinners]);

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

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await fn();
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
    drafts: ReturnType<typeof buildSeededMatchups>
  ) => {
    const { error: delError } = await supabase
      .from('matches')
      .delete()
      .eq('round', round);
    if (delError) throw delError;

    if (drafts.length === 0) return null;

    const { data, error: insError } = await supabase
      .from('matches')
      .insert(drafts)
      .select('*')
      .order('match_order', { ascending: true });
    if (insError) throw insError;

    const inserted = (data || []) as Match[];
    const firstActive =
      inserted.find((m) => !m.is_bye && !m.is_poll) ||
      inserted.find((m) => !m.is_poll) ||
      null;

    if (firstActive && !firstActive.is_bye) {
      await supabase
        .from('matches')
        .update({ status: 'ACTIVE' })
        .eq('id', firstActive.id);
    }

    return firstActive?.id ?? null;
  };

  const handleGenerateMontana = () =>
    runAction('Cruces de Montaña generados.', async () => {
      const drafts = buildSeededMatchups(rankedPlayers, 'ROUND_MONTANA');
      const firstId = await replaceRoundMatches('ROUND_MONTANA', drafts);
      await setPhase('ROUND_MONTANA', { active_match_id: firstId });
    });

  const handleAdvanceToSonoridad = () =>
    runAction('Cruces de Sonoridad generados.', async () => {
      const winners = getRoundWinners(matches, 'ROUND_MONTANA', rankedPlayers);
      const pool = winners.length > 0 ? winners : rankedPlayers;
      const drafts = buildSeededMatchups(pool, 'ROUND_SONORIDAD');
      const firstId = await replaceRoundMatches('ROUND_SONORIDAD', drafts);
      await setPhase('ROUND_SONORIDAD', { active_match_id: firstId });
    });

  const handleAdvanceToVelocidad = () =>
    runAction('Cruces de Velocidad generados.', async () => {
      const winners = getRoundWinners(matches, 'ROUND_SONORIDAD', rankedPlayers);
      const pool = winners.length > 0 ? winners : rankedPlayers;
      const drafts = buildSeededMatchups(pool, 'ROUND_VELOCIDAD');
      const firstId = await replaceRoundMatches('ROUND_VELOCIDAD', drafts);
      await setPhase('ROUND_VELOCIDAD', { active_match_id: firstId });
    });

  const handleAdvanceToSensorial = () =>
    runAction('Duplas sensoriales sorteadas al azar.', async () => {
      let pool = [...velocidadWinners];
      if (pool.length === 0) {
        pool = [...rankedPlayers];
      }
      if (repescaPlayerId) {
        const extra = playerMap.get(repescaPlayerId);
        if (extra && !pool.some((p) => p.id === extra.id)) {
          pool.push(extra);
        }
      }
      const drafts = buildSensorialDuplas(pool);
      const firstId = await replaceRoundMatches('ROUND_SENSORIAL', drafts);
      setRepescaPlayerId('');
      await setPhase('ROUND_SENSORIAL', { active_match_id: firstId });
    });

  const handleAdvanceToFinal = () =>
    runAction('Gran Final de Mate Invertido lista.', async () => {
      const sensorialDuplas = matches
        .filter((m) => m.round === 'ROUND_SENSORIAL' && !m.is_poll)
        .sort((a, b) => a.match_order - b.match_order);

      const markedWinners = sensorialDuplas.filter((d) => Boolean(d.winner_id));
      let finalistIds: string[] = [];

      if (markedWinners.length > 0) {
        for (const d of markedWinners) {
          finalistIds.push(...getMatchParticipantIds(d));
        }
      } else if (sensorialDuplas.length > 0) {
        // Fallback: dupla más votada o primera dupla
        const pollVotes = sensorialPollMatch
          ? votes.filter((v) => v.match_id === sensorialPollMatch.id)
          : [];
        const sortedByVotes = [...sensorialDuplas].sort((a, b) => {
          const va = pollVotes.filter((v) => v.voted_for_id === a.id).length;
          const vb = pollVotes.filter((v) => v.voted_for_id === b.id).length;
          return vb - va;
        });
        finalistIds = getMatchParticipantIds(sortedByVotes[0]);
      } else {
        finalistIds = rankedPlayers.slice(0, 2).map((p) => p.id);
      }

      const uniqueFinalists = Array.from(new Set(finalistIds));
      const drafts = [
        {
          round: 'ROUND_FINAL' as MatchRound,
          match_order: 1,
          player1_id: uniqueFinalists[0] ?? null,
          player2_id: uniqueFinalists[1] ?? null,
          player3_id: uniqueFinalists[2] ?? null,
          participant_ids: uniqueFinalists,
          is_bye: false,
          is_poll: false,
          winner_id: null,
          status: 'ACTIVE' as const,
        },
      ];

      const finalId = await replaceRoundMatches('ROUND_FINAL', drafts);
      await setPhase('ROUND_FINAL', {
        active_match_id: finalId,
        final_hold_started_at: null,
      });
    });

  const handleSpotlightMatch = (matchId: string) =>
    runAction('Duelo puesto en mesa.', async () => {
      await supabase
        .from('matches')
        .update({ status: 'ACTIVE' })
        .eq('id', matchId);
      await supabase
        .from('game_state')
        .update({
          active_match_id: matchId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);
    });

  const handleSetWinner = (matchId: string, winnerId: string) =>
    runAction('Ganador confirmado.', async () => {
      const { error } = await supabase
        .from('matches')
        .update({ winner_id: winnerId, status: 'COMPLETED' })
        .eq('id', matchId);
      if (error) throw error;
    });

  const handleCrownChampion = (playerId: string) =>
    runAction('¡Gran Campeón Matero coronado!', async () => {
      const finalMatch = matches.find(
        (m) => m.round === 'ROUND_FINAL' && !m.is_poll
      );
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
        await supabase.from('votes').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('matches').delete().neq('id', '00000000-0000-0000-0000-000000000000');

        if (mode === 'wipe_all') {
          await supabase.from('players').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        } else {
          await supabase
            .from('players')
            .update({
              quiz_started_at: null,
              quiz_finished_at: null,
              quiz_time_ms: null,
              quiz_score: 0,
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
                Panel de administración en tiempo real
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
                        runAction('Mostrando Ranking Oficial.', () =>
                          setPhase('RANKING')
                        )
                      }
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3.5 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      Finalizar Trivia y Ver Ranking
                    </button>
                  </div>
                )}

                {gameState.phase === 'RANKING' && (
                  <button
                    type="button"
                    disabled={busy || players.length < 2}
                    onClick={handleGenerateMontana}
                    className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3.5 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                  >
                    Generar Cruces y Pasar a Competencia de Montaña
                  </button>
                )}

                {(gameState.phase === 'ROUND_MONTANA' ||
                  gameState.phase === 'ROUND_SONORIDAD') && (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      {currentRoundMatches.map((m) => {
                        const p1 = m.player1_id
                          ? playerMap.get(m.player1_id)
                          : undefined;
                        const p2 = m.player2_id
                          ? playerMap.get(m.player2_id)
                          : undefined;
                        const mVotes = votes.filter((v) => v.match_id === m.id);
                        const v1 = mVotes.filter(
                          (v) => v.voted_for_id === m.player1_id
                        ).length;
                        const v2 = mVotes.filter(
                          (v) => v.voted_for_id === m.player2_id
                        ).length;

                        if (m.is_bye && p1) {
                          return (
                            <div
                              key={m.id}
                              className="rounded-xl border border-bombilla/50 bg-bombilla-claro/60 px-3 py-2 text-xs font-bold text-calabaza"
                            >
                              Duelo #{m.match_order}: {p1.avatar} {p1.alias} — Bye (Pasa directo)
                            </div>
                          );
                        }

                        return (
                          <div
                            key={m.id}
                            className="rounded-2xl border border-cuero bg-pergamino/50 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-tinta">
                                Duelo #{m.match_order}: {p1?.alias} ({v1}) vs{' '}
                                {p2?.alias} ({v2})
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSpotlightMatch(m.id)}
                                className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                                  gameState.active_match_id === m.id
                                    ? 'bg-yerba text-white'
                                    : 'border border-cuero bg-white text-calabaza hover:border-yerba'
                                }`}
                              >
                                {gameState.active_match_id === m.id
                                  ? 'En Mesa'
                                  : 'Poner en Mesa'}
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              {[p1, p2].map((cand) => {
                                if (!cand) return null;
                                const isWinner = m.winner_id === cand.id;
                                return (
                                  <button
                                    key={cand.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleSetWinner(m.id, cand.id)}
                                    className={`rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                                      isWinner
                                        ? 'bg-bombilla text-white'
                                        : 'border border-cuero bg-white text-tinta hover:border-bombilla'
                                    }`}
                                  >
                                    {isWinner ? '👑 ' : 'Gana '}
                                    {cand.avatar} {cand.alias}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={
                        gameState.phase === 'ROUND_MONTANA'
                          ? handleAdvanceToSonoridad
                          : handleAdvanceToVelocidad
                      }
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      {gameState.phase === 'ROUND_MONTANA'
                        ? 'Avanzar Ganadores a Sonoridad'
                        : 'Avanzar Ganadores a Batalla de Velocidad'}
                    </button>
                  </div>
                )}

                {gameState.phase === 'ROUND_VELOCIDAD' && (
                  <div className="space-y-3">
                    <p className="text-xs text-calabaza">
                      Usá los botones de cuenta regresiva y frenado directamente en los duelos de la pantalla principal o confirmá acá los ganadores.
                    </p>

                    {currentRoundMatches.map((m) => {
                      const p1 = m.player1_id ? playerMap.get(m.player1_id) : undefined;
                      const p2 = m.player2_id ? playerMap.get(m.player2_id) : undefined;
                      if (m.is_bye && p1) {
                        return (
                          <div
                            key={m.id}
                            className="rounded-xl border border-bombilla/50 bg-bombilla-claro/60 px-3 py-2 text-xs font-bold text-calabaza"
                          >
                            Duelo #{m.match_order}: {p1.avatar} {p1.alias} — Bye
                          </div>
                        );
                      }
                      const t1 = getEffectiveSpeedTimeMs(
                        m.player1_time_ms,
                        m.player1_penalty_ms
                      );
                      const t2 = getEffectiveSpeedTimeMs(
                        m.player2_time_ms,
                        m.player2_penalty_ms
                      );
                      return (
                        <div
                          key={m.id}
                          className="rounded-2xl border border-cuero bg-pergamino/50 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-tinta">
                              Duelo #{m.match_order}: {p1?.alias} (
                              {formatSeconds(t1)}) vs {p2?.alias} (
                              {formatSeconds(t2)})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSpotlightMatch(m.id)}
                              className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                                gameState.active_match_id === m.id
                                  ? 'bg-yerba text-white'
                                  : 'border border-cuero bg-white text-calabaza'
                              }`}
                            >
                              {gameState.active_match_id === m.id
                                ? 'En Mesa'
                                : 'Enfocar'}
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {[p1, p2].map((cand) => {
                              if (!cand) return null;
                              const isWinner = m.winner_id === cand.id;
                              return (
                                <button
                                  key={cand.id}
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleSetWinner(m.id, cand.id)}
                                  className={`rounded-xl px-2 py-1.5 text-xs font-bold ${
                                    isWinner
                                      ? 'bg-bombilla text-white'
                                      : 'border border-cuero bg-white text-tinta'
                                  }`}
                                >
                                  {isWinner ? '👑 ' : 'Gana '}
                                  {cand.alias}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Opción Comodín / Repesca si quedan impares */}
                    {velocidadWinners.length > 0 &&
                      velocidadWinners.length % 2 === 1 &&
                      eliminatedForRepesca.length > 0 && (
                        <div className="rounded-2xl border border-bombilla bg-bombilla-claro/70 p-3 space-y-2">
                          <p className="text-xs font-extrabold text-calabaza">
                            Quedaron {velocidadWinners.length} clasificados (impar). Podés sumar un comodín/repesca o dejar que se arme un trío:
                          </p>
                          <select
                            value={repescaPlayerId}
                            onChange={(e) => setRepescaPlayerId(e.target.value)}
                            className="w-full rounded-xl border border-cuero bg-white px-3 py-2 text-xs font-semibold text-tinta"
                          >
                            <option value="">
                              Armar Trío automáticamente (sin comodín)
                            </option>
                            {eliminatedForRepesca.map((ep) => (
                              <option key={ep.id} value={ep.id}>
                                Comodín: {ep.avatar} {ep.alias} ({ep.quiz_score}/11)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAdvanceToSensorial}
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      Armar Duplas al Azar y Pasar a Sensorial
                    </button>
                  </div>
                )}

                {gameState.phase === 'ROUND_SENSORIAL' && (
                  <div className="space-y-3">
                    {currentRoundMatches.map((dupla) => {
                      const members = getMatchParticipantIds(dupla)
                        .map((id) => playerMap.get(id))
                        .filter((p): p is Player => Boolean(p));
                      const voteCount = sensorialPollMatch
                        ? votes.filter(
                            (v) =>
                              v.match_id === sensorialPollMatch.id &&
                              v.voted_for_id === dupla.id
                          ).length
                        : 0;
                      const isWinner = Boolean(dupla.winner_id);

                      return (
                        <div
                          key={dupla.id}
                          className="rounded-2xl border border-cuero bg-pergamino/50 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-tinta">
                              Dupla #{dupla.match_order} ({voteCount} votos):{' '}
                              {members.map((m) => m.alias).join(' & ')}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSpotlightMatch(dupla.id)}
                              className={`rounded-lg px-2 py-1 text-[10px] font-extrabold ${
                                gameState.active_match_id === dupla.id
                                  ? 'bg-yerba text-white'
                                  : 'border border-cuero bg-white text-calabaza'
                              }`}
                            >
                              {gameState.active_match_id === dupla.id
                                ? 'En Mesa'
                                : 'Enfocar'}
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                isWinner
                                  ? 'Dupla desmarcada.'
                                  : `Dupla #${dupla.match_order} clasificada a la Final.`,
                                async () => {
                                  await supabase
                                    .from('matches')
                                    .update({
                                      winner_id: isWinner
                                        ? null
                                        : dupla.player1_id,
                                      status: isWinner ? 'PENDING' : 'COMPLETED',
                                    })
                                    .eq('id', dupla.id);
                                }
                              )
                            }
                            className={`w-full rounded-xl px-3 py-2 text-xs font-bold ${
                              isWinner
                                ? 'bg-bombilla text-white'
                                : 'border border-cuero bg-white text-tinta hover:border-bombilla'
                            }`}
                          >
                            {isWinner
                              ? '👑 Pasa a la Gran Final (tocar para quitar)'
                              : 'Elegir Dupla Ganadora para la Final'}
                          </button>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleAdvanceToFinal}
                      className="btn-tactile w-full rounded-2xl bg-yerba px-4 py-3 text-sm font-extrabold text-white shadow-stamp hover:bg-yerba-hoja disabled:opacity-50"
                    >
                      Pasar a Gran Final (Mate Invertido)
                    </button>
                  </div>
                )}

                {gameState.phase === 'ROUND_FINAL' && (
                  <div className="space-y-3">
                    {(() => {
                      const finalMatch = currentRoundMatches[0];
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
                                  {fVotes} votos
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
                      {rankedPlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.avatar} {p.alias}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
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
                          runAction(`Fase cambiada a ${s.shortLabel}.`, () =>
                            setPhase(s.phase)
                          )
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
                    {players.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-cuero/80 bg-pergamino/40 px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-bold text-tinta">
                          {p.avatar} {p.alias}{' '}
                          <span className="font-normal text-calabaza">
                            ({p.quiz_score}/11)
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
                          ? '¿Seguro? Se borrarán todos los jugadores, cruces y votos.'
                          : '¿Seguro? Se reinician puntajes, cruces y votos, pero quedan los jugadores.'}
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
    </div>
  );
};
