import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crown,
  Flame,
  Play,
  RotateCcw,
  Square,
  Timer,
  Zap,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  formatSeconds,
  getEffectiveSpeedTimeMs,
} from '../../lib/tournamentUtils';
import { GameState, Match, Player } from '../../types/tournament';

interface VelocidadViewProps {
  gameState: GameState;
  players: Player[];
  matches: Match[];
  currentPlayer: Player;
  isAdminUnlocked: boolean;
}

export const VelocidadView: React.FC<VelocidadViewProps> = ({
  gameState,
  players,
  matches,
  currentPlayer,
  isAdminUnlocked,
}) => {
  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const [liveMs, setLiveMs] = useState<number>(0);
  const triggeredRunningForRef = useRef<string | null>(null);

  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.id, p])),
    [players]
  );

  const roundMatches = useMemo(
    () =>
      matches
        .filter((m) => m.round === 'ROUND_VELOCIDAD' && !m.is_poll)
        .sort((a, b) => a.match_order - b.match_order),
    [matches]
  );

  const activeMatch = useMemo(() => {
    if (gameState.active_match_id) {
      const found = roundMatches.find((m) => m.id === gameState.active_match_id);
      if (found) return found;
    }
    return (
      roundMatches.find((m) => m.status === 'ACTIVE') ||
      roundMatches.find((m) => !m.is_bye && m.status !== 'COMPLETED') ||
      roundMatches[0] ||
      null
    );
  }, [gameState.active_match_id, roundMatches]);

  // Sincronizar secuencia 3 - 2 - 1 - ¡YA! y cronómetro en centésimas usando timer_started_at de Supabase
  useEffect(() => {
    if (gameState.timer_status === 'IDLE') {
      setCountdownNum(null);
      setLiveMs(0);
      triggeredRunningForRef.current = null;
      return;
    }

    if (gameState.timer_status === 'STOPPED') {
      setCountdownNum(null);
      setLiveMs(gameState.timer_final_ms ?? 0);
      triggeredRunningForRef.current = null;
      return;
    }

    if (gameState.timer_status === 'COUNTDOWN') {
      setLiveMs(0);
      const startedMs = gameState.timer_started_at
        ? new Date(gameState.timer_started_at).getTime()
        : Date.now();
      const countdownKey = `${gameState.timer_player_id ?? ''}_${gameState.timer_started_at ?? ''}`;

      const tickCountdown = () => {
        const elapsed = Math.max(0, Date.now() - startedMs);
        if (elapsed < 900) {
          setCountdownNum(3);
        } else if (elapsed < 1800) {
          setCountdownNum(2);
        } else if (elapsed < 2700) {
          setCountdownNum(1);
        } else {
          setCountdownNum(0); // 0 = "¡YA!"
          if (isAdminUnlocked && triggeredRunningForRef.current !== countdownKey) {
            triggeredRunningForRef.current = countdownKey;
            supabase
              .from('game_state')
              .update({
                timer_status: 'RUNNING',
                timer_started_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              })
              .eq('id', 1);
          }
        }
      };

      tickCountdown();
      const interval = window.setInterval(tickCountdown, 50);

      return () => window.clearInterval(interval);
    }

    if (gameState.timer_status === 'RUNNING') {
      setCountdownNum(null);
      const startMs = gameState.timer_started_at
        ? new Date(gameState.timer_started_at).getTime()
        : Date.now();

      const updateLive = () => {
        setLiveMs(Math.max(0, Date.now() - startMs));
      };
      updateLive();

      const rafInterval = window.setInterval(updateLive, 30);

      return () => window.clearInterval(rafInterval);
    }
  }, [
    gameState.timer_status,
    gameState.timer_started_at,
    gameState.timer_final_ms,
    gameState.timer_player_id,
    isAdminUnlocked,
  ]);

  const activeRunner = gameState.timer_player_id
    ? playerMap.get(gameState.timer_player_id)
    : undefined;

  // Controles Admin rápidos para el cronómetro
  const handleStartCountdown = async (matchId: string, playerId: string) => {
    triggeredRunningForRef.current = null;
    await supabase
      .from('game_state')
      .update({
        active_match_id: matchId,
        timer_player_id: playerId,
        timer_status: 'COUNTDOWN',
        timer_started_at: new Date().toISOString(),
        timer_final_ms: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  };

  const handleStopTimer = async () => {
    if (
      gameState.timer_status !== 'RUNNING' ||
      !gameState.timer_started_at ||
      !activeMatch ||
      !gameState.timer_player_id
    ) {
      return;
    }
    const elapsedMs = Math.max(
      100,
      Math.round(Date.now() - new Date(gameState.timer_started_at).getTime())
    );

    triggeredRunningForRef.current = null;

    const isP1 = activeMatch.player1_id === gameState.timer_player_id;
    const updateMatchPayload = isP1
      ? { player1_time_ms: elapsedMs }
      : { player2_time_ms: elapsedMs };

    await Promise.all([
      supabase.from('matches').update(updateMatchPayload).eq('id', activeMatch.id),
      supabase
        .from('game_state')
        .update({
          timer_status: 'STOPPED',
          timer_final_ms: elapsedMs,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1),
    ]);
  };

  const handleResetTimer = async () => {
    triggeredRunningForRef.current = null;
    await supabase
      .from('game_state')
      .update({
        timer_status: 'IDLE',
        timer_started_at: null,
        timer_player_id: null,
        timer_final_ms: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  };

  const handleTogglePenalty = async (match: Match, slot: 1 | 2) => {
    const currentPenalty =
      slot === 1 ? match.player1_penalty_ms : match.player2_penalty_ms;
    const nextPenalty = currentPenalty > 0 ? 0 : 5000;
    const payload =
      slot === 1
        ? { player1_penalty_ms: nextPenalty }
        : { player2_penalty_ms: nextPenalty };

    await supabase.from('matches').update(payload).eq('id', match.id);
  };

  const handleConfirmWinner = async (match: Match, winnerId: string) => {
    await supabase
      .from('matches')
      .update({ winner_id: winnerId, status: 'COMPLETED' })
      .eq('id', match.id);
  };

  return (
    <div className="space-y-5 animate-pop-in">
      {/* Cabecera */}
      <div className="rounded-3xl border-2 border-cuero bg-white p-5 shadow-card">
        <span className="criollo-stamp inline-flex items-center gap-1.5 rounded-full bg-bombilla-claro px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-calabaza">
          <Zap className="h-3.5 w-3.5 text-bombilla" />
          Batalla de Velocidad
        </span>
        <h2 className="mt-2 font-display text-2xl font-bold text-tinta">
          Tomando el Mate al Palo
        </h2>
        <p className="mt-1 text-sm text-calabaza">
          Cada competidor toma su mate a pura velocidad hasta que suena la bombilla. Si queda agua en el fondo: <strong>+5s de penalización</strong>.
        </p>
      </div>

      {/* Gran Cronómetro Sincronizado */}
      <div className="overflow-hidden rounded-3xl border-2 border-yerba bg-yerba-oscuro p-6 text-center text-white shadow-card">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-bombilla-claro">
          <Timer className="h-3.5 w-3.5 text-bombilla" />
          {activeRunner
            ? `Turno de: ${activeRunner.avatar} ${activeRunner.alias}`
            : 'Cronómetro Oficial'}
        </div>

        <div className="my-5 flex min-h-[100px] items-center justify-center">
          {countdownNum !== null ? (
            <div
              key={countdownNum}
              className="animate-pop-in font-display text-6xl font-extrabold tracking-tight text-bombilla sm:text-7xl"
            >
              {countdownNum === 0 ? '¡YA!' : countdownNum}
            </div>
          ) : (
            <div className="font-mono text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
              {(liveMs / 1000).toFixed(2)}
              <span className="ml-1 text-2xl text-bombilla">s</span>
            </div>
          )}
        </div>

        <div className="text-xs font-semibold text-yerba-suave/80">
          {gameState.timer_status === 'IDLE' &&
            'Esperando a que Nacho o Anita inicien la cuenta regresiva.'}
          {gameState.timer_status === 'COUNTDOWN' &&
            '¡Preparados! En el "¡YA!" arranca a tomar...'}
          {gameState.timer_status === 'RUNNING' &&
            '⏱️ ¡Tomando! Se frena al escuchar el ruido final de la bombilla.'}
          {gameState.timer_status === 'STOPPED' &&
            `🏁 Tiempo oficial registrado: ${formatSeconds(gameState.timer_final_ms)}`}
        </div>

        {/* Botón gigante de frenado / reinicio cuando Admin está desbloqueado */}
        {isAdminUnlocked &&
          (gameState.timer_status === 'RUNNING' ||
            gameState.timer_status === 'COUNTDOWN') && (
            <button
              type="button"
              disabled={gameState.timer_status !== 'RUNNING'}
              onClick={handleStopTimer}
              className="btn-tactile mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-red-600 px-5 py-4 text-base font-extrabold text-white shadow-stamp hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Square className="h-5 w-5 fill-current" />
              <span>
                {gameState.timer_status === 'RUNNING'
                  ? '¡RUIDO DE MATE! (Frenar)'
                  : 'Esperando el ¡YA!...'}
              </span>
            </button>
          )}

        {isAdminUnlocked && gameState.timer_status !== 'IDLE' && (
          <button
            type="button"
            onClick={handleResetTimer}
            className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-yerba-suave hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reiniciar Reloj</span>
          </button>
        )}
      </div>

      {/* Duelos de Velocidad */}
      {roundMatches.length === 0 ? (
        <div className="rounded-3xl border-2 border-cuero bg-white p-6 text-center text-sm text-calabaza">
          Esperando los cruces de velocidad...
        </div>
      ) : (
        <div className="space-y-4">
          {roundMatches.map((match) => {
            const p1 = match.player1_id ? playerMap.get(match.player1_id) : undefined;
            const p2 = match.player2_id ? playerMap.get(match.player2_id) : undefined;
            const isSpotlight = activeMatch?.id === match.id;

            if (match.is_bye && p1) {
              return (
                <div
                  key={match.id}
                  className="rounded-2xl border border-bombilla/60 bg-bombilla-claro/60 p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{p1.avatar}</span>
                    <div>
                      <p className="text-sm font-bold text-tinta">{p1.alias}</p>
                      <p className="text-xs text-calabaza">
                        Pase libre (Bye) — Clasifica directo
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-bombilla px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                    Clasificado
                  </span>
                </div>
              );
            }

            const t1 = getEffectiveSpeedTimeMs(
              match.player1_time_ms,
              match.player1_penalty_ms
            );
            const t2 = getEffectiveSpeedTimeMs(
              match.player2_time_ms,
              match.player2_penalty_ms
            );

            return (
              <div
                key={match.id}
                className={`rounded-3xl border-2 bg-white p-4 shadow-card ${
                  isSpotlight ? 'border-yerba ring-2 ring-yerba/20' : 'border-cuero'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-full bg-pergamino px-2.5 py-0.5 text-[11px] font-extrabold uppercase text-calabaza border border-cuero">
                    <Flame className="h-3 w-3 text-bombilla" />
                    Duelo #{match.match_order}
                    {isSpotlight ? ' • En Mesa' : ''}
                  </span>
                  {match.winner_id && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-bombilla-claro px-2.5 py-0.5 text-[11px] font-extrabold text-calabaza border border-bombilla">
                      <Crown className="h-3 w-3 text-bombilla" />
                      Ganó {playerMap.get(match.winner_id)?.alias}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { player: p1, slot: 1 as const, baseMs: match.player1_time_ms, penaltyMs: match.player1_penalty_ms, totalMs: t1 },
                    { player: p2, slot: 2 as const, baseMs: match.player2_time_ms, penaltyMs: match.player2_penalty_ms, totalMs: t2 },
                  ].map(({ player, slot, baseMs, penaltyMs, totalMs }) => {
                    if (!player) return null;
                    const isWinner = match.winner_id === player.id;
                    const isRunningNow =
                      gameState.timer_player_id === player.id &&
                      (gameState.timer_status === 'COUNTDOWN' ||
                        gameState.timer_status === 'RUNNING');

                    return (
                      <div
                        key={player.id}
                        className={`rounded-2xl border-2 p-3 text-center ${
                          isWinner
                            ? 'border-bombilla bg-bombilla-claro/80'
                            : isRunningNow
                              ? 'border-yerba bg-yerba-suave animate-pulse-soft'
                              : 'border-cuero bg-pergamino/40'
                        }`}
                      >
                        <div className="text-3xl">{player.avatar}</div>
                        <p className="mt-1 truncate text-sm font-extrabold text-tinta">
                          {player.alias}
                          {player.id === currentPlayer.id ? ' (Vos)' : ''}
                        </p>

                        <div className="mt-2 rounded-xl bg-white px-2 py-2 border border-cuero/70">
                          <p className="text-[10px] font-bold uppercase text-calabaza">
                            Tiempo Final
                          </p>
                          <p className="font-mono text-xl font-extrabold text-tinta">
                            {formatSeconds(totalMs)}
                          </p>
                          {penaltyMs > 0 && (
                            <p className="mt-0.5 inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                              <AlertTriangle className="h-2.5 w-2.5" /> +5s agua
                            </p>
                          )}
                        </div>

                        {isAdminUnlocked && (
                          <div className="mt-2.5 space-y-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartCountdown(match.id, player.id)}
                              disabled={
                                gameState.timer_status === 'COUNTDOWN' ||
                                gameState.timer_status === 'RUNNING'
                              }
                              className="btn-tactile flex w-full items-center justify-center gap-1 rounded-xl bg-yerba px-2 py-1.5 text-[11px] font-bold text-white hover:bg-yerba-hoja disabled:opacity-50"
                            >
                              <Play className="h-3 w-3" />
                              <span>Cuenta Regresiva</span>
                            </button>

                            {baseMs !== null && (
                              <button
                                type="button"
                                onClick={() => handleTogglePenalty(match, slot)}
                                className={`w-full rounded-xl border px-2 py-1 text-[10px] font-bold ${
                                  penaltyMs > 0
                                    ? 'border-red-300 bg-red-50 text-red-700'
                                    : 'border-cuero bg-white text-calabaza hover:border-bombilla'
                                }`}
                              >
                                {penaltyMs > 0
                                  ? 'Quitar +5s Penaliz.'
                                  : '+5s Penalización'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleConfirmWinner(match, player.id)}
                              className={`w-full rounded-xl px-2 py-1 text-[10px] font-extrabold ${
                                isWinner
                                  ? 'bg-bombilla text-white'
                                  : 'border border-bombilla text-calabaza hover:bg-bombilla-claro'
                              }`}
                            >
                              {isWinner ? '✓ Ganador' : 'Marcar Ganador'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
